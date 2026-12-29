# REVOLUSYON — Audio Design

How the sound of the game is built, mixed and driven. Asset inventory and replacement steps: `docs/AUDIO_ASSET_MANIFEST.md`. Format contract for the renderers: `tools/audio/CONTRACT.md`.

**Honest status.** Every sound and every piece of music is *original and rendered offline by code* (Python/numpy synthesis → Ogg Opus). The system around them (buses, ducking, dynamic music, priority, variation, preload, cleanup) is complete and tested. **No one has listened to the assets yet**: they were verified by measurement only. They are a polished production draft meant to be replaced progressively by a composer and sound designer without any code change. Nothing here claims final audio quality.

## 1. Architecture

```
tools/audio/*.py ──render──▶ public/audio/{sfx,music}/*.ogg + *.manifest.json
                                         │
src/audio/engine.ts   AudioEngine ◀──────┘  loads manifests, decodes files, plays one-shots, ambience, ducking
src/audio/music.ts    MusicDirector          layered stems, state mixes, crossfades, beat-quantised stingers
src/audio/logic.ts    pure decisions         variant choice, voice stealing, cooldowns, grid maths, mixes (unit-tested)
src/audio/legacy.ts   synthesised fallback   the first-generation live synth: plays any sound whose file is missing/loading
src/engine/sound.ts   facade for the menus   hover/press/dive/whip/spot/huss + stingers on fighter lock-in
src/battle/feedback/  events → sound         cues.ts (pure mapping), audio.ts (subscriber), derive.ts, events.ts (bus)
```

**Buses.** Everything ends in `master → DynamicsCompressor (limiter) → output`. Under master: `music` (through a duck node), `combat`, `ui`, `ambience`, `voice`. The Options panel has a slider for each, a master, a *Mute all* switch, camera shake and *Reduce flashes*. All persist in `localStorage` (`revolusyon-settings`, version 2; version-1 `effects`/`music` migrate to `combat`+`ui` / `ambience`).

**Browser rules.** Nothing sounds before the first pointer/key event (`sound.wake()` is already wired to both). Calls before that are ignored; the music director remembers what it was asked to play and starts when audio wakes. The context suspends when the tab is hidden and resumes when it is shown.

**Preloading.** Generic combat/UI sounds decode when audio wakes. A fighter's own sounds (`m.<id>.*`, `f.<id>.*`) decode when that fighter is looked at in character select and are awaited before the fight is shown (so the first blow is never a synth fallback). Music decodes per track: the next likely track (menu→select→battle→select) decodes quietly 2.5 s after the current one starts and the previous track's buffers are dropped after the crossfade. Decoded stems are the main memory cost (see `docs/PERFORMANCE_REPORT.md`).

**Sound variation and limits** (per id from the manifest): random variant that never repeats back-to-back, pitch jitter in cents, per-id `cooldownMs` (rapid sweeps through the radial menu or a 9-hit string never machine-gun), per-id `voices`, a global cap of 28 voices, and priority-based stealing (the weakest, then oldest voice is stolen, never one that matters more than the newcomer; quiet UI can never bump combat). One-shots always end in `onended` clean-up; `dispose()` stops everything and closes the context.

**Ducking.** `audio.duck(db, hold, release)` dips the music through the duck node only (the rhythm keeps running underneath). Heavy hits duck ~7 dB for 0.12 s, a Super's start ~9 dB for 2.4 s (the street goes quiet), the final blow 14 dB for 1.2 s.

## 2. Dynamic music

Tracks (all D minor so any stem or stinger layers on any track): `menu` 98 BPM, `select` 118 BPM, `battle` 142 BPM, 16 bars each. The director starts every stem of a track on the same clock and only changes **gains**, never restarts. `battle` is a produced song in two versions, `full` and `calm` (the same band through a wall), cut from `tools/audio/masters/battle.mp3` by `tools/audio/cut_loop.py`; `menu` and `select` are still synthesis.

| game moment | state | what changes |
|---|---|---|
| main menu | `menu` / menu | atmosphere, bass, light drums, hook; a `build` stem slowly rises while the player lingers |
| mode signs (alley) | menu / `mode` | **same track**, percussion and the build layer fade in; no restart |
| fighter select (barangay), stage | `select` | funk/hip-hop groove; `confirm.<fighter>` accent on the next 16th when a fighter is locked in |
| spotlight intro, planning | battle / `plan` | `calm`: the battle song muffled and 3.6 LU quieter, on the same beat |
| both players locked | `locked` | the full song starts to come through |
| execution | `act` | `full`; hits duck the music |
| return to planning | `plan` | settles back down over 0.8 s |
| anyone ≤ 25 % HP | critical | `full` a little louder (+1.2 dB) during execution; planning stays calm |
| final blow | `over` + `ko_break` | music cut to almost nothing for the impact to breathe, then `victory`/`defeat` stinger (VS BOT: defeat if the player lost; PvP: always victory) into the winner poster |

**Hidden information.** The music and every cue derive only from public state. `committed` carries a seat, never a choice; the lock-in sound and stinger are identical whatever was picked and for whichever seat; selecting a skill in the menu emits nothing on the feedback bus (verified in the browser: 0 events between choosing and locking); the bot's choice is made at lock time and never audible before the reveal. Marites' passive (she sees the *category*) remains the only intentional leak and is handled in the rules/UI as before.

## 3. Combat sound design

Events from the choreography (`show.ts` calls `this.ev(kind, …)`; ~40 former `sound.*` call sites are gone) are mapped by the pure function `cuesFor(event)`:

- **One event, one sound.** The user found the first version too busy (about 13 sounds a second in an exchange), so nothing whooshes on the way to a hit, and turns, passives, sidesteps and status changes are shown on screen, not chimed.
- **Hit** → one recorded smack (`hit.flesh.light|medium|heavy`, by power). Only a big one (power ≥ .7) also gets weight under it (`hit.heavy`); an ordinary counter gets `hit.counter`. Later hits of a string are quieter. The rest of a blow is the people: `src/voice/grunts.ts`.
- **Move signatures**: specials, projectiles, boosts, traps and supers play `m.<fighter>.<move>`. Ordinary attacks are silent until they land, block or miss.
- Block (light/heavy), parry, dodge, miss, jump take-off, clash, burst, armor, cancel, hustle, trap set/trigger, hard ground impact, wall splat, knockdown, K.O., double K.O.: one sound each, the movement ones quiet.
- **Passives**: only a full passive is heard (`passive_max`).
- Gab's additional live-synth cues are kept as named fallbacks (`fx.gulp`, `fx.wail` per karaoke note, `fx.horn`, `fx.roll`, `fx.splash`, `fx.spot`).

**Both modes use the same rules.** `src/suntukan/noise.ts` only translates what happened in the real-time mode into these events; `cuesFor` and `gruntsFor` decide the rest, so a change here is heard in both.

Strong synthesised impacts still have transient + body + material + low end + tail, mixed in the renderer.

## 4. Character identities (all from implemented kits)
Tomas — hollow monoblock chair, plastic creak, bottle clinks, liquid, flip-flop footsteps, comedic synthetic karaoke squeal. Promptita — digital corruption, original notification-style tones, glitch/bit-crush, synthetic creature (winged cat), pixels resolving into impacts; typing, glitch-fail, generate and twin sounds. Hoardencia — cake-container rattle, bag rustle, cart wheels, spinning projectiles, heavy grocery thuds; distinct stock *gain* vs *spend*. Mayor Bulsa — rubber-stamp thuds, briefcase latches, coins, paper; fund *spend*; `APPROVED!` is the biggest sound in the set. Suga-Roll — slot-reel ratchets, coins, phone taps, slipper slaps; three escalating Scatter cues, Free Spin flourish, Jackpot 777 finish. Boy Bakal — pipe resonance that brightens with Heat, hot-metal sizzle, construction impacts. Marites — whisper-like noisy formants (no words), fan snaps, washboard rasp, bubble pops, towel snaps. Lola Volta — e-bike motor whine, charge crackle and discharge, horn parry, tyre skid, mecha servo.

## 5. Ambience and the arena
Beds `amb.street/barangay/night/hall/malacanang/bpo/kanto` + `amb.manila_bay/monumento/cubao` crossfade over ~2.5 s (stage selection crossfades as the highlighted stage changes). `stage.*` one-shots (ship horn, splash, crowd, jeepney pass, rattles…) are for the arena reactions. The arena's previously dead `jolt` signal is now fed by the feedback bus: minor (mid hits, clashes, parries), heavy (strong hits, supers, wall, burst, big ground impacts) and finishing (K.O.) reactions, rate-limited, purely visual/audible.

## 6. Tests
`tests/feedback.test.ts` (variant choice, voice limits and stealing, cooldowns, beat grid, music mixes incl. critical and planning, cue mapping for hits/combos/every move, hidden-information cues, reaction levels, the bus' duplicate suppression, passive/critical derivation, and that every move of every fighter and every required id exists in the shipped manifests with files present). `tools/audio/verify.py` checks the files themselves (clipping, edges, loop seams, variant differences, light<medium<heavy weight ordering, loudness).

## 7. Known limitations
No human listening pass; LUFS numbers come from an approximate meter; voices and ambience are synthetic; the compressor/limiter is a plain `DynamicsCompressorNode`; decoded music stems are large in RAM; no per-ear spatialisation (stereo pan only if asked); a Safari-compatible fallback codec has not been produced (Opus-in-Ogg; fine on Chrome/Edge/Firefox).
