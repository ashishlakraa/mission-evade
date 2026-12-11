# Assignment 7 measurements

Before/after numbers for the v1.0 polish (branch `a7-polish`). All bot and scenario players are programs written by the team, not people.

Setup: Windows 11, Node 20.20, Chromium 153 (Playwright), AMD Radeon 780M. Game served by `node scripts/serve.mjs 8123`.
Scenario runs: `node scripts/playtest.mjs S1 S2` (S1 = first-timer who follows only on-screen text, S2 = rusher who always takes the shortest path).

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
