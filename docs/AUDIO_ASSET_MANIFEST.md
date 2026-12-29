# REVOLUSYON — Audio Asset Manifest

Generated from `public/audio/sfx/sfx.manifest.json` and `public/audio/music/music.manifest.json` by the audio build. Regenerate with the script described in `docs/AUDIO_DESIGN.md`. Do not edit by hand.

**Every other asset is original work created for REVOLUSYON by offline synthesis** (`tools/audio/render_sfx.py`, `render_music.py`, Python + numpy/scipy, encoded with ffmpeg/libopus). No samples, loops, recordings, soundtracks, announcer lines or third-party effects were used or imitated. Licence: project-owned. **None of it has been listened to by a person yet**; quality was verified analytically (loudness, peaks, spectra, loop seams, variant differences). Treat all of it as a polished production draft and see "Replace first" below.

**Exception: temporary AI recordings.** The human grunts `f.<fighter>.grunt.light|heavy|hurt|fall` and the blows `hit.flesh.light|medium|heavy` were made with ElevenLabs (`eleven_text_to_sound_v3`) on the project account and cut by `tools/audio/cut_takes.py`. They are placeholders: check the plan's terms before release, or record people and run the same tool on a folder of takes (`boy-bakal.light.wav`, `boy-bakal.hurt.wav`, …). `render_sfx.py` leaves them alone. Who makes a sound, and when, is decided in `src/voice/grunts.ts`; they follow the Voices volume.

**Exception: the films of the supers.** `super.film.*` and `f.<fighter>.film.*` were made the same way and cut by `tools/audio/cut_film.py`, which also cuts the film and pick lines; the raw takes are not in the repository. The same terms apply.

**Exception: produced music.** All the music that plays was made with ElevenLabs Music (`eleven_music_v2_5`) on the project account; the songs are in `tools/audio/masters/`. `cut_loop.py` cuts the loops, `cut_score.py` fits the eight `film.*` scores, and `cut_stings.py` cuts the short hits from the same songs. Check that the plan covers use in a game before release (https://elevenlabs.io/music-terms).

## How to replace an asset
1. Keep the same **id** and **file name** (e.g. `public/audio/sfx/hit.heavy.1.ogg`). Ogg Opus, 48 kHz; mono for SFX (stereo for ambience beds and music).
2. SFX: peak between −6 and −1 dBFS. Edit the id's entry in `sfx.manifest.json` only if the variant count, duration, cooldown or priority changes.
3. Music: every stem of a track must have **exactly** `loopSeconds` of audio on the same bar grid (the runtime loops with `loopEnd = loopSeconds`, so codec padding is trimmed) and tracks stay in D minor so stems and stingers layer.
4. Run `python tools/audio/verify.py` (must exit 0) and `pnpm test` (`tests/feedback.test.ts` checks that every fighter move and every id the game requests exists).
5. No code change is needed anywhere.

## Replace first (human composer / sound designer)
Music: nothing that plays is synthesised any more (`lock_tension`, `critical_in` and `return_plan` still are, and are not used).
SFX: `f.*.hurt`, `f.*.win` and the Karaoke Night squeal and Marites' whispers (synthetic formant "voices"); all `amb.*` beds (stylised, not recorded); foley (footsteps, cloth, paper, liquid); many move sounds share a template per move kind and differ by material/prop/weight, so expect gain and EQ tuning after a first listen.

## Music
Tracks (D minor, 4/4, 16 bars, stereo Opus 96 kbps). Stems start together and loop seamlessly; the runtime fades them by game state.

| track | BPM | loop (s) | stems (role) |
|---|---|---|---|
| `select` | 118 | 32.5424 | `full` (act), `calm` (plan) |
| `battle` | 142 | 27.0422 | `full` (act), `calm` (plan) |
| `menu` | 98 | 39.1837 | `full` (act), `calm` (plan) |

Stingers

| id | duration (s) | file | KB | usage |
|---|---|---|---|---|
| `victory` | 4.2 | `music/victory.ogg` | 63 | win screen |
| `defeat` | 3.6 | `music/defeat.ogg` | 55 | lose screen (wry) |
| `ko_break` | 1.15 | `music/ko_break.ogg` | 16 | right after the final blow: music breathes |
| `lock_tension` | 1.4 | `music/lock_tension.ogg` | 20 | both players locked in |
| `critical_in` | 1.3 | `music/critical_in.ogg` | 15 | a fighter enters critical health |
| `return_plan` | 1 | `music/return_plan.ogg` | 12 | back to planning phase |
| `menu_accent_1` | 0.85 | `music/menu_accent_1.ogg` | 13 | mode selection: one blow of the menu song |
| `menu_accent_2` | 0.8 | `music/menu_accent_2.ogg` | 12 | mode selection: one blow of the menu song |
| `menu_accent_3` | 0.75 | `music/menu_accent_3.ogg` | 12 | mode selection: one blow of the menu song |
| `confirm.suga-roll` | 1.25 | `music/confirm.suga-roll.ogg` | 17 | fighter locked in: the first blow of this fighter's own ult cue |
| `confirm.boy-bakal` | 1.3 | `music/confirm.boy-bakal.ogg` | 20 | fighter locked in: the first blow of this fighter's own ult cue |
| `confirm.marites` | 1.2 | `music/confirm.marites.ogg` | 16 | fighter locked in: the first blow of this fighter's own ult cue |
| `confirm.lola-volta` | 1.3 | `music/confirm.lola-volta.ogg` | 18 | fighter locked in: the first blow of this fighter's own ult cue |
| `confirm.promptita` | 1.2 | `music/confirm.promptita.ogg` | 20 | fighter locked in: the first blow of this fighter's own ult cue |
| `confirm.tomas-tagay` | 1.3 | `music/confirm.tomas-tagay.ogg` | 21 | fighter locked in: the first blow of this fighter's own ult cue |
| `confirm.hoardencia` | 1.2 | `music/confirm.hoardencia.ogg` | 17 | fighter locked in: the first blow of this fighter's own ult cue |
| `confirm.mayor-bulsa` | 1.4 | `music/confirm.mayor-bulsa.ogg` | 18 | fighter locked in: the first blow of this fighter's own ult cue |

## SFX — Combat, movement and systems

58 ids.

| id | files | longest (s) | bus | priority | voices | cooldown ms | KB | usage |
|---|---|---|---|---|---|---|---|---|
| `air.dash` | 1 | 0.28 | combat | 42 | 3 | 60 | 3 | air dash |
| `armor` | 1 | 0.50 | combat | 60 | 3 | 60 | 6 | armour absorbs hit |
| `block.heavy` | 1 | 0.81 | combat | 62 | 3 | 60 | 5 | heavy block |
| `block.light` | 3 | 0.10 | combat | 55 | 3 | 40 | 4 | light block (tight) |
| `burst` | 1 | 1.51 | combat | 75 | 2 | 150 | 10 | burst / psychic shockwave |
| `cancel` | 1 | 0.30 | combat | 52 | 3 | 100 | 3 | cancel |
| `clash` | 1 | 1.11 | combat | 72 | 3 | 100 | 14 | attack clash |
| `critical.in` | 1 | 1.40 | combat | 88 | 1 | 500 | 12 | critical health warning |
| `dodge` | 1 | 0.25 | combat | 45 | 3 | 60 | 2 | dodge |
| `effect.apply` | 1 | 0.34 | combat | 50 | 3 | 80 | 4 | status effect applied |
| `ground.impact` | 1 | 1.26 | combat | 60 | 3 | 100 | 10 | ground impact w/ dust |
| `heal` | 1 | 1.78 | combat | 50 | 3 | 100 | 19 | heal |
| `hit.counter` | 1 | 1.21 | combat | 68 | 3 | 80 | 11 | counter hit |
| `hit.flesh.heavy` | 4 | 0.45 | combat | 72 | 2 | 60 | 16 | a finishing-weight blow landing on a body |
| `hit.flesh.light` | 4 | 0.13 | combat | 62 | 3 | 45 | 8 | a light blow landing on a body |
| `hit.flesh.medium` | 3 | 0.36 | combat | 64 | 3 | 45 | 12 | a solid blow landing on a body |
| `hit.grab` | 1 | 0.63 | combat | 55 | 3 | 80 | 5 | grab connects |
| `hit.heavy` | 2 | 1.22 | combat | 70 | 2 | 60 | 19 | heavy hit |
| `hit.knockdown` | 1 | 0.63 | combat | 60 | 3 | 100 | 5 | body hits floor |
| `hit.launch` | 1 | 1.33 | combat | 70 | 3 | 80 | 9 | launcher hit |
| `hit.light` | 3 | 0.50 | combat | 40 | 3 | 35 | 10 | light hit confirmed |
| `hit.medium` | 3 | 0.59 | combat | 48 | 3 | 40 | 12 | medium hit |
| `hit.multi` | 3 | 0.06 | combat | 38 | 2 | 75 | 3 | soft tick for 2nd+ hit of a sequence |
| `hit.slam` | 1 | 1.80 | combat | 72 | 2 | 100 | 12 | slam hit |
| `hit.wall` | 1 | 1.21 | combat | 60 | 3 | 100 | 9 | wall bounce |
| `hustle` | 1 | 0.25 | combat | 52 | 3 | 100 | 3 | hustle burst |
| `jump.land` | 1 | 0.50 | combat | 45 | 3 | 60 | 4 | landing |
| `jump.over` | 1 | 0.46 | combat | 42 | 3 | 80 | 5 | jump over |
| `jump.takeoff` | 1 | 0.32 | combat | 40 | 3 | 60 | 3 | jump |
| `ko.call` | 1 | 2.00 | combat | 90 | 1 | 500 | 17 | KO call-out stinger |
| `ko.double` | 1 | 2.40 | combat | 94 | 1 | 800 | 16 | double KO: two impacts + dissonance |
| `ko.final` | 1 | 2.60 | combat | 95 | 1 | 800 | 16 | final KO blow: boom + crack + tail, leaves a gap for music |
| `miss.heavy` | 2 | 0.45 | combat | 48 | 3 | 80 | 8 | whiff heavy |
| `miss.light` | 3 | 0.20 | combat | 40 | 3 | 40 | 7 | whiff light |
| `move.dash` | 1 | 0.30 | combat | 42 | 3 | 60 | 3 | ground dash |
| `move.hop` | 1 | 0.23 | combat | 40 | 3 | 80 | 3 | hop |
| `move.step` | 3 | 0.07 | combat | 40 | 2 | 120 | 3 | footstep |
| `parry` | 2 | 1.71 | combat | 75 | 2 | 100 | 39 | parry ring |
| `passive.gain` | 1 | 0.40 | combat | 45 | 3 | 60 | 4 | generic passive stack gained |
| `passive.max` | 1 | 1.99 | combat | 70 | 1 | 300 | 22 | generic passive maxed |
| `passive.spend` | 1 | 0.52 | combat | 45 | 3 | 60 | 5 | generic passive spent |
| `projectile.hit` | 1 | 1.01 | combat | 58 | 3 | 60 | 7 | projectile impact |
| `projectile.whoosh` | 1 | 0.50 | combat | 48 | 3 | 80 | 5 | projectile in flight |
| `resource.meter` | 1 | 0.20 | combat | 35 | 3 | 60 | 3 | resource meter tick |
| `sidestep` | 1 | 0.20 | combat | 42 | 3 | 60 | 2 | sidestep |
| `super.charge` | 1 | 1.71 | combat | 90 | 1 | 500 | 16 | super windup |
| `super.film.boom` | 1 | 2.90 | combat | 90 | 4 | 30 | 25 | film of a super: the moment a super lands |
| `super.film.cheer` | 1 | 3.20 | combat | 80 | 4 | 30 | 30 | film of a super: people cheer |
| `super.film.gasp` | 1 | 2.00 | combat | 80 | 4 | 30 | 19 | film of a super: people gasp |
| `super.film.glass` | 1 | 1.60 | combat | 90 | 4 | 30 | 15 | film of a super: glass smashing |
| `super.film.neon` | 1 | 1.90 | combat | 80 | 4 | 30 | 19 | film of a super: a tube light coming on |
| `super.film.rumble` | 1 | 2.70 | combat | 80 | 4 | 30 | 24 | film of a super: the ground shakes |
| `super.film.steel` | 1 | 1.45 | combat | 90 | 4 | 30 | 14 | film of a super: steel crashing down |
| `super.film.switch` | 1 | 0.69 | combat | 80 | 4 | 30 | 7 | film of a super: big lights thrown on |
| `super.film.title` | 2 | 0.89 | combat | 90 | 4 | 30 | 17 | film of a super: the name of the super hits the screen |
| `super.impact` | 1 | 3.00 | combat | 92 | 1 | 400 | 21 | super lands |
| `trap.set` | 1 | 0.50 | combat | 50 | 3 | 80 | 6 | trap placed |
| `trap.trigger` | 1 | 0.50 | combat | 65 | 3 | 100 | 4 | trap snaps |

## SFX — Ambience beds (amb.*)

10 ids.

| id | files | longest (s) | bus | priority | voices | cooldown ms | KB | usage |
|---|---|---|---|---|---|---|---|---|
| `amb.barangay` | 1 | 10.00 | ambience | 5 | 1 | 0 | 123 | barangay ambience loop (seamless 10 s, stereo) |
| `amb.bpo` | 1 | 10.00 | ambience | 5 | 1 | 0 | 81 | bpo ambience loop (seamless 10 s, stereo) |
| `amb.cubao` | 1 | 10.00 | ambience | 5 | 1 | 0 | 104 | cubao ambience loop (seamless 10 s, stereo) |
| `amb.hall` | 1 | 10.00 | ambience | 5 | 1 | 0 | 79 | hall ambience loop (seamless 10 s, stereo) |
| `amb.kanto` | 1 | 10.00 | ambience | 5 | 1 | 0 | 93 | kanto ambience loop (seamless 10 s, stereo) |
| `amb.malacanang` | 1 | 10.00 | ambience | 5 | 1 | 0 | 87 | malacanang ambience loop (seamless 10 s, stereo) |
| `amb.manila_bay` | 1 | 10.00 | ambience | 5 | 1 | 0 | 90 | manila_bay ambience loop (seamless 10 s, stereo) |
| `amb.monumento` | 1 | 10.00 | ambience | 5 | 1 | 0 | 113 | monumento ambience loop (seamless 10 s, stereo) |
| `amb.night` | 1 | 10.00 | ambience | 5 | 1 | 0 | 154 | night ambience loop (seamless 10 s, stereo) |
| `amb.street` | 1 | 10.00 | ambience | 5 | 1 | 0 | 96 | street ambience loop (seamless 10 s, stereo) |

## SFX — Fighter voices and materials (f.<fighter>.*)

180 ids.

| id | files | longest (s) | bus | priority | voices | cooldown ms | KB | usage |
|---|---|---|---|---|---|---|---|---|
| `f.boy-bakal.dodge` | 1 | 0.25 | combat | 45 | 3 | 60 | 2 | fighter dodge |
| `f.boy-bakal.film.boots` | 3 | 0.33 | combat | 80 | 4 | 30 | 12 | film of a super: boots on gravel |
| `f.boy-bakal.film.collapse` | 1 | 2.45 | combat | 90 | 4 | 30 | 22 | film of a super: the building comes down |
| `f.boy-bakal.film.crack` | 1 | 1.08 | combat | 80 | 4 | 30 | 11 | film of a super: the crack runs up the building |
| `f.boy-bakal.film.drag` | 1 | 1.40 | combat | 80 | 4 | 30 | 14 | film of a super: the pipe dragged along the ground |
| `f.boy-bakal.film.pipe` | 1 | 1.10 | combat | 90 | 4 | 30 | 12 | film of a super: the pipe meets the pillar |
| `f.boy-bakal.film.rebar` | 1 | 0.72 | combat | 80 | 4 | 30 | 8 | film of a super: a steel bar stabs the ground |
| `f.boy-bakal.grunt.fall` | 1 | 1.60 | voice | 80 | 2 | 900 | 19 | knocked down or out |
| `f.boy-bakal.grunt.heavy` | 4 | 0.76 | voice | 66 | 2 | 350 | 29 | effort on a heavy attack, a special or a super |
| `f.boy-bakal.grunt.hurt` | 5 | 0.50 | voice | 60 | 2 | 200 | 22 | taking a blow |
| `f.boy-bakal.grunt.light` | 6 | 0.34 | voice | 58 | 2 | 170 | 21 | effort on a quick attack |
| `f.boy-bakal.guard` | 1 | 0.59 | combat | 52 | 3 | 60 | 6 | guard raised/blocked (fighter material) |
| `f.boy-bakal.hit.heavy` | 2 | 1.07 | combat | 62 | 3 | 60 | 19 | material layer of heavy blows |
| `f.boy-bakal.hit.light` | 3 | 0.63 | combat | 42 | 3 | 40 | 19 | material layer of light blows |
| `f.boy-bakal.hurt` | 2 | 0.24 | combat | 50 | 3 | 100 | 5 | hurt grunt (synthetic vocal-like, not words) |
| `f.boy-bakal.jump` | 1 | 0.27 | combat | 40 | 3 | 60 | 3 | fighter jump |
| `f.boy-bakal.land` | 1 | 0.59 | combat | 45 | 3 | 60 | 6 | fighter landing |
| `f.boy-bakal.passive_1` | 1 | 0.85 | combat | 55 | 1 | 80 | 9 | Heat stack level 1 |
| `f.boy-bakal.passive_2` | 1 | 1.20 | combat | 60 | 1 | 80 | 12 | Heat stack level 2 |
| `f.boy-bakal.passive_3` | 1 | 1.55 | combat | 65 | 1 | 80 | 17 | Heat stack level 3 |
| `f.boy-bakal.passive_max` | 1 | 2.00 | combat | 70 | 1 | 80 | 20 | Heat stack level MAX |
| `f.boy-bakal.step` | 3 | 0.12 | combat | 40 | 2 | 120 | 6 | fighter footstep |
| `f.boy-bakal.win` | 1 | 1.91 | combat | 60 | 1 | 500 | 18 | fighter win flourish |
| `f.hoardencia.dodge` | 1 | 0.25 | combat | 45 | 3 | 60 | 2 | fighter dodge |
| `f.hoardencia.film.avalanche` | 1 | 2.60 | combat | 90 | 4 | 30 | 23 | film of a super: everything falls |
| `f.hoardencia.film.box` | 1 | 0.73 | combat | 90 | 4 | 30 | 7 | film of a super: a box lands |
| `f.hoardencia.film.creak` | 1 | 2.35 | combat | 80 | 4 | 30 | 21 | film of a super: the shelf starts to give |
| `f.hoardencia.film.slide` | 1 | 1.00 | combat | 80 | 4 | 30 | 10 | film of a super: the box comes off the shelf |
| `f.hoardencia.grunt.fall` | 1 | 1.60 | voice | 80 | 2 | 900 | 18 | knocked down or out |
| `f.hoardencia.grunt.heavy` | 3 | 0.85 | voice | 66 | 2 | 350 | 28 | effort on a heavy attack, a special or a super |
| `f.hoardencia.grunt.hurt` | 3 | 0.43 | voice | 60 | 2 | 200 | 12 | taking a blow |
| `f.hoardencia.grunt.light` | 5 | 0.29 | voice | 58 | 2 | 170 | 16 | effort on a quick attack |
| `f.hoardencia.guard` | 1 | 0.15 | combat | 52 | 3 | 60 | 2 | guard raised/blocked (fighter material) |
| `f.hoardencia.hit.heavy` | 2 | 0.20 | combat | 62 | 3 | 60 | 6 | material layer of heavy blows |
| `f.hoardencia.hit.light` | 3 | 0.15 | combat | 42 | 3 | 40 | 7 | material layer of light blows |
| `f.hoardencia.hurt` | 2 | 0.24 | combat | 50 | 3 | 100 | 4 | hurt grunt (synthetic vocal-like, not words) |
| `f.hoardencia.jump` | 1 | 0.27 | combat | 40 | 3 | 60 | 3 | fighter jump |
| `f.hoardencia.land` | 1 | 0.50 | combat | 45 | 3 | 60 | 4 | fighter landing |
| `f.hoardencia.passive_1` | 1 | 0.29 | combat | 55 | 1 | 80 | 3 | Stock stack level 1 |
| `f.hoardencia.passive_2` | 1 | 0.38 | combat | 60 | 1 | 80 | 4 | Stock stack level 2 |
| `f.hoardencia.passive_3` | 1 | 0.47 | combat | 65 | 1 | 80 | 5 | Stock stack level 3 |
| `f.hoardencia.passive_max` | 1 | 0.95 | combat | 70 | 1 | 80 | 12 | Stock stack level MAX |
| `f.hoardencia.spend` | 1 | 0.85 | combat | 55 | 3 | 80 | 7 | Stock spent (cake taken out of bag) |
| `f.hoardencia.step` | 3 | 0.17 | combat | 40 | 2 | 120 | 6 | fighter footstep |
| `f.hoardencia.win` | 1 | 1.25 | combat | 60 | 1 | 500 | 10 | fighter win flourish |
| `f.lola-volta.dodge` | 1 | 0.25 | combat | 45 | 3 | 60 | 2 | fighter dodge |
| `f.lola-volta.film.armor` | 1 | 0.69 | combat | 90 | 4 | 30 | 7 | film of a super: a plate locks on |
| `f.lola-volta.film.engine` | 1 | 1.82 | combat | 80 | 4 | 30 | 18 | film of a super: the e-bike starts |
| `f.lola-volta.film.horn` | 1 | 1.31 | combat | 80 | 4 | 30 | 16 | film of a super: the horn |
| `f.lola-volta.film.lightning` | 1 | 2.50 | combat | 90 | 4 | 30 | 22 | film of a super: lightning strikes |
| `f.lola-volta.film.rise` | 1 | 2.30 | combat | 80 | 4 | 30 | 21 | film of a super: the robot stands up |
| `f.lola-volta.film.stomp` | 1 | 1.60 | combat | 90 | 4 | 30 | 14 | film of a super: the robot's foot lands |
| `f.lola-volta.grunt.fall` | 1 | 1.60 | voice | 80 | 2 | 900 | 18 | knocked down or out |
| `f.lola-volta.grunt.heavy` | 3 | 0.85 | voice | 66 | 2 | 350 | 27 | effort on a heavy attack, a special or a super |
| `f.lola-volta.grunt.hurt` | 4 | 0.50 | voice | 60 | 2 | 200 | 21 | taking a blow |
| `f.lola-volta.grunt.light` | 4 | 0.23 | voice | 58 | 2 | 170 | 11 | effort on a quick attack |
| `f.lola-volta.guard` | 1 | 0.13 | combat | 52 | 3 | 60 | 2 | guard raised/blocked (fighter material) |
| `f.lola-volta.hit.heavy` | 2 | 0.20 | combat | 62 | 3 | 60 | 5 | material layer of heavy blows |
| `f.lola-volta.hit.light` | 3 | 0.14 | combat | 42 | 3 | 40 | 5 | material layer of light blows |
| `f.lola-volta.hurt` | 2 | 0.24 | combat | 50 | 3 | 100 | 4 | hurt grunt (synthetic vocal-like, not words) |
| `f.lola-volta.jump` | 1 | 0.27 | combat | 40 | 3 | 60 | 3 | fighter jump |
| `f.lola-volta.land` | 1 | 0.50 | combat | 45 | 3 | 60 | 4 | fighter landing |
| `f.lola-volta.passive_1` | 1 | 0.50 | combat | 55 | 1 | 80 | 7 | Charge stack level 1 |
| `f.lola-volta.passive_2` | 1 | 0.52 | combat | 60 | 1 | 80 | 7 | Charge stack level 2 |
| `f.lola-volta.passive_3` | 1 | 0.57 | combat | 65 | 1 | 80 | 7 | Charge stack level 3 |
| `f.lola-volta.passive_max` | 1 | 1.71 | combat | 70 | 1 | 80 | 15 | Charge stack level MAX |
| `f.lola-volta.step` | 3 | 0.12 | combat | 40 | 2 | 120 | 5 | fighter footstep |
| `f.lola-volta.win` | 1 | 1.80 | combat | 60 | 1 | 500 | 18 | fighter win flourish |
| `f.marites.dodge` | 1 | 0.25 | combat | 45 | 3 | 60 | 2 | fighter dodge |
| `f.marites.film.murmur` | 1 | 2.93 | combat | 80 | 4 | 30 | 27 | film of a super: gossip going round the street |
| `f.marites.film.shutters` | 1 | 1.48 | combat | 80 | 4 | 30 | 14 | film of a super: windows opening down the street |
| `f.marites.grunt.fall` | 1 | 1.60 | voice | 80 | 2 | 900 | 18 | knocked down or out |
| `f.marites.grunt.heavy` | 3 | 0.85 | voice | 66 | 2 | 350 | 29 | effort on a heavy attack, a special or a super |
| `f.marites.grunt.hurt` | 4 | 0.50 | voice | 60 | 2 | 200 | 21 | taking a blow |
| `f.marites.grunt.light` | 3 | 0.34 | voice | 58 | 2 | 170 | 11 | effort on a quick attack |
| `f.marites.guard` | 1 | 0.08 | combat | 52 | 3 | 60 | 1 | guard raised/blocked (fighter material) |
| `f.marites.hit.heavy` | 2 | 0.20 | combat | 62 | 3 | 60 | 5 | material layer of heavy blows |
| `f.marites.hit.light` | 3 | 0.08 | combat | 42 | 3 | 40 | 4 | material layer of light blows |
| `f.marites.hurt` | 2 | 0.24 | combat | 50 | 3 | 100 | 4 | hurt grunt (synthetic vocal-like, not words) |
| `f.marites.jump` | 1 | 0.27 | combat | 40 | 3 | 60 | 3 | fighter jump |
| `f.marites.land` | 1 | 0.50 | combat | 45 | 3 | 60 | 4 | fighter landing |
| `f.marites.passive_1` | 1 | 0.50 | combat | 55 | 1 | 80 | 5 | Rumor stack level 1 |
| `f.marites.passive_2` | 1 | 0.64 | combat | 60 | 1 | 80 | 6 | Rumor stack level 2 |
| `f.marites.passive_3` | 1 | 0.78 | combat | 65 | 1 | 80 | 7 | Rumor stack level 3 |
| `f.marites.passive_max` | 1 | 0.95 | combat | 70 | 1 | 80 | 11 | Rumor stack level MAX |
| `f.marites.step` | 3 | 0.08 | combat | 40 | 2 | 120 | 4 | fighter footstep |
| `f.marites.win` | 1 | 1.30 | combat | 60 | 1 | 500 | 12 | fighter win flourish |
| `f.mayor-bulsa.dodge` | 1 | 0.25 | combat | 45 | 3 | 60 | 2 | fighter dodge |
| `f.mayor-bulsa.film.coins` | 1 | 1.49 | combat | 80 | 4 | 30 | 16 | film of a super: coins fall out |
| `f.mayor-bulsa.film.giant` | 1 | 2.50 | combat | 90 | 4 | 30 | 22 | film of a super: the giant stamp lands |
| `f.mayor-bulsa.film.stamp` | 1 | 0.40 | combat | 90 | 4 | 30 | 4 | film of a super: the stamp |
| `f.mayor-bulsa.film.storm` | 1 | 2.75 | combat | 80 | 4 | 30 | 24 | film of a super: something enormous comes over the city |
| `f.mayor-bulsa.grunt.fall` | 1 | 1.60 | voice | 80 | 2 | 900 | 17 | knocked down or out |
| `f.mayor-bulsa.grunt.heavy` | 3 | 0.85 | voice | 66 | 2 | 350 | 26 | effort on a heavy attack, a special or a super |
| `f.mayor-bulsa.grunt.hurt` | 4 | 0.32 | voice | 60 | 2 | 200 | 13 | taking a blow |
| `f.mayor-bulsa.grunt.light` | 4 | 0.34 | voice | 58 | 2 | 170 | 13 | effort on a quick attack |
| `f.mayor-bulsa.guard` | 1 | 0.31 | combat | 52 | 3 | 60 | 4 | guard raised/blocked (fighter material) |
| `f.mayor-bulsa.hit.heavy` | 2 | 0.31 | combat | 62 | 3 | 60 | 8 | material layer of heavy blows |
| `f.mayor-bulsa.hit.light` | 3 | 0.31 | combat | 42 | 3 | 40 | 13 | material layer of light blows |
| `f.mayor-bulsa.hurt` | 2 | 0.24 | combat | 50 | 3 | 100 | 5 | hurt grunt (synthetic vocal-like, not words) |
| `f.mayor-bulsa.jump` | 1 | 0.27 | combat | 40 | 3 | 60 | 3 | fighter jump |
| `f.mayor-bulsa.land` | 1 | 0.50 | combat | 45 | 3 | 60 | 5 | fighter landing |
| `f.mayor-bulsa.passive_1` | 1 | 0.45 | combat | 55 | 1 | 80 | 6 | Fund stack level 1 |
| `f.mayor-bulsa.passive_2` | 1 | 0.52 | combat | 60 | 1 | 80 | 7 | Fund stack level 2 |
| `f.mayor-bulsa.passive_3` | 1 | 0.59 | combat | 65 | 1 | 80 | 8 | Fund stack level 3 |
| `f.mayor-bulsa.passive_max` | 1 | 1.96 | combat | 70 | 1 | 80 | 22 | Fund stack level MAX |
| `f.mayor-bulsa.spend` | 1 | 0.72 | combat | 55 | 3 | 80 | 10 | Funds spent (cash count flick + coin) |
| `f.mayor-bulsa.step` | 3 | 0.06 | combat | 40 | 2 | 120 | 4 | fighter footstep |
| `f.mayor-bulsa.win` | 1 | 1.79 | combat | 60 | 1 | 500 | 21 | fighter win flourish |
| `f.promptita.dodge` | 1 | 0.25 | combat | 45 | 3 | 60 | 2 | fighter dodge |
| `f.promptita.film.beast` | 1 | 2.12 | combat | 90 | 4 | 30 | 21 | film of a super: the winged cat roars |
| `f.promptita.film.enter` | 1 | 0.28 | combat | 80 | 4 | 30 | 4 | film of a super: the enter key |
| `f.promptita.film.jam` | 1 | 1.00 | combat | 80 | 4 | 30 | 10 | film of a super: the machine hangs |
| `f.promptita.film.paint` | 1 | 1.37 | combat | 80 | 4 | 30 | 13 | film of a super: the picture paints itself |
| `f.promptita.film.typing` | 1 | 1.26 | combat | 80 | 4 | 30 | 16 | film of a super: typing the prompt |
| `f.promptita.generate` | 1 | 1.86 | combat | 60 | 3 | 100 | 17 | skill appears |
| `f.promptita.glitch_fail` | 1 | 0.70 | combat | 60 | 3 | 100 | 7 | generation interrupted |
| `f.promptita.grunt.fall` | 1 | 1.60 | voice | 80 | 2 | 900 | 18 | knocked down or out |
| `f.promptita.grunt.heavy` | 3 | 0.85 | voice | 66 | 2 | 350 | 28 | effort on a heavy attack, a special or a super |
| `f.promptita.grunt.hurt` | 4 | 0.31 | voice | 60 | 2 | 200 | 15 | taking a blow |
| `f.promptita.grunt.light` | 6 | 0.19 | voice | 58 | 2 | 170 | 15 | effort on a quick attack |
| `f.promptita.guard` | 1 | 0.12 | combat | 52 | 3 | 60 | 2 | guard raised/blocked (fighter material) |
| `f.promptita.hit.heavy` | 2 | 0.20 | combat | 62 | 3 | 60 | 5 | material layer of heavy blows |
| `f.promptita.hit.light` | 3 | 0.12 | combat | 42 | 3 | 40 | 5 | material layer of light blows |
| `f.promptita.hurt` | 2 | 0.24 | combat | 50 | 3 | 100 | 5 | hurt grunt (synthetic vocal-like, not words) |
| `f.promptita.jump` | 1 | 0.27 | combat | 40 | 3 | 60 | 3 | fighter jump |
| `f.promptita.land` | 1 | 0.50 | combat | 45 | 3 | 60 | 4 | fighter landing |
| `f.promptita.passive_1` | 1 | 0.50 | combat | 55 | 1 | 80 | 6 | Token stack level 1 |
| `f.promptita.passive_2` | 1 | 0.59 | combat | 60 | 1 | 80 | 7 | Token stack level 2 |
| `f.promptita.passive_3` | 1 | 0.68 | combat | 65 | 1 | 80 | 8 | Token stack level 3 |
| `f.promptita.passive_max` | 1 | 1.96 | combat | 70 | 1 | 80 | 18 | Token stack level MAX |
| `f.promptita.step` | 3 | 0.05 | combat | 40 | 2 | 120 | 3 | fighter footstep |
| `f.promptita.twin` | 1 | 0.57 | combat | 60 | 3 | 100 | 6 | duplicated attack: delayed detuned echo |
| `f.promptita.typing` | 1 | 0.41 | combat | 45 | 3 | 100 | 6 | typing taps |
| `f.promptita.win` | 1 | 1.38 | combat | 60 | 1 | 500 | 13 | fighter win flourish |
| `f.suga-roll.dodge` | 1 | 0.25 | combat | 45 | 3 | 60 | 2 | fighter dodge |
| `f.suga-roll.film.coin` | 1 | 0.92 | combat | 80 | 4 | 30 | 10 | film of a super: a coin goes in |
| `f.suga-roll.film.heart` | 1 | 1.26 | combat | 80 | 4 | 30 | 11 | film of a super: the heart before the last reel |
| `f.suga-roll.film.lever` | 1 | 0.70 | combat | 90 | 4 | 30 | 7 | film of a super: the lever comes down |
| `f.suga-roll.film.pour` | 1 | 3.25 | combat | 80 | 4 | 30 | 31 | film of a super: the machine pays out |
| `f.suga-roll.film.reels` | 1 | 2.36 | combat | 80 | 4 | 30 | 27 | film of a super: the reels spin |
| `f.suga-roll.film.stop` | 1 | 0.92 | combat | 90 | 4 | 30 | 10 | film of a super: a reel stops dead |
| `f.suga-roll.grunt.fall` | 1 | 1.60 | voice | 80 | 2 | 900 | 19 | knocked down or out |
| `f.suga-roll.grunt.heavy` | 4 | 0.85 | voice | 66 | 2 | 350 | 31 | effort on a heavy attack, a special or a super |
| `f.suga-roll.grunt.hurt` | 4 | 0.50 | voice | 60 | 2 | 200 | 21 | taking a blow |
| `f.suga-roll.grunt.light` | 6 | 0.20 | voice | 58 | 2 | 170 | 16 | effort on a quick attack |
| `f.suga-roll.guard` | 1 | 0.26 | combat | 52 | 3 | 60 | 4 | guard raised/blocked (fighter material) |
| `f.suga-roll.hit.heavy` | 2 | 0.26 | combat | 62 | 3 | 60 | 8 | material layer of heavy blows |
| `f.suga-roll.hit.light` | 3 | 0.26 | combat | 42 | 3 | 40 | 11 | material layer of light blows |
| `f.suga-roll.hurt` | 2 | 0.24 | combat | 50 | 3 | 100 | 5 | hurt grunt (synthetic vocal-like, not words) |
| `f.suga-roll.jump` | 1 | 0.27 | combat | 40 | 3 | 60 | 3 | fighter jump |
| `f.suga-roll.land` | 1 | 0.50 | combat | 45 | 3 | 60 | 5 | fighter landing |
| `f.suga-roll.passive_1` | 1 | 0.62 | combat | 55 | 1 | 80 | 8 | Scatter stack level 1 |
| `f.suga-roll.passive_2` | 1 | 0.81 | combat | 60 | 1 | 80 | 10 | Scatter stack level 2 |
| `f.suga-roll.passive_3` | 1 | 1.00 | combat | 65 | 1 | 80 | 12 | Scatter stack level 3 |
| `f.suga-roll.passive_max` | 1 | 2.00 | combat | 70 | 1 | 80 | 24 | Scatter stack level MAX |
| `f.suga-roll.step` | 3 | 0.09 | combat | 40 | 2 | 120 | 5 | fighter footstep |
| `f.suga-roll.win` | 1 | 1.84 | combat | 60 | 1 | 500 | 21 | fighter win flourish |
| `f.tomas-tagay.dodge` | 1 | 0.25 | combat | 45 | 3 | 60 | 2 | fighter dodge |
| `f.tomas-tagay.drink` | 1 | 0.90 | combat | 50 | 3 | 100 | 10 | drink: gulps + bottle clink + 'ahh' |
| `f.tomas-tagay.film.amps` | 1 | 2.00 | combat | 80 | 4 | 30 | 19 | film of a super: the speakers come on |
| `f.tomas-tagay.film.blast` | 1 | 2.50 | combat | 90 | 4 | 30 | 21 | film of a super: the singing blows through the hall |
| `f.tomas-tagay.film.gulp` | 1 | 1.10 | combat | 80 | 4 | 30 | 10 | film of a super: one more drink |
| `f.tomas-tagay.film.roll` | 1 | 1.15 | combat | 80 | 4 | 30 | 11 | film of a super: drum roll and cymbal for the score |
| `f.tomas-tagay.grunt.fall` | 1 | 1.60 | voice | 80 | 2 | 900 | 17 | knocked down or out |
| `f.tomas-tagay.grunt.heavy` | 3 | 0.85 | voice | 66 | 2 | 350 | 27 | effort on a heavy attack, a special or a super |
| `f.tomas-tagay.grunt.hurt` | 3 | 0.41 | voice | 60 | 2 | 200 | 11 | taking a blow |
| `f.tomas-tagay.grunt.light` | 4 | 0.29 | voice | 58 | 2 | 170 | 12 | effort on a quick attack |
| `f.tomas-tagay.guard` | 1 | 0.20 | combat | 52 | 3 | 60 | 2 | guard raised/blocked (fighter material) |
| `f.tomas-tagay.hit.heavy` | 2 | 0.28 | combat | 62 | 3 | 60 | 5 | material layer of heavy blows |
| `f.tomas-tagay.hit.light` | 3 | 0.20 | combat | 42 | 3 | 40 | 7 | material layer of light blows |
| `f.tomas-tagay.hurt` | 2 | 0.24 | combat | 50 | 3 | 100 | 5 | hurt grunt (synthetic vocal-like, not words) |
| `f.tomas-tagay.jump` | 1 | 0.27 | combat | 40 | 3 | 60 | 3 | fighter jump |
| `f.tomas-tagay.land` | 1 | 0.50 | combat | 45 | 3 | 60 | 4 | fighter landing |
| `f.tomas-tagay.passive_1` | 1 | 0.45 | combat | 55 | 1 | 80 | 6 | Tipsy stack level 1 |
| `f.tomas-tagay.passive_2` | 1 | 0.50 | combat | 60 | 1 | 80 | 7 | Tipsy stack level 2 |
| `f.tomas-tagay.passive_3` | 1 | 0.60 | combat | 65 | 1 | 80 | 7 | Tipsy stack level 3 |
| `f.tomas-tagay.passive_max` | 1 | 1.43 | combat | 70 | 1 | 80 | 14 | Tipsy stack level MAX |
| `f.tomas-tagay.step` | 3 | 0.09 | combat | 40 | 2 | 120 | 4 | fighter footstep |
| `f.tomas-tagay.win` | 1 | 1.55 | combat | 60 | 1 | 500 | 15 | fighter win flourish |

## SFX — Move signatures (m.<fighter>.<move>)

104 ids.

| id | files | longest (s) | bus | priority | voices | cooldown ms | KB | usage |
|---|---|---|---|---|---|---|---|---|
| `m.boy-bakal.bonus` | 1 | 1.56 | combat | 88 | 1 | 60 | 14 | Boy Bakal - Rebar Rise (Super) |
| `m.boy-bakal.demo` | 1 | 3.00 | combat | 88 | 1 | 60 | 26 | Boy Bakal - Demolition Day (Super) |
| `m.boy-bakal.grab` | 1 | 0.88 | combat | 50 | 2 | 60 | 9 | Boy Bakal - Site Eviction (Attack) |
| `m.boy-bakal.ground` | 1 | 1.39 | combat | 58 | 2 | 60 | 11 | Boy Bakal - Groundbreaker (Special) |
| `m.boy-bakal.heavy` | 1 | 1.60 | combat | 62 | 2 | 60 | 15 | Boy Bakal - Pile Driver (Attack) |
| `m.boy-bakal.late` | 1 | 1.60 | combat | 62 | 2 | 60 | 15 | Boy Bakal - Late Shift (Attack) |
| `m.boy-bakal.mid` | 1 | 1.56 | combat | 50 | 2 | 60 | 13 | Boy Bakal - Steel Swing (Attack) |
| `m.boy-bakal.overtime` | 1 | 1.45 | combat | 88 | 1 | 60 | 14 | Boy Bakal - Overtime (Super) |
| `m.boy-bakal.parry` | 1 | 1.30 | combat | 55 | 2 | 60 | 16 | Boy Bakal - Hard Hat Parry (Defense) |
| `m.boy-bakal.pipe` | 1 | 1.10 | combat | 58 | 2 | 60 | 9 | Boy Bakal - Pipe Toss (Special) |
| `m.boy-bakal.quick` | 2 | 0.76 | combat | 50 | 2 | 60 | 15 | Boy Bakal - Pipe Jab (Attack) |
| `m.boy-bakal.smoke` | 1 | 1.10 | combat | 58 | 2 | 60 | 11 | Boy Bakal - Smoke Break (Special) |
| `m.boy-bakal.splash` | 1 | 1.38 | combat | 58 | 2 | 60 | 10 | Boy Bakal - Energy Splash (Special) |
| `m.hoardencia.avalanche` | 1 | 3.00 | combat | 88 | 1 | 60 | 21 | Hoardencia - Warehouse Avalanche (Super) |
| `m.hoardencia.bonus` | 1 | 1.28 | combat | 88 | 1 | 60 | 9 | Hoardencia - Bulk Discount (Super) |
| `m.hoardencia.cake` | 1 | 1.21 | combat | 58 | 2 | 60 | 9 | Hoardencia - Bundt Bomb (Special) |
| `m.hoardencia.cart` | 1 | 1.33 | combat | 58 | 2 | 60 | 10 | Hoardencia - Cart Shove (Special) |
| `m.hoardencia.choco` | 1 | 1.33 | combat | 58 | 2 | 60 | 9 | Hoardencia - Choco Roller (Special) |
| `m.hoardencia.grab` | 1 | 0.67 | combat | 50 | 2 | 60 | 6 | Hoardencia - That’s Mine! (Attack) |
| `m.hoardencia.heavy` | 1 | 1.60 | combat | 62 | 2 | 60 | 12 | Hoardencia - Family Size (Attack) |
| `m.hoardencia.late` | 1 | 1.60 | combat | 62 | 2 | 60 | 12 | Hoardencia - Checking the Label (Attack) |
| `m.hoardencia.mid` | 1 | 1.28 | combat | 50 | 2 | 60 | 9 | Hoardencia - Bag Swing (Attack) |
| `m.hoardencia.panic` | 1 | 2.83 | combat | 88 | 1 | 60 | 21 | Hoardencia - Panic Buying (Super) |
| `m.hoardencia.parry` | 1 | 1.30 | combat | 55 | 2 | 60 | 15 | Hoardencia - Members Only (Defense) |
| `m.hoardencia.quick` | 2 | 0.63 | combat | 50 | 2 | 60 | 10 | Hoardencia - Elbow Out (Attack) |
| `m.hoardencia.taste` | 1 | 0.70 | combat | 58 | 2 | 60 | 7 | Hoardencia - Free Taste (Special) |
| `m.lola-volta.beam` | 1 | 1.41 | combat | 58 | 2 | 60 | 12 | Lola Volta - High Beam (Special) |
| `m.lola-volta.bonus` | 1 | 1.10 | combat | 88 | 1 | 60 | 10 | Lola Volta - Wheelie (Super) |
| `m.lola-volta.charge` | 1 | 0.85 | combat | 58 | 2 | 60 | 9 | Lola Volta - Quick Charge (Special) |
| `m.lola-volta.grab` | 1 | 0.67 | combat | 50 | 2 | 60 | 5 | Lola Volta - Free Ride (Attack) |
| `m.lola-volta.heavy` | 1 | 1.60 | combat | 62 | 2 | 60 | 13 | Lola Volta - Robo Slam (Attack) |
| `m.lola-volta.late` | 1 | 1.60 | combat | 62 | 2 | 60 | 14 | Lola Volta - Left Signal, Right Turn (Attack) |
| `m.lola-volta.market` | 1 | 1.16 | combat | 58 | 2 | 60 | 8 | Lola Volta - Market Day (Special) |
| `m.lola-volta.mecha` | 1 | 1.91 | combat | 88 | 1 | 60 | 16 | Lola Volta - Mecha Lola (Super) |
| `m.lola-volta.mid` | 1 | 1.28 | combat | 50 | 2 | 60 | 9 | Lola Volta - Tail Swing (Attack) |
| `m.lola-volta.parry` | 1 | 1.30 | combat | 55 | 2 | 60 | 15 | Lola Volta - Horn Blast (Defense) |
| `m.lola-volta.quick` | 2 | 0.63 | combat | 50 | 2 | 60 | 10 | Lola Volta - Bumper Tap (Attack) |
| `m.lola-volta.trap` | 1 | 0.65 | combat | 58 | 2 | 60 | 8 | Lola Volta - Live Wire (Special) |
| `m.lola-volta.wheel` | 1 | 3.00 | combat | 88 | 1 | 60 | 23 | Lola Volta - High Voltage Wheel (Super) |
| `m.marites.bonus` | 1 | 1.28 | combat | 88 | 1 | 60 | 8 | Marites - Hot Tea (Super) |
| `m.marites.boost` | 1 | 0.75 | combat | 58 | 2 | 60 | 7 | Marites - Eavesdrop (Special) |
| `m.marites.grab` | 1 | 0.67 | combat | 50 | 2 | 60 | 5 | Marites - Ear Pinch (Attack) |
| `m.marites.gust` | 1 | 1.33 | combat | 58 | 2 | 60 | 9 | Marites - Fan Gust (Special) |
| `m.marites.heavy` | 1 | 1.60 | combat | 62 | 2 | 60 | 12 | Marites - Washboard Slam (Attack) |
| `m.marites.late` | 1 | 1.60 | combat | 62 | 2 | 60 | 12 | Marites - Wait, There’s More! (Attack) |
| `m.marites.laundry` | 1 | 2.93 | combat | 88 | 1 | 60 | 24 | Marites - Laundry Day (Super) |
| `m.marites.mid` | 1 | 1.28 | combat | 50 | 2 | 60 | 8 | Marites - Towel Whip (Attack) |
| `m.marites.parry` | 1 | 1.30 | combat | 55 | 2 | 60 | 15 | Marites - Talk to the Fan (Defense) |
| `m.marites.quick` | 2 | 0.63 | combat | 50 | 2 | 60 | 10 | Marites - Fan Slap (Attack) |
| `m.marites.rumor` | 1 | 1.09 | combat | 58 | 2 | 60 | 8 | Marites - Spread Rumor (Special) |
| `m.marites.town` | 1 | 3.00 | combat | 88 | 1 | 60 | 22 | Marites - Talk of the Town (Super) |
| `m.marites.trap` | 1 | 0.56 | combat | 58 | 2 | 60 | 7 | Marites - Soap Spill (Special) |
| `m.mayor-bulsa.approved` | 1 | 3.00 | combat | 88 | 1 | 60 | 26 | Mayor Cashiano Bulsa - APPROVED! (Super) |
| `m.mayor-bulsa.bodyguard` | 1 | 0.81 | combat | 58 | 2 | 60 | 10 | Mayor Cashiano Bulsa - Bodyguard (Special) |
| `m.mayor-bulsa.bonus` | 1 | 1.28 | combat | 88 | 1 | 60 | 10 | Mayor Cashiano Bulsa - Landslide Win (Super) |
| `m.mayor-bulsa.bribe` | 1 | 1.09 | combat | 58 | 2 | 60 | 7 | Mayor Cashiano Bulsa - Bribe (Special) |
| `m.mayor-bulsa.grab` | 1 | 0.67 | combat | 50 | 2 | 60 | 6 | Mayor Cashiano Bulsa - Shakedown (Attack) |
| `m.mayor-bulsa.heavy` | 1 | 1.60 | combat | 62 | 2 | 60 | 12 | Mayor Cashiano Bulsa - Rubber Stamp (Attack) |
| `m.mayor-bulsa.late` | 1 | 1.60 | combat | 62 | 2 | 60 | 13 | Mayor Cashiano Bulsa - Under Review (Attack) |
| `m.mayor-bulsa.law` | 1 | 1.24 | combat | 88 | 1 | 60 | 15 | Mayor Cashiano Bulsa - New Ordinance (Super) |
| `m.mayor-bulsa.mid` | 1 | 1.28 | combat | 50 | 2 | 60 | 10 | Mayor Cashiano Bulsa - Briefcase Swing (Attack) |
| `m.mayor-bulsa.parry` | 1 | 1.30 | combat | 55 | 2 | 60 | 15 | Mayor Cashiano Bulsa - Request Denied (Defense) |
| `m.mayor-bulsa.quick` | 2 | 0.63 | combat | 50 | 2 | 60 | 12 | Mayor Cashiano Bulsa - Ring Jab (Attack) |
| `m.mayor-bulsa.ribbon` | 1 | 1.16 | combat | 58 | 2 | 60 | 8 | Mayor Cashiano Bulsa - Ribbon Cutting (Special) |
| `m.mayor-bulsa.tape` | 1 | 1.41 | combat | 58 | 2 | 60 | 11 | Mayor Cashiano Bulsa - Red Tape (Special) |
| `m.promptita.bonus` | 1 | 1.28 | combat | 88 | 1 | 60 | 8 | Promptita - Upscale (Super) |
| `m.promptita.cat` | 1 | 1.16 | combat | 58 | 2 | 60 | 8 | Promptita - Winged Cat (Special) |
| `m.promptita.copy` | 1 | 1.16 | combat | 58 | 2 | 60 | 9 | Promptita - Copy-Paste (Special) |
| `m.promptita.grab` | 1 | 0.67 | combat | 50 | 2 | 60 | 5 | Promptita - Forced Selfie (Attack) |
| `m.promptita.heavy` | 1 | 1.60 | combat | 62 | 2 | 60 | 12 | Promptita - Heel Drop (Attack) |
| `m.promptita.late` | 1 | 1.60 | combat | 62 | 2 | 60 | 13 | Promptita - Loading... (Attack) |
| `m.promptita.master` | 1 | 3.00 | combat | 88 | 1 | 60 | 24 | Promptita - Masterpiece (Super) |
| `m.promptita.mid` | 1 | 1.28 | combat | 50 | 2 | 60 | 8 | Promptita - Sleeve Slash (Attack) |
| `m.promptita.parry` | 1 | 1.30 | combat | 55 | 2 | 60 | 13 | Promptita - Access Denied (Defense) |
| `m.promptita.quick` | 2 | 0.63 | combat | 50 | 2 | 60 | 10 | Promptita - Phone Flash (Attack) |
| `m.promptita.twin` | 1 | 0.57 | combat | 88 | 1 | 60 | 6 | Promptita - Duplicate (Super) |
| `m.promptita.undo` | 1 | 0.55 | combat | 58 | 2 | 60 | 6 | Promptita - Undo (Special) |
| `m.promptita.wall` | 1 | 0.61 | combat | 58 | 2 | 60 | 8 | Promptita - Golden Wall (Special) |
| `m.suga-roll.allin` | 1 | 3.00 | combat | 88 | 1 | 60 | 31 | Suga-Roll - All In (Super) |
| `m.suga-roll.bonus` | 1 | 1.28 | combat | 88 | 1 | 60 | 10 | Suga-Roll - Bonus Round (Super) |
| `m.suga-roll.boost` | 1 | 0.93 | combat | 58 | 2 | 60 | 12 | Suga-Roll - Power Bank Boost (Special) |
| `m.suga-roll.coins` | 1 | 1.33 | combat | 58 | 2 | 60 | 9 | Suga-Roll - Coin Scatter (Special) |
| `m.suga-roll.grab` | 1 | 0.67 | combat | 50 | 2 | 60 | 7 | Suga-Roll - Borrow Money (Attack) |
| `m.suga-roll.heavy` | 1 | 1.60 | combat | 62 | 2 | 60 | 14 | Suga-Roll - Lever Pull (Attack) |
| `m.suga-roll.jackpot` | 1 | 3.00 | combat | 88 | 1 | 60 | 31 | Suga-Roll - Jackpot 777 (Super) |
| `m.suga-roll.late` | 1 | 1.60 | combat | 62 | 2 | 60 | 13 | Suga-Roll - Slow Spin (Attack) |
| `m.suga-roll.mid` | 1 | 1.28 | combat | 50 | 2 | 60 | 10 | Suga-Roll - Slipper Kick (Attack) |
| `m.suga-roll.parry` | 1 | 1.30 | combat | 55 | 2 | 60 | 14 | Suga-Roll - Double or Nothing (Defense) |
| `m.suga-roll.quick` | 2 | 0.63 | combat | 50 | 2 | 60 | 13 | Suga-Roll - Quick Tap (Attack) |
| `m.suga-roll.reel` | 1 | 1.09 | combat | 58 | 2 | 60 | 8 | Suga-Roll - Reel Shot (Special) |
| `m.suga-roll.trap` | 1 | 0.64 | combat | 58 | 2 | 60 | 8 | Suga-Roll - Bonus Trap (Special) |
| `m.tomas-tagay.bonus` | 1 | 1.28 | combat | 88 | 1 | 60 | 8 | Tomas Tagay - One for the Road (Super) |
| `m.tomas-tagay.buddy` | 1 | 0.68 | combat | 58 | 2 | 60 | 8 | Tomas Tagay - Drinking Buddy (Special) |
| `m.tomas-tagay.chair` | 1 | 1.25 | combat | 58 | 2 | 60 | 9 | Tomas Tagay - Flying Chair (Special) |
| `m.tomas-tagay.drink` | 1 | 0.85 | combat | 58 | 2 | 60 | 8 | Tomas Tagay - Bottoms Up (Special) |
| `m.tomas-tagay.grab` | 1 | 0.67 | combat | 50 | 2 | 60 | 5 | Tomas Tagay - Come Here (Attack) |
| `m.tomas-tagay.heavy` | 1 | 1.60 | combat | 62 | 2 | 60 | 12 | Tomas Tagay - Belly Flop (Attack) |
| `m.tomas-tagay.karaoke` | 1 | 3.00 | combat | 88 | 1 | 60 | 25 | Tomas Tagay - Karaoke Night (Super) |
| `m.tomas-tagay.lastround` | 1 | 3.00 | combat | 88 | 1 | 60 | 24 | Tomas Tagay - Last Round (Super) |
| `m.tomas-tagay.late` | 1 | 1.60 | combat | 62 | 2 | 60 | 12 | Tomas Tagay - Fake Nap (Attack) |
| `m.tomas-tagay.mid` | 1 | 1.28 | combat | 50 | 2 | 60 | 8 | Tomas Tagay - Chair Swing (Attack) |
| `m.tomas-tagay.parry` | 1 | 1.30 | combat | 55 | 2 | 60 | 14 | Tomas Tagay - Towel Snap (Defense) |
| `m.tomas-tagay.quick` | 2 | 0.63 | combat | 50 | 2 | 60 | 10 | Tomas Tagay - Lazy Backhand (Attack) |
| `m.tomas-tagay.spray` | 1 | 1.34 | combat | 58 | 2 | 60 | 10 | Tomas Tagay - Beer Spray (Special) |

## SFX — Stage reaction one-shots (stage.*)

17 ids.

| id | files | longest (s) | bus | priority | voices | cooldown ms | KB | usage |
|---|---|---|---|---|---|---|---|---|
| `stage.amp_thump` | 2 | 0.50 | ambience | 20 | 2 | 400 | 9 | amp thump through wall |
| `stage.barrier_rattle` | 2 | 0.82 | ambience | 20 | 2 | 400 | 19 | barrier rattles |
| `stage.birds` | 2 | 0.48 | ambience | 20 | 2 | 400 | 11 | birds scatter |
| `stage.bottles_rattle` | 2 | 0.79 | ambience | 20 | 2 | 400 | 19 | bottles rattle |
| `stage.crowd_cheer` | 2 | 1.50 | ambience | 20 | 2 | 400 | 28 | crowd cheer |
| `stage.crowd_gasp` | 2 | 1.25 | ambience | 20 | 2 | 400 | 22 | crowd gasp (inhale) |
| `stage.horn_far` | 2 | 1.10 | ambience | 20 | 2 | 400 | 23 | distant car horn |
| `stage.jeepney_pass` | 2 | 1.40 | ambience | 22 | 2 | 400 | 23 | jeepney passes by |
| `stage.leaves` | 2 | 0.90 | ambience | 20 | 2 | 400 | 16 | leaf rustle burst |
| `stage.neon_buzz` | 1 | 1.10 | ambience | 20 | 2 | 400 | 16 | neon sign buzz |
| `stage.paper_blow` | 2 | 0.80 | ambience | 20 | 2 | 400 | 14 | loose paper blown |
| `stage.poster_flutter` | 2 | 0.80 | ambience | 20 | 2 | 400 | 14 | poster flutters |
| `stage.puddle` | 2 | 0.42 | ambience | 20 | 2 | 400 | 10 | puddle splash |
| `stage.ship_horn` | 2 | 1.50 | ambience | 20 | 2 | 400 | 32 | distant ship horn |
| `stage.sign_rattle` | 2 | 0.63 | ambience | 20 | 2 | 400 | 16 | metal sign rattles |
| `stage.splash_seawall` | 2 | 0.82 | ambience | 20 | 2 | 400 | 13 | wave slaps seawall |
| `stage.train_far` | 1 | 1.50 | ambience | 20 | 2 | 400 | 10 | distant train rumble |

## SFX — Interface (ui.*)

28 ids.

| id | files | longest (s) | bus | priority | voices | cooldown ms | KB | usage |
|---|---|---|---|---|---|---|---|---|
| `ui.back` | 1 | 0.38 | ui | 25 | 2 | 0 | 4 | back/cancel (descending) |
| `ui.both_locked` | 1 | 0.75 | ui | 34 | 2 | 0 | 9 | both locked: fight resolves |
| `ui.confirm` | 1 | 0.65 | ui | 30 | 2 | 0 | 9 | confirm (ascending) |
| `ui.dive` | 1 | 1.56 | ui | 30 | 2 | 0 | 10 | camera dive transition |
| `ui.error` | 1 | 0.21 | ui | 30 | 2 | 0 | 2 | invalid action |
| `ui.fighter_hover` | 2 | 0.25 | ui | 22 | 2 | 50 | 6 | fighter card hover |
| `ui.fighter_lock` | 1 | 1.72 | ui | 35 | 2 | 0 | 15 | fighter locked in |
| `ui.fighter_pick` | 1 | 0.69 | ui | 33 | 2 | 0 | 6 | fighter chosen (distinct from fighter_lock) |
| `ui.help` | 2 | 0.14 | ui | 20 | 2 | 80 | 3 | paper flip |
| `ui.hover` | 2 | 0.07 | ui | 20 | 2 | 40 | 3 | menu hover tick |
| `ui.huss` | 1 | 0.35 | ui | 28 | 2 | 0 | 4 | huss / hush cue |
| `ui.lock_in` | 1 | 0.10 | ui | 30 | 2 | 0 | 2 | one player locked: neutral latch |
| `ui.press` | 2 | 0.15 | ui | 25 | 2 | 30 | 4 | button press |
| `ui.radial_cancel` | 1 | 0.15 | ui | 26 | 2 | 0 | 2 | radial cancel |
| `ui.radial_category` | 2 | 0.15 | ui | 26 | 2 | 60 | 4 | category opens (rising) |
| `ui.radial_confirm` | 1 | 0.63 | ui | 35 | 2 | 100 | 6 | LOCK IN stamp + bright ring (reveals nothing) |
| `ui.radial_locked` | 1 | 0.16 | ui | 28 | 2 | 0 | 2 | denied / unavailable (soft) |
| `ui.radial_move` | 3 | 0.04 | ui | 20 | 2 | 45 | 3 | radial segment sweep tick |
| `ui.radial_open` | 1 | 0.22 | ui | 30 | 2 | 0 | 3 | radial menu unfurls |
| `ui.radial_select` | 2 | 0.13 | ui | 30 | 2 | 60 | 3 | skill prepared stamp-click |
| `ui.radial_skill` | 2 | 0.06 | ui | 22 | 2 | 45 | 2 | skill highlight tick |
| `ui.return_plan` | 1 | 0.35 | ui | 24 | 2 | 0 | 3 | planning resumes (gentle settle) |
| `ui.sign_slide` | 1 | 0.58 | ui | 28 | 2 | 0 | 5 | stage/menu sign sliding in |
| `ui.spot` | 1 | 0.88 | ui | 28 | 2 | 0 | 10 | spotlight |
| `ui.stage_pick` | 1 | 0.30 | ui | 32 | 2 | 0 | 3 | arena chosen |
| `ui.turn_start` | 1 | 1.80 | ui | 32 | 2 | 0 | 15 | turn begins |
| `ui.tutorial_ok` | 1 | 1.03 | ui | 30 | 2 | 0 | 10 | tutorial step done: warm D-A chime |
| `ui.whip` | 1 | 0.22 | ui | 28 | 2 | 0 | 3 | whip transition |

## Totals

- SFX: 397 ids, 574 files, 5330 KB
- Music: 3 tracks (6 stems), 17 stingers, 2856 KB
- Budget: public/audio ≤ 25 MB (contract)
