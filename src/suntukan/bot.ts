import type { Level } from '@/state/match';
import { COMBOS } from './combos';
import { cmdOf, type Cmd } from './moves';
import { Pilot, type Step } from './pilot';
import { KEY, can, free, hurt, now, type Sim } from './sim';

/** react: frames before it notices something. guard: how often it blocks the right way. skill: how often it finishes what it starts. rest: frames between ideas */
const TUNE: Record<Level, { react: number; guard: number; skill: number; rest: [number, number]; throws: number }> = {
  easy: { react: 26, guard: .3, skill: .25, rest: [38, 85], throws: .05 }, normal: { react: 17, guard: .62, skill: .6, rest: [16, 46], throws: .12 }, hard: { react: 11, guard: .86, skill: .92, rest: [5, 20], throws: .2 },
};
/** Plays the right-hand fighter through the same keys a person has. It sees the other side only after a delay. */
export class Bot {
  private p: Pilot | null = null; private wait = 30; private seen = -1; private block = 0; private low = false; private walk = 0; private walkFor = 0; private tech = false; private r: number;
  constructor(readonly i: 0 | 1, readonly level: Level, seed = 7) { this.r = seed * 7919 % 2147483647 || 1; }
  private rnd() { this.r = this.r * 16807 % 2147483647; return this.r / 2147483647; }
  private pick<T>(a: T[]) { return a[Math.floor(this.rnd() * a.length)]; }
  private go(...s: Step[]) { this.p = new Pilot(this.i, s, 34); }
  tick(S: Sim): number {
    const f = S.f[this.i], o = S.f[1 - this.i], T = TUNE[this.level], A = f.face > 0 ? KEY.left : KEY.right, F = f.face > 0 ? KEY.right : KEY.left, gap = Math.abs(o.x - f.x); if (S.over || S.stop > 0 || f.st === 'cine') return 0;
    if (S.cine) { if (S.cine.t === 1) this.tech = this.rnd() < T.guard * .5; return this.tech && S.cine.t === 8 && f.st === 'held' ? KEY.light | KEY.heavy : 0; }
    if (hurt(f)) { this.p = null; this.wait = 4; return f.burst >= 100 && f.taken > 42 && this.rnd() < T.skill * .03 ? KEY.super | A : 0; } if (f.st === 'down') return this.rnd() < .1 ? KEY.up : 0;
    // carry on with a combo while it lands; stop when it is blocked
    if (this.p) { if (f.st === 'atk' && f.con === 1) this.p = null; else { const k = this.p.tick(S); if (this.p.done || this.p.lost) { this.p = null; this.wait = Math.round(T.rest[0] + this.rnd() * (T.rest[1] - T.rest[0])); } return k; } }
    // something is coming: decide once per attack how to meet it
    const q = o.mv && o.st === 'atk' ? now(o) : null, shot = S.ents.find(e => e.own !== this.i && (e.k === 'proj' || e.k === 'wave' || e.k === 'cat') && Math.abs(e.x - f.x) < 2.6);
    if (q && o.serial !== this.seen && o.t >= T.react - (q.lvl >= 6 ? 8 : 0)) { this.seen = o.serial; const right = this.rnd() < T.guard; this.low = right ? q.h === 'low' : q.h !== 'low' && this.rnd() < .5; if (gap < q.reach + 1.3) { if (right && q.h === 'grab') this.go('hop'); else if (right && this.level !== 'easy' && q.lvl === 3 && this.rnd() < .25 && can(S, this.i, 'HS')) this.go('HS'); else if (right || this.rnd() < .4) this.block = q.up + q.on - o.t + 14; } }
    if (shot && !this.block && this.rnd() < T.guard * .12) { if (this.rnd() < .3 && shot.k !== 'cat') this.go('jump'); else this.block = 18; }
    if (f.st === 'guard') { const m = o.mv && o.st === 'atk' ? now(o) : null; if (m && o.con === 0 && o.t > 4) this.low = this.rnd() < T.guard ? m.h === 'low' : this.low; return A | (this.low ? KEY.down : 0); }
    if (this.block > 0) { this.block--; return A | (this.low ? KEY.down : 0); }
    if (!free(f)) return 0;
    // they missed, or were blocked: hit back before they recover
    if (q && o.t > q.up + q.on + 2 && gap < 2.1 && q.up + q.on + q.off - o.t > 9 && this.rnd() < T.skill * .5) { this.attack(S, true); return this.p ? (this.p as Pilot).tick(S) : 0; }
    if (this.wait > 0) { this.wait--; if (--this.walkFor <= 0) { this.walkFor = 10 + this.rnd() * 22; const x = this.rnd(); this.walk = gap > 2.4 ? (x < .75 ? F : 0) : gap < 1.2 ? (x < .45 ? A : 0) : x < .4 ? F : x < .7 ? A : 0; } return this.walk; }
    if (['down', 'rise'].includes(o.st)) { this.wait = 12; return gap > 1.7 ? F : 0; }
    this.think(S, gap, T); return this.p ? (this.p as Pilot).tick(S) : 0;
  }
  private attack(S: Sim, sure = false) {
    const f = S.f[this.i], T = TUNE[this.level], all = COMBOS[f.who].filter(c => { const cost = c.steps.reduce((n, s) => n + (/^[LHSUj246]/.test(s) && s.length < 3 ? cmdOf(f.who, s as Cmd).cost : 0), 0); return cost <= f.meter && cmdOf(f.who, c.steps[0] as Cmd)?.act !== 'gen' && c.steps.every(s => !/S/.test(s) || !((f.cd[cmdOf(f.who, s as Cmd)?.id] ?? 0) > 0)); });
    const s = all.length ? this.pick(all).steps : ['L', 'L', '2L', 'H'] as Step[], n = this.rnd() < T.skill ? s.length : 1 + Math.floor(this.rnd() * 2.5); this.go(...(sure ? s : this.rnd() < .5 ? ['L', 'L', '2L', 'H'] as Step[] : s).slice(0, n));
  }
  private think(S: Sim, gap: number, T: typeof TUNE[Level]) {
    const f = S.f[this.i], x = this.rnd(), ready = (['S', '6S', '2S', '4S'] as Cmd[]).filter(c => can(S, this.i, c)), of = (...k: string[]) => ready.filter(c => k.includes(cmdOf(f.who, c).act));
    if (f.meter >= 200 && x < .12 * T.skill * (gap < 2 ? 1 : .35)) { const c = (['2U', '6U'] as Cmd[]).find(u => can(S, this.i, u)); if (c) return this.go(c); }
    if (gap > 3) { const far = of('proj', 'wave', 'gen'), calm = of('boost', 'trap', 'gen'); if (x < .34 && far.length) this.go(this.pick(far)); else if (x < .5 && calm.length) this.go(this.pick(calm)); else if (x < .8) this.go('dash'); else if (x < .88) this.go('jump', 'jH'); else this.wait = 14; return; }
    if (gap > 1.75) { const mid = of('proj', 'wave', 'cone', 'trap'); if (x < .22 && mid.length) this.go(this.pick(mid)); else if (x < .42) this.go('jump', this.rnd() < .5 ? 'jH' : 'jL'); else if (x < .62) { this.go('dash'); this.wait = 0; } else if (x < .74) this.go('6H'); else if (x < .84) this.go('hop'); else this.attack(S); return; }
    if (x < T.throws + .06) this.go('LH'); else if (x < .16 + T.throws) this.go('H'); else if (x < .28 + T.throws) this.go('hop'); else if (x < .33 + T.throws && this.level !== 'easy') this.go('side'); else this.attack(S);
  }
}
