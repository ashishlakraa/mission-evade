// Headless tests for the v1.0 polish (Assignment 7): changes made because of the
// Assignment 6 playtest action items.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Grid } from '../js/grid.js';
import { reinforcementDefs } from '../js/reinforce.js';
import { freshMemory, recordRun } from '../js/memory.js';
import { findPath } from '../js/astar.js';
import { MAP, REINFORCE_RULES, REINFORCE_IDS, PARAM_SPEC, GUARD_DEFS, paramsFor } from '../js/config.js';
import { validateProposal, applyAdaptation, localProposal, fairnessLock, isHarder, proposeAdaptation } from '../js/learner.js';
import { GAME_TIMEOUT_MS, MAX_TOKENS } from '../js/llm.js';
import { Game, State, newMission, scoreRun, leavingCostsLife } from '../js/game.js';

const grid = new Grid(MAP);
const fromStart = ([x, y]) => Math.hypot(x - grid.start.x, y - grid.start.y);
const onDuty = GUARD_DEFS.map((d) => ({ id: d.id, reinforcement: false, reason: null, route: d.route }));
const quickCatch = (n = 1) => ({ n, time: 6, outcome: 'caught', caughtBy: 'A', route: [[1, 1], [3, 1]], detections: [{ guard: 'A', x: 3, y: 1, t: 4 }], decoys: [], guards: onDuty });
const easier = (a, b) => Object.keys(PARAM_SPEC).filter((k) => isHarder(k, b[k], a[k]));   // keys where b is easier than a

// ---------------------------------------------------------------- item 5: shorter wait between runs

// A fake network: `reply` decides what the LLM endpoint does with each request.
async function withFetch(reply, fn) {
  const real = globalThis.fetch;
  const sent = [];
  globalThis.fetch = (url, init) => { sent.push(JSON.parse(init.body)); return reply(init); };
  try { return await fn(sent); } finally { globalThis.fetch = real; }
}
const hang = (init) => new Promise((_, no) => init.signal.addEventListener('abort', () => no(Object.assign(new Error('aborted'), { name: 'AbortError' }))));
const llmSettings = { provider: 'huggingface', apiKey: 'test-token', model: '' };

test('LLM wait: the game waits at most GAME_TIMEOUT_MS (12 s), then the local learner adapts the guards', async () => {
  assert.equal(GAME_TIMEOUT_MS, 12000);
  const mem = freshMemory(grid);
  const run = quickCatch();
  recordRun(mem, grid, run);
  await withFetch(hang, async () => {
    const t0 = performance.now();
    const p = await proposeAdaptation(mem, run, grid, llmSettings, {}, { timeoutMs: 60 });
    assert.ok(performance.now() - t0 < 1000, 'gave up at the time limit');
    assert.equal(p.source, 'local');
    assert.equal(p.timedOut, true);
    assert.match(p.error, /^The AI model did not answer within 0 s, so the local learner adapted the guards this time\.$/);
    assert.ok(p.raw && typeof p.raw === 'object', 'the local learner still made a proposal');
    const rec = applyAdaptation(mem, p, grid, run);
    assert.equal(rec.source, 'local');
    assert.match(rec.error, /local learner adapted the guards/);
  });
});

test('LLM wait: requests ask for at most 400 tokens and use the game limit by default', async () => {
  assert.equal(MAX_TOKENS, 400);
  const mem = freshMemory(grid);
  const run = quickCatch();
  recordRun(mem, grid, run);
  const ok = () => Promise.resolve({ ok: true, json: async () => ({ choices: [{ message: { content: '{"params":{},"rationale":"hold"}' }, finish_reason: 'stop' }], usage: { completion_tokens: 12 } }) });
  await withFetch(ok, async (sent) => {
    const p = await proposeAdaptation(mem, run, grid, llmSettings, {});
    assert.equal(p.source, 'huggingface');
    assert.equal(sent[0].max_tokens, 400);
    assert.equal(sent[0].reasoning_effort, 'none');
  });
  // Any other failure reads well too.
  const broken = () => Promise.resolve({ ok: false, status: 503, text: async () => 'busy' });
  await withFetch(broken, async () => {
    const p = await proposeAdaptation(mem, run, grid, llmSettings, {});
    assert.match(p.error, /^The AI model \(Open model \(Hugging Face\)\) failed: Hugging Face returned 503: busy, so the local learner adapted the guards this time\.$/);
  });
});

// ---------------------------------------------------------------- item 6: warn before a reload costs a life

test('reload warning: only while a run of a mission in progress is open', () => {
  const g = new Game(newMission());
  assert.equal(leavingCostsLife(g), false, 'menu');
  g.go(State.PLAYING);
  g.mission.runActive = true;
  assert.equal(leavingCostsLife(g), true, 'playing');
  g.go(State.PAUSED);
  assert.equal(leavingCostsLife(g), true, 'paused (and the restart/leave confirm)');
  g.go(State.PLAYING);
  scoreRun(g.mission, { outcome: 'caught', time: 9 });   // the run is scored, so runActive is cleared
  g.go(State.RUN_END);
  assert.equal(leavingCostsLife(g), false, 'result screen');
  const over = new Game({ ...newMission({ lives: 1, levels: 5 }), runActive: true });
  over.go(State.PLAYING);
  scoreRun(over.mission, { outcome: 'caught', time: 9 });
  over.go(State.RUN_END);
  over.go(State.MISSION_END);
  assert.equal(leavingCostsLife(over), false, 'mission end');
  // A stress test or a run outside a mission is never charged.
  const free = new Game();
  free.go(State.PLAYING);
  assert.equal(leavingCostsLife(free), false, 'no mission');
});

// ---------------------------------------------------------------- item 4: the fairness lock always eases off

test('fairness lock: under the lock, guards always get at least one step easier', () => {
  const holdAll = (mem) => ({ params: { ...mem.params }, rationale: 'hold everything' });
  const harderOnly = () => ({ params: { coneRange: 99, noticeTime: 0, chaseSpeed: 99 } });
  for (const make of [() => ({}), () => null, holdAll, harderOnly]) {
    const mem = freshMemory(grid);
    const run = quickCatch();
    recordRun(mem, grid, run);
    assert.ok(fairnessLock(mem, run), 'a catch after 6 s locks');
    const before = { ...mem.params };
    const rec = applyAdaptation(mem, { raw: make(mem), source: 'test' }, grid, run);
    assert.deepEqual(easier(before, mem.params), ['noticeTime'], 'time to spot eased by one step');
    assert.equal(mem.params.noticeTime, Math.round((before.noticeTime + PARAM_SPEC.noticeTime.step) * 100) / 100);
    assert.match(rec.eased, /time to spot 0\.65 → 0\.8 s/);
    for (const k of Object.keys(PARAM_SPEC)) assert.ok(!isHarder(k, before[k], mem.params[k]), `${k} got harder`);
    // Every guard runs easier, not just the team value.
    for (const g of onDuty) assert.ok(paramsFor(mem.params, mem.guardTuning[g.id]).noticeTime > before.noticeTime);
  }
});

test('fairness lock: if time to spot is already at its limit, vision range eases instead', () => {
  const mem = freshMemory(grid);
  mem.params.noticeTime = PARAM_SPEC.noticeTime.max;
  const run = quickCatch();
  recordRun(mem, grid, run);
  const out = validateProposal(mem, {}, grid, run);
  assert.equal(out.params.noticeTime, PARAM_SPEC.noticeTime.max);
  assert.equal(out.params.coneRange, mem.params.coneRange - PARAM_SPEC.coneRange.step);
  assert.match(out.eased, /vision range/);
});

test('fairness lock: no extra step when the learner already eased, or when every value is at its easiest', () => {
  const mem = freshMemory(grid);
  const run = quickCatch();
  recordRun(mem, grid, run);
  const out = validateProposal(mem, { params: { coneAngle: mem.params.coneAngle - PARAM_SPEC.coneAngle.step } }, grid, run);
  assert.equal(out.eased, null);
  assert.deepEqual(easier(mem.params, out.params), ['coneAngle']);

  const easiest = freshMemory(grid);
  for (const [k, s] of Object.entries(PARAM_SPEC)) easiest.params[k] = s.harder > 0 ? s.min : s.harder < 0 ? s.max : easiest.params[k];
  recordRun(easiest, grid, run);
  const out2 = validateProposal(easiest, {}, grid, run);
  assert.equal(out2.eased, null);
  assert.deepEqual(out2.params, easiest.params);
});

test('fairness lock: the local learner eases off too', () => {
  const mem = freshMemory(grid);
  const run = quickCatch();
  recordRun(mem, grid, run);
  const before = { ...mem.params };
  applyAdaptation(mem, { raw: localProposal(mem, run, grid), source: 'local' }, grid, run);
  assert.ok(easier(before, mem.params).length >= 1, 'at least one value eased');
});

test('fairness lock: without the lock nothing is eased automatically', () => {
  const mem = freshMemory(grid);
  const run = { ...quickCatch(), time: 40, outcome: 'escaped', caughtBy: null };
  recordRun(mem, grid, run);
  assert.equal(fairnessLock(mem, run), null);
  const out = validateProposal(mem, {}, grid, run);
  assert.equal(out.eased, null);
  assert.deepEqual(out.params, mem.params);
});

// ---------------------------------------------------------------- item 3: first added guard further from the start

test('reinforcements: every post is at least minFromStart from the start, even if the player is always caught near it', () => {
  const shortest = findPath(grid, grid.start, grid.exit).path.map((c) => [c.x, c.y]);
  const base = { time: 4, decoys: [], watchPoints: {} };
  const memories = [freshMemory(grid)];
  // Players caught and spotted 2 to 7 cells along the shortest way out, close to the start.
  for (let k = 2; k <= 7; k++) {
    const mem = freshMemory(grid);
    const at = shortest[k];
    for (let n = 1; n <= 3; n++) {
      recordRun(mem, grid, { ...base, n, params: mem.params, outcome: 'caught', route: shortest.slice(0, k + 1),
        detections: [{ x: at[0], y: at[1], t: 2 }] });
    }
    memories.push(mem);
  }
  for (const mem of memories) {
    const defs = reinforcementDefs(grid, mem, REINFORCE_IDS.length);
    assert.equal(defs.length, REINFORCE_IDS.length, 'the map still fits every reinforcement');
    for (const d of defs) {
      assert.ok(fromStart(d.route[0]) >= REINFORCE_RULES.minFromStart, `${d.id} posted at (${d.route[0]}), ${fromStart(d.route[0]).toFixed(1)} cells from the start`);
    }
  }
  assert.ok(REINFORCE_RULES.minFromStart >= 8, 'posts keep at least 8 cells from the start');
});
