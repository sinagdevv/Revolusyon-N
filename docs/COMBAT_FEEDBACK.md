# REVOLUSYON — Combat Feedback Architecture

One stream of **confirmed combat events** now drives sound, music, the arena and (when needed) the HUD. The rules never see it: `resolve()` has already decided the whole turn before any event exists, and nothing a subscriber does can change an outcome.

```
resolve() ─▶ Turn ─▶ Show.play(turn)  ─ choreography (poses, tweens, particles, camera, hitstop: unchanged)
                          │  this.ev(kind, …)   (non-ghost only)
                          ▼
                    Calls.event ─▶ FeedbackBus (dedupe) ─┬▶ AudioFeedback  cuesFor(e) → sounds, duck, music state
                                                         ├▶ Battle.environment  reactionLevel(e) → arena.jolt(1|2|3)
                                                         └▶ tests / dev log (`fight.feedback.log`)
Battle.note(committed | bothCommitted | planStart) ─▶ same bus (public facts only)
Show.play end: changes(from, to) ─▶ passive | effect | heal | critical events (derived from the resolved state)
```

## Files
| file | role |
|---|---|
| `src/battle/feedback/events.ts` | `FeedbackKind`, `FeedbackEvent`, `FeedbackBus` (listeners, per-beat duplicate suppression, log, `reset()` for replays/rematches) |
| `src/battle/feedback/cues.ts` | **pure** `cuesFor(event)` → sounds/ducking; **pure** `reactionLevel(event)` → 0 none / 1 minor / 2 heavy / 3 finishing |
| `src/battle/feedback/derive.ts` | **pure** `changes(from, to)` → passive gains/spends/max, new effects, heals, critical-health crossings |
| `src/battle/feedback/audio.ts` | the audio subscriber (cues, ducking, music state, stingers) |
| `src/battle/show/show.ts` | emits events from the existing choreography with `this.ev(...)`; `at()` captures the beat so events know what happened |
| `src/battle/battle.ts` | owns the bus; announces public facts; routes reaction levels to the arena |

## Events (as built)
`committed` · `bothCommitted` · `revealed` · `planStart` · `dash` · `jump` · `windup` · `swing` · `release` · `superStart` · `hit` · `block` · `parry` · `dodge` · `sidestep` · `jumpOver` · `miss` · `shield` · `clash` · `burst` · `armor` · `cancel` · `hustle` · `trapSet` · `trapTrigger` · `boost` · `generate` · `flourish` · `ground` · `wall` · `knockdown` · `passive` · `effect` · `heal` · `typing` · `glitch` · `critical` · `ko` · `doubleKo` · `finished`.

Each event carries: turn, beat index, actor `a` and other `b`, both fighter ids, the move that caused it and the one it met, `power` 0–1, `dmg`, `combo` count, world `point`, `counter`/`heavy`/`air` flags, passive `level`/`stack`, and `winner`. That is what audio, camera, particles, impact frames, arena and HUD need; today audio and the arena subscribe, the existing camera/hitstop/particle/impact-frame code deliberately stays where it is and where it already works (hitstop 50–155 ms, measured live in Phase 0).

**Duplicates.** One-per-beat kinds (`swing`, `release`, `windup`, `superStart`, `parry`, `dodge`, …) are dropped if the same beat announces them twice; repeated contacts (`hit`, `block`, `clash`, `ground`) are kept. Verified live over 8 turns × 2 fighters: 0 duplicates, and 0 events between *selecting* a skill and *locking* it.

## What is derived from state, not choreography
Passive stack gain/max/spend, new lasting effects, healing and the critical-health crossing come from `changes(S_before, S_after)`, so they cannot disagree with the rules, and they fire together just after the last beat.

## Arena reactions
`reactionLevel` → `arena.jolt(level)`:
- **1 minor:** a mid-power hit (≥ 0.3), a clash, parry, armor, a triggered trap, a medium ground impact. Rate-limited to one per 0.35 s.
- **2 heavy:** a hit ≥ 0.7 or by a heavy/Super, wall splat, burst, Super start, a hard ground impact.
- **3 finishing:** the K.O. / double K.O.
Light hits do nothing. What each stage does with the level (flicker, sway, dust, spectators, ripples, rattles) is implemented in the stage modules (`src/engine/scenes/stages/*`, see `docs/STAGE_SELECTION_SYSTEM.md`); it is visual and audible only and has no path into the rules.

## Adding a new feedback
1. Emit it where the choreography already knows the moment: `this.ev('kind', { a, b, power, … })` in `show.ts` (or `Battle.note(...)` for public non-beat facts).
2. Map it in `cuesFor` (and `reactionLevel` if the room should react).
3. Add the sound ids to the renderer + manifest, run `tools/audio/verify.py`, and extend `tests/feedback.test.ts`.

## Not done
No camera/HUD/particle *subscribers* yet (they still run inline in `show.ts`, as the brief asked to keep what works); impact-frame variants and per-event camera impulses are Phase-2 items. Training's coach and UI events (`b.coach`, `b.ui`) are separate, menu-level channels.
