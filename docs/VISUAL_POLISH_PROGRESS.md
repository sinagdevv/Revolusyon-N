# Visual Polish Progress

Statuses: NOT STARTED · IN PROGRESS · IMPLEMENTED · VISUALLY VERIFIED · BLOCKED. Last updated at the checkpoint below.

| # | Subphase | Status | Notes |
|---|---|---|---|
| 1 | Preserve progress | VISUALLY VERIFIED | 256 tests pass (226 + 30 voice). |
| 2 | Real visual baseline (all six stages) | IMPLEMENTED | `evidence/phase-1.9/before/`: select, plan and act screenshots per stage, `metrics.json` (calls, triangles, materials, textures, lights, FPS, p95/p99/worst, >33/>50/>100 ms). Measured on the **dev server** (window hooks exist only in dev), RTX 4060. Close-up and combat-impact shots not yet captured. Weak-area notes per stage: NOT STARTED. |
| 3 | Performance spikes | IMPLEMENTED (partly verified) | Root causes isolated by measurement and fixed: the resolution governor's resize stalls, plus the radial wheel's transitions. Production: act-phase p99 90→34.8 ms, worst 292→139 ms. Not fixed: a 270–465 ms hitch the first time the wheel opens. See `VISUAL_PERFORMANCE_REPORT.md`. |
| 4 | Kanto geometry/texture pass | IN PROGRESS | Done and seen in screenshots (`evidence/phase-1.9/compare/kanto-*-before-after.png`): newly painted road texture (tonal blocks, wheel-path wear, repaired patches with seams, worn markings, drain, manhole, wall dirt), hanging sachet curtains on the stalls, beverage crates with bottles, monoblock chairs and tables, potted plants, calmer wet-floor glare (floor wetness 1→.35, shopfront glow 1.45→1.15) so fighters read cleanly. Implemented, **not yet seen on screen**: animated laundry line. Not done: building silhouettes, window recesses, roofs, corrugated sheets, wall hardware (drainpipes/AC/meters were tried and removed: the GLB wall depth is unknown and they floated), rebuilding the jeepney/tricycle boxes, authored (non-procedural) textures, weak-area notes for other stages. |
| 5 | Authored painterly textures | NOT STARTED | |
| 6 | Lighting presets into gameplay | IN PROGRESS | Per-arena rim colour from `look.ts` now drives a character-only rim in fights (additive shader term, no new lights; seen on Lola/Mayor in Kanto). Not done: key/fill from presets, contact shadows, other arenas not yet screenshot-checked. |
| 7 | Quality pass on other five stages | NOT STARTED | |
| 8 | Environment movement/physics | IN PROGRESS | Only Kanto's laundry sway so far (presentation-only, respects `still`). |
| 9 | Illustrated combat VFX | NOT STARTED | |
| 10 | UI art pass, five-resolution HUD validation | NOT STARTED | |
| 11 | Camera transitions | NOT STARTED | |
| 12 | Final review, showcase video | NOT STARTED | |
| 13 | Final testing, Intel iGPU | NOT STARTED | |
| C | **Character integration** (Vince's updated roster) | IMPLEMENTED (partly verified) | All eight GLBs rebuilt from `Revolusyon-U@da718bc` with bump + metal/shine maps; Mayor is his own model (stand-in removed). Lineup and a Lola vs Mayor fight checked; other pairings, production build and per-arena lighting with the new models still to check. |
| V | **Voice system** (added mid-phase) | IMPLEMENTED | Playback, registry (635 lines), director, subtitles, audition tool, docs, 30 tests; dry-run and plumbing verified. **0 recordings.** See `VOICE_QA_REPORT.md`. |

## Checkpoint
- **Completed:** items 1, V, and the baseline of item 2 (see above).
- **Partially implemented:** item 3 (one first-open wheel hitch remains).
- **Changed files (this stretch):** `src/voice/**`, `src/audio/engine.ts` (speak/loaded/setRoom, speech compressor, announcer bus), `src/state/settings.ts` (announcer + subtitle settings), `src/battle/battle.ts` (voice hooks), `src/ui/{Game,Options,Select}.tsx`, `src/ui/Subtitles.tsx`, `src/ui/subtitles.css`, `src/app/lab/voice/**`, `public/audio/voices/voices.manifest.json`, `tests/voice*.test.ts`, docs (`VOICE_*`, `FILIPINO_VOICE_SCRIPT`, `docs/voice/*`), `evidence/phase-1.9/**`.
- **Tests:** `pnpm typecheck` clean; `pnpm test`: 27 files passed, 1 skipped (the export generator), 256 tests passed.
- **Changed files (perf):** `src/engine/engine.ts` (governor), `src/ui/radial/radial.css` (transitions).
- **Next step:** Kanto geometry/texture/lighting pass with before/after screenshots; the remaining wheel first-open hitch can be revisited after.
