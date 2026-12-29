# REVOLUSYON — Phase 2 Visual Roadmap (final 3D assets)

**Not implemented.** This prepares the technical foundation and the plan; production animation waits for the final models. Companion: `docs/3D_ASSET_REQUIREMENTS.md`, `docs/GDD_IMPLEMENTATION_MATRIX.md` (per-fighter selection animation checklists and the 16+8 Super presentation table).

## 1. What Phase 1 already provides
Event-driven combat feedback (`src/battle/feedback`), a data-driven stage registry with a moving preview camera (`src/engine/scenes/stages`), the radial menu with an icon registry, a layered audio/music system, per-fighter `Look` tables (`looks.ts`: clip names, hit fraction, locked-part greying, victory/intro clips), the winner poster, auras and props. Phase 2 plugs final assets into these seams; it does not need new engines.

## 2. Architecture to prepare (small, can start before the models)
| seam | today | Phase 2 target |
|---|---|---|
| Character definition | `LOOKS[id]` + `KITS[id]` + `cast.ts` colours | one `FighterAsset` record per fighter: model url, clip map, sockets, events, audio/VFX ids, selection animation set, camera framing hints; loaded lazily |
| Animation events | constant `hit` fraction per clip | read `EV_*` markers from the GLB; emit `windup/contact/release/land/footstep` feedback events on the exact frame |
| Attachments | bone-name regex + `look.reach` | `socket_*` nodes; props parent to sockets |
| Character select | fighters idle with one clip, hover = glow | `SelectDirector`: hover reaction, confirm showcase, camera reframes, interruptible; data in the `FighterAsset` (see §3) |
| Super presentation | shared `superIntro` with per-style staging | `SuperSequence` data per move: anticipation, expression, prop, framing, illustrated impact, environment reaction, recovery; plays only on confirmed hit/outcome |
| Camera | per-move `shot()` calls inside `show.ts` | named shot library per fighter/move with the three required guards (no obstruction of the attack, planning orientation stable, clipping-safe) |
| Impact frames | one black/cream/red frame (power > .85, ≥ 1.1 s apart) | painterly variants (ink silhouette, brush streaks, localised colour separation, selective desaturation) reserved for finishers/Supers; independent reduced-flash already exists |

## 3. Character selection (neighbourhood scene kept)
Configurable state machine per fighter: `ambient` (idle + 1–2 variations on a random timer) → `hover` (acknowledge: posture change, signature equipment visible, camera nudge, neighbours react) → `anticipate` → `confirm` (unique 1.5–2.5 s showcase, camera follows the signature movement, name appears with custom motion typography, `confirm.<fighter>` stinger + `ui.fighter_pick`) → `settle` (pose) and `cancel/return`. Rules: navigation stays instantly responsive; hover is interruptible; the showcase is skippable (any input). Required clips per fighter: ambient idle, 2 secondary idles, hover reaction, select anticipation, confirm showcase, signature prop interaction, camera-facing pose, return-to-idle, victory, defeat. Original choreography per fighter (from the design notes): Suga-Roll checks his phone, celebrates a lucky result, catches a spinning coin · Boy Bakal rests the pipe on his shoulder, drinks, strikes the ground · Marites whispers to a neighbour, notices the camera, snaps her fan open · Lola revs, honks, drifts · Promptita scrolls, a generated creature breaks through the screen · Tomas sips, stands, grabs his chair · Hoardencia checks her bag, catches a spinning cake before someone else does · Mayor counts cash, shuts the briefcase, stamps APPROVED at the camera.

## 4. Signature Supers (24 total: 16 documented + 8 "bonus")
Classification and per-Super plans are in `docs/GDD_IMPLEMENTATION_MATRIX.md`. Principles: not sixteen identical zooms; design around anticipation → expression → prop → framing → illustrated impact → environment reaction → recovery; separate **damaging** (hit-specific cinematic only when the resolved beat is a confirmed hit), **transformation** (Mecha Lola, Overtime), **summoning** (Duplicate, Bodyguard), **utility/status** (New Ordinance, Smoke Break). Misses, blocks, dodges and interruptions get their own shorter staging; the rules' timing never changes.

## 5. Facial animation, lighting, materials
Eyes/brows/mouth blendshapes or a small facial bone set driven from the same events (hit, block, win, lose, taunt/Hustle); expression keys in the clip event markers. Fighter rim/key light rig per stage palette; stylised hair/cloth secondary motion; improved Ink shell width control; keep post-process painterly pass at the current cost. Re-baseline performance after the first final model (budgets in `3D_ASSET_REQUIREMENTS.md`).

## 6. Replay and presentation
Replay currently uses five preset camera swings at 1.1× speed. Phase 2: per-beat framing from the shot library, cuts on contact frames, automatic skip of long idles (already no planning pauses), slow-motion on finishing blows, optional HUD-free mode.

## 7. Order of work (when assets arrive)
1. Swap one fighter end to end (Tomas): validate clips, hit fractions, sockets, props, materials, both colourways, budget. 2. Event markers + sockets support (feedback layer reads them). 3. Selection director + showcase for that fighter. 4. Super sequences for his two Supers + bonus. 5. Repeat per fighter. 6. Facial + lighting pass. 7. Replay camera pass. 8. Re-balance audio timing to marked contact frames; final audio replacement pass.

## 8. Waiting on assets
Final models/rigs/textures for all eight fighters (Mayor Bulsa's own model; Promptita, Tomas, Hoardencia final), their clip sets incl. selection/intro/victory/defeat, event markers and sockets, facial rigs, stage reaction nodes in the arena GLBs, and final recorded/composed audio to replace the synthesised drafts.
