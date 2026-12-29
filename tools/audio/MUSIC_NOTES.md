# REVOLUSYON music notes

Everything in `public/audio/music/` is synthesised offline by `tools/audio/render_music.py` (+ `music_dsp.py`, `music_out.py`). No samples, no third-party material.

Re-render: `python tools/audio/render_music.py [menu] [select] [battle] [stingers]` (no args = all, ~10 min; rendering is deterministic, fixed RNG seed, but each run only rewrites the named tracks and merges into `music.manifest.json`). Needs numpy, scipy, ffmpeg (libopus).

Loop method: every event is placed *circularly* and reverbs are circular FFT convolutions, so tails wrap onto the head. All stems of a track share one exact sample length (`loopSamples` in the manifest) and the same bar grid; the master gain/limiter curves are computed on the stem sum and applied identically to every stem, so any subset sums cleanly.

Loudness: all stems share one master gain so that ALL stems on = -16.0 LUFS (BS.1770-style, ungated K-weighting approximation). Verified after Opus decode.

| track | BPM | loop (s) | chords (1 bar each, 8-bar cycle x2) | swing |
|---|---|---|---|---|
| menu "Before the Gulo" | 98 | 39.1837 | Dm Bb F C / Dm Gm Bb C | 10 % |
| select "Pili ng Kakampi" | 118 | 32.5424 | Dm Dm Gm Dm / Bb Bb C C | 12 % |
| battle | 142 | 27.0422 | Dm Dm Bb C / Dm Dm Gm C | 8 % |

Hooks (D minor / pentatonic, MIDI): menu = A4 G4 F4 D4 | F4 D4 F4 Bb4 | A4 F4 A4 C5 | G4 .. A4 G4 ... (bandurria-style plucks, 2nd 8 bars add a low octave); select = D5 C5 A4 C5 D5 / F5 D5 C5 A4 G4 syncopated 16ths (pluck + saw); battle lead = D5 F5 D5 C5 A4 | A4 C5 D5 .. C5 D5 F5 | G5 F5 D5 F5 ... 8-bar phrase repeated. Battle identity: syncopated bass `X..x..xx..X.x.x.` + kick `0,6,10` + palm-muted guitar 16ths + kulintang-style gong ostinato.

## Stems (file `music/<track>.<stem>.ogg`)
- menu: `atmos` night neighbourhood (rumble, hush, crickets, distant motorbike passes, pad; no voices), `bass`, `drums` (soft kick/rim/shaker), `hook`, `perc` (gongs+congas), `build` (rising 8th pulses + noise riser, silent at both seam ends).
- select: `drums`, `bass`, `keys` (clav stabs), `perc` (tambourine/congas/gong), `hook`, `street` (formant-babble gibberish crowd at low level, clinks, motor passes).
- battle: `groove` (shaker/hats/rim + sub pulse, role core), `pad` (plan), `bass`, `drums`, `guitar`, `perc`, `lead` (act), `arp`, `drums2` (critical).
- Stem LUFS in isolation (battle): groove -28.7, pad -29.9, bass -26.3, drums -20.2, guitar -26.6, perc -26.6, lead -25.0, arp -32.9, drums2 -28.4. Mixes: groove+pad -26.2 (quiet on purpose; the runtime can add make-up gain), act mix (groove,bass,drums,guitar,perc,lead) -16.8, all stems -16.3 LUFS (critical is not louder than act).
- Battle spectrum keeps 1.5-4 kHz at about -20 dB relative (guitar/lead/arp/perc/pad get a -3.5 dB 2.8 kHz dip, snare is scooped).

## Stingers
`victory` 4.2 s, `defeat` 3.6, `ko_break` 1.15 (impact + reversed swell, hard cut at 0.9 s then silence), `lock_tension` 1.4, `critical_in` 1.3, `return_plan` 1.0, `menu_accent_1..3` 0.85/0.8/0.75, `confirm.<fighter>` x8 (0.75-1.4 s). All peak-normalised to about -3 dBFS before Opus (decoded peaks -1.2 to -3.5 dBFS) with a 50 ms end fade.

## Film scores
One piece for the film of each super, `film.<fighter>.ogg`, listed under `scores` in the manifest. Re-render: `python tools/audio/render_film_scores.py [fighter ...]` (about 7 s for all; deterministic). Run it after `render_music.py`, never at the same time: both write the manifest.
- Written to the cuts: each score has anchors (second in the film, beat), and the tempo between two of them is whatever makes both true. If a cut in `src/battle/ult/<film>.ts` moves, change the time here and render again; `tests/ult.test.ts` fails when the length no longer matches.
- Same key as the soundtrack (D minor). All eight end the same way: Bb, C, then D minor exactly when the name of the move lands, and the theme D F G A.
- -15.5 LUFS over the film, plus 1.3 s that ring under the cut back to the fight. The game plays them 3 dB up (`LOUD` in `src/audio/music.ts`), 8 dB down under a line, with the battle loop silent meanwhile.
- Measured, not heard: hits fall within 40 ms of the cuts, all instruments within 15 cents, band balance close to `battle`.

## Honest limitations (what a composer should replace first)
1. All instruments are DSP approximations: kulintang/gong, bandurria/kudyapi plucks (Karplus-Strong), brass, clav and "distorted guitar" (clipped saws through a cab filter) will not pass for real recordings. Replace `battle.guitar`, `*.hook`, `menu.atmos`/`select.street` (the crowd is synthetic formant noise, not field recordings) first.
2. Could not be auditioned: balance, hook memorability and groove feel are judged from analysis only (band energy, seam jump, LUFS), not by ear. Expect a mixing pass.
3. Stingers (esp. victory/defeat brass, confirm.* character accents) are quick sketches.
4. LUFS is an ungated-K-weighting approximation, not a certified meter. Sidechain/glue are simple (non-causal smoothing), limiter never engaged (crest ~11 dB), so the music is dynamic rather than "radio loud".
5. `build` rises over bars 1-14 then falls; looped it breathes every 39 s rather than building forever; the runtime should crossfade it in/out.

Replacing an asset: keep the same filename, `loopSeconds`/`loopSamples`, BPM and 16-bar grid; stems must start together and loop seamlessly.
