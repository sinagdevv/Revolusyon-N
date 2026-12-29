# Revolusyon hub

3D simultaneous-turn fighting game, Next.js + Three.js. Design: `docs/superpowers/specs/2026-12-28-revolusyon-web-design.md`. All six phases built 2026-12-28.

## Map
- `src/engine`: one persistent canvas, painted materials, sound, scenes (crossing, alley, barangay, arenas).
- `src/battle/rules`: turn rules, bot, one file per fighter. No drawing here.
- `src/battle/show`: fighters, choreography, props, lasting effects, victory picture.
- `src/battle/ult`: the film of each super (7 to 8 s, a set of its own; the fight waits, Skip or Escape ends it). One file per fighter, listed in `film.ts`; `shoot.ts` is the shared camera and lights, `parts.ts` and `props.ts` the shared pieces. Not shown to someone who asked for less motion. What they say and when: `src/voice/script/film.ts`. Each has a score written to its cuts: `tools/audio/render_film_scores.py`, played by `music.score()`, which follows the film's clock.
- `src/ui`: React on top of the canvas. `tools`: model conversion and Blender scenes.

## Rules that must hold
- Suga-Roll and Marites must keep matching `tools/reference/filpit/rules.js` (parity tests). Don't tune those two alone.
- Randomness only from the stored seed, or replays break.
- In PvP a locked pick lives only in `Battle.#locked`, never in the view store.
- `Revolusyon-U` is read-only. New model: `node tools/convert-fighters.mjs <Name>`. Only the Mayor is still a stand-in.
- No Exit button and no roster strip (Gab's decisions).

## Measured
- 69 to 72 fps during a super in every arena (1440x810, RTX 2050). First hit can drop one frame of about 60 ms, once per browser profile.
- Memory flat over 3 rematches (109 geometries, 227 textures).
- Balance, 840 normal-bot fights, 210 per fighter, about 7 points of error: Suga-Roll 62, Promptita 62, Lola 51, Boy Bakal 50, Hoardencia 48, Tomas 43, Marites 42, Mayor 42 (% won). Average 25 turns.

## Checks
- `npx vitest run`: 167 tests. `tests/pairs` plays all pairings; `tests/show.test.ts` performs every pairing's choreography without a screen.
- In dev: `/lab?fight=suga-roll,marites,kanto,bot,normal` (also `pvp`, `malacanan`, `datacenter`) skips straight to a fight.
- In dev: `/lab?ult=suga-roll/jackpot` plays one film over and over (`boy-bakal/demo`, `marites/town`, `lola-volta/mecha`, `promptita/master`, `tomas-tagay/karaoke`, `hoardencia/avalanche`, `mayor-bulsa/approved`). Click once for sound.

## Open
- Final Mayor model.
- Hoardencia's cake label shows a real store name (S&R); it comes from the model's texture.
- Sound levels were measured, never listened to.
- The 25 film lines are temporary AI voices (ElevenLabs), marked TEMPORARY in the voice manifest. Replace them with actors before a release; the wording still needs a native editor.
