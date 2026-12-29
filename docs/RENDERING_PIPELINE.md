# Rendering Pipeline

Source of truth: `src/engine/{engine,paint,post}.ts`. This documents what exists today.

## Frame
1. **Scene pass** into a multisampled half-float target with a depth texture (MSAA: 4 high, 2 medium, 0 low or touch devices).
2. **Paint pass** (`Post.pPaint`): an edge-following Kuwahara-style filter. Strokes run along edges, flat areas stay flat; radius is `post.brush` (.16 high, .13 medium, 0 = off on low).
3. **Bloom** from a 4-level blur with a brightness cut, only for emissive/bright pixels.
4. **Output pass**: brush-sheet breakup of light, ink lines from depth, colour grade/tone map, fades, and the fight's screen effects (impact, crack, radial, flash). `reducedFlash` and `shake` settings gate the aggressive ones.

## Materials (`paint()`)
`paint(params, {strength, steps})` wraps `MeshStandardMaterial`:
- **Triplanar brush sheet in world space**: strokes are anchored to the object/world, so nothing slides when the camera moves. `strength` 0–1 sets how visible they are (sets 1, vehicles ~.6, props .5).
- Value from the sheet modulates albedo; green channel pushes warm/cool; the sheet's normals bend lighting along the stroke.
- **Stepped light ramp** (`steps`): luminance is quantised in log space with soft edges, broken up by the blue channel.
- **Added this pass** (shader `paint5`): wall grime that climbs from the ground (world y < 1.4 m, vertical surfaces only, scaled by `strength²` so characters stay clean) and **cool, saturated shadows** in the dark end of the ramp (instead of grey). Both are anchored to world position and cost a few ALU ops; no extra textures or passes.

## Characters
`FighterModel` clones the GLB and swaps in `paint()` materials built from the authored `map`. The original file is untouched. It adds: second-player blue twin, white hit flash, shade, and per-part dimming. See `ARTIST_INTEGRATION_GUIDE.md`.

## Quality tiers (`settings.quality`)
Low: no shadows, no paint filter, no MSAA, lower pixel ratio. Medium: shadows, paint .13, 2× MSAA. High: paint .16, 4× MSAA. An adaptive `auto` scale lowers resolution if frames run long.

## Lighting presets
`src/engine/look.ts` holds per-arena character lighting (sky/ground fill, key, rim, background). Applied in the lookdev viewer. Fight scenes still use each stage's own lights; wiring presets into fights is deferred until final models arrive.

## Dev tools
`/lab` (404 in production): all eight fighters, per-arena lighting, bounds boxes, triangles/calls/geometries/textures, clip picker. `/lab/hud`, `/lab/icons`: HUD and icon galleries.

## Not done in this pass
Normal/roughness map authoring, texture atlases, baked lighting, SSAO, contact-shadow blobs, shader pre-warm. Each is listed in `VISUAL_PERFORMANCE_REPORT.md` as next work.
