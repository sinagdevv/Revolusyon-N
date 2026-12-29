# Stages

A stage is one `StageDef` (see `types.ts`) in one file here: `src/engine/scenes/stages/<id>.ts`, `export default def`.
Stages are visual and audio only. They never touch combat rules, arena size or fighter positions (fight runs along x, z = 0, fighters at x = +-1.75).

Ids: `malacanan datacenter kanto manila-bay monumento cubao-expo` (`ArenaId` in `src/state/match.ts`).
`manila-bay.ts`, `monumento.ts`, `cubao-expo.ts` currently hold PLACEHOLDERS (`placeholder.ts`): replace the whole file. `index.ts` already lazy-imports all six.

## What to write

```ts
const def: StageDef = {
  id, name, location, time, weather?,        // identical to ARENAS in src/state/match.ts (a test checks)
  models: ['/models/scenes/x.glb'],          // loaded first, passed to build() in order; [] for code-built stages
  build(h, [set]) { /* populate h.scene */ },
  preview: PreviewKey[],                      // 8-12 s seamless camera loop, last key == first key
  thumb?: { eye, aim, fov },                  // still camera for public/stages/<id>.webp
  ambience: 'manila_bay' | 'monumento' | 'cubao' | ...,   // Air kind -> recording amb.<kind>, synthesised bed until it exists
  reactions?(h, level),                       // 1 minor / 2 heavy / 3 finishing blow
  quality?: { low(h), medium(h), high(h) },   // run at build and whenever the quality setting changes
  thumbnail: '/stages/<id>.webp',
};
```

## StageHost (`h`)

| member | use |
| --- | --- |
| `scene` | add meshes and lights here |
| `own` | push EVERY geometry / material / texture / InstancedMesh you create; disposed with the stage. Things from the GLB cache must have `userData.shared = true` (`dress()` does it) |
| `base(bg, fog, density, sky?)` | background, exp2 fog, optional sky dome |
| `ground(map, w, d, z, wet, opts?)` | the wet reflective floor, once |
| `view(eye, aim, fov)` | the combat / confirm framing (also where the preview ends up on confirm) |
| `tick((t, still) => ...)` | per-frame animation; `still` = reduced motion (freeze loops) |
| `jump` | objects that hop on a heavy hit (push before the first hit) |
| `lights` | `[PointLight, base]` pairs; they dip and stutter on a hit (add lights during build) |
| `hit`, `level` | decaying hit strength (0.4 minor, 1 heavy, 2 finishing) and `HitLevel` 0..3 |
| `quality`, `reducedMotion`, `settings` | read live every frame, never cache |
| `scale(n)` | particle/instance count for the tier (low 40%, medium 70%, high 100%); set `mesh.count = h.scale(n)` |

Helpers you can import: `dress`, `keyLight`, `lamp` (`../set`), `nightSky` (`../barangay`), `paint`/`rng`/`tex` (`../../paint`), `glowMat` (`../traffic`), `GLOW` layer (`../../ground`).
Do not import `arenas.ts` from a stage module (it imports the registry).

## Preview camera

Keys are `{ t, eye, aim, fov }`; `t = 0` first, last key repeats the first, last `t` is 8-12. Motion between keys is a cubic Hermite spline (velocity-continuous across the loop seam), so 5-6 keys are enough. Keep moves slow, stay inside geometry, keep map edges out of frame, frame for 16:9 (narrower windows are pushed back automatically). Validate with `checkKeys` (`preview.ts`, run by `tests/stages.test.ts`). The still for the thumbnail is `thumb`.

## Thumbnails

`node tools/stages/thumbnails.mjs [id...]` renders `public/stages/<id>.webp` (+ `.jpg`) from `thumb` through the real scene (dev server must be running). Rerun it after your stage lands.
