# Voice QA Report

> **2026-12-29:** 25 lines were added for the films of the supers, with TEMPORARY AI voices (ElevenLabs `eleven_v4`, authorised by Vince). They decode, play and match their captions; loudness was measured (about -17 to -21 LUFS). They were made again the same day with more feeling, and 24 lines for being picked were added (same terms, same tools). Nobody has judged pronunciation or acting yet. The rest of this report is about the other 611 lines, which are still silent.

## Headline
**The voice playback system is built and tested. No Filipino voice recordings exist yet.** Scripted lines: 635. Recordings available: **0**. Recordings reviewed: **0**. Every character is therefore currently silent in play. Nothing here says anything about how the voices *sound*: that cannot be judged until real performances exist, and must be judged by Filipino listeners.

## Why there is no audio
The brief's priority order is (1) recordings from consenting Filipino actors, (2) licensed expressive Filipino voice generation with usage rights, (3) clearly provisional placeholders; with no paid credits to be used without authorisation and no SpeechSynthesis. No recordings were supplied, no authorised Filipino voice-generation integration is connected, and no spend was authorised, so none was generated. Placeholder audio was deliberately not fabricated.

## Verified (automated: `tests/voice.test.ts`, 30 tests)
- Coverage: each fighter meets the recommended variation counts per event; supers and Specials all have lines; skill lines refer to real skill ids; clip ids and file paths are unique; every sentence has a translation; the lines quoted in the creative brief are present; matchups name real fighters.
- Director: nothing plays without a recording; variants rotate with no immediate repeat; chance and cooldown are respected; a fighter says one thing at a time and a higher priority cuts a lower one; long sentences never overlap at equal priority while a super can take the floor; never more than two voices.
- Secrecy: `committed`, `bothCommitted` and `planStart` produce no speech; a revealed super speaks as that fighter; a landed blow makes the *defender* react.

## Verified in the running game (development build, `evidence/phase-1.9/voice/`)
- **Dry run** (silent, every line treated as present): selection triggers the announcer once and the picked fighter's line; the intro gives each fighter a line under their own spotlight then `LABAN!` at HUSS; four turns of combat produced speech only after the reveal (0 lines between locking in and the reveal, every turn); subtitles appear and clear with the line; screenshots show the caption in the clear band under the crest.
- **Real playback path** with a synthetic 0.5 s silent buffer: only the decoded clip played (a manifest entry whose file was never delivered was skipped, no console error), the subtitle was visible during playback and gone afterwards, and no handle was left live. This proves the plumbing, not the sound.

## Not verified
- Anything audible: naturalness, pronunciation, emotion, mix level against music and effects, compression/de-essing settings, room tails by ear.
- Subtitle sync against real recordings of varying length (the code uses the real buffer duration, but this has only been exercised with the 0.5 s test buffer).
- Frame-time impact with real clips: no recordings means no decoding happened. The loader decodes one clip at a time with small gaps and only the two fighters' banks; this must be re-measured when the first batch arrives.
- Audio cleanup after repeated rematches and menu returns with real buffers (`release()` drops decoded banks; verified only for the empty case).
- Options screen layout with the six new rows at all resolutions.
- Sync with facial animation and cinematic selection: deferred to Vince's models.

## Flags for human review (before and after recording)
- All 635 lines are written by me and **need a native Filipino editor**: register (too formal?), natural Taglish balance, whether jokes land, and idioms such as "Susmaryosep", "Aba", "Tse", "Pucha" per character.
- Possible sensitivity: the Mayor's "Bribe" and "Dayaan 'to!" lines and the matchup "pinauwi ka na ng asawa mo" (from the brief) are satirical; confirm tone with the team.
- Lola Volta and Tomas have the highest risk of caricature in performance.
