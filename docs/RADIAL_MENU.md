# REVOLUSYON — Radial Skill Menu

The wheel is the default way to pick a skill during planning; a compact list (`Deck`) stays available in **Options → Skill menu**. Both call the same `Battle.choose / patch / lock`, so the two layouts produce identical actions and results (the choices, validation `why()`, locks and costs all live in the Battle and the rules).

## Interaction
Opens with the planning phase, closes (≈150 ms) when both are locked, reopens when planning resumes.

| | Level 1: categories | Level 2: skills |
|---|---|---|
| Layout | Attack (top), Special (upper right), Super (lower right), Movement (lower left), Defense (upper left) | the category's real skills, evenly spaced, in the kit's own order (positions never change, locked skills stay put); odd counts start at the top |
| Mouse | hover highlights (7° hysteresis), click opens | hover previews in the centre, click prepares, click the prepared skill again or **Lock in** commits; right-click / **Back** returns |
| Keyboard | WASD/arrows snap to the segment in that direction, **Q/E** step categories, **1–5** open directly, Enter/Space opens | WASD/arrows, **Q/E** switch to the neighbouring category, **1–9** prepare a skill, Enter/Space prepares, again on the prepared skill = lock in, **Esc** back / cancel, **H** details, **G** switch to "Their guess", **X** Hold, **Z** flip |
| Controller | stick (dead zone .38, direction snap), D-pad, A select/confirm, B back, LB/RB categories | same |

Nothing is ever committed by moving or releasing: locking needs Enter/Space on the **prepared** skill or the **Lock in** button, and a confirm within 240 ms of a selection is ignored (double-press protection). Clicks during the 90 ms of a level change are ignored (click-through protection). Held keys repeat at 110 ms. Movement/Control: *Hold* lives in the Movement wheel (the five categories are the whole menu); Instant Cancel is a toggle in the Tune panel when available, not a segment.

**Centre card** (text always inside the wheel; long text is clamped, **H** shows frame data): skill name (the fighter's own name, with the generic name under it), damage, range word (short/medium/long/full arena), lock turns or *No lock*, bars/HP cost, height (low/overhead/grab) and a one-line description; unavailable skills show the reason (locked N turns, needs N bars, low health…).

**Tune panel** (beside the wheel): Flip, Free Cancel, Whiff Cancel, Instant Cancel, Distance, Aim/Direction and the drift (DI) dial: the same options as the list.

**Prediction.** *Your move / Their guess* (G) switches the wheel to the opponent's kit for the ghost preview, exactly like the list's guess half. The guess is the player's own belief and is never read from the opponent's committed choice.

## Placement (decided from screenshots)
Lower **left** covered the player's own fighter at 1600×900 and 1280×720 (the camera always frames the picking fighter in the left foreground); lower **right** keeps both fighters, both health bars and the distance visible at 1280×720 and up. Default is right; `radialPlace` (`auto|left|center|right`) is a persisted setting. There is no full-screen dimming; the backing is a translucent dark disc with a faint painted-noise overlay.

## Hidden information
The wheel is only rendered for the picking seat (the cover screen precedes it in PvP). Pointer, highlight and selection live in that seat's UI; the feedback bus only learns that *someone locked in* (same sound/stinger whichever seat or skill); selecting emits no event or sound that depends on the skill's identity beyond the UI tick shared by every skill.

## Accessibility
Real roles (`listbox`/`option`, `aria-activedescendant`, `aria-label` including unavailable reason and counts), visible focus ring, ≥ 40 px targets for buttons, text ≥ 11–12 px at the smallest wheel (272 px), information never by colour alone (icons + labels + number badges + dashed outline and reason text for unavailable + lock turns badge), reduced motion (`data-still`) disables all wheel animation, list layout as an alternative.

## Animation targets (as built)
open 190 ms · level change 150 ms · hover 80–90 ms · select pulse 160 ms · close 150 ms; transform/opacity only; interruptible (CSS, no JS blocking); no overshoot.

## Performance
The wheel is DOM + one SVG of ≤ 9 paths; pointer geometry is computed from a cached rect (no layout reads per move); the highlight changes React state only when the segment changes. Measured numbers: see `docs/PERFORMANCE_REPORT.md`.

## Files
`src/ui/radial/{Radial.tsx, Tune.tsx, model.ts, catIcons.tsx, SkillGlyph.tsx, radial.css}`, `tests/radial.test.ts` (geometry, hysteresis, snapping, stick, number keys, input guards). Coach hooks for Training: `Battle.coach/ui` (`docs/TRAINING.md`). Skill artwork comes from `src/ui/icons` through `SkillGlyph`.

## Input counts (from the code as built, radial layout)
Select a basic attack: 2 (open Attack, pick the skill) + 1 to lock in = 3 with the mouse, or `1`,`2`,`Enter` = 3 keys; a Special is the same. Cancel a selection: 1 (Esc / Cancel). Confirm: 1. The list layout needs 2 (tab key + letter) + Space. Match start / fighter select / rematch counts: see `docs/PHASE_1_IMPLEMENTATION.md`.

## Not verified
No human playtest of first-time usability; controller input was written to the standard mapping but not tested with a physical pad; fullscreen and notch safe areas were not exercised.
