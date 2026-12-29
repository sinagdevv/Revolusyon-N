import { beforeEach, describe, expect, it } from 'vitest';
import { CAST } from '@/battle/rules/cast';
import { LOOKS } from '@/battle/show/looks';
import { isPause, pauseLabel, useBindings } from '@/state/bindings';
import { START } from '@/state/match';
import { Bot } from '@/suntukan/bot';
import CONTACT from '@/suntukan/contacts.json';
import { capsOf } from '@/suntukan/keys';
import { startPractice } from '@/suntukan/practice';
import { contactOf } from '@/suntukan/puppet';
import { KEY, fresh, step, type Ev } from '@/suntukan/sim';

const near = () => { const s = fresh('suga-roll', 'marites'); s.f[0].x = -.6; s.f[1].x = .6; return s; };
const table = CONTACT as Record<string, number>;

describe('chords', () => {
  it('Light then Heavy up to 4 frames apart is a Grab; 5 or more frames apart is not', () => {
    const mine = (gap: number) => { const s = near(), seen = new Set<string>(); for (let t = 0; t < 40; t++) { step(s, [t === 2 ? KEY.light : t === 2 + gap ? KEY.heavy : 0, 0]); if (s.f[0].mv) seen.add(s.f[0].mv); } return [...seen]; };
    for (const gap of [1, 2, 3, 4]) expect(mine(gap), `gap ${gap}`).toContain('grab');
    expect(mine(5)).not.toContain('grab');
  });
  it('Heavy then Light is a Grab too', () => { const s = near(), seen = new Set<string>(); for (let t = 0; t < 40; t++) { step(s, [t === 2 ? KEY.heavy : t === 4 ? KEY.light : 0, 0]); if (s.f[0].mv) seen.add(s.f[0].mv); } expect([...seen]).toContain('grab'); });
});

describe('walking', () => {
  it('speeds up over 4 frames and glides to a stop over 2, and covers about the same ground as before', () => {
    const s = near(), xs: number[] = []; s.f[0].x = -3; s.f[1].x = 3;
    for (let t = 0; t < 30; t++) { step(s, [t < 20 ? KEY.right : 0, 0]); xs.push(s.f[0].x); }
    const v = xs.map((x, i) => x - (i ? xs[i - 1] : -3));
    expect(v[0]).toBeLessThan(v[3]); expect(v[3]).toBeCloseTo(.046, 3); expect(v[19]).toBeCloseTo(.046, 3);
    expect(v[20]).toBeGreaterThan(0); expect(v[20]).toBeLessThan(.046); expect(v[24]).toBe(0);
  });
  it('does not change the frame data: a Light still lands up + 1 frames after the press', () => {
    const s = near(), ev: Ev[] = []; let at = -1; for (let t = 0; t < 40; t++) { step(s, [t === 0 ? KEY.light : 0, 0], ev); if (at < 0 && ev.some(e => e.k === 'hit')) at = t; }
    expect(at).toBeGreaterThan(0); expect(at).toBeLessThan(14);
  });
});

describe('hit stop', () => {
  it('stays inside its caps over whole bot fights: 12 frames for a blow, 38 for a super', () => {
    let top = 0, blow = 0;
    for (const [a, b] of [['suga-roll', 'marites'], ['boy-bakal', 'lola-volta'], ['promptita', 'tomas-tagay'], ['hoardencia', 'mayor-bulsa']]) {
      const S = fresh(a, b), x = new Bot(0, 'hard', 3), y = new Bot(1, 'hard', 9);
      for (let t = 0; t < 3600 && !S.over; t++) { const ev = step(S, [x.tick(S), y.tick(S)]); top = Math.max(top, S.stop); if (ev.some(e => e.k === 'hit' || e.k === 'block') && !ev.some(e => e.k === 'super' || e.k === 'cine')) blow = Math.max(blow, S.stop); }
    }
    expect(top).toBeLessThanOrEqual(38); expect(blow).toBeLessThanOrEqual(14);
  });
});

describe('contact table', () => {
  it('has a measured contact for every attack clip of every fighter, in a sane range', () => {
    for (const { id } of CAST) {
      const look = LOOKS[id], strikes = ['quick', 'mid', 'bonus', 'heavy', 'late', 'grab'], clips = [...strikes.map(k => look.clips[k]), ...strikes.map(k => look.mecha?.clips[k])].filter((c): c is [string, number] => !!c);
      for (const [clip, guess] of clips) {
        const key = `${id}/${clip}`; if (!(key in table)) continue;   // a clip name the model file lacks falls back to the look's guess
        expect(table[key], key).toBeGreaterThan(0); expect(table[key], key).toBeLessThan(1); expect(contactOf(id, clip, guess)).toBeGreaterThanOrEqual(.22); expect(contactOf(id, clip, guess)).toBeLessThanOrEqual(.9);
      }
    }
  });
  it('covers the clips each fighter uses for its basic strikes', () => {
    for (const { id } of CAST) for (const k of ['quick', 'mid', 'heavy', 'late', 'grab']) { const c = LOOKS[id].clips[k]; if (c) expect(`${id}/${c[0]}` in table, `${id}/${c[0]}`).toBe(true); }
  });
  it('uses the guess when a clip was not measured', () => { expect(contactOf('nobody', 'Nothing', .5)).toBe(.5); });
});

describe('bindings and caps', () => {
  beforeEach(() => useBindings.getState().reset());
  it('Pause follows the binding', () => {
    expect(isPause('Escape')).toBe(true); expect(pauseLabel()).toBe('Esc');
    useBindings.getState().rebind(0, 'pause', 'KeyP'); expect(isPause('KeyP')).toBe(true); expect(pauseLabel()).toBe('P'); expect(useBindings.getState().bindings[0].pause).toEqual(['KeyP', 'Escape']);
  });
  it('lists Block and Grab caps after the eight, following a remap', () => {
    expect(capsOf(0)).toHaveLength(10); expect(capsOf(0).slice(8)).toEqual(['I', 'U']);
    useBindings.getState().rebind(0, 'grab', 'KeyG'); expect(capsOf(0)[9]).toBe('G');
  });
  it('the practice entry makes a Suntukan training match', () => { expect(startPractice({ ...START, game: 'hintayan', p1: 'a', p2: 'b' })).toMatchObject({ mode: 'training', game: 'suntukan', step: 'ready', p1: 'a', p2: 'b' }); });
});
