import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { describe, it } from 'vitest';
import { kit } from '@/battle/rules/rules';
import { CAST } from '@/battle/rules/cast';
import { CLIPS } from '@/voice/lines';
import type { VoiceManifest } from '@/voice/types';

/** Regenerates the recording inventory and the Filipino script from the registry: `VOICE_EXPORT=1 pnpm exec vitest run tests/voice.export.test.ts`. Skipped otherwise. */
describe.skipIf(!process.env.VOICE_EXPORT)('voice export', () => {
  it('writes docs/voice/recording-inventory.csv and docs/FILIPINO_VOICE_SCRIPT.md', () => {
    const q = (s: string) => `"${s.replace(/"/g, '""')}"`, event: Record<string, string> = {
      hover: 'Pointer rests on the fighter (after a short hover)', pick: 'Player confirms the fighter', intro: 'Own spotlight in the match intro', atk: 'A basic attack is released', heavy: 'A heavy attack is released',
      skill: 'The signature skill is revealed in the act phase', super: 'A super is revealed', film: 'During the film of the super, at its own moment', guard: 'The fighter blocks', parry: 'The fighter parries', dodge: 'The fighter dodges', hit: 'The fighter is hit', hurt: 'The fighter takes a heavy hit or is knocked out',
      passive: 'Passive stack gained or filled', low: 'Health drops into the last quarter', win: 'Winner presentation', lose: 'Defeat presentation', rematch: 'Rematch chosen', idle: 'Long wait while planning', matchup: 'Match intro banter with this opponent', announcer: 'Announcer cue',
    };
    const takes = (JSON.parse(readFileSync('public/audio/voices/voices.manifest.json', 'utf8')) as VoiceManifest).clips, status = (c: { id: string; status: string }) => takes[c.id]?.status ?? c.status, made = CLIPS.filter(c => takes[c.id]).length;
    const name = (w: string) => w === 'announcer' ? 'Announcer' : kit(w).name;
    const skillName = (w: string, k?: string) => (w === 'announcer' || !k) ? (k ?? '') : kit(w)?.moves.find(m => m.id === k)?.own ?? kit(w)?.moves.find(m => m.id === k)?.name ?? k;
    const rows = [['character', 'clip_id', 'event', 'skill_or_key', 'filipino_line', 'english', 'emotion', 'performance_direction', 'suggested_seconds', 'priority', 'is_effort_only', 'status', 'file_destination']];
    for (const c of CLIPS) rows.push([name(c.who), c.id, event[c.slot] ?? c.slot, c.slot === 'matchup' ? `vs ${name(c.key!)}` : skillName(c.who, c.key), c.text, c.en ?? '', c.emotion, c.dir, String(c.dur), String(c.priority), c.effort ? 'yes' : 'no', status(c), `public/audio/${c.file}`]);
    mkdirSync('docs/voice', { recursive: true }); writeFileSync('docs/voice/recording-inventory.csv', rows.map(r => r.map(q).join(',')).join('\n') + '\n');

    let md = `# Filipino Voice Script\n\nGenerated from \`src/voice/script/\`. **No line has been recorded by an actor.** ${made} have a TEMPORARY AI placeholder (the films of the supers and the lines said when a fighter is picked); the rest are SCRIPTED only. Wording is original and written as everyday Metro Manila speech, but it has **not been reviewed by a native-speaker editor yet**; do that before recording. \`Filipino | English\`: the English is only the subtitle gloss.\n\n`;
    md += `Total scripted lines: **${CLIPS.length}** (${CLIPS.filter(c => c.effort).length} short efforts/one-word remarks, ${CLIPS.filter(c => !c.effort).length} sentences).\n\n`;
    for (const who of ['announcer', ...CAST.map(f => f.id)]) {
      const mine = CLIPS.filter(c => c.who === who); md += `## ${name(who)} (${mine.length} lines)\n\n`;
      let last = ''; for (const c of mine) { const h = `${c.slot}${c.key ? ` · ${c.slot === 'matchup' ? 'vs ' + name(c.key) : skillName(who, c.key)}` : ''}`; if (h !== last) { md += `\n**${h}**\n\n`; last = h; } md += `- \`${c.id}\` ${c.text}${c.en ? ` *(${c.en})*` : ''}\n`; }
      md += '\n';
    }
    writeFileSync('docs/FILIPINO_VOICE_SCRIPT.md', md);
    writeFileSync('docs/voice/counts.json', JSON.stringify({ total: CLIPS.length, byFighter: Object.fromEntries(['announcer', ...CAST.map(f => f.id)].map(w => [w, CLIPS.filter(c => c.who === w).length])) }, null, 1));
  });
});
