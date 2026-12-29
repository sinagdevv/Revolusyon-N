import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { CAST } from '@/battle/rules/cast';
import { KITS, kit } from '@/battle/rules/rules';
import type { FeedbackEvent, FeedbackKind } from '@/battle/feedback/events';
import { Director } from '@/voice/director';
import { gruntsFor } from '@/voice/grunts';
import { BY_ID, CLIPS, MATCHUPS, POOLS, SCRIPTS, poolKey } from '@/voice/lines';

const ids = CAST.map(f => f.id);
const MIN: Record<string, number> = { hover: 2, pick: 3, intro: 3, atk: 6, heavy: 4, guard: 3, parry: 3, dodge: 3, hit: 6, hurt: 3, passive: 2, low: 3, win: 3, lose: 3, rematch: 2, idle: 3 };

describe('script coverage', () => {
  it('every fighter has a script, and nothing is scripted for someone who does not exist', () => { expect(Object.keys(SCRIPTS).sort()).toEqual([...ids].sort()); });
  it.each(ids)('%s meets the recommended variation counts', id => { for (const [slot, n] of Object.entries(MIN)) expect(POOLS.get(poolKey(id, slot as never))?.length ?? 0, `${id} ${slot}`).toBeGreaterThanOrEqual(n); });
  it.each(ids)('%s: skill lines belong to real skills, every super is voiced, every special has a line', id => {
    const k = kit(id), mv = new Map(k.moves.map(m => [m.id, m])), s = SCRIPTS[id];
    for (const key of [...Object.keys(s.skill), ...Object.keys(s.super)]) expect(mv.has(key), `${id}.${key} is not one of its skills`).toBe(true);
    for (const m of k.moves) { if (m.kind === 'super') expect(s.super[m.id]?.length, `${id} super ${m.id}`).toBeGreaterThanOrEqual(2); if (String(m.cat).toLowerCase() === 'special') expect(s.skill[m.id]?.length, `${id} special ${m.id}`).toBeGreaterThanOrEqual(2); }
  });
  it('clip ids and file paths are unique; every spoken line has a translation', () => {
    expect(new Set(CLIPS.map(c => c.id)).size).toBe(CLIPS.length); expect(new Set(CLIPS.map(c => c.file)).size).toBe(CLIPS.length);
    for (const c of CLIPS) { expect(c.status).toBe('SCRIPTED'); if (c.effort) expect(c.text.length, c.id).toBeLessThanOrEqual(20); else expect(c.en, c.id).toBeTruthy(); }
  });
  it('matchups name real fighters, and both speakers are in the pair', () => { for (const m of MATCHUPS) { for (const p of m.pair) expect(ids).toContain(p); for (const [who] of m.lines) expect(m.pair).toContain(who); } });
  it('the lines from the creative brief are present', () => {
    const has = (who: string, t: string) => expect(CLIPS.some(c => c.who === who && c.text === t), `${who}: ${t}`).toBe(true);
    has('tomas-tagay', 'Tagay!'); has('promptita', 'Mingming, go!'); has('hoardencia', 'PAKYAWIN NA NATIN!'); has('mayor-bulsa', 'APRUBADO ANG PROYEKTO!');
    has('marites', 'BUONG BARANGAY MAKAKAALAM!'); has('suga-roll', 'SEVEN! SEVEN! SEVEN!'); has('boy-bakal', 'GIBAIN NA \'YAN!'); has('lola-volta', 'AKALA MO MAHINA NA SI LOLA?'); has('announcer', 'LABAN!');
  });
});

const all = () => true;
describe('director', () => {
  it('says nothing when nothing is recorded', () => { expect(new Director(() => false).choose({ who: 'tomas-tagay', slot: 'pick' }, 0)).toBeNull(); });
  it('rotates variations instead of repeating the last one', () => {
    const d = new Director(all, Math.random); const seen: string[] = [];
    for (let i = 0; i < 30; i++) { const r = d.choose({ who: 'tomas-tagay', slot: 'pick', chance: 1, cooldownMs: 0 }, i * 10000); expect(r).not.toBeNull(); seen.push(r!.clip.id); }
    for (let i = 1; i < seen.length; i++) expect(seen[i]).not.toBe(seen[i - 1]);
    expect(new Set(seen).size).toBe(3);
  });
  it('respects chance and per-speaker cooldown', () => {
    expect(new Director(all, () => .99).choose({ who: 'marites', slot: 'atk' }, 0)).toBeNull();
    const d = new Director(all, () => 0); expect(d.choose({ who: 'marites', slot: 'hit' }, 0)).not.toBeNull(); expect(d.choose({ who: 'marites', slot: 'hit' }, 500)).toBeNull(); expect(d.choose({ who: 'marites', slot: 'hit' }, 5000)).not.toBeNull();
  });
  it('a fighter says one thing at a time; a more important line cuts a lesser one', () => {
    const d = new Director(all, () => 0), hit = d.choose({ who: 'boy-bakal', slot: 'hit', cooldownMs: 0 }, 0)!;
    expect(d.choose({ who: 'boy-bakal', slot: 'atk', cooldownMs: 0 }, 50)).toBeNull();               // same priority, same speaker: not interrupted
    const win = d.choose({ who: 'boy-bakal', slot: 'win' }, 100); expect(win?.steal.map(l => l.clip.id)).toEqual([hit.clip.id]);
  });
  it('two long sentences never overlap at equal priority, but a super takes the floor', () => {
    const d = new Director(all, () => 0); expect(d.choose({ who: 'lola-volta', slot: 'intro' }, 0)).not.toBeNull();
    expect(d.choose({ who: 'tomas-tagay', slot: 'intro' }, 200)).toBeNull();
    const sup = d.choose({ who: 'tomas-tagay', slot: 'super', key: 'karaoke' }, 300); expect(sup).not.toBeNull(); expect(sup!.steal.length).toBe(1);
  });
  it('never more than two voices at once', () => {
    const d = new Director(all, () => 0); d.choose({ who: 'a1', slot: 'hit' }, 0);   // unknown speakers have no lines
    const r1 = d.choose({ who: 'tomas-tagay', slot: 'hit', cooldownMs: 0 }, 0), r2 = d.choose({ who: 'marites', slot: 'hit', cooldownMs: 0 }, 10), r3 = d.choose({ who: 'suga-roll', slot: 'hit', cooldownMs: 0 }, 20);
    expect(r1 && r2).toBeTruthy(); expect(r3).toBeNull(); expect(d.live.length).toBe(2);
  });
});

describe('what the voice reacts to', () => {
  let voice: typeof import('@/voice').voice;
  beforeAll(async () => { Object.assign(globalThis, { window: globalThis }); const mod = await import('@/voice'), dir = await import('@/voice/director'); voice = mod.voice; voice.dry = true; voice['dir'] = new dir.Director(() => true, () => 0); });
  const ev = (kind: FeedbackEvent['kind'], o: Partial<FeedbackEvent> = {}): FeedbackEvent => ({ kind, turn: 1, beat: 0, a: 0, b: 1, fighters: ['tomas-tagay', 'marites'], power: .5, dmg: 10, combo: 1, ...o });
  it('says nothing while moves are still secret', () => {
    voice.stopAll(); const n = voice.log.length;
    for (const k of ['committed', 'bothCommitted', 'planStart'] as const) voice.onEvent(ev(k, { move: kit('tomas-tagay').moves.find(m => m.id === 'karaoke') }));
    expect(voice.log.length).toBe(n);
  });
  it('speaks for a revealed super, as that fighter', () => {
    voice.stopAll(); const n = voice.log.length, m = kit('tomas-tagay').moves.find(x => x.id === 'karaoke')!;
    voice.onEvent(ev('superStart', { move: m }));
    const said = voice.log.slice(n); expect(said.length).toBe(1); expect(BY_ID.get(said[0].id)).toMatchObject({ who: 'tomas-tagay', slot: 'super', key: 'karaoke' });
  });
  it('the defender reacts to a landed blow, not the attacker', () => {
    voice.stopAll(); const n = voice.log.length; voice.onEvent(ev('hit', { power: .9, heavy: true, dmg: 20 }));
    const c = voice.log.slice(n).map(l => BY_ID.get(l.id)!).find(x => x.slot === 'hurt'); expect(c?.who).toBe('marites');
  });
  it('stopAll leaves nothing playing', () => { voice.stopAll(); expect(voice['h'].size).toBe(0); });
});

describe('grunts', () => {
  const ev = (kind: FeedbackKind, o: Partial<FeedbackEvent> = {}): FeedbackEvent => ({ kind, turn: 1, beat: 0, a: 0, b: 1, fighters: ['tomas-tagay', 'hoardencia'], power: 0, dmg: 0, combo: 0, ...o });
  it('gives every attacking move of every fighter a sound, and a yell to the big ones', () => {
    for (const K of Object.values(KITS)) for (const m of K.moves.filter(m => ['strike', 'grab', 'proj', 'cone', 'super', 'boost', 'trap'].includes(m.kind))) {
      const kind: FeedbackKind = m.kind === 'super' ? 'superStart' : m.kind === 'boost' ? 'boost' : m.kind === 'trap' ? 'trapSet' : m.kind === 'proj' || m.kind === 'cone' ? 'release' : 'swing', g = gruntsFor(ev(kind, { move: m }));
      expect(g, m.id).toHaveLength(1); expect(g[0].seat).toBe(0); if (m.heavy || m.kind === 'super') expect(g[0].kind, m.id).toBe('heavy');
    }
  });
  it('lets the one who is hit cry out, and the attacker breathe through a string', () => {
    expect(gruntsFor(ev('hit', { combo: 1, power: .5 })).map(g => [g.seat, g.kind])).toEqual([[1, 'hurt']]);
    expect(gruntsFor(ev('hit', { combo: 4, power: .2 })).map(g => [g.seat, g.kind])).toEqual([[1, 'hurt'], [0, 'light']]);
    expect(gruntsFor(ev('ko'))[0]).toMatchObject({ seat: 1, kind: 'fall' }); expect(gruntsFor(ev('knockdown', { a: 1, b: 0 }))[0]).toMatchObject({ seat: 1, kind: 'fall' });
  });
  it('leaves the attacker to their own lines during a film, and says nothing about a secret choice', () => {
    expect(gruntsFor(ev('superStart'), true)).toEqual([]); expect(gruntsFor(ev('hit', { combo: 3 }), true).every(g => g.seat === 1)).toBe(true);
    for (const k of ['committed', 'bothCommitted', 'planStart', 'revealed'] as FeedbackKind[]) expect(gruntsFor(ev(k))).toEqual([]);
  });
  it('has every one of them on disk, several of each so they do not repeat', () => {
    const sfx = JSON.parse(readFileSync('public/audio/sfx/sfx.manifest.json', 'utf8')).sounds;
    for (const who of Object.keys(KITS)) for (const [k, n] of [['light', 3], ['heavy', 3], ['hurt', 3], ['fall', 1]] as const) { const d = sfx[`f.${who}.grunt.${k}`]; expect(d?.files.length, `${who} ${k}`).toBeGreaterThanOrEqual(n); expect(d.bus).toBe('voice'); }
    for (const k of ['light', 'medium', 'heavy']) expect(sfx[`hit.flesh.${k}`], k).toBeTruthy();
  });
});
