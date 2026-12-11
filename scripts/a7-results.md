# Assignment 7 measurements

Before/after numbers for the v1.0 polish (branch `a7-polish`). All bot and scenario players are programs written by the team, not people.

Setup: Windows 11, Node 20.20, Chromium 153 (Playwright), AMD Radeon 780M. Game served by `node scripts/serve.mjs 8123`.
Scenario runs: `node scripts/playtest.mjs S1 S2` (S1 = first-timer who follows only on-screen text, S2 = rusher who always takes the shortest path).

## Summary: Assignment 6 action items, before and after

This table is the "Playtest resolution" for the final report. Players are simulated (programs written by the team).

| Action item (from the A6 simulated pilot) | Change | Before | After | Met? |
|---|---|---|---|---|
| 1. Make level 5 easier | Level 5 eases its reinforcements further, gives 3 bonus decoys, and eases every guard on the level | Bot escape rate on level 5: 18% (200 missions); won with 3 lives 17 / 200 | 27%; won with 3 lives 38 / 200 | Yes (target about 25%) |
| 2. Make level 1 gentler | Every guard on level 1 notices later (0.65 → 0.80 s) and sees one cell less (6 → 5) | First-timer (S1): caught in 3 of 3 runs on level 1 | Still caught in 3 of 3 (12 of 12 across four settings tried) | **No**: S1 walks into guard B's patrol; guard settings cannot fix it |
| 3. First added guard further from the start | Reinforcement posts at least 8 cells from the start (was 5) | Rusher (S2) caught on level 2 after 2.9, 1.9, 2.5 s | 3.1, 3.1, 3.1 s (final run: 3.1, 3.2, 3.1 s) | Yes, but by a small margin |
| 4. Ease off after quick or repeated catches | Under the fairness lock, the game eases one step itself if the learner eased nothing | Locked runs with nothing eased: LLM 58 of 63; local learner 98 of 530 | LLM 0 of 95; local learner 0 of 522 | Yes |
| 5. Shorter wait between runs | 12 s game limit with local fallback (was 45 s); replies capped at 400 tokens | Up to 26 s in Assignment 6 | Median 1.5 s, slowest 6.1 s, none over 12 s (20 missions); a model that never answers is dropped after 12.0 s | Yes |
| Known issue: a reload costs a life without warning | Browser "Leave this page?" prompt during a run only | No warning | Prompt while playing or paused; none on menu, result or mission end (Chromium and Firefox) | Yes |
| Polish (item 8) | Dialogs open at the top; sound levels evened out | Phone sideways: result card and briefing titles cut off; cue peaks spread 27 dB | Titles visible; spread 17 dB | Yes |

## Final check (branch `a7-polish`, commit after item 8)

| Check | Result |
|---|---|
| `npm test` | 85 / 85 pass (74 at the baseline; 11 new) |
| `node scripts/balance.mjs 100` | level 1 92%, level 2 69%, level 3 40%, level 4 30%, level 5 22%; won with 3 lives 16 / 100 (baseline: 93%, 74%, 48%, 25%, 17%; 10 / 100) |
| `node scripts/balance.mjs 200` | level 1 92%, level 2 68%, level 3 42%, level 4 29%, level 5 27%; won with 3 lives 38 / 200 (after item 3, before items 1–2: 92%, 68%, 44%, 28%, 18%; 17 / 200) |
| Scenarios S1–S5 in Chromium | 41 / 41 checks, 0 console errors |
| FPS, Chrome, up to 6 guards (S3, levels 1–5) | 60 FPS on every level, 1% low 57 FPS. The laptop was on battery, so the display ran at 60 Hz (its maximum is 120) and the browser capped frames to that; Assignment 5's 120 FPS was measured at 120 Hz. |
| Frame cost without the cap (6 guards, 600 frames, simulation + render + GPU finish) | baseline `9a3748f`: 2.34 / 1.80 ms mean (two runs); `a7-polish`: 1.95 / 2.13 ms; about 430–560 FPS uncapped either way, so no slowdown |

Level 3 is lower than the 100-mission baseline (40–42% vs 48%). On the same 200 seeds before items 1–2 it was 44%, so the drop is 2 points, within the noise; the level 1 easing seems to cost level 3 about 2 points (see items 1–2).

## Step 0: baseline (master `9a3748f`, before any change)

| Check | Command | Result |
|---|---|---|
| Tests | `npm test` | 74 / 74 pass |
| Balance, easing on | `node scripts/balance.mjs 100` | see table below; missions won with 3 lives: 10 / 100 |
| Balance, easing off | `node scripts/balance.mjs 100 --no-easing` | see table below; missions won with 3 lives: 5 / 100 |
| LLM sample | `node scripts/balance.mjs 20 --llm` | not run here (no token yet); taken later on `844150b`, after items 1–3 and before item 4: median reply 1.7 s, slowest 6.0 s, 155 replies, 0 failed; fairness lock 63 times (see item 4) |
| First-timer (S1) | `node scripts/playtest.mjs S1` | 3 runs, all caught on level 1 (15.3 s, 9.4 s, 11.3 s); 0 errors |
| Rusher (S2) | `node scripts/playtest.mjs S2` | escaped level 1 in 5.8 s, then caught on level 2 in 2.9 s, 1.9 s, 2.5 s; 0 errors |

Bot escape rate per level (100 missions, 9 lives each, local learner):

| Level | Guards | Easing on | Easing off |
|---|---|---|---|
| 1 | 2 | 93% (108 runs) | 93% (108 runs) |
| 2 | 3 | 74% (136 runs) | 74% (136 runs) |
| 3 | 4 | 48% (206 runs) | 31% (308 runs) |
| 4 | 5 | 25% (342 runs) | 18% (389 runs) |
| 5 | 6 | 17% (319 runs) | 13% (231 runs) |

"Missions won with 3 lives" counts the 9-life missions that were won with at most 2 catches.

## Item 3: post the first added guard further from the start

Change: `REINFORCE_RULES.minFromStart` 5 → 8 cells (`js/config.js`).

Choosing the value (rusher S2 in the browser, level 2 catch times; headless check of how many posts fit):

| minFromStart | S2 level 2 catches | Reinforcements that fit (of 4) |
|---|---|---|
| 5 (before) | 2.9 s, 1.9 s, 2.5 s | 4 |
| 7 | 3.3 s, 2.3 s, 2.4 s | 4 |
| **8 (chosen)** | **3.1 s, 3.1 s, 3.1 s** | 4 |
| 9 | 3.1 s, 3.1 s, 3.1 s | 4 |
| 10 | not run | 3 |

8 is the smallest value where no level 2 catch comes within 3 s. The gain is small: the added guard still stands on the shortest path, which the rusher repeats on purpose, so the rusher is still caught there. That part is intended (a repeated route gets blocked); the guard is now further from the start.

Tests: 75 / 75 (new: "every post is at least minFromStart from the start"; the existing "posted where the player was caught" test now uses a catch at (9,4), because (8,4) is only 7.6 cells from the start).

Balance after item 3 (`node scripts/balance.mjs 100`): level 1 93%, level 2 71%, level 3 47%, level 4 27%, level 5 16%; missions won with 3 lives 10 / 100. No real change from the baseline (74%, 48%, 25%, 17%).

## Items 1 and 2: easier level 5, gentler level 1 (measured together)

Bot numbers below use 200 missions (`node scripts/balance.mjs 200`), because 100 missions moved level 5 by ±3 points between runs of the same settings. Reference for the same 200 seeds after item 3, before items 1–2: level 1 92%, level 2 68%, level 3 44%, level 4 28%, level 5 18%; missions won with 3 lives 17 / 200.

### Item 1: make level 5 easier

Change: level 5 eases its reinforcements one step further than level 4 (`LATE_EASE_5`), gives 3 bonus decoys (was 2), and now also eases every guard on the level, base guards included (`allGuardsEase`).

Why every guard: level 5's reinforcements were already near the bottom of their ranges (vision range at the 4-cell minimum, time to spot 0.95 s of a 1.0 s maximum), so more reinforcement easing was mostly clipped.

Options tried (`node <scratch>/sweep.mjs`, same seeds as balance.mjs; 100 missions unless marked):

| Level 5 setting | Level 5 escape rate | Missions won with 3 lives |
|---|---|---|
| Before (reinforcements `LATE_EASE`, 2 decoys) | 16% (200 missions: 18%) | 10 / 100 |
| Reinforcements one more step, 3 decoys | 18% | 11 / 100 |
| + every guard: time to spot +1 | 20% | 10 / 100 |
| + every guard: time to spot +1, vision range −1 | 21% | 11 / 100 |
| + every guard: time to spot +2, range −2, angle −1, give-up −1 | 21% | 12 / 100 |
| **+ every guard: time to spot +3, range −2, angle −2, give-up −2, chase −1, patrol −1 (chosen)** | **25% (200 missions: 29%)** | 16 / 100 |
| same, patrol −2 | 200 missions: 37% (easier than level 4's 28%, rejected) | 38 / 200 |

### Item 2: make level 1 gentler

Change: level 1 eases every guard: time to spot +1 step (0.65 s → 0.80 s), vision range −1 step (6 → 5 cells). Applied in `World.paramsFor` only; never saved, so the learner keeps tuning the team values.

First-timer (S1, browser, 3 runs each; level 1 settings for every guard):

| Level 1 setting | Runs (all on level 1) |
|---|---|
| None (baseline) | caught 15.3 s, 9.4 s, 12.1 s |
| **Time to spot +1, range −1 (chosen)** | caught 15.6 s, 11.7 s, 11.2 s |
| Time to spot +2, range −1, patrol −1 | caught 11.1 s, 10.9 s, 10.9 s |
| Time to spot +2, range −2, angle −1, patrol −1 | caught 12.9 s, 13.8 s, 10.8 s |

**Not met: the first-timer still never escapes level 1 (12 of 12 runs caught).** Logging each run's last events shows why: every catch is by guard B in the middle corridor around (9–10, 3–4), on B's normal patrol route, once without B ever spotting the player. The scripted first-timer never steers away from guards; it wanders toward the exit and walks into B. Guard settings cannot fix that without making level 1 trivial. Possible next steps need a decision: change guard B's level 1 route, or accept the result. The level 1 setting stays mild because real players can see the cones and avoid them.

The bot cannot measure item 2 either: it already escapes level 1 about 92% of the time, with or without the easing (87–92% across settings, which is noise).

### Result of items 1–2 together (200 missions)

| Level | Before items 1–2 | After |
|---|---|---|
| 1 | 92% | 92% |
| 2 | 68% | 68% |
| 3 | 44% | 42% |
| 4 | 28% | 27% |
| 5 | 18% | **27%** |
| Missions won with 3 lives | 17 / 200 | **36 / 200** |

Level 5 reaches the target (about 25% or more). Levels 3 and 4 are 1–2 points lower, within the run-to-run noise; the level 1 easing seems to cost level 3 about 2 points (without it: level 3 44%, level 5 29%), probably because more level 1 escapes make the learner tighten the guards sooner. With 100 missions: level 1 92%, level 2 69%, level 3 39%, level 4 26%, level 5 22%; won 15 / 100.

Tests: 77 / 77. New: "level 1 eases every guard; level 2 does not", "easing is never saved", "level 5 eases every guard, and its reinforcements more than level 4"; the existing easing test now also checks every guard and that no value ever gets harder.

## Item 4: ease off after quick or repeated catches

Change: in `validateProposal` (`js/learner.js`), if the fairness lock is on and no team value got easier, the game eases one step itself: time to spot +1 step; if that is at its limit, vision range −1 step, then vision angle, chase give-up time, chase speed, patrol speed, hearing range. It applies to the LLM and the local learner. The step is stored on the adaptation record (`eased`) and shown on the run card ("the guards were made easier (eased automatically: time to spot 0.65 → 0.8 s)") and in /admin.

LLM learner (`Qwen/Qwen3.5-9B:cheapest`, `node scripts/balance.mjs 20 --llm`; before = commit `844150b`):

| | Before | After |
|---|---|---|
| LLM replies | 155 (0 failed) | 183 (0 failed) |
| Fairness lock on | 63 | 95 |
| ...where no team value got easier | **58 (92%)** | **0** |
| ...eased automatically | 0 | 78 |
| Reply time, median / slowest | 1.7 s / 6.0 s | 1.6 s / 7.9 s |

The LLM almost never eases off by itself under the lock (in Assignment 6: 7 of 19 cases held every value; here 58 of 63). Escape rates in these 20-mission samples are too noisy to compare (before: level 5 55% of 33 runs; after: 39% of 36 runs).

Local learner (bot, 100 missions, 959 adaptations each; scratch script reading each mission's adaptation records):

| | Before (`844150b`) | After |
|---|---|---|
| Fairness lock on | 530 | 522 |
| ...where no team value got easier | **98 (18%)** | **0** |
| ...eased automatically | 0 | 108 |
| Escape rate, all levels / level 5 | 41% / 22% | 42% / 22% |

Balance after item 4 (`node scripts/balance.mjs 200`): level 1 92%, level 2 68%, level 3 42%, level 4 29%, level 5 27%; missions won with 3 lives 38 / 200 (after items 1–2: 36 / 200).

`scripts/balance.mjs --llm` now also prints how often the lock fired with no team value eased, and how often the game eased automatically.

Tests: 82 / 82. New: "under the lock, guards always get at least one step easier" (empty reply, null reply, a reply that holds every value, a reply that only asks for harder values), "if time to spot is at its limit, vision range eases instead", "no extra step when the learner already eased, or every value is at its easiest", "the local learner eases off too", "without the lock nothing is eased automatically". The existing fuzz test ("random LLM replies never break the rules") still passes.

## Item 5: shorten the wait between runs

Change (`js/llm.js`, `js/learner.js`): the game waits at most `GAME_TIMEOUT_MS` = 12 s for the AI model (was 45 s); a slower or failed reply is dropped and the local learner adapts the guards. Scripts that measure the model itself still allow 45 s (`SCRIPT_TIMEOUT_MS`). Replies may use at most 400 tokens (`MAX_TOKENS`, was 800). The fallback text on the run card now reads "The AI model did not answer within 12 s, so the local learner adapted the guards this time." The model is unchanged (`Qwen/Qwen3.5-9B:cheapest`).

Reply length (10 real game prompts from bot runs at levels 1–5, 4 with the fairness lock; scratch script):

| Token limit | Parsed | Reply tokens, median / max | Cut off by the limit | Time, median / max |
|---|---|---|---|---|
| 800 (before) | 10 / 10 | 259 / 312 | 0 | 1.4 s / 2.9 s |
| 400 (after) | 10 / 10 | 248 / 324 | 0 | 1.2 s / 2.7 s |

Wait on the run card:

| Measurement | Before | After |
|---|---|---|
| Assignment 6 (Nov 24, 45 s limit, first-timer in the browser) | up to 26 s | |
| `node scripts/balance.mjs 20 --llm` (45 s limit, before item 4) | median 1.7 s, slowest 6.0 s | |
| `node scripts/balance.mjs 20 --llm --game` (as in the game: 12 s limit, local fallback) | | median 1.5 s, slowest 6.1 s; 0 of 150 waits over 12 s; local learner stepped in once (a reply that was not valid JSON) |
| Browser, model never answers (request held open, fake token; `item5-card-*.png`) | | card says "Sending run memory to the LLM…", gives up after **12.0 s**, shows the fallback text above |

The model was much faster on Dec 11 than on Nov 24 (median 1.5 s vs 6.9 s), so most of the improvement since Assignment 6 comes from the provider; the 12 s limit is what guarantees the wait from now on.

Tests: 85 / 85. New: "the game waits at most 12 s, then the local learner adapts the guards" (fake network that never answers) and "requests ask for at most 400 tokens and use the game limit by default" (also checks the text for other failures).

`scripts/balance.mjs --llm --game` is new: one call per run with the game's limit and fallback, and it prints the wait on the run card.

## Item 8: final polish pass

Method: `scripts/a7-screens.mjs` opens every screen (menu, briefing, play HUD, pause, run result, mission end, developer view, /admin) at 1366×768, 1920×1080, a phone upright (390×844) and a phone sideways (844×390): 32 screens. It checks for elements outside the window, text wider than its box, overlapping HUD parts and sideways scrolling, and saves a screenshot. It also renders every sound cue offline and measures its peak and loudness. Reports: `a7-shots/before-report.json`, `a7-shots/after-report.json`.

Found and fixed:

| Found | Fix | Screenshots |
|---|---|---|
| Phone held sideways: the run result card and the briefing opened scrolled to the bottom, so the title ("CAUGHT", "Reach the exit unseen") was cut off. Focusing the main button scrolled the card. | Buttons are focused without scrolling; result cards reset to the top when shown. Enter still works. | `before/after-phone-landscape-run-result.png`, `before/after-phone-landscape-briefing.png` |
| Sound levels spread over 27 dB: alert, heartbeat and the end-of-run stingers peaked at −17.5 to −19.6 dBFS, while the decoy throw (−44.1) and footsteps (−43.5) were barely audible. | Gains evened out in `js/audio.js` (table below). | |

Sound cues, peak dBFS before → after (full volume; offline render):

| Cue | Before | After | | Cue | Before | After |
|---|---|---|---|---|---|---|
| alert | −17.5 | −21.5 | | throw | −44.1 | −29.9 |
| heartbeat | −18.8 | −23.9 | | step | −43.5 | −38.2 |
| mission-won | −19.3 | −22.0 | | suspicion | −32.5 | −27.2 |
| mission-lost | −19.4 | −22.1 | | investigate | −36.8 | −30.3 |
| escaped | −19.6 | −22.0 | | calm | −40.8 | −36.2 |
| locked, restart, ring, open, caught, guard-step | −21.9 to −28.7 | unchanged | | click | −38.6 | −36.0 |

Event cues now peak between −21.5 and −30 dBFS and quiet cues (footsteps, calm, click) between −36 and −38; the spread is 17 dB instead of 27 dB.

Checked and left as they are (by design):
- Phone upright, developer view: the panel sits below the game and the page scrolls to it (flagged as "outside the window").
- Phone sideways: the Dev view button is hidden to keep the top bar on one row (since 0.6.0), so the developer view cannot be opened there. It is a developer tool.
- The other 30 screens: no overlaps, cut-off text or sideways scrolling at any size.

## Item 6: warn before a reload costs a life

Change: a `beforeunload` handler in `js/main.js` asks the browser's standard "Leave this page?" prompt only while a run that would cost a life is open (`leavingCostsLife` in `js/game.js`: playing or paused, a mission in progress, the run not yet scored). The rule itself is unchanged.

Browser check (Playwright driving real Chromium 153 and Firefox 159 with real clicks and key presses; a person should still try it once):

| Screen | Chromium | Firefox |
|---|---|---|
| Menu | no prompt, reloads | no prompt, reloads |
| During a run | **prompt**, page stays | **prompt**, page stays |
| Paused | **prompt**, page stays | **prompt**, page stays |
| Run result | no prompt, reloads | no prompt, reloads |
| Mission end | no prompt, reloads | no prompt, reloads |

No page errors in either browser. Tests: 83 / 83 (new: "reload warning: only while a run of a mission in progress is open"); the existing reload tests still pass.

Tooling fix before the baseline: `scripts/playtest.mjs` still used the old fixed storage keys after `STORAGE_PREFIX` was added in `9a3748f`; it now uses the game's prefix.
