# Voice Recording Guide

For team members or hired Filipino voice actors. The full list is `docs/voice/recording-inventory.csv` (one row per clip: line, translation, emotion, performance direction, suggested length, event, destination). The readable script is `docs/FILIPINO_VOICE_SCRIPT.md`.

## Before recording
1. **Wording review first.** A native Filipino speaker (ideally from Metro Manila) reads the script and fixes anything stiff or unnatural. Actors may suggest better phrasings: change the line in `src/voice/script/*.ts` (keep the clip id) and re-export the inventory. Do not record a line that feels wrong.
2. Each actor signs a release that states game use, territories and any limits. Record the licence text in the manifest entry (`license`).
3. Voices are performed by real people. Do not imitate or clone any real person.

## Recording
- Quiet room, no echo (a closet full of clothes is fine), pop filter, consistent mic distance (about a fist and a half).
- **48 kHz, 24-bit WAV, mono.** Keep these as masters; never overwrite them.
- Several takes per line, different emotional intensities. Leave about 0.3 s of room tone before and after; do not trim breaths that belong to the performance.
- Efforts ("Hah!", "Aray!") should be real: do a few push-ups or swing something first. Do not whisper them into the mic.
- Tomas (subtle drunk), Lola (real grandmother, not a caricature) and the Mayor (cracking confidence) have the most delicate direction: see `VOICE_DIRECTION.md`.
- No noise reduction, compression or EQ at recording time. Fix only clicks and clear problems.

## Delivery
1. Name each master after its clip id: `tomas-tagay.atk.3.wav`.
2. Export a game copy: **Ogg Vorbis, 48 kHz, mono, about 96 kbps**, peak around −3 dBFS, loudness consistent between lines (about −20 LUFS integrated for dialogue; efforts sit a little lower). Put it at the path in the inventory, e.g. `public/audio/voices/tomas-tagay/atk.3.ogg`.
3. Add the clip to `public/audio/voices/voices.manifest.json`:
```json
"tomas-tagay.atk.3": { "file": "voices/tomas-tagay/atk.3.ogg", "dur": 0.62, "gainDb": 0, "status": "RECORDED", "license": "…", "by": "actor name" }
```
`dur` is the real length in seconds. Only listed clips can play; unlisted lines stay silent. Nothing breaks if a file is missing from the manifest.
4. Open `http://localhost:3000/lab/voice` (development only): play the line, check the subtitle, compare takes, adjust volume, then write `gainDb` back into the manifest.

## Status workflow
`SCRIPTED` (written) → `TEMPORARY` (placeholder audio, must be labelled) → `RECORDED` (a real take exists) → `REVIEWED` (a Filipino speaker listened for naturalness, pronunciation, emotion) → `APPROVED` (signed off for release). Update `status` in the manifest as lines advance. Only `APPROVED` lines may ship in a release.
