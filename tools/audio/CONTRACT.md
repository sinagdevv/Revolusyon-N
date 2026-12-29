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
{ "version": 1, "sounds": { "hit.heavy": {
  "files": ["sfx/hit.heavy.1.ogg", "sfx/hit.heavy.2.ogg", "sfx/hit.heavy.3.ogg"],
  "bus": "combat",            // combat | ui | ambience | voice
  "priority": 40,             // 0-100, higher survives voice stealing
  "voices": 3,                // max simultaneous instances of this id
  "cooldownMs": 40,           // minimum gap between triggers of this id
  "gainDb": 0,                // static trim
  "pitchCents": [-60, 60],    // random pitch jitter the runtime applies
  "duration": 0.42,           // longest file, seconds
  "layers": ["recording"],
  "source": "ElevenLabs eleven_text_to_sound_v3, cut by tools/audio/cut_fight.py",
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

## Required SFX ids
The list is in `verify.py` (generic ids) and `tests/feedback.test.ts` (everything the rules can ask for, for every move of every fighter). A missing sound is silent: there is no synthesised fallback, and both checks refuse a sound that is not a recording.

## Required music
Tracks (stems listed in each agent brief), stingers: `victory` `defeat` `ko_break` `lock_tension` `critical_in` `return_plan` `menu_accent_1..3` `confirm.<fighter>` (8)

## Verification
`python tools/audio/verify.py` must exit 0: every required id present in the manifests, every file exists, durations match, no clipping, loop stems equal length, loop seam energy continuous.
