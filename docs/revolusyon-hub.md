# Revolusyon hub

3D simultaneous-turn fighting game, Next.js + Three.js. Design: `docs/superpowers/specs/2026-12-28-revolusyon-web-design.md`. All six phases built 2026-12-28.

## Map
- `src/engine`: one persistent canvas, painted materials, sound, scenes (crossing, alley, café (leaves by turning right and walking down the street, under `arch.ts`: its opening shows the real barangay, so there is no cut; `Barangay.walkIn` takes over the camera), barangay, arenas).
- `src/battle/rules`: turn rules, bot, one file per fighter. No drawing here.
- `src/battle/show`: fighters, choreography, props, lasting effects, victory picture.
- `src/suntukan`: the second game mode, real time (added 2026-12-29). `moves` turns each kit into 17 commands, `sim` is the rules at 60 steps a second, `bot`, `combos` and `pilot` (plays a written combo), `keys`, `puppet` (state to animation), `noise` (events to sounds), `stage` (rounds, camera, demonstrations).
- `src/battle/ult`: the film of each super (7 to 8 s, a set of its own; the fight waits, Skip or Escape ends it). One file per fighter, listed in `film.ts`; `shoot.ts` is the shared camera and lights, `parts.ts` and `props.ts` the shared pieces. Not shown to someone who asked for less motion. What they say and when: `src/voice/script/film.ts`. Each has a score written to its cuts: `tools/audio/render_film_scores.py`, played by `music.score()`, which follows the film's clock.
- `src/battle/show/flow.ts`: how bodies move. Poses and clips start early so there are frames in between, joints have weight, standing feet stay planted. Hits keep their moment. `PACE` in `battle.ts` sets how fast a turn plays.
- `src/ui`: React on top of the canvas. `tools`: model conversion and Blender scenes.

## Rules that must hold
- Suga-Roll and Marites must keep matching `tools/reference/filpit/rules.js` (parity tests). Don't tune those two alone.
- Randomness only from the stored seed, or replays break.
- In PvP a locked pick lives only in `Battle.#locked`, never in the view store.
- `Revolusyon-U` is read-only. New model: `node tools/convert-fighters.mjs <Name>`. All eight are the finished painterly models; `standins.py` is only for a fighter who has none yet. `tools/blender/mend.py` repairs small faults on the way (the Mayor's shoulder seams, dark marks on Tomas's arm).
- The opening (`ui/Intro.tsx`) is a film of the game itself, `public/video/`. After changing the café street, barangay or fighters, reshoot it: `node tools/film-intro.mjs` with `pnpm dev` running and ffmpeg (`FFMPEG=path`); add `preview` for a contact sheet. The canvas is paused and later scenes wait until the film ends.
- No Exit button and no roster strip (Gab's decisions).

- `Match.game` is hintayan (turns) or suntukan. The café after the alley chooses it; training skips the café and is always hintayan.
- Suntukan rules: `src/suntukan/sim.ts` draws nothing and must stay deterministic. Damage comes from the turn kits; tune a fighter with `POWER` in `moves.ts`, not by changing the kit.
- Every combo listed in `combos.ts` must connect on a partner who blocks as soon as they can (tested for all fighters).
- Esc pauses, not P, because P is next to player 2's O key.

## Suntukan controls
Player 1: WASD, F light, G heavy, R special, T super. Player 2: arrows, K L I O or numpad 1 2 4 5. Hold away to block, tap a direction twice to dash, hop or sidestep.

## Measured
- Suntukan, 672 normal-bot rounds: every fighter wins 42 to 54%, a round lasts 43 s (median). Normal beats easy 78%, hard beats normal 91%.
- Suntukan: about 70 fps, memory flat over 4 rematches.
- 69 to 72 fps during a super in every arena (1440x810, RTX 2050). First hit can drop one frame of about 60 ms, once per browser profile.
- Memory flat over 3 rematches (109 geometries, 227 textures).
- Balance, 840 normal-bot fights, 210 per fighter, about 7 points of error: Suga-Roll 62, Promptita 62, Lola 51, Boy Bakal 50, Hoardencia 48, Tomas 43, Marites 42, Mayor 42 (% won). Average 25 turns.

## Checks
- `npx vitest run`: 167 tests before Suntukan, 332 with it. `tests/pairs` plays all pairings; `tests/show.test.ts` performs every pairing's choreography without a screen.
- In dev: `/lab?fight=suga-roll,marites,kanto,bot,normal` (also `pvp`, `malacanan`, `datacenter`) skips straight to a fight. Add `,suntukan` for the real-time mode.
- In dev: `/lab?ult=suga-roll/jackpot` plays one film over and over (`boy-bakal/demo`, `marites/town`, `lola-volta/mecha`, `promptita/master`, `tomas-tagay/karaoke`, `hoardencia/avalanche`, `mayor-bulsa/approved`). Click once for sound.

## Open
- Final Mayor model.
- Hoardencia's cake label shows a real store name (S&R); it comes from the model's texture.
- Sound levels were measured, never listened to.
- The 25 film lines and the 24 pick lines are temporary AI voices (ElevenLabs), marked TEMPORARY in the voice manifest. Replace them with actors before a release; the wording still needs a native editor.
