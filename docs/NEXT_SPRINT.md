# Next sprint: outstanding items after the stabilization release

Collected from the agents' reports. Nothing here blocks the browser beta; verify before assuming any item is still open.

## Performance and memory
- First act-phase worst frame was still about 263 ms in 2 of 2 runs after the stabilization fixes (the first-plan hitch went from about 220 ms to about 42 ms). The earlier 2.4 s act stall did not reproduce.
- The 10-cycle memory harness flaked at cycle 10 and only drives Versus-bot. 9 clean cycles showed a flat heap and stable texture counts; the other mode and a screenshot after many rematches are untested.
- Intel integrated graphics, Firefox and Medium/High tiers were never measured. Frame numbers are display-cadence (144 Hz) on one RTX 4060 laptop.
- Particle pooling and material reuse in `src/battle/show` were never audited; background animation throttling was not done.
- The select-tier fighter data is not released mid-session (the barbecue scene lives for the whole session).
- Select-tier meshes (about 50% triangles) were never eyeballed in the game.

## Character select and animation
- Not done: seated-to-standing blend, new per-fighter confirm flourishes, weapon showcase on hover and confirm, Suntukan final-blow hitstop, and a dedicated winner camera move (only the existing push-in exists).
- Skill-hover demos were run for Suga-Roll, Boy Bakal and Lola only; Marites, Hoardencia, Promptita, Mayor and Tomas were not browser-checked.
- Boy Bakal's victory smoke and pipe glow are faint; Tomas's bottle splash is not clearly visible; Lola's framing was checked at 16:9 only.
- Idle variety per fighter was added in code but never watched side by side.

## UI and HUD
- Not done: moving Suntukan combat feedback and HUD secondary info to the left, collapsing control hints other than the Tune panel.
- Results screens were read at 1366x768 (Hintayan) only; Suntukan results and the perfect-win ribbon were not re-read after the last changes.
- Browser zoom checks (90/110/125%) were not completed; 1536x864, 1600x900 and 1920x876 were covered by DOM collision checks only, not read screenshots.
- Gamepad rebinding is not built; Escape is the default pause key, bound through the bindings store.

## Gameplay
- Hit timing comes from the sim's frame data. The GLBs carry no authored animation events; contact frames are measured by a heuristic (`tools/suntukan-contact.mjs`) and should be replaced by authored markers when the Unity export provides them.
- Walk acceleration is a 4-frame ramp; the input buffer is still 9 frames (changing it risks rebalancing combos and the bot).
- Practice mode's no-KO rule is covered by sim-level tests and was fine in a real run once; recheck in the final QA report.

## Tooling
- The shared heat lock (a directory in the temp folder) was removed by other agents more than once; use a lock with an owner file.
- `next build` with Turbopack fails inside agent worktrees when `node_modules` is a junction; use a real install or `--webpack`.
- Playwright's locator click did not land on the 3D sign buttons while the menu was loading; wait for `__perf.engine.loading === false` or use `page.mouse` at element centres.
- No KTX2: no `toktx`/`basisu` available; the lightweight tiers use resized WebP textures.

## Final QA findings (production build 58bdff0, partial pass)
- **Unexplained renderer crashes:** the browser reported "Page crashed" twice during sustained Hintayan play (around turn 3 of a bot match, and once in couch PvP) in headless GPU Chrome while the machine was under heavy load. A third run with heap logging did not crash (heap 191–207 MB flat through 560 ticks). Reproduce on a quiet machine before the next release; it may be GPU/heat or a real bug.
- Hintayan was never played from full health to KO in this QA pass (the QA script's strategy does not close out a match). Earlier Hintayan KO, rematch, change-fighter and menu flows passed using a 1-HP foe. Suntukan vs bot passed the full flow from full health, including a second KO and Change Fighter. Suntukan couch PvP reached KO1 only.
- Practice mode flow was not re-run in this pass. TRAINING sign clickability was not confirmed by a script (the script's check is wrong); click it by hand once.
- In bot mode the Hintayan skill bar shows "Num 3"-style key hints for the bot's moves, which is misleading.
- `tools/qa/layout.mjs` reports false positives: it flags the full-screen `.nav-ov` container as overlapping every control; narrow the selector to the tracker's inner element.
- Not run: before/after benchmark against 93a50c7 (baseline build is still at `%TEMP%/ab-old`), layout matrix and zoom checks, presets, victory sweeps for all eight fighters.
