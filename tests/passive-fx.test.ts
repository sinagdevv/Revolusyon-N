import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { FeedbackBus, type FeedbackEvent } from '@/battle/feedback/events';
import { passiveFx } from '@/battle/feedback/passiveFx';
import { VICTORY, victoryTheme } from '@/battle/show/victoryThemes';
import { CAST } from '@/battle/rules/cast';

const ev = (o: Partial<FeedbackEvent>): FeedbackEvent => ({ kind: 'passive', turn: 1, beat: -1, a: 0, b: 1, fighters: ['suga-roll', 'marites'], power: 0, dmg: 0, combo: 0, ...o });
const host = (still = false) => { const calls = { burst: 0, put: 0, n: 0 }; return { calls, h: { still, rings: {}, burst: (_p: THREE.Vector3, n: number) => { calls.burst++; calls.n += n; }, put: () => { calls.put++; } } }; };
const T = [new THREE.Color('#fff'), new THREE.Color('#f00')], at = () => new THREE.Vector3();

describe('passive feedback', () => {
  it('shows gain, full and spend, with a bigger burst when full', () => {
    const { calls, h } = host(), bus = new FeedbackBus(); passiveFx(bus, h, at, () => T);
    bus.emit(ev({ level: 'gain' })); const gain = calls.n; bus.emit(ev({ level: 'max', turn: 2 })); expect(calls.n - gain).toBeGreaterThan(gain); bus.emit(ev({ level: 'spend', turn: 3 })); expect(calls.burst).toBe(3);
  });
  it('heals and critical show too, other events do not', () => {
    const { calls, h } = host(), bus = new FeedbackBus(); passiveFx(bus, h, at, () => T);
    bus.emit(ev({ kind: 'heal' })); bus.emit(ev({ kind: 'critical', turn: 2 })); expect(calls.burst + calls.put).toBe(2); bus.emit(ev({ kind: 'hit', turn: 3 })); expect(calls.burst + calls.put).toBe(2);
  });
  it('reduced motion draws nothing and unsubscribing stops it', () => {
    const q = host(true), bus = new FeedbackBus(); passiveFx(bus, q.h, at, () => T); bus.emit(ev({ level: 'max' })); expect(q.calls.burst).toBe(0);
    const w = host(), off = passiveFx(bus, w.h, at, () => T); off(); bus.emit(ev({ level: 'gain', turn: 5 })); expect(w.calls.burst).toBe(0);
  });
});
describe('victory themes', () => {
  it('every fighter has a distinct palette, a quote and motifs', () => {
    const seen = new Set<string>(); for (const f of CAST) { const t = victoryTheme(f.id); expect(VICTORY[f.id], f.id).toBeTruthy(); expect(t.palette).toHaveLength(3); expect(t.quote.en.length).toBeGreaterThan(2); expect(t.motif.length).toBeGreaterThan(2); seen.add(t.palette[0]); }
    expect(seen.size).toBe(CAST.length);
  });
});
