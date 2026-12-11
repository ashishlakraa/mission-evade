// Item 8: screenshots of every screen at several sizes, with checks for overlap and cut-off text,
// and the loudness of every sound cue (rendered offline in the browser).
// Usage: node scripts/serve.mjs 8123 &  then  node scripts/a7-screens.mjs <out dir> <tag>   (tag: before | after)
// Needs Playwright (npm i --no-save playwright). Writes <tag>-<size>-<screen>.png and <tag>-report.json.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { STORAGE_PREFIX } from '../js/config.js';
const req = createRequire(process.env.PLAYWRIGHT_DIR ? `${process.env.PLAYWRIGHT_DIR}/x.js` : import.meta.url);
const { chromium } = req('playwright');
const [OUT, TAG = 'shot'] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const URL_ = process.env.GAME_URL || 'http://localhost:8123/';
const P = STORAGE_PREFIX;

const SIZES = {
  '1366x768': { viewport: { width: 1366, height: 768 } },
  '1920x1080': { viewport: { width: 1920, height: 1080 } },
  'phone-portrait': { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  'phone-landscape': { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
};

// Visible elements that are cut off (text wider/taller than its box, or outside the window) or overlap each other.
const problems = (page, sels) => page.evaluate((sels) => {
  const out = [];
  const vis = (el) => { if (!el) return false; const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') return false; let e = el; while (e) { if (e.hidden) return false; e = e.parentElement; } const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const boxes = [];
  for (const sel of sels) {
    for (const el of document.querySelectorAll(sel)) {
      if (!vis(el)) continue;
      const r = el.getBoundingClientRect();
      const name = sel + (el.id ? `#${el.id}` : '');
      if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) {
        // A scrollable dialog may be taller than the window; only flag it if it cannot scroll.
        const scroller = el.closest('.menu-inner, .end-inner, .panel, .adm');
        const canScroll = scroller && scroller.scrollHeight > scroller.clientHeight && getComputedStyle(scroller).overflowY !== 'visible';
        if (!canScroll && !document.body.classList.contains('admin')) out.push(`${name} goes outside the window`);
      }
      if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflowX === 'visible' && el.children.length === 0) out.push(`${name} text is wider than its box ("${el.textContent.trim().slice(0, 40)}")`);
      boxes.push([name, r, el]);
    }
  }
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const [a, p, ea] = boxes[i], [b, q, eb] = boxes[j];
    if (ea.contains(eb) || eb.contains(ea)) continue;
    const w = Math.min(p.right, q.right) - Math.max(p.left, q.left), h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
    if (w > 2 && h > 2) out.push(`${a} overlaps ${b} (${Math.round(w)}x${Math.round(h)} px)`);
  }
  if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`page scrolls sideways (${document.documentElement.scrollWidth}px wide)`);
  return [...new Set(out)];
}, sels);

const TOP = ['.brand', '.hud', '.top-actions'];
const SCREENS = {
  menu: { sels: [...TOP, '#menu .menu-inner'], go: async () => {} },
  briefing: { sels: [...TOP, '#briefing .menu-inner', '#btnBriefGo'], fresh: true, go: async (p) => { await p.click('#btnNewMission'); } },
  play: { sels: [...TOP, '#objective', '#detect', '#hint', '#keys', '#pad', '#toasts'], go: async (p) => { await p.keyboard.press('Enter'); await p.waitForTimeout(700); } },
  pause: { sels: [...TOP, '#pauseMenu .end-inner', '#btnResume', '#btnRestart', '#btnQuit'], go: async (p) => { await p.keyboard.press('Enter'); await p.waitForTimeout(300); await p.keyboard.press('Escape'); } },
  'run-result': { sels: [...TOP, '#endcard .end-inner', '#btnNext', '#btnShowHeat', '#btnEndMenu'], go: async (p) => {
    await p.keyboard.press('Enter'); await p.waitForTimeout(300);
    await p.evaluate(() => { const w = missionEvade.world, g = w.guards[0]; w.player.x = g.x; w.player.y = g.y; });
    await p.waitForFunction(() => missionEvade.game.state === 'RUN_END'); await p.waitForFunction(() => !document.getElementById('btnNext').disabled);
  } },
  'mission-end': { sels: [...TOP, '#missionEnd .end-inner', '#btnAgain', '#btnMenu'], go: async (p) => {
    await p.evaluate((P) => localStorage.setItem(`${P}:admin:v1`, JSON.stringify({ lives: 1 })), P);
    await p.reload(); await p.waitForFunction(() => window.missionEvade);
    await p.keyboard.press('Enter'); await p.waitForTimeout(300);
    await p.evaluate(() => { const w = missionEvade.world, g = w.guards[0]; w.player.x = g.x; w.player.y = g.y; });
    await p.waitForFunction(() => missionEvade.game.state === 'RUN_END'); await p.waitForFunction(() => !document.getElementById('btnNext').disabled);
    await p.click('#btnNext');
  } },
  'dev-view': { sels: [...TOP, '#devPanel', '#objective', '#detect'], go: async (p) => { await p.keyboard.press('Enter'); await p.waitForTimeout(500); await p.click('#btnDev'); await p.waitForTimeout(400); } },
  admin: { sels: ['.adm-top', '.card', '.card h2', '.grid2 label', '.slider'], url: 'admin/', go: async () => {} },
};

const report = {};
const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--use-angle=d3d11', '--enable-gpu'] });
for (const [size, ctxOpts] of Object.entries(SIZES)) {
  for (const [name, s] of Object.entries(SCREENS)) {
    const ctx = await b.newContext(ctxOpts);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(URL_ + (s.url || ''));
    if (!s.url) {
      await page.waitForFunction(() => window.missionEvade);
      if (!s.fresh) await page.evaluate((P) => localStorage.setItem(`${P}:prefs:v1`, JSON.stringify({ briefed: true, hintsDone: false, dev: false })), P);
      await page.reload(); await page.waitForFunction(() => window.missionEvade);
    } else await page.waitForTimeout(600);
    await page.click('body', { position: { x: 5, y: 5 } }).catch(() => {});
    try { await s.go(page); } catch (e) { errors.push(`could not reach screen: ${e.message.split('\n')[0]}`); }
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${OUT}/${TAG}-${size}-${name}.png`, fullPage: name === 'admin' });
    report[`${size} ${name}`] = [...(await problems(page, s.sels)), ...errors.map((e) => `error: ${e}`)];
    await ctx.close();
  }
}

// Sound: render each cue offline and measure its peak and loudness (RMS while sounding).
const ctx = await b.newContext();
const page = await ctx.newPage();
await page.goto(URL_);
await page.waitForFunction(() => window.missionEvade);
const levels = await page.evaluate(async () => {
  const { Sound } = await import('/js/audio.js');
  const names = ['step', 'guard-step', 'throw', 'ring', 'suspicion', 'investigate', 'calm', 'alert', 'heartbeat', 'locked', 'open', 'caught', 'escaped', 'restart', 'mission-won', 'mission-lost', 'click'];
  const out = {};
  const RealAC = window.AudioContext;
  for (const name of names) {
    const sr = 44100;
    window.AudioContext = class extends OfflineAudioContext { constructor() { super(2, sr * 3, sr); } };
    const s = new Sound({ volume: 0.7 });
    s.playing = true;
    s.prepare();
    Object.defineProperty(s, 'ready', { get: () => true });
    s.game.gain.value = 1;
    s.master.gain.value = 0.7;
    s.cue(name, { near: 1, pan: 0 });
    const buf = await s.ctx.startRendering();
    let peak = 0, sum = 0, n = 0;
    for (let c = 0; c < buf.numberOfChannels; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > peak) peak = v; if (v > 0.001) { sum += v * v; n++; } }
    }
    const db = (x) => (x > 0 ? Math.round(20 * Math.log10(x) * 10) / 10 : -Infinity);
    out[name] = { peakDb: db(peak), rmsDb: db(Math.sqrt(sum / Math.max(1, n))), seconds: Math.round((n / buf.numberOfChannels / sr) * 100) / 100 };
  }
  window.AudioContext = RealAC;
  return out;
});
await b.close();
writeFileSync(`${OUT}/${TAG}-report.json`, JSON.stringify({ screens: report, sound: levels }, null, 1));
const bad = Object.entries(report).filter(([, v]) => v.length);
console.log(`screens checked: ${Object.keys(report).length}, with problems: ${bad.length}`);
for (const [k, v] of bad) console.log(`  ${k}: ${v.join(' | ')}`);
console.log('sound (peak dBFS / RMS dBFS / seconds):');
for (const [k, v] of Object.entries(levels)) console.log(`  ${k.padEnd(13)} ${String(v.peakDb).padStart(6)} ${String(v.rmsDb).padStart(6)} ${v.seconds}`);
