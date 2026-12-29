# Revolusyon hub

3D simultaneous-turn fighting game, Next.js + Three.js. Design: `docs/superpowers/specs/2026-12-28-revolusyon-web-design.md`. All six phases built 2026-12-28.

## Map
- `src/engine`: one persistent canvas, painted materials, sound, scenes (crossing, alley, barangay, arenas).
- `src/battle/rules`: turn rules, bot, one file per fighter. No drawing here.
- `src/battle/show`: fighters, choreography, props, lasting effects, victory picture.
- `src/battle/show/flow.ts`: how bodies move. Poses and clips start early so there are frames in between, joints have weight, standing feet stay planted. Hits keep their moment. `PACE` in `battle.ts` sets how fast a turn plays.
- `src/ui`: React on top of the canvas. `tools`: model conversion and Blender scenes.

## Rules that must hold
- Suga-Roll and Marites must keep matching `tools/reference/filpit/rules.js` (parity tests). Don't tune those two alone.
- Randomness only from the stored seed, or replays break.
- In PvP a locked pick lives only in `Battle.#locked`, never in the view store.
- `Revolusyon-U` is read-only. New model: `node tools/convert-fighters.mjs <Name>`. All eight are the finished painterly models; `standins.py` is only for a fighter who has none yet. `tools/blender/mend.py` repairs small faults on the way (the Mayor's shoulder seams, dark marks on Tomas's arm).
- No Exit button and no roster strip (Gab's decisions).

## Measured
- 69 to 72 fps during a super in every arena (1440x810, RTX 2050). First hit can drop one frame of about 60 ms, once per browser profile.
- Memory flat over 3 rematches (109 geometries, 227 textures).
- Balance, 840 normal-bot fights, 210 per fighter, about 7 points of error: Suga-Roll 62, Promptita 62, Lola 51, Boy Bakal 50, Hoardencia 48, Tomas 43, Marites 42, Mayor 42 (% won). Average 25 turns.

## Checks
- `npx vitest run`: 179 tests. `tests/pairs` plays all pairings; `tests/show.test.ts` performs every pairing's choreography without a screen.
- In dev: `/lab?fight=suga-roll,marites,kanto,bot,normal` (also `pvp`, `malacanan`, `datacenter`) skips straight to a fight.

## Open
- Final Mayor model.
- Hoardencia's cake label shows a real store name (S&R); it comes from the model's texture.
- Sound levels were measured, never listened to.
