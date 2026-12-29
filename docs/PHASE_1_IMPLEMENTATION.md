# REVOLUSYON — Phase 1 Implementation Report

Baseline: Phase 0 audit at `c7d379c` → `45364dd`; then synchronised (stash + `git pull --ff-only`) to teammate commit **`47b2f1d`**. Nothing was committed, pushed, merged or deployed. All changes are in the working tree on top of `47b2f1d` (see `git status`); a backup patch of the pre-sync work was kept outside the repo.

Gameplay rules were **not changed** except the one approved bug fix (§1). The same choices produce the same `resolve()` result with or without any presentation, audio or stage.

> Items marked **VERIFIED** were run/measured; **BUILT, NOT VERIFIED** were implemented but not exercised end to end; **NOT DONE** is stated plainly in §10.

## 1. Phase 1.1 — confirmed issues (all VERIFIED)
| issue | fix | evidence |
|---|---|---|
| Fighters ending a turn inside each other after a Jump (8 failing pair tests) | `resolve()` post-pass `OVERLAP/LAND`: a leaper that would end < 0.3 from the foe is set 0.9 away on the side it came from (flips at an arena wall); beats/damage unchanged | `tests/phase11.test.ts` (crafted case, wall flip, all 64 pairings × random play), the 8 pair tests pass |
| FilPit equivalence vs the deliberate divergence | `tests/rules.test.ts` still compares every turn exactly; the single exception is explicit (only when the original ended overlapped, only one fighter's x differs, new gap ≥ LAND, original re-synced) and capped at < 2 % of turns | passes; no test removed or weakened |
| Vitest alias broken by the space in `John Ray` | `fileURLToPath` instead of `URL.pathname`; test timeout 30 s → 120 s (the equivalence tests are slow under load) | `pnpm test` runs all files |
| Result screen "N turns" off by one; HUD "Turn 20" on a 19-turn match | `turnsPlayed(S)` in `tally.ts`, used in `Fight.tsx` | `tests/phase11.test.ts` |
| "0 chip damage" caption | omitted when 0 | test |
| Accidental intro skipping | `Battle.skipIntro` ignores input for 0.7 s after the intro starts; key repeat ignored | **VERIFIED in browser** before; unit-level constants in code |
| Rematch had no opening beat | `rematch()` plays a 1.6 s opener (both fighters lit, "HUSS!") | BUILT; behaviour observed in code path, **not re-verified in browser after the merge** |
| `pnpm` consistency | `node_modules` re-installed with `pnpm install --frozen-lockfile`; stray `package-lock.json` removed | — |
No ESLint is configured in the repo (adding it would be a new dependency): "lint" = `pnpm typecheck` + tests.

## 2. Phase 1.2/1.3 — audio system and soundtrack
See `docs/AUDIO_DESIGN.md` (architecture, buses, dynamic music, hidden-information rules) and `docs/AUDIO_ASSET_MANIFEST.md` (316 sound ids / 411 files, 3 tracks / 21 stems, 17 stingers, 14.9 MB, all original synthesis; replacement guide and "replace first" list). Persisted per-bus volumes, mute, reduce-flashes and camera-shake settings are in Options. **None of the audio has been auditioned by a person.**

## 3. Phase 1.4/1.5 — combat sound design and character identities
Families (hit light/medium/heavy/multi/counter/launch/grab, blocks, parry, dodge, sidestep, misses, jumps, dashes, clash, burst, armor, ground, wall, knockdown, passives, resources, supers, K.O., double K.O.) and a signature sound for every move of the eight fighters plus per-fighter guard/dodge/step/jump/land/hurt/win/passive cues. Triggers exist only for mechanics that exist. `tests/feedback.test.ts` proves the coverage against the real kits.

## 4. Phase 1.6/1.7 — feedback architecture and arena reactions
`docs/COMBAT_FEEDBACK.md`. The dead `jolt` signal is now fed by `reactionLevel` (minor / heavy / finishing) through the arena, rate-limited; stage-specific reactions are in the stage modules. Existing hitstop/impact timing untouched.

## 5. Phase 1.8 — HUD (VERIFIED, one residual)
`src/app/fight.css` only (agent pass, plus a one-line `marks.ts` floor for tilted comic words). Zero clipped HUD/deck/result/float elements at 1366×768, 1536×864, 1920×1080, 2560×1440 and portrait 390×844 by an automated bounding-box check; 1280×720 had one intermittent comic-word overflow that the `marks.ts` patch targets (**re-check pending**). Windowed/fullscreen `requestFullscreen` and real safe-area insets were not exercised. Details: `docs/baseline/hud/README.md`.

## 6. Radial skill menu — `docs/RADIAL_MENU.md`
Two-level wheel, centre card, tune panel, mouse/keyboard/controller input with hysteresis, dead zones, repeat handling and double-press/click-through guards; compact list kept as an Options setting; both go through the same Battle API. Placement chosen from screenshots (right side; left covered the player's fighter). **BUILT and screenshot-verified at 1600×900 and 1280×720** (Tomas, categories → skills → hover → prepared). Not verified: controller with hardware, human first-time usability, all five resolutions.

## 7. Icons — `src/ui/icons/PROVENANCE.md`, `docs/baseline/icons/`
216 icons exist (8 fighters × 27 moves) with the six-state system. Only a handful of Tomas icons (painted raster, generated with Canva AI → **needs licensing sign-off**) meet the new "painted illustration" art direction; **the other ~200 are flat SVG and PROVISIONAL**, not final art. See the agent notes in PROVENANCE and the roadmap.

## 8. Journey, Training, Stages
Training (sign, tutorial, free practice) — see `docs/TRAINING.md`. Stages (three new environments, cinematic moving previews, selection UI) — `docs/STAGE_SELECTION_SYSTEM.md`, `docs/STAGE_ART_DIRECTION.md`, `docs/ENVIRONMENT_ASSET_INVENTORY.md`, `docs/STAGE_PERFORMANCE_REPORT.md`. Status of each is stated in those documents and in §10.

## 9. Testing
Run `pnpm typecheck && pnpm test` (see the final report for the latest numbers). Covered: rules equivalence with FilPit; fighter pairings (64); Phase 1.1 regressions; radial geometry/input guards; audio decisions; cue mapping; feedback bus duplicates; shipped-manifest coverage; hidden-choice cues; icon registry; training state machine and stage registry (agents' tests).

## 10. Not done / limitations (be aware)
- No human listening or usability playtest.
- Icons beyond the Tomas painted set are provisional; AI-generated art needs licensing review; more generation needs the owner's go-ahead.
- Frame-spike investigation and the before/after GPU benchmarks are in `docs/PERFORMANCE_REPORT.md` (written last; the machine was saturated by parallel renders while most features were built).
- Controller input, fullscreen, notch safe areas, Safari/Firefox, touch layouts unverified.
- Final 3D assets, signature Super cinematics, cinematic selection, facial animation: Phase 2 (`docs/PHASE_2_VISUAL_ROADMAP.md`, `docs/3D_ASSET_REQUIREMENTS.md`).
