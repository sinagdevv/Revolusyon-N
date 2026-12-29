# Material Library

Values below are recommended starting points, not extracted from existing stages. Single entry point: `paint(params, { strength, steps })` in `src/engine/paint.ts`. Material identity comes from parameters; do not clone the shader.

| Material | roughness | metalness | strength | notes |
|---|---|---|---|---|
| Painted concrete | .85 | 0 | 1 | grime near ground is automatic |
| Asphalt | .9 (wet: .35–.5) | 0 | 1 | wet look via lower roughness + ground reflection |
| Painted metal | .45–.6 | .5–.8 | .6–.8 | edge wear belongs in vertex colour / decals |
| Wood | .8 | 0 | 1 | |
| Cloth | .9 | 0 | .5 | |
| Plastic (monoblock) | .5 | 0 | .5 | |
| Glass | .15 | 0 | .3 | `transparent`, name the material `Glass` on characters |
| Emissive | — | — | .3 | name `Glow` or `Screen` on characters |

## Rules
- `strength` ≈ 1 for sets, 0.5–0.6 for vehicles/props, lower for anything with authored paint.
- Steps (`steps` .5–.85): lower for soft cloth, higher for hard surfaces.
- Share materials (cache by colour) instead of creating per mesh.
- Per-vertex colour is the cheapest source of panel-to-panel variation.

## Gaps (not built)
Authored albedo/normal/roughness sets, decal system for cracks and chips, atlases. Current wear is shader-level (ground grime) and vertex-colour only.
