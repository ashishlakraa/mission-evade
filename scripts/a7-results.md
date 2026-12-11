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
| LLM sample | `node scripts/balance.mjs 20 --llm` | not run: no `HF_TOKEN` in the environment |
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

Tooling fix before the baseline: `scripts/playtest.mjs` still used the old fixed storage keys after `STORAGE_PREFIX` was added in `9a3748f`; it now uses the game's prefix.
