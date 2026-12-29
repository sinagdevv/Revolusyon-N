# REVOLUSYON audio contract

The renderers in `tools/audio/` (Python 3 + numpy/scipy, ffmpeg on PATH) produce every shipped sound.
The runtime (`src/audio/`) reads **only** the two manifests below, so any file can be replaced by a recorded/composed one with the same id/filename and no code change.

## Output
```
public/audio/sfx/sfx.manifest.json     + sfx/*.ogg
public/audio/music/music.manifest.json + music/*.ogg
```
Codec: Ogg Opus (`ffmpeg -c:a libopus -b:a 96k` stereo music/stems, `-b:a 64k` mono SFX), 48 kHz.
Never ship WAV. Total `public/audio` budget: **≤ 25 MB**.

## SFX manifest
```json
{ "version": 1, "sounds": { "hit.light": {
  "files": ["sfx/hit.light.1.ogg", "sfx/hit.light.2.ogg", "sfx/hit.light.3.ogg"],
  "bus": "combat",            // combat | ui | ambience | voice
  "priority": 40,             // 0-100, higher survives voice stealing
  "voices": 3,                // max simultaneous instances of this id
  "cooldownMs": 40,           // minimum gap between triggers of this id
  "gainDb": 0,                // static trim
  "pitchCents": [-60, 60],    // random pitch jitter the runtime applies
  "duration": 0.42,           // longest file, seconds
  "layers": ["transient","body","low","tail"],
  "source": "original synthesis, tools/audio/render_sfx.py",
  "license": "original work for REVOLUSYON (project-owned)",
  "usage": "light hit confirmed", "replace": "drop a file with the same name into public/audio/sfx" } } }
```

## Music manifest
```json
{ "version": 1,
  "tracks": { "battle": { "bpm": 142, "beatsPerBar": 4, "bars": 16, "key": "D minor",
     "loopSeconds": 27.04,
     "stems": { "drums": {"file": "music/battle.drums.ogg", "role": "core"}, "bass": {...}, "arp": {"file": "...", "role": "critical"} } } },
  "stingers": { "victory": { "file": "music/victory.ogg", "duration": 4.1, "usage": "..." } } }
```
Rules for loops: **every stem of a track has exactly `loopSeconds` of audio and loops seamlessly** (render two passes and fold the tail onto the head so reverb/decay wraps). Stems are phase-aligned and are started together, so they can be faded in/out independently without losing sync. Keep all music in **D minor / D pentatonic** so any stem, stinger or fighter accent sits on any track.

## Loudness
Music: full-mix peak <= -1 dBFS, ~-16 LUFS integrated with all stems up. A "plan" mix (fewer stems) must still sound finished.
SFX: peak between -6 and -1 dBFS; heavy impacts are loudest; UI is ~6 dB quieter than combat. Leave spectral room under 4 kHz for the music.

## Required SFX ids (the runtime asks for these; missing ids fall back to the old synthesised sounds)

Generic (not character specific):
- UI: `ui.hover` `ui.press` `ui.back` `ui.confirm` `ui.fighter_hover` `ui.fighter_lock` `ui.sign_slide` `ui.error` `ui.dive` `ui.whip` `ui.spot` `ui.huss` `ui.turn_start` `ui.lock_in`(a single player locked: neutral, reveals nothing) `ui.both_locked`
- Hits: `hit.light` `hit.medium` `hit.heavy` `hit.launch` `hit.slam` `hit.grab` `hit.counter` `hit.multi` (soft tick for 2nd+ hit of a sequence, must not machine-gun) `hit.wall` `hit.knockdown` `ground.impact` `ko.final` `ko.double` `ko.call`
- Defence: `block.light` `block.heavy` `parry` `dodge` `sidestep` `armor` `clash` `burst`
- Motion: `miss.light` `miss.heavy` `jump.takeoff` `jump.land` `air.dash` `move.dash` `move.step` `move.hop` `jump.over`
- Systems: `trap.set` `trap.trigger` `projectile.whoosh` `projectile.hit` `super.charge` `super.impact` `resource.meter` `heal` `effect.apply` `hustle` `cancel` `critical.in` `passive.gain` `passive.max` `passive.spend`
- Ambience beds (loopable, 8-12 s, seamless, bus `ambience`): `amb.street` `amb.barangay` `amb.night` `amb.hall` `amb.malacanang` `amb.bpo` `amb.kanto`

Per fighter `<f>` in `suga-roll boy-bakal marites lola-volta promptita tomas-tagay hoardencia mayor-bulsa`:
- Every move id in `tools/audio/inventory.json` (Special/Super/Attack/parry/bonus etc.): `m.<f>.<moveId>` — the move's signature sound (swing/windup + material + release as one file, 0.3-1.6 s; supers up to 3 s).
- `f.<f>.guard` `f.<f>.dodge` `f.<f>.step` (3 variants) `f.<f>.jump` `f.<f>.land` `f.<f>.hurt` `f.<f>.win` `f.<f>.hit.light` `f.<f>.hit.heavy` (the material layer of that fighter's blows)
- Passive: `f.<f>.passive_1` `f.<f>.passive_2` `f.<f>.passive_3` (escalating), `f.<f>.passive_max` (the full-stack activation)
- Only where the mechanic exists: `f.hoardencia.spend`, `f.mayor-bulsa.spend`, `f.promptita.typing`, `f.promptita.glitch_fail`, `f.promptita.generate`, `f.promptita.twin`, `f.tomas-tagay.drink`

## Required music
Tracks (stems listed in each agent brief), stingers: `victory` `defeat` `ko_break` `lock_tension` `critical_in` `return_plan` `menu_accent_1..3` `confirm.<fighter>` (8)

## Verification
`python tools/audio/verify.py` must exit 0: every required id present in the manifests, every file exists, durations match, no clipping, loop stems equal length, loop seam energy continuous.
