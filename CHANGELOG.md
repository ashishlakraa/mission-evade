# Changelog

## 1.0.0: Final release (Assignment 7)

Changes since 0.6.0. No new features: these are the Assignment 6 action items, one known issue, bug fixes and polish. Every number below was measured; commands, settings and the full tables are in `scripts/a7-results.md`. The bot and scenario players are programs, not people.

### Assignment 6 action items
1. **Level 5 is easier.** Level 5 eases its reinforcements one step further than level 4, gives 3 bonus decoys (was 2), and now also eases every guard on the level (`allGuardsEase` in `LEVEL_TUNING`). Bot escape rate on level 5: 18% → 27% (200 missions); missions won with 3 lives: 17 → 38 of 200.
2. **Level 1 is gentler.** Every guard on level 1 notices one step later (0.65 → 0.80 s) and sees one cell less (6 → 5). The scripted first-timer is still caught on level 1 in every run: it ignores the cones and walks into guard B's patrol, which guard settings cannot fix (see Known issues). The bot already escaped level 1 92% of the time, before and after.
3. **The first added guard stands further from the start.** Reinforcements are posted at least 8 cells from the start (was 5). The rusher's level 2 catches go from 1.9–2.9 s to 3.1 s each; all four reinforcements still fit on the map.
4. **The fairness lock always eases the guards off.** After a catch within 15 s, or 2 catches in a row, if no team value got easier the game eases one step itself (time to spot first, then vision range and the others). With the LLM learner, locked runs with nothing eased: 58 of 63 → 0 of 95 (20 bot missions each). With the local learner: 98 of 530 → 0 (100 missions). The run card says when this happens.
5. **Shorter wait between runs.** The game waits at most 12 s for the AI model (was 45 s), then lets the local learner adapt the guards, and the run card says so in plain words. Replies are capped at 400 tokens (real replies are 195–324). In 20 bot missions as in the game: median wait 1.5 s, slowest 6.1 s, none over 12 s (Assignment 6: up to 26 s).

### Known issue fixed
- **Reloading during a run asks first.** Reloading or closing the page during a run costs a life; the browser's "Leave this page?" prompt now appears first, only while such a run is open (checked in Chromium and Firefox).

### Polish and bug fixes
- On a phone held sideways, the run result card and the briefing opened scrolled to the bottom, hiding the title. Dialogs now open at the top.
- Sound levels evened out: cue peaks now span 17 dB instead of 27. The alert, chase heartbeat and end-of-run stingers are quieter; the decoy throw, suspicion and footsteps are louder.
- The scenario playtest script used the old storage keys after the per-release storage prefix was added.

### Tools and tests
- 11 new tests, 85 in total (`tests/polish.test.mjs`).
- `scripts/balance.mjs --llm --game` measures the LLM as the game uses it (time limit and fallback) and prints the wait; `--llm` also counts locked runs with nothing eased.
- `scripts/a7-screens.mjs` checks 32 screens (8 screens at 4 sizes) for overlaps and cut-off text and measures every sound cue.

### Performance
- 60 FPS on every level in Chrome with up to 6 guards (1% low 57 FPS), measured with the laptop on battery, where the display runs at 60 Hz and the browser caps frames to that. Without the cap a frame takes about 2 ms (roughly 470–510 FPS); the 0.6.0 code takes the same.

### Known issues
- Level 5 is still the hardest level (bot: 27% escapes; level 4: 29%).
- A first-time player who ignores the cones walks into guard B's patrol in the middle corridor on level 1. Changing that would need a different patrol route for guard B, which is a level design change.
- On a phone held sideways, the developer view cannot be opened (its button is hidden to keep the top bar on one row).
- `/admin` is hidden but has no login; the AI learner needs a Hugging Face token entered there.
- Fonts come from Google Fonts; offline, the page falls back to system fonts.

## 0.6.0: Feature complete (Assignment 6)

Changes since the beta (0.5.0, commit `6003bc4`). This is the feature freeze: from here on only polish, optimisation and bug fixes.

### Final feature integrations
- **Sound** (`js/audio.js`), synthesised with the Web Audio API, no audio files: footsteps for the player and for guards (louder and panned by where they are), suspicion, alert, a heartbeat during a chase, decoy throw and ring, exit lock and open, caught, escaped, mission won and lost, and button clicks. <kbd>M</kbd> or the Sound button mutes; volume is in Settings. Sound only presents the simulation: guards still hear only decoys and radio calls.
- **Models and textures.** Animated player and guard models (idle, walk, run), a sliding exit door, and matching floor, wall and door textures with normal maps. All are original and built by `scripts/build-assets.mjs`. Guard visors show the guard's state. If a file is missing, the game draws the old plain shape.
- **Giving up a run costs a life.** Restarting (R), leaving for the menu, or reloading the page during a run each cost one life. The first two ask first, and the default answer keeps the run. Giving up is not a catch: it is not saved to run memory and does not train the guards.
- **Onboarding.** A mission briefing opens before a player's first mission (goal, cones, exit lock, decoys, lives, controls for keyboard or touch), and "How to play" reopens it. One-line hints appear during the first run when they are useful.
- **Levels 3 to 5 eased** (`LEVEL_TUNING` in `js/config.js`). Reinforcements see less far and notice later from level 3, chase slower and give up sooner from level 4, and the player gets 1 extra decoy at level 4 and 2 at level 5. Chosen with a bot (`scripts/balance.mjs`, 100 missions): escape rate without → with easing is 31% → 48% at level 3, 18% → 25% at level 4 and 13% → 17% at level 5.
- **Runs offline from the folder.** three.js is in `vendor/` instead of a CDN; `start.bat` / `start.sh` start a local server.
- **Tests:** 20 new, 74 in total. `scripts/playtest.mjs` plays five scripted scenarios in a real browser.

### Bug fixes
- The beta's LLM stopped working: Hugging Face no longer offers Qwen2.5-7B-Instruct through any provider, so every update fell back to the local learner. The default is now `Qwen/Qwen3.5-9B:cheapest`, with reasoning output turned off and a 45 s time limit.
- Every run leaked the GPU memory of the previous run's guards (cones, paths, routes, watch points). They are now freed.
- The first decoy of a session froze the picture for about 0.1 s while its shaders were built. They are now built while loading.
- Browser shortcuts acted as game keys: Ctrl+R also restarted the run, Ctrl+S walked the player.
- On a phone held sideways, the touch pad ran off the screen and the top bar took two rows.
- A saved mission with no lives left but no result could be continued. It is now rejected.
- The stress test's "Back to 2" button said the wrong thing on levels with more guards.
- The page has a favicon (the console 404 is gone), and the "did not start" screen waits 30 s instead of 10 s.

### Cut from the plan
- **LLM proxy on AWS Lambda** (planned in Assignment 4). Removed in 0.5.0; the 0.5.0 notes did not say so. An admin enters a Hugging Face token at `/admin` instead, and everyone else uses the local learner.
- **Procedural maps** (announced in 0.5.0). One hand-built map.

### Known issues
- The hosted copy on S3 is offline (AWS returns 403 AllAccessDisabled). The build runs locally until the bucket is restored.
- Levels 4 and 5 are still hard for the bot. With the local learner it escapes 25% and 17% of runs (100 missions); with the LLM only, 23% and 9% (12 missions), and easing gave no gain at level 5. To be tuned with real players.
- After a fairness lock the LLM sometimes changes no guard value, so the player meets the same guards again.
- Closing or reloading the page in the middle of a run costs a life even if it was an accident or a crash.
- The LLM learner needs a Hugging Face token entered at `/admin`; an LLM update adds about 5 to 25 s between runs.
- `/admin` is hidden but has no login; it only changes the browser it is opened in.
- A decoy near the exit keeps it locked for about 6 to 9 seconds (intended).
- Fonts come from Google Fonts; offline, the page falls back to system fonts.

## 0.5.0: Beta (Assignment 5)

Changes since the alpha (0.4.0, commit `9ad8acb`).

### New features
- **Open-weight LLM learner:** Qwen2.5-7B-Instruct through Hugging Face, served by Featherless AI.
- **The learner tunes every guard on duty**, reinforcements included: guards that spotted or caught the player get their own values, and every guard can get a watch point.
- **Fairness lock:** no guard gets harder after a quick catch or two catches in a row.
- **Admin dashboard** at `/admin`, with `config/game.json` for every player.
- 14 new tests (54 in total).

### Bug fixes
- Reinforcement guards always walk a beat or look around as sentries (one could stand frozen).

### Removed
- The proxy learner and `lambda/`. Procedural map generation was dropped.

## 0.4.0-alpha: MVP 2.0 (Assignment 4)

Changes since the midterm build (0.3.0, commit `8a510a2`).

### New features
- **Full game loop.** Main menu → run → pause → run result → mission complete / mission failed, driven by a state machine (`js/game.js`) that refuses illegal moves.
- **Missions.** 5 security levels and 3 lives. Escaping clears a level, getting caught costs a life. The guards still learn after every run, so each level is tuned against how you played. A mission in progress survives a reload (**Continue mission**). A new mission resets the guards' memory.
- **Reinforcements.** Each security level above 1 adds one guard (up to 6 guards at level 5). New guards are posted from run memory: first where you were caught, then where you were spotted, then the cells you walk most. With no memory yet, they guard the shortest way out. A post is never near the start or in view of it, and never on top of another guard. Reinforcements also never stand in, walk through, or look into the exit approach (every tile within 5 steps of the exit), so they can never seal the way out. The base guards still patrol it. Guards are spread out: an extra guard's whole beat may share ground with at most one other guard, so no corridor gets crowded. Only if the map runs out of room is that limit loosened. Each reinforcement walks a short beat around its post (`js/reinforce.js`).
- **Exit lock.** The exit only works while every guard is on patrol. If any guard is suspicious, investigating or chasing, the exit turns red and stays locked until all of them are back on patrol.
- **Ringing decoy.** A decoy now rings for 6 seconds after it lands, once per second, instead of making a single noise. A guard that hears it walks over and keeps searching there until it stops, so the decoy can hold guards away while you get past. Guards that walk into hearing range while it rings are pulled in too.
- **Smaller map.** The facility went from 24×16 to 16×12 (96 floor cells instead of 228), with far fewer branching points (34 instead of 169). There are still two separate ways to the exit, but fewer side routes around the guards. The base guard routes were redrawn for it, and guards A and B never walk the same cells.
- **Main menu** with Start/Continue, New mission, How to play, and Settings (learning on/off, developer view).
- **Pause menu** (Esc/P or the Pause button): Resume, Restart run, Main menu. The game also pauses itself when the tab is hidden.
- **Mission end screen** with runs, escapes, times caught, times spotted, best escape time and level reached. Play again or go to the main menu.
- **HUD:** security level, lives, an objective line (which also says when the exit is locked), a detection meter (Hidden / Seen / Spotted!), and short messages about what the guards are doing (heard a decoy, spotted you, lost you, exit locked or open).
- **Developer view:** the behavior tree, learner, run memory, debug map and stress test panel is now hidden for players. Toggle it with ` or the Dev view button.
- **Hosted LLM learner hook:** `HOSTED_LEARNER_ENDPOINT` in `js/config.js` makes a deployed Lambda proxy the default learner, so visitors need no API key.
- Guards now log when they give up a chase and start searching.
- 15 new headless tests (40 total). They include a full mission played by a bot against the real simulation, the ringing decoy, the exit lock, where reinforcements are posted and how far apart they stay, and a check that the map has exactly two separate ways to the exit.

### Bug fixes
- Pressing **R** while the learner was still working started the next run with the old guard settings, and the learner's reply then wrote into a hidden card. Restart now only works during a run, and the run result's buttons stay disabled until learning finishes.
- Resetting memory while an LLM call was pending let the late reply change the freshly reset memory. Late replies are now dropped.
- One exception inside a frame stopped the game loop for good, freezing the page. The loop now survives, logs the error once and pauses the run.
- If the browser lost the WebGL context (GPU reset), the game kept drawing into a dead context. It now pauses until the context comes back.
- Space and the arrow keys were blocked from scrolling the page even outside play (for example on the stacked mobile layout). They are now captured only during a run.
- After an update, browsers could keep some old JavaScript modules cached and run a mix of old and new code (for example, new reinforcements but no exit lock). The local server (`npm start`) and the S3 deploy command now send `Cache-Control: no-cache`.
- Clicking a top-bar button left it focused, so the next Space both threw a decoy and pressed that button again.

### Known issues
- Restarting a run (R) costs no life, so a spotted player can restart to avoid a catch.
- The LLM proxy is not deployed yet. Until `HOSTED_LEARNER_ENDPOINT` is set, the hosted build uses the local learner unless a visitor enters their own key in the developer view.
- No sound in this build. It was removed for the alpha and is planned for a later week.
- A decoy puts guards into investigate mode, which locks the exit. Throwing one near the exit therefore keeps it locked for about 6–9 seconds. This is intended (use decoys to get past guards, then wait), but it may need tuning after playtests.
- At levels 4–5 (5–6 guards on a small map) the game may be too hard. Balancing is planned after playtests.
- Memory from the old map is not carried over: the new map has a new ID, so returning players start fresh.
- One map only. More maps are planned (see the production schedule).
- Tested in Chrome on desktop and with mobile emulation. Not yet tested in Safari or Firefox.
- The page has no favicon, so the browser console shows a harmless 404.
