# REVOLUSYON — Audio Asset Manifest

Generated from `public/audio/sfx/sfx.manifest.json` and `public/audio/music/music.manifest.json` by the audio build. Regenerate with the script described in `docs/AUDIO_DESIGN.md`. Do not edit by hand.

**Nothing that plays is synthesised.** Every sound effect was made with ElevenLabs (`eleven_text_to_sound_v3`) on the project account, and cut and levelled by the tools below; the raw takes are not in the repository. They are AI recordings: check the plan's terms before release, or record the real thing and run the same tool on a folder of takes.

- `cut_fight.py`: blows, blocks, movement, moves (`m.*`), menus (`ui.*`), places (`amb.*`). A move whose film exists borrows its sound from the film.
- `cut_takes.py`: the smacks `hit.flesh.*` and the grunts `f.<fighter>.grunt.light|heavy|hurt|fall`. Who makes one, and when, is decided in `src/voice/grunts.ts`; they follow the Voices volume.
- `cut_film.py`: the films of the supers (`super.film.*`, `f.<fighter>.film.*`) and their lines.

**No one has checked these by ear for the project**; levels, peaks, loop seams and lengths were measured (`verify.py`).

**Music.** All the music that plays was made with ElevenLabs Music (`eleven_music_v2_5`) on the project account; the songs are in `tools/audio/masters/`. `cut_loop.py` cuts the loops, `cut_score.py` fits the eight `film.*` scores, and `cut_stings.py` cuts the short hits from the same songs. Check that the plan covers use in a game before release (https://elevenlabs.io/music-terms).

## How to replace an asset
1. Keep the same **id** and **file name** (e.g. `public/audio/sfx/hit.heavy.1.ogg`). Ogg Opus, 48 kHz; mono for SFX (stereo for ambience beds and music).
2. SFX: peak between −6 and −1 dBFS. Edit the id's entry in `sfx.manifest.json` only if the variant count, duration, cooldown or priority changes.
3. Music: every stem of a track must have **exactly** `loopSeconds` of audio on the same bar grid (the runtime loops with `loopEnd = loopSeconds`, so codec padding is trimmed) and tracks stay in D minor so stems and stingers layer.
4. Run `python tools/audio/verify.py` (must exit 0) and `pnpm test` (`tests/feedback.test.ts` checks that every id the game can ask for exists and is a recording).
5. No code change is needed anywhere.

## Replace first (human composer / sound designer)
Music: nothing that plays is synthesised any more (`lock_tension`, `critical_in` and `return_plan` still are, and are not used).
SFX: the grunts and lines (real voices); then the signature sound of each fighter.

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

## SFX — Ambience beds (amb.*)

7 ids.

| id | files | longest (s) | bus | priority | voices | cooldown ms | KB | usage |
|---|---|---|---|---|---|---|---|---|
| `amb.barangay` | 1 | 18.95 | ambience | 5 | 1 | 0 | 127 | the air of a place: barangay |
| `amb.cubao` | 1 | 18.95 | ambience | 5 | 1 | 0 | 135 | the air of a place: cubao |
| `amb.hall` | 1 | 18.95 | ambience | 5 | 1 | 0 | 151 | the air of a place: hall |
| `amb.manila_bay` | 1 | 18.95 | ambience | 5 | 1 | 0 | 145 | the air of a place: manila_bay |
| `amb.monumento` | 1 | 18.95 | ambience | 5 | 1 | 0 | 151 | the air of a place: monumento |
| `amb.night` | 1 | 14.40 | ambience | 5 | 1 | 0 | 115 | the air of a place: night |
| `amb.street` | 1 | 18.95 | ambience | 5 | 1 | 0 | 147 | the air of a place: street |

## SFX — Combat, movement and systems

37 ids.

| id | files | longest (s) | bus | priority | voices | cooldown ms | KB | usage |
|---|---|---|---|---|---|---|---|---|
| `armor` | 1 | 0.45 | combat | 60 | 3 | 60 | 5 | a blow that does not move them |
| `block.heavy` | 3 | 0.47 | combat | 62 | 3 | 60 | 13 | a heavy blow stopped by a guard |
| `block.light` | 4 | 0.16 | combat | 55 | 3 | 40 | 9 | a blow stopped by a forearm |
| `burst` | 1 | 1.22 | combat | 75 | 2 | 150 | 10 | a burst throws the other back |
| `cancel` | 1 | 0.42 | combat | 52 | 3 | 100 | 5 | a move cut short |
| `clash` | 1 | 0.54 | combat | 72 | 3 | 100 | 5 | two blows meet |
| `critical.in` | 1 | 2.06 | combat | 88 | 1 | 500 | 17 | their heart, near the end |
| `dodge` | 2 | 0.24 | combat | 45 | 3 | 60 | 5 | stepping out of the way |
| `fx.wail` | 4 | 0.70 | combat | 55 | 2 | 60 | 26 | a bad karaoke note |
| `ground.impact` | 1 | 0.95 | combat | 60 | 3 | 100 | 8 | a body cracks the pavement |
| `heal` | 1 | 1.50 | combat | 50 | 3 | 100 | 15 | a deep breath |
| `hit.counter` | 2 | 0.61 | combat | 68 | 3 | 80 | 11 | a blow that catches them mid-move |
| `hit.flesh.heavy` | 4 | 0.45 | combat | 72 | 2 | 60 | 16 | a finishing-weight blow landing on a body |
| `hit.flesh.light` | 4 | 0.13 | combat | 62 | 3 | 45 | 8 | a light blow landing on a body |
| `hit.flesh.medium` | 3 | 0.36 | combat | 64 | 3 | 45 | 12 | a solid blow landing on a body |
| `hit.heavy` | 3 | 0.64 | combat | 70 | 2 | 60 | 18 | the weight under a big blow |
| `hit.knockdown` | 1 | 0.79 | combat | 60 | 3 | 100 | 7 | a body on the street |
| `hit.wall` | 1 | 0.98 | combat | 60 | 3 | 100 | 9 | a body against a roll-up gate |
| `hustle` | 2 | 0.32 | combat | 52 | 3 | 100 | 7 | clapping to pump up |
| `jump.takeoff` | 2 | 0.23 | combat | 40 | 3 | 60 | 5 | feet leave the ground |
| `ko.double` | 1 | 2.45 | combat | 94 | 1 | 800 | 20 | both fall at once |
| `ko.final` | 1 | 2.60 | combat | 95 | 1 | 800 | 22 | the last blow |
| `miss.heavy` | 2 | 0.26 | combat | 48 | 3 | 80 | 6 | a big swing that misses |
| `miss.light` | 4 | 0.18 | combat | 40 | 3 | 40 | 9 | a quick swing that misses |
| `move.dash` | 2 | 0.24 | combat | 42 | 3 | 60 | 6 | a quick step |
| `parry` | 3 | 0.33 | combat | 75 | 2 | 100 | 9 | a blow slapped aside |
| `super.charge` | 1 | 0.50 | combat | 90 | 1 | 500 | 5 | a fist closes before a heavy move |
| `super.film.boom` | 1 | 2.90 | combat | 90 | 4 | 30 | 25 | film of a super: the moment a super lands |
| `super.film.cheer` | 1 | 3.20 | combat | 80 | 4 | 30 | 30 | film of a super: people cheer |
| `super.film.gasp` | 1 | 2.00 | combat | 80 | 4 | 30 | 19 | film of a super: people gasp |
| `super.film.glass` | 1 | 1.60 | combat | 90 | 4 | 30 | 15 | film of a super: glass smashing |
| `super.film.neon` | 1 | 1.90 | combat | 80 | 4 | 30 | 19 | film of a super: a tube light coming on |
| `super.film.rumble` | 1 | 2.70 | combat | 80 | 4 | 30 | 24 | film of a super: the ground shakes |
| `super.film.steel` | 1 | 1.45 | combat | 90 | 4 | 30 | 14 | film of a super: steel crashing down |
| `super.film.switch` | 1 | 0.69 | combat | 80 | 4 | 30 | 7 | film of a super: big lights thrown on |
| `super.film.title` | 2 | 0.89 | combat | 90 | 4 | 30 | 17 | film of a super: the name of the super hits the screen |
| `trap.trigger` | 1 | 0.49 | combat | 65 | 3 | 100 | 5 | a trap snaps shut |

## SFX — Fighter voices and materials (f.<fighter>.*)

72 ids.

| id | files | longest (s) | bus | priority | voices | cooldown ms | KB | usage |
|---|---|---|---|---|---|---|---|---|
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
| `f.hoardencia.film.avalanche` | 1 | 2.60 | combat | 90 | 4 | 30 | 23 | film of a super: everything falls |
| `f.hoardencia.film.box` | 1 | 0.73 | combat | 90 | 4 | 30 | 7 | film of a super: a box lands |
| `f.hoardencia.film.creak` | 1 | 2.35 | combat | 80 | 4 | 30 | 21 | film of a super: the shelf starts to give |
| `f.hoardencia.film.slide` | 1 | 1.00 | combat | 80 | 4 | 30 | 10 | film of a super: the box comes off the shelf |
| `f.hoardencia.grunt.fall` | 1 | 1.60 | voice | 80 | 2 | 900 | 18 | knocked down or out |
| `f.hoardencia.grunt.heavy` | 3 | 0.85 | voice | 66 | 2 | 350 | 28 | effort on a heavy attack, a special or a super |
| `f.hoardencia.grunt.hurt` | 3 | 0.43 | voice | 60 | 2 | 200 | 12 | taking a blow |
| `f.hoardencia.grunt.light` | 5 | 0.29 | voice | 58 | 2 | 170 | 16 | effort on a quick attack |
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
| `f.marites.film.murmur` | 1 | 2.93 | combat | 80 | 4 | 30 | 27 | film of a super: gossip going round the street |
| `f.marites.film.shutters` | 1 | 1.48 | combat | 80 | 4 | 30 | 14 | film of a super: windows opening down the street |
| `f.marites.grunt.fall` | 1 | 1.60 | voice | 80 | 2 | 900 | 18 | knocked down or out |
| `f.marites.grunt.heavy` | 3 | 0.85 | voice | 66 | 2 | 350 | 29 | effort on a heavy attack, a special or a super |
| `f.marites.grunt.hurt` | 4 | 0.50 | voice | 60 | 2 | 200 | 21 | taking a blow |
| `f.marites.grunt.light` | 3 | 0.34 | voice | 58 | 2 | 170 | 11 | effort on a quick attack |
| `f.mayor-bulsa.film.coins` | 1 | 1.49 | combat | 80 | 4 | 30 | 16 | film of a super: coins fall out |
| `f.mayor-bulsa.film.giant` | 1 | 2.50 | combat | 90 | 4 | 30 | 22 | film of a super: the giant stamp lands |
| `f.mayor-bulsa.film.stamp` | 1 | 0.40 | combat | 90 | 4 | 30 | 4 | film of a super: the stamp |
| `f.mayor-bulsa.film.storm` | 1 | 2.75 | combat | 80 | 4 | 30 | 24 | film of a super: something enormous comes over the city |
| `f.mayor-bulsa.grunt.fall` | 1 | 1.60 | voice | 80 | 2 | 900 | 17 | knocked down or out |
| `f.mayor-bulsa.grunt.heavy` | 3 | 0.85 | voice | 66 | 2 | 350 | 26 | effort on a heavy attack, a special or a super |
| `f.mayor-bulsa.grunt.hurt` | 4 | 0.32 | voice | 60 | 2 | 200 | 13 | taking a blow |
| `f.mayor-bulsa.grunt.light` | 4 | 0.34 | voice | 58 | 2 | 170 | 13 | effort on a quick attack |
| `f.promptita.film.beast` | 1 | 2.12 | combat | 90 | 4 | 30 | 21 | film of a super: the winged cat roars |
| `f.promptita.film.enter` | 1 | 0.28 | combat | 80 | 4 | 30 | 4 | film of a super: the enter key |
| `f.promptita.film.jam` | 1 | 1.00 | combat | 80 | 4 | 30 | 10 | film of a super: the machine hangs |
| `f.promptita.film.paint` | 1 | 1.37 | combat | 80 | 4 | 30 | 13 | film of a super: the picture paints itself |
| `f.promptita.film.typing` | 1 | 1.26 | combat | 80 | 4 | 30 | 16 | film of a super: typing the prompt |
| `f.promptita.generate` | 1 | 1.37 | combat | 60 | 3 | 100 | 13 | the picture appears |
| `f.promptita.glitch_fail` | 1 | 1.00 | combat | 60 | 3 | 100 | 10 | the picture falls apart |
| `f.promptita.grunt.fall` | 1 | 1.60 | voice | 80 | 2 | 900 | 18 | knocked down or out |
| `f.promptita.grunt.heavy` | 3 | 0.85 | voice | 66 | 2 | 350 | 28 | effort on a heavy attack, a special or a super |
| `f.promptita.grunt.hurt` | 4 | 0.31 | voice | 60 | 2 | 200 | 15 | taking a blow |
| `f.promptita.grunt.light` | 6 | 0.19 | voice | 58 | 2 | 170 | 15 | effort on a quick attack |
| `f.promptita.typing` | 1 | 1.26 | combat | 45 | 3 | 100 | 16 | typing a prompt |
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
| `f.tomas-tagay.film.amps` | 1 | 2.00 | combat | 80 | 4 | 30 | 19 | film of a super: the speakers come on |
| `f.tomas-tagay.film.blast` | 1 | 2.50 | combat | 90 | 4 | 30 | 21 | film of a super: the singing blows through the hall |
| `f.tomas-tagay.film.gulp` | 1 | 1.10 | combat | 80 | 4 | 30 | 10 | film of a super: one more drink |
| `f.tomas-tagay.film.roll` | 1 | 1.15 | combat | 80 | 4 | 30 | 11 | film of a super: drum roll and cymbal for the score |
| `f.tomas-tagay.grunt.fall` | 1 | 1.60 | voice | 80 | 2 | 900 | 17 | knocked down or out |
| `f.tomas-tagay.grunt.heavy` | 3 | 0.85 | voice | 66 | 2 | 350 | 27 | effort on a heavy attack, a special or a super |
| `f.tomas-tagay.grunt.hurt` | 3 | 0.41 | voice | 60 | 2 | 200 | 11 | taking a blow |
| `f.tomas-tagay.grunt.light` | 4 | 0.29 | voice | 58 | 2 | 170 | 12 | effort on a quick attack |

## SFX — Move signatures (m.<fighter>.<move>)

55 ids.

| id | files | longest (s) | bus | priority | voices | cooldown ms | KB | usage |
|---|---|---|---|---|---|---|---|---|
| `m.boy-bakal.bonus` | 1 | 0.72 | combat | 88 | 1 | 60 | 8 | Rebar Rise |
| `m.boy-bakal.demo` | 1 | 2.45 | combat | 88 | 1 | 60 | 22 | Demolition Day |
| `m.boy-bakal.ground` | 1 | 1.13 | combat | 58 | 2 | 60 | 11 | Groundbreaker |
| `m.boy-bakal.overtime` | 1 | 2.40 | combat | 88 | 1 | 60 | 20 | Overtime |
| `m.boy-bakal.pipe` | 1 | 0.81 | combat | 58 | 2 | 60 | 9 | Pipe Toss |
| `m.boy-bakal.smoke` | 1 | 1.37 | combat | 58 | 2 | 60 | 11 | Smoke Break |
| `m.boy-bakal.splash` | 1 | 1.27 | combat | 58 | 2 | 60 | 12 | Energy Splash |
| `m.hoardencia.avalanche` | 1 | 2.60 | combat | 88 | 1 | 60 | 23 | Warehouse Avalanche |
| `m.hoardencia.bonus` | 1 | 0.72 | combat | 88 | 1 | 60 | 7 | Bulk Discount |
| `m.hoardencia.cake` | 1 | 0.49 | combat | 58 | 2 | 60 | 5 | Bundt Bomb |
| `m.hoardencia.cart` | 1 | 1.00 | combat | 58 | 2 | 60 | 9 | Cart Shove |
| `m.hoardencia.choco` | 1 | 0.99 | combat | 58 | 2 | 60 | 8 | Choco Roller |
| `m.hoardencia.panic` | 1 | 1.79 | combat | 88 | 1 | 60 | 15 | Panic Buying |
| `m.hoardencia.taste` | 1 | 0.81 | combat | 58 | 2 | 60 | 9 | Free Taste |
| `m.lola-volta.beam` | 1 | 0.90 | combat | 58 | 2 | 60 | 8 | High Beam |
| `m.lola-volta.bonus` | 1 | 1.40 | combat | 88 | 1 | 60 | 13 | Wheelie |
| `m.lola-volta.charge` | 1 | 0.68 | combat | 58 | 2 | 60 | 6 | Quick Charge |
| `m.lola-volta.market` | 1 | 0.88 | combat | 58 | 2 | 60 | 8 | Market Day |
| `m.lola-volta.mecha` | 1 | 2.30 | combat | 88 | 1 | 60 | 21 | Mecha Lola |
| `m.lola-volta.trap` | 1 | 0.74 | combat | 58 | 2 | 60 | 7 | Live Wire |
| `m.lola-volta.wheel` | 1 | 2.30 | combat | 88 | 1 | 60 | 22 | High Voltage Wheel |
| `m.marites.bonus` | 1 | 1.40 | combat | 88 | 1 | 60 | 13 | Hot Tea |
| `m.marites.boost` | 1 | 1.04 | combat | 58 | 2 | 60 | 10 | Eavesdrop |
| `m.marites.gust` | 1 | 0.87 | combat | 58 | 2 | 60 | 8 | Fan Gust |
| `m.marites.laundry` | 1 | 2.39 | combat | 88 | 1 | 60 | 23 | Laundry Day |
| `m.marites.rumor` | 1 | 1.01 | combat | 58 | 2 | 60 | 10 | Spread Rumor |
| `m.marites.town` | 1 | 2.93 | combat | 88 | 1 | 60 | 27 | Talk of the Town |
| `m.marites.trap` | 1 | 1.00 | combat | 58 | 2 | 60 | 10 | Soap Spill |
| `m.mayor-bulsa.approved` | 1 | 2.50 | combat | 88 | 1 | 60 | 22 | APPROVED! |
| `m.mayor-bulsa.bodyguard` | 1 | 1.08 | combat | 58 | 2 | 60 | 10 | Bodyguard |
| `m.mayor-bulsa.bonus` | 1 | 1.70 | combat | 88 | 1 | 60 | 15 | Landslide Win |
| `m.mayor-bulsa.bribe` | 1 | 0.91 | combat | 58 | 2 | 60 | 9 | Bribe |
| `m.mayor-bulsa.law` | 1 | 0.60 | combat | 88 | 1 | 60 | 6 | New Ordinance |
| `m.mayor-bulsa.ribbon` | 1 | 0.33 | combat | 58 | 2 | 60 | 3 | Ribbon Cutting |
| `m.mayor-bulsa.tape` | 1 | 0.69 | combat | 58 | 2 | 60 | 7 | Red Tape |
| `m.promptita.bonus` | 1 | 0.70 | combat | 88 | 1 | 60 | 6 | Upscale |
| `m.promptita.cat` | 1 | 0.94 | combat | 58 | 2 | 60 | 10 | Winged Cat |
| `m.promptita.copy` | 1 | 0.90 | combat | 58 | 2 | 60 | 8 | Copy-Paste |
| `m.promptita.master` | 1 | 2.12 | combat | 88 | 1 | 60 | 21 | Masterpiece |
| `m.promptita.twin` | 1 | 1.02 | combat | 88 | 1 | 60 | 11 | Duplicate |
| `m.promptita.wall` | 1 | 0.93 | combat | 58 | 2 | 60 | 9 | Golden Wall |
| `m.suga-roll.allin` | 1 | 1.37 | combat | 88 | 1 | 60 | 13 | All In |
| `m.suga-roll.bonus` | 1 | 0.76 | combat | 88 | 1 | 60 | 8 | Bonus Round |
| `m.suga-roll.boost` | 1 | 0.71 | combat | 58 | 2 | 60 | 8 | Power Bank Boost |
| `m.suga-roll.coins` | 1 | 1.00 | combat | 58 | 2 | 60 | 9 | Coin Scatter |
| `m.suga-roll.jackpot` | 1 | 3.25 | combat | 88 | 1 | 60 | 31 | Jackpot 777 |
| `m.suga-roll.reel` | 1 | 0.84 | combat | 58 | 2 | 60 | 9 | Reel Shot |
| `m.suga-roll.trap` | 1 | 0.50 | combat | 58 | 2 | 60 | 5 | Bonus Trap |
| `m.tomas-tagay.bonus` | 1 | 0.79 | combat | 88 | 1 | 60 | 7 | One for the Road |
| `m.tomas-tagay.buddy` | 1 | 0.53 | combat | 58 | 2 | 60 | 5 | Drinking Buddy |
| `m.tomas-tagay.chair` | 1 | 0.95 | combat | 58 | 2 | 60 | 8 | Flying Chair |
| `m.tomas-tagay.drink` | 1 | 1.10 | combat | 58 | 2 | 60 | 10 | Bottoms Up |
| `m.tomas-tagay.karaoke` | 1 | 2.50 | combat | 88 | 1 | 60 | 21 | Karaoke Night |
| `m.tomas-tagay.lastround` | 1 | 1.60 | combat | 88 | 1 | 60 | 15 | Last Round |
| `m.tomas-tagay.spray` | 1 | 0.30 | combat | 58 | 2 | 60 | 3 | Beer Spray |

## SFX — Interface (ui.*)

20 ids.

| id | files | longest (s) | bus | priority | voices | cooldown ms | KB | usage |
|---|---|---|---|---|---|---|---|---|
| `ui.back` | 1 | 0.50 | ui | 25 | 2 | 0 | 5 | one step back |
| `ui.confirm` | 1 | 0.35 | ui | 30 | 2 | 0 | 4 | a choice made |
| `ui.dive` | 1 | 0.69 | ui | 30 | 2 | 0 | 7 | going in |
| `ui.error` | 1 | 0.33 | ui | 30 | 2 | 0 | 3 | not possible |
| `ui.fighter_hover` | 2 | 0.15 | ui | 22 | 2 | 50 | 4 | a fighter under the pointer |
| `ui.help` | 2 | 0.15 | ui | 20 | 2 | 80 | 4 | a hint opens |
| `ui.hover` | 3 | 0.14 | ui | 20 | 2 | 40 | 6 | something under the pointer |
| `ui.huss` | 2 | 0.89 | ui | 28 | 2 | 0 | 17 | HUSS! |
| `ui.lock_in` | 1 | 0.20 | ui | 30 | 2 | 0 | 3 | a player is ready |
| `ui.press` | 3 | 0.14 | ui | 25 | 2 | 30 | 7 | a button |
| `ui.radial_cancel` | 1 | 0.20 | ui | 26 | 2 | 0 | 2 | a choice taken back |
| `ui.radial_category` | 2 | 0.14 | ui | 26 | 2 | 60 | 4 | a kind of skill picked |
| `ui.radial_confirm` | 1 | 0.30 | ui | 35 | 2 | 100 | 4 | the plan locked in |
| `ui.radial_locked` | 1 | 0.33 | ui | 28 | 2 | 0 | 3 | not enough meter |
| `ui.radial_move` | 3 | 0.14 | ui | 20 | 2 | 45 | 6 | another slice of the wheel |
| `ui.radial_select` | 2 | 0.14 | ui | 30 | 2 | 60 | 4 | a skill picked |
| `ui.radial_skill` | 3 | 0.14 | ui | 22 | 2 | 45 | 6 | another skill on the wheel |
| `ui.spot` | 1 | 0.77 | ui | 28 | 2 | 0 | 7 | a spotlight comes on |
| `ui.tutorial_ok` | 1 | 0.32 | ui | 30 | 2 | 0 | 3 | a lesson done |
| `ui.whip` | 1 | 0.59 | ui | 28 | 2 | 0 | 6 | a sign flies past |

## Totals

- SFX: 191 ids, 307 files, 3406 KB
- Music: 3 tracks (6 stems), 17 stingers, 2856 KB
- Budget: public/audio ≤ 25 MB (contract)
