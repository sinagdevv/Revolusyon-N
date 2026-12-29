import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { START, mirrored, next } from '@/state/match';
import { CAST } from '@/battle/rules/cast';

describe('choosing a match', () => {
  const game = next.mode(START, 'bot', 'hard'), p1 = next.game(game, 'suntukan'), p2 = next.fighter(p1, 'marites'), place = next.fighter(p2, 'suga-roll'), ready = next.arena(place, 'kanto');
  it('goes mode, game, fighter, fighter, arena', () => { expect([START, game, p1, p2, place, ready].map(m => m.step)).toEqual(['mode', 'game', 'p1', 'p2', 'arena', 'ready']); expect(ready).toMatchObject({ mode: 'bot', game: 'suntukan', level: 'hard', p1: 'marites', p2: 'suga-roll', arena: 'kanto' }); });
  it('steps back one choice at a time and then leaves', () => { const seen = []; for (let m: typeof START | null = ready; m; m = next.back(m)) seen.push([m.step, m.p1, m.p2, m.arena]); expect(seen).toEqual([['ready', 'marites', 'suga-roll', 'kanto'], ['arena', 'marites', 'suga-roll', null], ['p2', 'marites', null, null], ['p1', null, null, null], ['game', null, null, null], ['mode', null, null, null]]); });
  it('ignores a choice that comes at the wrong time', () => { expect(next.fighter(START, 'marites')).toBe(START); expect(next.arena(p1, 'kanto')).toBe(p1); expect(next.game(START, 'suntukan')).toBe(START); });
  it('takes training past the café, always by turns', () => { const free = next.drill({ ...START, game: 'suntukan' }, 'free'); expect(free).toMatchObject({ step: 'p1', game: 'hintayan' }); expect(next.back(free)!.step).toBe('mode'); });
  it('knows a mirror match', () => { expect(mirrored(ready)).toBe(false); expect(mirrored(next.fighter(p2, 'marites'))).toBe(true); expect(mirrored(START)).toBe(false); });
});
it('has eight fighters, each with a model, a passive and twenty moves', () => { expect(CAST).toHaveLength(8); for (const f of CAST) { expect(existsSync(`public/models/fighters/${f.id}.glb`), f.id).toBe(true); expect(f.moves, f.id).toHaveLength(20); expect(new Set(f.moves.map(m => m.name)).size, f.id).toBe(20); } });
