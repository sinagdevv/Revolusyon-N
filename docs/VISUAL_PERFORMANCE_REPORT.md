# Visual Performance Report

Hardware: Windows 11, **NVIDIA GeForce RTX 4060 Laptop GPU** (confirmed from the WebGL renderer string `ANGLE (NVIDIA … RTX 4060 … D3D11)`), Chrome with `--force_high_performance_gpu`. Production build (`next start`), 1920×1080. **Intel integrated GPU was not measured** in this pass; no numbers are claimed for it.

## Frame times, RTX 4060, after this pass
| Phase | mean ms | fps | p95 | p99 | max | frames >25 ms |
|---|---|---|---|---|---|---|
| Menu street | 7.0 | 142 | 7.2 | 7.5 | 34 | 1 |
| Mode signs | 7.2 | 140 | 7.3 | 13.9 | 21 | 0 |
| Fighter select (barangay) | 10.7 | 94 | 27.6 | 34.7 | 42 | 27 |
| Stage select (live preview) | 7.0 | 142 | 7.2 | 13.8 | 14 | 0 |
| 14 rapid stage switches | 7.1 | 140 | 7.2 | 13.9 | 14 | 0 |
| Fight intro | 7.5 | 133 | 13.8 | 14.3 | 21 | 0 |
| Plan phase | 7.3 | 137 | 7.4 | 14.0 | 21 | 0 |
| Act phase (8 turns pooled) | 10.9 | 92 | 20.8 | **90** | **292** | 10 |

JS heap ~222 MB. The 7 ms floor is the display refresh cap, not the renderer limit.

## The act-phase spikes (investigated)
Before: worst frames 424–708 ms in plan/act. Main-thread long-task capture lined up with **audio decoding** (`decodeAudioData` taking 1.2–1.4 s per stem at fight start, and a cluster of 150–290 ms decodes). Two changes, both presentation-only:
- the AudioContext is created at 48 kHz (the shipped files are 48 kHz), removing resampling during decode;
- the next music track's stems preload one at a time, 25 s into a fight, instead of all at once.

After: no long task over 200 ms during a fight, worst frame 292 ms (was 424–708 ms). **Spikes are reduced, not gone**: p99 in the act phase is still 90 ms. Likely remaining causes (not yet proven): first-use shader compilation of effects and first-use sound decode. Next step: pre-warm the effect materials during the intro.

## Visual changes measured
The shared material gained wall grime and cool shadow tint (a few ALU ops per fragment, no new textures or passes). Frame times above were taken with it in; no regression in menu, stage select or plan phase.

## Not yet measured
Intel iGPU; low/medium quality tiers; before/after of every effect; draw calls per stage (lookdev shows 264 calls / 1.38 M triangles for eight fighters at once).

---

## Update: cold-start stalls investigated (phase 1.9)
Hardware: RTX 4060 Laptop GPU (ANGLE D3D11), 1920×1080. Baseline numbers for all six stages are in `evidence/phase-1.9/before/metrics.json` (taken on the **dev server**, because `window.fight` exists only in dev builds; dev inflates cold costs, so production numbers are reported separately below).

**Finding 1: it is a first-use cost, not steady-state.** In every stage the first (cold) act phase had worst frames of 400–1020 ms and 2–6 frames over 50 ms, against 28–236 ms warm.

**Finding 2: not shader compile, texture upload or geometry creation.** Per-frame sampling showed shader programs (96), textures (621) and geometries (263) unchanged through the stalls. The existing `Engine.warm`/`Battle.warm` already pre-draws everything.

**Finding 3: not audio, post effects, shadows or resolution.** Muting, `screenFx` off, shadows off and `quality: low` each left the stall unchanged (3–4 frames over 100 ms, worst 243–396 ms).

**Finding 4 (verified, fixed): the adaptive-resolution governor caused resize stalls.** A CPU profile of the long frames in the production build (built with `--no-mangling`) put 264 of ~340 ms inside `Engine.frame → adapt → size → WebGLRenderer.setSize/setPixelRatio`. A few cold hitches were being read as "slow machine", so the engine dropped the render resolution (and later tried to climb back), and every resize reallocates the canvas and MSAA half-float targets (~250 ms each). Fix in `src/engine/engine.ts`: a single frame counts for at most 33 ms, 1.5 s of sustained slowness is required (was 0.7 s), and the first retry of a higher resolution waits 20 s (was 4 s). A genuinely slow GPU still downscales; it just cannot be triggered by a hitch. *Not verified on Intel integrated graphics.*

**Finding 5 (mitigated): the radial wheel's CSS transitions.** With the wheel opening, frames of 250–340 ms appeared on the first use while the main thread was idle (compositor/raster work competing with the WebGL canvas). Removing transitions or animations inside `.radial` cut long frames (≥80 ms) from 3–6 per first lock-in to 1; removing only the SVG filter, the blend layer, the segment transitions, `scale()` in the keyframes, or adding `will-change` each did **not** help, and the combinations that work are blunt, so the exact mechanism is not understood. Applied: `.radial * { transition: none !important }` (hover/focus on the wheel now snaps instead of fading over 80 ms).

**Production result** (`next start`, no dev hooks):
| | before | after |
|---|---|---|
| long frames (≥80 ms) around the first lock-in | 6 (84, 291, 243, 160, 97, 292) | 1 per run (4 runs: 271, 278, 465, 306 ms, plus one 90 ms) |
| act phase pooled over 8 turns: p99 / worst | 90 / 292 ms | **34.8 / 139 ms** |
| act phase p95 / mean fps | 20.8 / 92 | 27.6 / 94 |
| plan phase p99 | 14.0 ms | 7.4 ms |

**Still open:** one 270–465 ms hitch the first time the wheel opens in a session (during planning, never during action), and an act-phase worst frame of 139 ms. Neither reaches the "no recurring stalls over 100 ms" goal outright: the recurring ones are gone, the first-open one is not. P99 is at the 33 ms target; p95 is above the ~20 ms target in the act phase (27.6 ms) because act frames are legitimately heavier (shadows, effects); no throughput work has been done there yet.

**Audio note:** the 25 s delayed stem preload from the previous pass was *not* a measured cause of these stalls (muted runs were identical). It remains as is; the voice loader decodes one clip at a time with gaps and has not been exercised with real recordings.
