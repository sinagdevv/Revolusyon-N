# Performance sprint (Agent 1)

Hardware: Windows 11, **NVIDIA GeForce RTX 4060 Laptop GPU** (ANGLE D3D11), Chrome 159, 1920x1080, production build (`pnpm build && pnpm start`). **Intel integrated GPU was not measured; no number below applies to it.** Other agents were building and running browsers on the same machine during the runs, so differences of a few percent, and any single worst-frame figure, are noise.

Raw numbers: `docs/perf/before.json`, `docs/perf/after.json` (default settings), `docs/perf/after-low.json` (Low preset, if the run finished; see "Unfinished"). Reproduce: `pnpm build && pnpm start -p 3100`, then `PW_DIR=<dir with playwright-core> node tools/perf/bench.mjs out.json`; `node tools/perf/summarize.mjs a.json b.json` prints the table.

## What the harness measures (and does not)
- Frame stats are **requestAnimationFrame intervals** on a 144 Hz display, so "fps" is display cadence (the engine itself draws at most ~72 Hz). They are valid for finding stalls (p95, worst frame, frames over 100 ms), not for the renderer's true throughput.
- `calls` / `tris` come from `renderer.info` through an opt-in `?perf` URL hook (`window.__perf.engine`), added in `src/engine/engine.ts`.
- Screens covered: intro film, main menu street, alley (mode signs), cafe (game signs), fighter select (the barangay with all eight fighters). **Fight phases (intro / plan / act) and the 10-restart memory run were NOT measured**: driving a whole match through the real UI was not reliable enough in the time available. Those rows are absent rather than guessed. The previous report (`VISUAL_PERFORMANCE_REPORT.md`) has act-phase numbers from a different method.

## Findings (before any change)
- Page weight: 53.8 MB transferred, 44.9 MB of it GLB (fighters 61 MB on disk, 8 files). All eight fighters, 2048 px textures, load in the background after the intro (about 20 s on this machine) because the fighter-select screen shows them all at once.
- Fighter GLBs: 5-11 MB each; textures are 12-16 per fighter, WebP, 3-7 MB per file, but **decoded they are about 160-210 MB of video memory per fighter** (estimate from `tools/perf/inspect-glb.mjs`: 2048x2048 RGBA with mips), about 1.4 GB for the roster. Meshes are 55-110 k triangles each. This, not file size, is the real cost, and KTX2/BasisU would cut it about 4x; it needs the `toktx` binary, which is not installed here, so it was not done.
- Intro film: first-second hitch of ~690 ms worst frame while scenes warm; heap about 68 MB at that point, about 260 MB once all scenes are loaded.
- Menu / alley / cafe: 139-142 fps cadence, p95 7.2-7.4 ms, no frame over 21 ms. Draw calls 19-70.
- Fighter select: 127 draw calls, 692 k triangles, 1% low about 36 fps, worst 62 ms.

## Changes
| Change | Where | Effect |
|---|---|---|
| Quality presets `resolvePreset()` and the `AutoQuality` governor (drops one rung at a time on sustained slowness, ignores hitches, cooldown, never climbs back so cannot oscillate; 7 unit tests) | `src/engine/perf/quality.ts`, `tests/quality.test.ts` | New. Engine reads `preset`, `fpsCap`, `post` from settings and treats each as optional, so nothing changes until the settings UI sets them |
| `fpsCap` (30 / 60 / 0 = uncapped) honoured by the frame loop | `engine.ts` | Unset keeps the old ~75 fps ceiling |
| Preset drives resolution, shadows and `post`; `post: false` redraws the glow blurs every other frame | `engine.ts`, `post.ts` | Cheaper Low tier; screen effects stay |
| WebGL context loss: pauses, shows "The graphics driver reset. Restoring the picture..."; after 6 s without restore, tells the player to reload or lower Quality; restores automatically | `engine.ts` | New; not exercised against a real driver reset |
| Capability detection: no WebGL2 gives a clear error (existing error screen); software renderer (SwiftShader / llvmpipe / Basic Render) starts at Low with a notice | `engine.ts` | New; the software path was not tested here |
| Auto preset replaces the resolution-only governor when `preset === 'auto'`; with no preset the previous governor runs unchanged | `engine.ts` | Avoids two governors fighting |
| `public/models/fighters-1k/`: the same fighters with every texture capped at 1024 px, used by the Low preset only (chosen at the first fighter load). Originals untouched; regenerate with `node tools/perf/lite-fighters.mjs` | `assets.ts`, `tools/perf/lite-fighters.mjs` | Fighter download 61 MB to 39 MB, video memory about 4x lower for fighters on Low. Default and High keep the 2048 px art |

## Before / after (RTX 4060, production)
Default settings, so the **default path is intentionally unchanged**; this table mostly shows that the new code adds no measurable cost and that the run-to-run noise is large.

See the generated tables in `docs/perf/*.json` via `summarize.mjs`. Summary of the runs that completed:

| Screen | before fps / 1% low / p95 / worst | after fps / 1% low / p95 / worst |
|---|---|---|
| Menu street | 139 / 72 / 7.4 / 20.9 ms | 137 / 72 / 7.3 / 131.9 ms (one hitch in the window) |
| Alley modes | 142 / 73 / 7.2 / 14.3 ms | 143 / 139 / 7.1 / 13.8 ms |
| Cafe signs | 142 / 74 / 7.2 / 13.9 ms | 142 / 75 / 7.2 / 13.9 ms |
| Fighter select | 125 / 36 / 13.9 / 62.4 ms | 82 / 48 / 20.7 / 21.1 ms (fps and p95 worse, 1% low and worst better; the default render path is unchanged, so treat this as load noise from other processes, not a regression or a win) |
| Intro film | 119 / 70 / 7.5 / 688 ms | 72 / 7 / 55.8 / 215 ms (14 frames over 100 ms: background scene loading overlapped the window in this run; same code path as before) |
| Heap (menu) | 263 MB | 247 MB |
| Load: engine ready / menu ready / background scenes | 7.3 s / 13.6 s / 20.2 s | 6.0 s / 13.4 s / 9.8 s (the background figure varies 10-33 s between runs with machine load) |

Honest reading: no default-path speedup was achieved or claimed. The gains in this sprint are capabilities (presets, cap, Auto, recovery, a lighter Low tier), not a faster High.

## Low preset (`docs/perf/after-low.json`, complete)
Set through `localStorage` (`{"preset":"low"}`), so this is the real code path. Compared with the default-settings run:

| | before | after (default) | after (Low) |
|---|---|---|---|
| Bytes transferred | 53.8 MB (GLB 44.9) | 53.8 MB | **29.9 MB (GLB 21.0)** |
| Background scene load | 20.2 s | 9.8 s | **6.5 s** |
| JS heap, menu street | 263 MB | 247 MB | 195 MB |
| Fighter select: fps cadence / 1% low / p95 / worst | 125 / 36 / 13.9 / 62 ms | 82 / 48 / 20.7 / 21 ms | **110 / 70 / 14.0 / 20.9 ms** |
| Draw calls (menu street / alley / fighter select) | 53 / 24 / 127 | 68 / 39 / 127 | 47 / 19 / 127 |

Caveats: load times vary about 2x between runs on this shared machine, and frame numbers are display cadence (see above). Triangle counts are unchanged on Low (the geometry is the same); the saving is texture memory and bytes. The fighter-select draw calls are unchanged because the roster is the same eight models.

## Not done (and why)
- **Fight-phase profiling, 10-restart memory test**: harness could not reliably drive a match; no numbers.
- **First-use stall prewarm, instancing of environment objects, particle pooling, scene/battle disposal on rematch**: these live in `src/engine/scenes/**`, `src/battle/**`, `src/suntukan/**`, which this agent may not edit. Nothing was changed there.
- **Audio**: `src/audio/engine.ts` already has manifest-driven loading per path, priorities, voice limits and cooldowns; no change was justified without a measured problem.
- **KTX2**: needs `toktx`; the 1024 px WebP set is the substitute for Low.
- **Lazy fighters**: the fighter-select screen shows all eight at once, and the loader that requests them is in `src/engine/scenes/barangay.ts`. Fighters used only in a fight could load on demand; that needs a change there.
- **Intel iGPU, low/medium tiers visually, mobile**: not measured.
- The settings UI must set `preset`, `fpsCap`, `post`, `crowd` (Agent 3). Until then none of the new behaviour is reachable by a player; `crowd` and `particles` from `resolvePreset()` are for the scenes and battle code to consume.


# Round 2: assets and loading (Agent A)

## What was found (`node tools/perf/analyze-fighters.mjs`)
Original fighters, MB decoded: geometry 1.9-3.4, textures 3.2-7.0 (the 2048 px **normal maps of Cloth and Gear are 1-1.8 MB each and are the biggest single items**), animation 0.3-1.8 (Hoardencia, Mayor, Promptita, Tomas carry the most; 6k-11k tracks each), skins under 0.25. Triangles 56k-109k per fighter. File sizes 5.1-11.1 MB, 61.8 MB for all eight.

## Tiers
| tier | URL | total (8 fighters) | what |
|---|---|---|---|
| combat | `/models/fighters/*.glb` (Low preset: `/fighters-1k/`) | 61.8 MB (Low 34.5) | unchanged originals |
| select | `/models/fighters-select/*.glb` (new) | **22.6 MB** | 512 px WebP textures, meshopt-simplified to about 50% triangles (borders locked), only the clips the select screen plays (Idle, Hold, hover reaction, pick pose, idle gestures, Victory; 14-18 of 27-54 clips), resampled, meshopt. Move-demo clips and all combat clips are not in it |
Regenerate: `node tools/perf/select-fighters.mjs` (env `SIMPLIFY`, `TEX`). Verify against the originals: `node tools/perf/verify-select.mjs` (every kept clip has identical channel count and duration, joints, skins, mesh nodes with parents and materials identical; weapons and props are the same nodes. It passes for all eight). Originals untouched. KTX2: no toktx/basisu available via npm without a native build, so WebP (smaller to download, but still decoded to full size in VRAM).
Not verified: how the simplified meshes look on screen (no consumer yet, so no screenshots). Check the select screen once Agent E switches to it; if a silhouette is poor, rerun with `SIMPLIFY=0.7`.

## Loader API (`src/engine/loader/fighters.ts`)
`FIGHTER_IDS`, `loadFighter(id, 'select'|'combat'): Promise<GLTF>` (session cache plus in-flight dedupe, failed loads are forgotten), `releaseFighter(id, tier?)` (drops cache and disposes GPU data; only when no FighterModel from it is in a scene), `preloadArena(id)` (stage module plus its models; never rejects), `progress(fn)` returns unsubscribe, `{loaded,total,ratio,active}` aggregated over everything loaded through the module, `resetProgress()`. `assets.ts` gained `loadModel(url, onProgress?)` and `forgetModel(url)`. Nothing else in `src` calls the loader yet, so the **default app path is unchanged** until barangay/select code adopts it.

## Caching
`next.config.ts` sends `Cache-Control: public, max-age=604800, stale-while-revalidate=86400` for `/models`, `/audio`, `/stages`, `/portraits` (was `max-age=0`; verified in the production build). Not `immutable`, because the URLs have no hash. No URL was fetched twice in a normal app load (see `docs/perf/round2-assets.json`).

## Measured (`docs/perf/round2-assets.json`, production build, headless Chrome, all 8 GLBs in parallel from localhost, gzip on)
| tier | cold wire | cold time | warm wire | warm time |
|---|---|---|---|---|
| original | 43.9 MB | 0.9-2.6 s | 14.5 MB | 0.5-1.5 s |
| 1k (Low) | 20.0 MB | 0.5-1.1 s | 0 | 0.14-0.21 s |
| select | **11.0 MB** | 0.3-0.5 s | 0 | 0.11-0.18 s |
Times vary 2-3x run to run on this shared machine (localhost, so real networks scale with bytes, not these times). Warm original still re-downloaded 14.5 MB: the headless in-memory cache will not hold the largest files, so the "0" warm figures for smaller tiers are partly a size effect, which is itself an argument for smaller files. Parse/GPU upload time and in-app select-screen frame cost were **not** measured because nothing loads the select tier yet.
Arena preload: implemented (`preloadArena`) but not wired; a screen that knows the arena choice should call it during select/transition.
## Round 2: rendering / FPS / memory (Agent B)
Hardware as above (RTX 4060 laptop, shared machine, Intel iGPU not measured). Raw: `docs/perf/round2-render.json`, `docs/perf/round2-render-contended-run.json` (a run under heavy machine contention, kept to show the noise: worst frame 7.4 s). Harness: `tools/perf/fight.mjs` (drives menu -> fight, reads the Battle off `?perf`, measures intro/plan/act, N rematches, optional leave-and-restart cycles; `LOAF=1` records long-animation-frame attribution).

**Measured**
- Fight phases (baseline; no round-2 speedup claimed): intro 132 fps / p95 13.8 ms; first plan worst 222 ms; first act worst 2.4 s (1% low 1.9 fps) vs second act worst 56 ms. The first-use stall is real (118-2400 ms across runs), but renderer.info shows no new programs, textures or geometries in those frames and long-animation-frame shows <= 5 ms of script: it is GPU/driver side, so the existing `warm()`/`rehearse()` already covers what JS can reach. **Not fixed.**
- 10 consecutive rematches (prod, `?perf`): heap 237-240 MB flat, geometries 290, textures 521, programs 156 from the first rematch. `Battle.rematch()` does not leak. A second run (different pair): 241 MB, 315 / 650 / 172, flat over 6 rematches before the browser stalled under load.
- Full fight re-entry (leave to menu, pick again): textures grew only as new fighters were loaded (cache); a same-pair cycle test was not completed (UI automation flaked), so disposal on full screen switch is unproven.

**Changed (not benchmarked; typecheck and unit tests pass; no production build or visual check run after these edits)**
- `crowd` setting: arena crowd clusters hidden farthest-first (culled, not deleted; nearest 2 always stay) in `Arena.update`; the menu street draws 30-100% of pedestrians (sim unchanged).
- `particles` setting trims stage particle counts (`scale()` x 0.5..1); battle fx already used it.
- `preset`, `fpsCap`, `post`, `shadows` were already read by the engine (round 1).

**Unfinished**: prewarm of first plan/act stalls, instancing review, pooled-particle audit (src/battle/show is not mine), React render counting, distance-based animation rate, Intel/low-end measurement, before/after for the changes above.
