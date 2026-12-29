# SFX notes

## Re-render
`python tools/audio/render_sfx.py` (all) or `python tools/audio/render_sfx.py hit. m.mayor-bulsa` (id prefixes; manifest merged).
`SFX_STATS=1` prints per-id peak/RMS/centroid/low-band share. Then `python tools/audio/verify.py`.
Deterministic: seed = crc32(id) + variant. Files: mono Opus 64k (amb.* stereo 96k), 283 ids / 357 files, ~3.4 MB.
Files are post-checked: encoder decodes and gain is trimmed if the Opus-decoded peak exceeds -1.2 dBFS.
Combat peaks are capped at -2.3 dBFS pre-encode (Opus overshoot); loudness hierarchy therefore lives in RMS/length/low-end, not peak.
To replace a sound: drop an ogg with the same filename in `public/audio/sfx/` (or edit the manifest).

## Design per family
- Impacts (`impact()`): transient (hp noise click 1-12 ms) + body (sine with pitch drop) + noise thump + sub (only w>0.55) + tail; heavier = darker, longer, more sub, saturated; lights are brighter. Fighter materials (`m_*`) are layered on top.
- Materials: Tomas = modal hollow plastic + glass clink; Promptita = bitcrushed noise + FM blip + zap; Hoardencia = plastic container modes + rattles + grocery thud; Bulsa = rubber/office thud + coin; Suga = slipper slap + coin modes; Bakal = inharmonic steel pipe modes (ring length scales with weight/Heat); Marites = fan/towel snap + washboard rasp; Lola = rubber bumper + electric buzz/crackle.
- Moves (`move_sound`): built from kind/style/prop/dmg in inventory.json: swing whoosh (fighter band) + accent (windup flavour) + material impact; `slam` = riser + big impact + reverb, `late` = tension tick + delayed hit, `rush` supers = 8-hit flurry + finisher, `drop` supers = riser + giant slam. ~18 hand-written overrides (`OVR`): approved (biggest: paper flutter, riser, 24 Hz sub drop, crack, desk modes, 2 s reverb), jackpot (3 reel slams, 777 chime, coin storm), karaoke (formant squeal + mic feedback + wave blast), mecha, twin, etc.
- Passives 1..3 escalate per fighter (Tomas progressively wobblier; Suga 1/2/3-note ascending; Bakal brighter/longer ring + sizzle; Marites more whisper layers; Lola crackle build); `passive_max` is a distinct activation each.
- Hurt/Karaoke voices are formant-synthesised vowels (no words).
- KO: `ko.final` sub boom + crack + decaying tail faded to leave a gap; `ko.double` two staggered impacts + dissonant minor-second/tritone bells.
- Ambience: noise beds folded with equal-power crossfade, hums at integer cycles of 10 s, events wrapped around the loop end, stereo panned.

## Honest limitations (replace first with real recordings / a sound designer)
1. `f.*.hurt` and `f.*.win` - synthetic formant "voices" are comedic at best; real voice acting would be much better.
2. Karaoke squeal, Marites whispers, radio murmur (amb) - formant synthesis is recognisable as synthetic.
3. Ambience beds (dogs, tricycle, horns, sizzle) are stylised approximations; real field recordings would beat them.
4. Footsteps / cloth / paper / liquid foley - noise-based, lacks the micro-variation of real foley.
5. Light hits and quick attacks are transient-led and thin in RMS; may need a layered recorded slap.
6. Not auditioned by ear - only analytic checks (peak/RMS/centroid/edges/variants/ordering). Expect gain/EQ tuning after first listen.
7. Many moves share a template per kind/style; differences come from material, accent, prop and weight, not bespoke design.
