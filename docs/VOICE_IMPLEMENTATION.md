# Voice Implementation

All presentation. The rules (`resolve()`), balance and turn flow are untouched; nothing waits for or is lengthened by a voice line.

## Files
- `src/voice/script/{a,b}.ts`: the Filipino script, per fighter (`Filipino | English`).
- `src/voice/script/film.ts`: what each fighter says in the film of their super, with the second each line starts (slot `film`).
- `src/voice/lines.ts`: builds the registry (`CLIPS`, `POOLS`): id, fighter, event, skill key, text, translation, emotion, direction, estimated duration, priority, cooldown, volume, file path, licence, status. Also slot behaviour (`SLOT`), the announcer cues and the matchup banter.
- `src/voice/director.ts`: pure selection logic (testable, no audio).
- `src/voice/index.ts`: `voice` (loading, playback, subtitles store, event routing).
- `src/audio/engine.ts`: `speak()`, `loaded()`, `setRoom()`, speech compressor, announcer level.
- `src/ui/Subtitles.tsx`, `subtitles.css`: captions. `src/app/lab/voice/`: audition tool (development only).
- `public/audio/voices/voices.manifest.json`: which recordings exist. **49 of 660: the 25 film lines and the 24 lines said on being picked (`pick`), all TEMPORARY AI placeholders, cut by `tools/audio/cut_film.py`. No actor has recorded anything.**

## Behaviour
- **Only delivered recordings are candidates.** A line plays only if it is in the manifest *and* already decoded. Missing is a quiet moment: no fetch, no 404, no console error, no wait.
- **Events.** The voice listens to the same confirmed-event stream as the sound effects, so nothing is spoken before it is public. Verified by test: `committed`, `bothCommitted`, `planStart` produce no speech. Mapping: reveal of a skill/super (`swing`/`release`/`boost`/`superStart`, plus the Movement `dash`) → super line, or signature line (chance by size of move), else an exertion (`atk`/`heavy`); `hit` → the *defender* (`hit`, or `hurt` for heavy blows; first hit of a combo only); `block`/`parry`/`dodge` → defender; `passive`; `critical` → low-health line; `ko` → loser; `finished` → winner then loser; announcer sparingly (`LABAN!` at HUSS, `K.O.!`, `PANALO!`, `Piliin ang iyong manlalaban!` once in a while, `SAPUL!` rarely).
- **Films.** `voice.tell()` says a film's line at its moment, over whatever was being said, 2.5 dB louder than in a fight, and the music dips 8 dB under it. Without a recording the caption is still shown, for the estimated time. While a film is on the usual line of the super stays out of it; skipping the film cuts the voice. Changing a line's length means checking its start in `film.ts` (`tests/ult.test.ts` fails if two would overlap).
- **No clutter.** Per-slot chance (basic attacks mostly stay silent or grunt), per-speaker cooldowns, recently-played tracking so variants rotate, at most two voices, one voice per fighter, long sentences never overlap at equal priority, higher priority cuts lower. Priority: ending 8 > super 7 > intro/pick/matchup 6 > signature 5 > damage/low 4 > defence/passive 3 > efforts 2 > idle/hover 1.
- **Character selection.** Hover (after 450 ms, so browsing stays silent) plays a short acknowledgement; confirming plays a signature line (loaded as soon as the fighter's card opens, so it is ready) over the fighter's sting, and dips the music 4 dB for its length; repeats rotate.
- **Match intro.** Each fighter introduces themselves under their own spotlight; sometimes (40%) the pair has a short banter if a matchup exists (10 matchups scripted). Skipping the intro cuts all speech. No time is added to the intro.
- **Mix.** Voices use the existing `voice` bus (volume in Options), through a gentle compressor; the announcer has its own volume. Room tail per arena: Kanto and Cubao Expo short street tails, Data Center restrained, Manila Bay almost dry, Malacañan a hall tail. Music ducks only for important sentences, not efforts.
- **Subtitles** (Options): on/off, size (M/L/XL), box opacity, English gloss, and an "efforts too" setting for accessibility. They start and end with the real voice playback, sit in the band under the crest (clear of bars, wheel, Lock In and Tune), and never show for a line that did not play.
- **Memory and loading.** `voice.prepare()` decodes only the two selected fighters' clips (highest priority first, one at a time with small pauses), selection decodes only hover/pick for the hovered fighter; leaving a fight frees them. Recordings are compressed Ogg; the full library is never decoded at once.

## Development aids
`window.voice` (dev builds), `voice.dry = true` or the "dry preview" switch in `/lab/voice` treats every scripted line as present, silently, to test triggers and subtitle timing. Dry mode is for testing only.

## Regenerating the paperwork
`VOICE_EXPORT=1 pnpm exec vitest run tests/voice.export.test.ts` rewrites `docs/voice/recording-inventory.csv` and `docs/FILIPINO_VOICE_SCRIPT.md` from the registry.

## Not done
Real audio (only AI placeholders for the films and for being picked), facial/mouth sync, cinematic selection sync, per-arena voice reverb tuning by ear, Options layout check at every resolution.
