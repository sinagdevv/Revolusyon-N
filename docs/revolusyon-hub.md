# Revolusyon hub

3D simultaneous-turn fighting game, Next.js + Three.js. Design: `docs/superpowers/specs/2026-12-28-revolusyon-web-design.md`. All six phases built 2026-12-28.

## Map
- `src/engine`: one persistent canvas, painted materials, sound, scenes (crossing, alley, barangay, arenas).
- `src/battle/rules`: turn rules, bot, one file per fighter. No drawing here.
- `src/battle/show`: fighters, choreography, props, lasting effects, victory picture.
- `src/ui`: React on top of the canvas. `tools`: model conversion and Blender scenes.

## Rules that must hold
- All 8 fighters are balanced together in `src/battle/rules/fighters/*.ts` and `src/battle/rules/rules.ts` (keep `src/battle/rules/cast.ts` synced with move damages and locks).
- Randomness only from the stored seed, or replays break.
- In PvP a locked pick lives only in `Battle.#locked`, never in the view store.
- `Revolusyon-U` is read-only. New model: `node tools/convert-fighters.mjs <Name>`. Only the Mayor is still a stand-in.
- No Exit button and no roster strip (Gab's decisions).

## Measured
- 69 to 72 fps during a super in every arena (1440x810, RTX 2050). First hit can drop one frame of about 60 ms, once per browser profile.
- Memory flat over 3 rematches (109 geometries, 227 textures).
- Balance, 896 bot fights (448 normal + 448 hard, 224 per fighter): Mayor 54.5, Hoardencia 52.2, Boy Bakal 50.4, Lola 50.4, Marites 49.1, Suga-Roll 48.7, Tomas 47.8, Promptita 46.9 (% won combined; 43.8–53.6% normal, 43.8–55.4% hard).

## Checks
- `npx vitest run`: 167 tests. `tests/pairs` plays all pairings; `tests/show.test.ts` performs every pairing's choreography without a screen.
- In dev: `/lab?fight=suga-roll,marites,kanto,bot,normal` (also `pvp`, `malacanan`, `datacenter`) skips straight to a fight.

## Open
- Final Mayor model.
- Hoardencia's cake label shows a real store name (S&R); it comes from the model's texture.
- Sound levels were measured, never listened to.
