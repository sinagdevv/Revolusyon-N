process.chdir(require('path').join(__dirname, '..', '..'));
const fs = require('fs'), path = require('path');
const sfx = JSON.parse(fs.readFileSync('public/audio/sfx/sfx.manifest.json', 'utf8')).sounds, mus = JSON.parse(fs.readFileSync('public/audio/music/music.manifest.json', 'utf8'));
const size = f => { try { return fs.statSync('public/audio/' + f).size; } catch { return 0; } };
const kb = n => (n / 1024).toFixed(0) + ' KB';
let out = `# REVOLUSYON — Audio Asset Manifest

Generated from \`public/audio/sfx/sfx.manifest.json\` and \`public/audio/music/music.manifest.json\` by the audio build. Regenerate with the script described in \`docs/AUDIO_DESIGN.md\`. Do not edit by hand.

**Nothing that plays is synthesised.** Every sound effect was made with ElevenLabs (\`eleven_text_to_sound_v3\`) on the project account, and cut and levelled by the tools below; the raw takes are not in the repository. They are AI recordings: check the plan's terms before release, or record the real thing and run the same tool on a folder of takes.

- \`cut_fight.py\`: blows, blocks, movement, moves (\`m.*\`), menus (\`ui.*\`), places (\`amb.*\`). A move whose film exists borrows its sound from the film.
- \`cut_takes.py\`: the smacks \`hit.flesh.*\` and the grunts \`f.<fighter>.grunt.light|heavy|hurt|fall\`. Who makes one, and when, is decided in \`src/voice/grunts.ts\`; they follow the Voices volume.
- \`cut_film.py\`: the films of the supers (\`super.film.*\`, \`f.<fighter>.film.*\`) and their lines.

**No one has checked these by ear for the project**; levels, peaks, loop seams and lengths were measured (\`verify.py\`).

**Music.** All the music that plays was made with ElevenLabs Music (\`eleven_music_v2_5\`) on the project account; the songs are in \`tools/audio/masters/\`. \`cut_loop.py\` cuts the loops, \`cut_score.py\` fits the eight \`film.*\` scores, and \`cut_stings.py\` cuts the short hits from the same songs. Check that the plan covers use in a game before release (https://elevenlabs.io/music-terms).

## How to replace an asset
1. Keep the same **id** and **file name** (e.g. \`public/audio/sfx/hit.heavy.1.ogg\`). Ogg Opus, 48 kHz; mono for SFX (stereo for ambience beds and music).
2. SFX: peak between −6 and −1 dBFS. Edit the id's entry in \`sfx.manifest.json\` only if the variant count, duration, cooldown or priority changes.
3. Music: every stem of a track must have **exactly** \`loopSeconds\` of audio on the same bar grid (the runtime loops with \`loopEnd = loopSeconds\`, so codec padding is trimmed) and tracks stay in D minor so stems and stingers layer.
4. Run \`python tools/audio/verify.py\` (must exit 0) and \`pnpm test\` (\`tests/feedback.test.ts\` checks that every id the game can ask for exists and is a recording).
5. No code change is needed anywhere.

## Replace first (human composer / sound designer)
Music: nothing that plays is synthesised any more (\`lock_tension\`, \`critical_in\` and \`return_plan\` still are, and are not used).
SFX: the grunts and lines (real voices); then the signature sound of each fighter.

## Music
Tracks (D minor, 4/4, 16 bars, stereo Opus 96 kbps). Stems start together and loop seamlessly; the runtime fades them by game state.

| track | BPM | loop (s) | stems (role) |
|---|---|---|---|
`;
for (const [n, t] of Object.entries(mus.tracks)) out += `| \`${n}\` | ${t.bpm} | ${t.loopSeconds} | ${Object.entries(t.stems).map(([s, d]) => `\`${s}\` (${d.role})`).join(', ')} |\n`;
out += `\nStingers\n\n| id | duration (s) | file | KB | usage |\n|---|---|---|---|---|\n`;
for (const [n, s] of Object.entries(mus.stingers)) out += `| \`${n}\` | ${s.duration} | \`${s.file}\` | ${(size(s.file) / 1024).toFixed(0)} | ${(s.usage || '').replace(/\|/g, '/')} |\n`;
// sfx grouped by family
const groups = {}; for (const [id, d] of Object.entries(sfx)) { const g = id.startsWith('m.') ? 'Move signatures (m.<fighter>.<move>)' : id.startsWith('f.') ? 'Fighter voices and materials (f.<fighter>.*)' : id.startsWith('ui.') ? 'Interface (ui.*)' : id.startsWith('amb.') ? 'Ambience beds (amb.*)' : id.startsWith('stage.') ? 'Stage reaction one-shots (stage.*)' : 'Combat, movement and systems'; (groups[g] ||= []).push([id, d]); }
let total = 0, files = 0;
for (const [g, list] of Object.entries(groups)) {
  out += `\n## SFX — ${g}\n\n${list.length} ids.\n\n| id | files | longest (s) | bus | priority | voices | cooldown ms | KB | usage |\n|---|---|---|---|---|---|---|---|---|\n`;
  for (const [id, d] of list) { const kbs = d.files.reduce((a, f) => a + size(f), 0); total += kbs; files += d.files.length; out += `| \`${id}\` | ${d.files.length} | ${(+d.duration).toFixed(2)} | ${d.bus} | ${d.priority} | ${d.voices} | ${d.cooldownMs} | ${(kbs / 1024).toFixed(0)} | ${String(d.usage || '').replace(/\|/g, '/').slice(0, 90)} |\n`; }
}
const musicBytes = [...Object.values(mus.tracks).flatMap(t => Object.values(t.stems).map(s => s.file)), ...Object.values(mus.stingers).map(s => s.file)].reduce((a, f) => a + size(f), 0);
out += `\n## Totals\n\n- SFX: ${Object.keys(sfx).length} ids, ${files} files, ${kb(total)}\n- Music: ${Object.keys(mus.tracks).length} tracks (${Object.values(mus.tracks).reduce((a, t) => a + Object.keys(t.stems).length, 0)} stems), ${Object.keys(mus.stingers).length} stingers, ${kb(musicBytes)}\n- Budget: public/audio ≤ 25 MB (contract)\n`;
fs.writeFileSync('docs/AUDIO_ASSET_MANIFEST.md', out); console.log('written', out.length, 'chars;', Object.keys(sfx).length, 'sfx ids');
