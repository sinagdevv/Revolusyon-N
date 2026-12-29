import type { Effect } from '@/battle/rules/types';
import { kit } from '@/battle/rules/rules';
import { BOUND, HP, STRING, TURN, WIDE, cmdOf, isQuick, mv, type Cmd, type Mv } from './moves';

/** the held keys of one player, as bits */
export const KEY = { left: 1, right: 2, up: 4, down: 8, light: 16, heavy: 32, special: 64, super: 128 } as const;
const BTN = 16 | 32 | 64 | 128;
export type St = 'idle' | 'walk' | 'back' | 'crouch' | 'dash' | 'hop' | 'spring' | 'air' | 'land' | 'side' | 'atk' | 'guard' | 'hit' | 'fly' | 'splat' | 'down' | 'rise' | 'reel' | 'held' | 'cine' | 'ko' | 'win';
/** One fighter. Plain numbers only, so a whole fight can be copied, put aside for a demonstration and picked up again. */
export interface Body {
  who: string; x: number; y: number; vx: number; vy: number; face: 1 | -1; hp: number; meter: number; burst: number; st: St; /** frames in this state, and how many it lasts */ t: number; n: number;
  mv: string | null; /** goes up with every attack, so the picture notices a repeat */ serial: number; /** the attack has touched: 1 blocked, 2 hit */ con: 0 | 1 | 2; conT: number; low: boolean; inv: number; armor: boolean;
  stack: number; stackT: number; calm: number; cd: Record<string, number>; fx: Partial<Record<Effect, number>>;
  /** of the combo being taken: hits, damage, hits in the air */ combo: number; taken: number; air: number; bounced: boolean; splatted: boolean; /** can no longer be hit until standing */ safe: boolean;
  /** input */ pin: number; tf: number; tb: number; td: number; buf: Cmd | null; bufN: number; bt: [number, number, number, number]; was: number[]; dealt: number;
}
export interface Ent { id: number; k: 'proj' | 'wave' | 'trap' | 'wall' | 'gen' | 'cat' | 'echo'; own: 0 | 1; mv: string; x: number; y: number; vx: number; vy: number; t: number; ttl: number; dmg: number; turned?: boolean }
export interface Cine { a: 0 | 1; mv: string; t: number; hits: [at: number, share: number][]; end: [number, number]; len: number; grab: boolean; scale: number }
export interface Sim { f: [Body, Body]; ents: Ent[]; t: number; /** frames left */ time: number; /** everything stands still: a blow landing, or a super starting */ stop: number; cine: Cine | null; /** 0 on, 1 or 2 that side won, 3 both */ over: number; next: number; /** a demonstration: no time, no end, meters full */ free?: boolean }
export type Ev = { k: 'start' | 'super' | 'dash' | 'hop' | 'jump' | 'land' | 'side' | 'guarded' | 'armor' | 'parry' | 'tech' | 'cancel' | 'burst' | 'down' | 'bounce' | 'splat' | 'boost' | 'warp' | 'type' | 'broke' | 'cine' | 'whiff' | 'empty' | 'full'; i: 0 | 1; mv?: string }
  | { k: 'hit' | 'block'; i: 0 | 1; /** who was hit */ v: 0 | 1; mv: string; dmg: number; n: number; pw: number; x: number; y: number; counter?: boolean; last?: boolean; ent?: number; echo?: boolean }
  | { k: 'spawn' | 'gone'; i: 0 | 1; ent: Ent } | { k: 'ko'; i: 0 | 1 };

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), G = .0092;
const body = (who: string, side: 0 | 1): Body => ({ who, x: side ? 1.6 : -1.6, y: 0, vx: 0, vy: 0, face: side ? -1 : 1, hp: HP, meter: 0, burst: 0, st: 'idle', t: 0, n: 0, mv: null, serial: 0, con: 0, conT: 0, low: false, inv: 0, armor: false, stack: 0, stackT: 0, calm: 0, cd: {}, fx: {}, combo: 0, taken: 0, air: 0, bounced: false, splatted: false, safe: false, pin: 0, tf: 99, tb: 99, td: 99, buf: null, bufN: 0, bt: [99, 99, 99, 99], was: [], dealt: 0 });
/** a new round. Meters carry over from the last one */
export const fresh = (a: string, b: string, seconds = 60, last?: Sim): Sim => { const S: Sim = { f: [body(a, 0), body(b, 1)], ents: [], t: 0, time: seconds * 60, stop: 0, cine: null, over: 0, next: 1 }; if (last) S.f.forEach((f, i) => { f.meter = last.f[i].meter; f.burst = last.f[i].burst; f.stack = last.f[i].stack; }); return S; };
export const copy = (S: Sim): Sim => structuredClone(S);

const FREE: St[] = ['idle', 'walk', 'back', 'crouch'], HURT: St[] = ['hit', 'fly', 'splat', 'held', 'reel'];
export const free = (f: Body) => FREE.includes(f.st);
export const hurt = (f: Body) => HURT.includes(f.st);
const set = (f: Body, st: St, n = 0) => { f.st = st; f.t = 0; f.n = n; if (st !== 'atk') { f.mv = null; f.armor = false; f.con = 0; } };
const passive = (f: Body) => kit(f.who).passive;
const stack = (f: Body, n: number, S?: Sim, ev?: Ev[], wait = 40) => { if (n > 0 && f.stackT > 0) return; const was = f.stack; f.stack = clamp(f.stack + n, 0, 3); if (n > 0) { f.stackT = wait; if (f.stack === 3 && was < 3 && S && ev) ev.push({ k: 'full', i: S.f[0] === f ? 0 : 1 }); } };
const fxOn = (f: Body, e: Effect) => (f.fx[e] ?? 0) > 0;
/** the move with everything that changes it right now */
export const now = (f: Body, id = f.mv!): Mv => { const q = mv(f.who, id); let { up } = q; if (fxOn(f, 'overtime') && q.act === 'strike') up = Math.round(up * .75); if (fxOn(f, 'slow')) up += 5; return up === q.up ? q : { ...q, up }; };

/** can this command start right now? */
export function can(S: Sim, i: 0 | 1, c: Cmd): boolean {
  const f = S.f[i], q = cmdOf(f.who, c); if (S.over || S.cine) return false; if (c === '4U') return f.burst >= 100 && !['down', 'rise', 'held', 'atk', 'cine', 'ko'].includes(f.st);
  if (q.cost > f.meter) return false; if (q.cd && (f.cd[q.id] ?? 0) > 0 && !waives(f)) return false;
  if (c === 'LS' && f.st === 'atk') return f.meter >= 100 && f.con > 0 && f.t - f.conT < 20 && f.y === 0;   // Instant Cancel
  if (c[0] === 'j') return f.st === 'air'; if (f.y > 0) return false; if (free(f)) return true; if (f.st === 'dash') return f.t > 3; if (f.st === 'side') return f.t > 14;
  if (f.st !== 'atk' || !f.mv) return false; const m = now(f), hit = f.con > 0 && f.t - f.conT < 18;
  if (c === 'L' && isQuick(f.mv)) return hit && f.mv !== 'quick4'; if (q.lvl >= 9) return false;
  if (m.lvl === 4 && q.lvl > 4) return f.t > m.up;   // a Special can always be followed by a Super
  return hit && q.lvl > m.lvl;
}
/** a Special that is still waiting can be bought back */
const waives = (f: Body) => { const p = passive(f); return p === 'stock' ? f.stack > 0 : p === 'fund' ? f.stack >= 3 : false; };

function begin(S: Sim, i: 0 | 1, c: Cmd, ev: Ev[]) {
  const f = S.f[i], o = S.f[1 - i], p = passive(f); let q = cmdOf(f.who, c);
  if (c === 'LS' && f.st === 'atk') { f.meter -= 100; set(f, 'idle'); S.stop = Math.max(S.stop, 8); ev.push({ k: 'cancel', i }); return; }
  if (c === 'L' && isQuick(f.mv) && f.con) q = mv(f.who, STRING[STRING.indexOf(f.mv!) + 1]);
  if (f.y === 0) f.face = o.x === f.x ? f.face : o.x > f.x ? 1 : -1;
  if (q.cd) { if ((f.cd[q.id] ?? 0) > 0) f.stack -= p === 'stock' ? 1 : 3; else if (p === 'scatter' && f.stack >= 3) f.stack = 0; else f.cd[q.id] = q.cd; if (passive(o) === 'rumor') stack(o, 1, S, ev, 0); }
  f.meter -= q.cost; if (q.src.cost) f.hp = Math.max(1, f.hp - q.src.cost); const air = f.y > 0; set(f, 'atk'); f.mv = q.id; f.serial++; f.con = 0; f.armor = !!q.armor; if (!air) f.vx = 0; // a chord's first button stays on record so the second, a few frames later, can still turn the move into the chord
  if (q.lvl === 3 && !air && p === 'temper' && f.stack >= 3) { f.stack = 0; f.armor = true; } if (q.act === 'grab' && p === 'tipsy' && f.stack >= 3) f.armor = true;
  if (q.act === 'burst') { f.burst = 0; f.inv = 14; f.combo = f.taken = f.air = 0; f.y = 0; f.vy = 0; ev.push({ k: 'burst', i }); }
  if (q.cost > 0) { S.stop = Math.max(S.stop, q.lvl >= 6 ? 38 : 14); ev.push({ k: 'super', i, mv: q.id }); } if (q.act === 'gen') ev.push({ k: 'type', i, mv: q.id }); ev.push({ k: 'start', i, mv: q.id });
}

/** turns held keys into taps, double taps and commands */
function read(f: Body, inp: number) {
  const hit = inp & ~f.pin, F = f.face > 0 ? KEY.right : KEY.left, B = f.face > 0 ? KEY.left : KEY.right, out = { dash: false, hop: false, side: false }; f.tf++; f.tb++; f.td++; f.bt = f.bt.map(n => Math.min(99, n + 1)) as Body['bt'];
  if (hit & F) { if (f.tf < 14) out.dash = true; f.tf = 0; } if (hit & B) { if (f.tb < 14) out.hop = true; f.tb = 0; } if (hit & KEY.down) { if (f.td < 14) out.side = true; f.td = 0; }
  [KEY.light, KEY.heavy, KEY.special, KEY.super].forEach((k, n) => { if (hit & k) f.bt[n] = 0; });
  if (hit & BTN) {
    const both = (a: number, b: number) => f.bt[a] < 5 && f.bt[b] < 5, d = inp & KEY.down ? '2' : inp & F ? '6' : inp & B ? '4' : '', two = both(0, 1) ? 'LH' : both(1, 2) ? 'HS' : both(0, 2) ? 'LS' : null;
    f.buf = f.y > 0 && !hurt(f) && !(hit & KEY.super) ? (hit & KEY.light ? 'jL' : hit & KEY.heavy ? 'jH' : null) : two ?? (hit & KEY.super ? (d + 'U') : hit & KEY.special ? (d + 'S') : hit & KEY.heavy ? (d === '6' ? '6H' : 'H') : d === '2' ? '2L' : 'L') as Cmd; f.bufN = 9;
  }
  f.pin = inp; return out;
}

/** does this body stop the blow? Only while standing free and holding away from it */
function guards(S: Sim, v: 0 | 1, q: Mv, from: number) {
  const f = S.f[v]; if (q.h === 'grab' || !(free(f) || f.st === 'guard') || f.y > 0 || fxOn(f, 'overtime') || fxOn(f, 'blind')) return false;
  const away = from >= f.x ? KEY.left : KEY.right; if (!(f.pin & away) && f.st !== 'guard') return false; const low = !!(f.pin & KEY.down); return q.h === 'low' ? low : q.h === 'over' ? !low : true;
}
const SCALE = [1, 1, .92, .84, .76, .68, .6, .53, .47, .42, .37, .33, .3];
/** One blow arriving, from a body or from something it threw. Returns false when it passes by. */
function land(S: Sim, a: 0 | 1, q: Mv, ev: Ev[], o: { from: number; dmg?: number; ent?: Ent; echo?: boolean }): boolean {
  const v = (1 - a) as 0 | 1, A = S.f[a], V = S.f[v], far = !!o.ent, P = passive(A), D = passive(V), dir = (V.x === o.from ? A.face : V.x > o.from ? 1 : -1) as 1 | -1, px = V.x - dir * .2, py = V.y + 1.1; if (V.inv > 0 || V.safe || ['down', 'rise', 'ko', 'win', 'held', 'cine'].includes(V.st)) return false;
  if (V.st === 'side' && V.t < 18 && (q.straight || far && q.act !== 'wave')) return false; if (far && fxOn(V, 'smoke') && !o.echo) return false; if (q.h === 'low' && V.st === 'air' && V.y > .2) return false;
  const touch = (c: 1 | 2) => { if (!far) { A.con = c; A.conT = A.t; } }, grab = q.h === 'grab', sup = q.act === 'super';
  if (grab) { if (V.y > 0 || HURT.includes(V.st) && V.st !== 'reel' || V.st === 'guard' || V.st === 'spring') return false; }
  else {
    if (V.st === 'atk' && V.mv === 'parry' && V.t > 2 && V.t <= 23) { touch(1); V.meter = Math.min(300, V.meter + 25); const k = Object.entries(V.cd).sort((x, y) => y[1] - x[1])[0]; if (k) V.cd[k[0]] = 0; if (!far) { set(A, 'reel', 46); A.vx = -A.face * .05; A.combo = 0; } set(V, 'land', 5); V.inv = 12; S.stop = 14; ev.push({ k: 'parry', i: v }); return true; }
    if (fxOn(V, 'guard') && !sup) { V.fx.guard = 0; touch(1); S.stop = 9; ev.push({ k: 'guarded', i: v }); return true; }
    if (guards(S, v, q, o.from)) {
      const chip = q.lvl >= 4 ? Math.max(1, Math.round((o.dmg ?? q.dmg) * .1)) : 0; touch(1); V.low = !!(V.pin & KEY.down); set(V, 'guard', q.guard); V.vx = dir * q.push; V.hp = Math.max(1, V.hp - chip); A.meter = Math.min(300, A.meter + q.dmg * .5); V.meter = Math.min(300, V.meter + q.dmg * .4); S.stop = 4 + Math.min(5, q.dmg * .2 | 0);
      if (D === 'temper') stack(V, 1, S, ev); if (P === 'fund') stack(A, 1, S, ev); if (q.act === 'super') { A.t = Math.max(A.t, q.up + q.on); } ev.push({ k: 'block', i: a, v, mv: q.id, dmg: chip, n: 0, pw: clamp(q.dmg / 24, .1, 1), x: px, y: py, ent: o.ent?.id }); return true;
    }
  }
  // it hits
  const counter = V.st === 'atk' && V.t <= now(V).up && !grab || P === 'rumor' && A.stack >= 3 && !o.echo, first = !hurt(V) || V.st === 'reel'; if (first) { V.combo = V.taken = V.air = 0; V.bounced = V.splatted = false; }
  if (P === 'rumor' && A.stack >= 3 && !o.echo) A.stack = 0;
  let dmg = o.dmg ?? q.dmg, more = 0; if (fxOn(A, 'overtime')) dmg += 4; if (fxOn(A, 'mecha')) dmg += 5; if (P === 'charge' && A.stack >= 3 && !o.echo) { A.stack = 0; dmg += 5; more = 12; } if (P === 'tipsy') dmg += A.stack * 2 * (q.dmg < 6 ? .5 : 1); if (D === 'tipsy') dmg += V.stack * 2 * (q.dmg < 6 ? .5 : 1); if (P === 'stock' && A.stack >= 3 && q.lvl === 3) dmg += 4; if (counter) { dmg *= 1.2; more += 6; }
  const scale = Math.max(sup ? .5 : 0, SCALE[Math.min(V.combo, SCALE.length - 1)]);
  if (grab || sup) { // the two of them are now in a set piece that plays to its end
    touch(2); set(V, 'held'); V.vx = V.vy = 0; V.y = sup ? 0 : V.y; const id = q.id; set(A, 'cine'); A.mv = id; A.vx = 0; const rush = q.src.style === 'rush';
    S.cine = { a, mv: q.id, t: 0, grab, scale, ...(grab && !sup ? { hits: [[14, .35], [34, .65]], end: [.1, .15], len: 36 } : rush ? { hits: [[4, .1], [11, .1], [18, .1], [25, .1], [32, .1], [39, .1], [56, .4]], end: [.14, .16], len: 57 } : { hits: [[12, .12], [24, .12], [36, .12], [48, .12], [60, .12], [84, .4]], end: [.05, .19], len: 85 }) } as Cine; ev.push({ k: 'cine', i: a, mv: q.id }); return true;
  }
  if (V.armor && V.st === 'atk' || fxOn(V, 'mecha') && isQuick(q.id)) { touch(2); V.hp = Math.max(1, V.hp - Math.round(dmg)); S.stop = 6; ev.push({ k: 'armor', i: v }, { k: 'hit', i: a, v, mv: q.id, dmg: Math.round(dmg), n: 1, pw: .3, x: px, y: py }); return true; }
  touch(2); dmg = q.dmg ? Math.max(1, Math.round(dmg * scale)) : 0; wound(S, a, dmg, q, ev, o.echo); const up = V.y > 0 || V.st === 'fly', n = V.combo, pw = clamp(q.dmg / 24, .12, 1);
  if (o.echo) { if (V.st === 'hit') V.n = Math.max(V.n, V.t + 14); else if (V.st === 'fly') V.vy = Math.max(V.vy, .05); else set(V, 'hit', 14); S.stop = 3; }
  else {
    S.stop = clamp(Math.round(4 + q.dmg * .32), 5, 12); V.face = -dir as 1 | -1;
    if (up) {
      V.air++; V.st = 'fly'; V.t = 0; V.mv = null; V.armor = false; if (V.air > 9) V.safe = true;
      if (q.slam) { V.vy = -.3; V.vx = dir * .03; } else if (q.launch && q.lvl !== 1.3) { V.vy = q.launch[1] * (.8 - Math.min(.3, V.air * .05)); V.vx = dir * q.launch[0] * .9; } else { V.vy = .108 - Math.min(.04, V.air * .005); V.vx = dir * (q.lvl === 1.3 ? .1 : .028); }
    } else if (q.launch) { set(V, 'fly'); V.vy = q.launch[1] + (counter ? .015 : 0); V.vx = dir * q.launch[0]; V.y = .02; if (q.id === 'burst') V.safe = true; }
    else { set(V, 'hit', q.stun + more); V.vx = dir * q.push; }
    if (!far && Math.abs(V.x) > BOUND - .2) A.vx = -dir * q.push * .8;   // no room behind them: the attacker slides back instead
  }
  const E = q.src.fx; if (E && V.hp > 0 && ['slow', 'bound', 'blind'].includes(E[0])) V.fx[E[0]] = E[0] === 'blind' ? 75 : TURN;
  if (q.src.extra === 'bribe') { stack(V, -1); } if (q.src.extra === 'gossip') { const k = Object.keys(V.cd).find(c => V.cd[c] > 0); if (k) V.cd[k] += 120; }
  ev.push({ k: 'hit', i: a, v, mv: q.id, dmg, n, pw, x: px, y: py, counter: counter || undefined, ent: o.ent?.id, echo: o.echo, last: V.hp <= 0 || undefined });
  if (fxOn(A, 'twin') && !o.echo && !far) S.ents.push({ id: S.next++, k: 'echo', own: a, mv: q.id, x: V.x, y: V.y, vx: 0, vy: 0, t: 0, ttl: 9, dmg: q.dmg * .5 });
  return true;
}
/** damage and everything that is counted along with it */
function wound(S: Sim, a: 0 | 1, dmg: number, q: Mv, ev: Ev[], echo = false) {
  const A = S.f[a], V = S.f[1 - a], P = passive(A), D = passive(V); V.hp = Math.max(0, V.hp - dmg); V.combo++; V.taken += dmg; V.calm = 0; A.dealt = dmg; A.meter = Math.min(300, A.meter + (q.cost ? 0 : dmg * 1.6)); V.meter = Math.min(300, V.meter + dmg * .9); V.burst = Math.min(100, V.burst + dmg * .95);
  if (echo) return; if (P === 'scatter' || P === 'fund') stack(A, 1, S, ev); if (D === 'temper') stack(V, 1, S, ev); if (D === 'token') stack(V, -1); if (D === 'scatter' && q.lvl === 3) stack(V, -1); if (D === 'stock' && q.lvl === 3) stack(V, -1);
}
/** anything alive that belongs to someone and can hit */
const spawn = (S: Sim, e: Omit<Ent, 'id' | 't'>, ev: Ev[]) => { const q: Ent = { ...e, id: S.next++, t: 0 }; S.ents.push(q); ev.push({ k: 'spawn', i: e.own, ent: { ...q } }); };

/** the frame an attack comes out */
function fire(S: Sim, i: 0 | 1, q: Mv, ev: Ev[]) {
  const f = S.f[i], o = S.f[1 - i], s = q.src, p = passive(f), x = f.x + f.face * .7;
  if (q.act === 'proj') spawn(S, { k: 'proj', own: i, mv: q.id, x, y: 1.15, vx: f.face * (s.prop === 'light' ? .42 : s.prop === 'cake' ? .12 : .17), vy: s.arc ? .07 : 0, ttl: 70, dmg: q.dmg }, ev);
  if (q.act === 'wave') spawn(S, { k: 'wave', own: i, mv: q.id, x, y: .3, vx: f.face * (s.prop === 'cart' ? .15 : .13), vy: 0, ttl: Math.round(s.range * 7.5), dmg: s.prop === 'choco' ? q.dmg * .6 : q.dmg }, ev);
  if (q.act === 'trap') { S.ents.filter(e => e.k === 'trap' && e.own === i).forEach(e => { e.ttl = 0; }); spawn(S, { k: 'trap', own: i, mv: q.id, x: clamp(f.x + f.face * (s.neg ? .9 : 1.7), -BOUND, BOUND), y: 0, vx: 0, vy: 0, ttl: TURN * 3, dmg: q.dmg }, ev); }
  if (q.act === 'gen') { const quick = p === 'token' && f.stack >= 3; if (quick) f.stack = 0; const dmg = (s.copy ? Math.max(4, o.dealt * s.copy) : q.dmg) + (quick && s.kind !== 'trap' ? 5 : 0); S.ents.push({ id: S.next++, k: 'gen', own: i, mv: q.id, x: f.x, y: 2.2, vx: 0, vy: 0, t: 0, ttl: quick ? 3 : 42, dmg }); }
  if (q.act === 'warp') { f.x = clamp(f.was[0] ?? f.x, -BOUND, BOUND); f.inv = 14; f.face = o.x > f.x ? 1 : -1; ev.push({ k: 'warp', i }); }
  if (q.act === 'taunt') { f.meter = Math.min(300, f.meter + 45); if (p === 'stock') stack(f, 1, S, ev, 0); ev.push({ k: 'boost', i, mv: q.id }); }
  if (q.act === 'boost') { if (s.heal) f.hp = Math.min(HP, f.hp + s.heal * 1.6); if (s.gain) stack(f, s.gain, S, ev, 0); const m = kit(f.who).boost; if (s.id === 'boost') { f.meter = Math.min(300, f.meter + m); stack(f, 1, S, ev, 0); } const E = s.fx; if (E) { if (E[0] === 'law') o.fx.law = E[1] * TURN; else f.fx[E[0]] = E[1] * TURN; } ev.push({ k: 'boost', i, mv: q.id }); }
}

function act(S: Sim, i: 0 | 1, inp: number, ev: Ev[]) {
  const f = S.f[i], o = S.f[1 - i], tap = read(f, inp), F = f.face > 0 ? KEY.right : KEY.left, B = f.face > 0 ? KEY.left : KEY.right, slow = fxOn(f, 'slow') ? .6 : 1, bound = fxOn(f, 'bound'), P = passive(f), moved = () => { if (P === 'charge') stack(f, 1, S, ev, 30); }; f.t++;
  // meters, waits and effects run on
  f.stackT = Math.max(0, f.stackT - 1); if (f.inv > 0) f.inv--; const drag = fxOn(f, 'law') && S.t % 2 ? 0 : 1; for (const k in f.cd) if (f.cd[k] > 0) f.cd[k] -= drag; for (const k in f.fx) { const e = k as Effect; if (f.fx[e]! > 0) f.fx[e]!--; } f.calm++; if (P === 'token' && f.calm % 180 === 0) stack(f, 1, S, ev, 0); if (P === 'tipsy' && f.stack && f.calm % 720 === 0) f.stack--;
  if (S.t % 5 === 0) { f.was.push(f.x); if (f.was.length > 24) f.was.shift(); }
  if (S.cine) return;
  // attacks: at once if possible, otherwise the press is kept for a moment
  if (f.buf) {
    const c = f.buf, q = f.mv ? now(f) : null, swap = f.st === 'atk' && f.t < 6 && !f.con && (c === 'LH' || c === 'HS' || c === 'LS') && q!.lvl < 5 && f.y === 0;   // two buttons rarely go down on the same frame
    if (swap && (c === 'LS' || cmdOf(f.who, c).cost <= f.meter)) { const was = q!; if (was.cd) f.cd[was.id] = 0; set(f, 'idle'); }
    if (can(S, i, c)) { if (c === '4U' && !free(f)) f.vx = 0; f.buf = null; begin(S, i, c, ev); return; } if (--f.bufN <= 0) { if ((c.endsWith('U') || c.endsWith('S')) && free(f)) ev.push({ k: 'empty', i }); f.buf = null; }
  }
  switch (f.st) {
    case 'idle': case 'walk': case 'back': case 'crouch': {
      if (f.combo) f.combo = f.taken = f.air = 0; f.safe = false; f.face = o.x === f.x ? f.face : o.x > f.x ? 1 : -1; const v0 = f.vx; f.vx = 0;
      if (tap.dash && !bound) { set(f, 'dash', 16); ev.push({ k: 'dash', i }); moved(); break; } if (tap.hop && !bound) { set(f, 'hop', 20); f.inv = 7; ev.push({ k: 'hop', i }); moved(); break; } if (tap.side && !fxOn(f, 'mecha')) { set(f, 'side', 26); ev.push({ k: 'side', i }); moved(); break; }
      if (inp & KEY.up && !bound) { set(f, 'spring', 4); break; } const st: St = inp & KEY.down ? 'crouch' : inp & F ? 'walk' : inp & B ? 'back' : 'idle'; if (st !== f.st) { f.st = st; f.t = 0; } f.low = st === 'crouch' && !!(inp & B); const ease = Math.min(1, (f.t + 1) / 4);   /* 4 frames to full walking speed; half the speed is carried for 2 frames after letting go */ if (st === 'walk') f.vx = f.face * .046 * slow * ease; if (st === 'back') f.vx = -f.face * .036 * slow * ease; if (st === 'idle' && f.t < 3 && Math.abs(v0) < .05) f.vx = v0 * .5; break;
    }
    case 'dash': f.vx = f.face * .15 * slow * (f.t < 12 ? 1 : .5); if (inp & B && f.t > 6 || f.t >= f.n) set(f, 'idle'); break;
    case 'hop': f.vx = -f.face * (f.t < 13 ? .125 : .03); if (f.t >= f.n) set(f, 'idle'); break;
    case 'side': f.vx = 0; if (f.t >= f.n) set(f, 'idle'); break;
    case 'spring': f.vx = 0; if (f.t >= f.n) { set(f, 'air'); f.vy = .19; f.vx = inp & F ? f.face * .07 : inp & B ? -f.face * .06 : 0; f.y = .01; ev.push({ k: 'jump', i }); moved(); } break;
    case 'land': case 'guard': case 'reel': case 'hit': case 'rise': f.vx *= .86; if (f.t >= f.n) set(f, 'idle'); break;
    case 'splat': f.vx = 0; f.vy = 0; if (f.t >= f.n) { set(f, 'fly'); f.vy = .03; f.vx = -Math.sign(f.x) * .02; } break;
    case 'down': f.vx *= .8; if (f.t >= (inp & (BTN | 15) && f.t > 13 ? 14 : f.n)) { set(f, 'rise', 18); f.inv = 24; f.safe = false; f.combo = f.taken = f.air = 0; } break;
    case 'atk': {
      const q = now(f); if (f.y === 0) f.vx = f.t <= q.up + 1 && Math.abs(o.x - f.x) > .95 ? f.face * q.lunge : f.vx * .8;
      if (f.t === q.up + 1) fire(S, i, q, ev); if (f.t > q.up + q.on) { f.armor = false; if (f.t === q.up + q.on + 1 && !f.con && q.act === 'strike') ev.push({ k: 'whiff', i, mv: q.id }); } if (f.t >= q.up + q.on + q.off) { if (f.y > 0) { f.st = 'air'; f.mv = null; f.t = 9; } else set(f, 'idle'); } break;
    }
  }
  // flight
  if (f.y > 0 || f.vy > 0) {
    f.y += f.vy; f.vy -= G * (f.st === 'fly' ? 1.02 + Math.min(.5, f.air * .045) : 1);
    if (f.y <= 0) {
      f.y = 0; const hard = f.vy < -.25; f.vy = 0;
      if (f.st === 'fly') { if (hard && !f.bounced && f.hp > 0) { f.bounced = true; f.y = .02; f.vy = .165; f.vx *= .6; ev.push({ k: 'bounce', i }); } else { if (f.hp > 0) set(f, 'down', 42); else set(f, 'ko'); f.vx *= .5; ev.push({ k: 'down', i }); } }
      else if (f.st === 'air' || f.st === 'atk') { const late = f.st === 'atk'; set(f, 'land', late ? 8 : 4); f.vx = 0; ev.push({ k: 'land', i }); }
    }
  }
  f.x += f.vx;
}

function things(S: Sim, ev: Ev[]) {
  for (const e of S.ents) {
    const o = S.f[1 - e.own], A = S.f[e.own], q = mv(A.who, e.mv), dx = Math.abs(o.x - e.x); e.t++; e.x += e.vx; e.y += e.vy; const kill = () => { e.ttl = -1; };
    const wall = S.ents.find(w => w.k === 'wall' && w.own !== e.own && w.ttl > 0); if (wall && (e.k === 'proj' && !q.src.arc || e.k === 'wave') && Math.abs(wall.x - e.x) < .3) { kill(); continue; }
    if (e.k === 'proj') { if (q.src.arc) { e.vy -= .0055; if (e.y < .1) kill(); } if (dx < .55 && Math.abs(o.y + (o.st === 'crouch' ? .55 : .95) - e.y) < (o.st === 'fly' ? 1.5 : .95) && land(S, e.own, q, ev, { from: e.x - e.vx * 4, dmg: e.dmg, ent: e })) kill(); }
    if (e.k === 'wave') { if (e.ttl - e.t < e.ttl * .5 && q.src.prop === 'choco' && !e.turned) { e.turned = true; e.vx *= -1; e.dmg = Math.round(q.dmg * .6); } const mark = e as Ent & { did?: number }; if (dx < .6 && o.y < .75 && mark.did !== (e.turned ? 2 : 1) && land(S, e.own, q, ev, { from: e.x - e.vx * 4, dmg: e.dmg, ent: e })) { if (q.src.prop === 'choco' && !e.turned) mark.did = 1; else kill(); } }
    if (e.k === 'trap' && e.t > 10 && dx < .5 && o.y < .25 && land(S, e.own, { ...q, h: 'mid', launch: [0, .19], lvl: 4 }, ev, { from: e.x - A.face * .01, dmg: e.dmg, ent: e })) kill();
    if (e.k === 'cat') { if (e.t > 8) { const d = Math.hypot(o.x - e.x, o.y + 1 - e.y) || 1; e.vx = (o.x - e.x) / d * .19; e.vy = (o.y + 1 - e.y) / d * .19; if (d < .55) { land(S, e.own, { ...q, h: 'mid', launch: [.03, .15] }, ev, { from: e.x - Math.sign(e.vx) * .5, dmg: e.dmg, ent: e }); kill(); } } }
    if (e.k === 'gen' && e.t >= e.ttl) { const s = q.src, d = o.x > A.x ? 1 : -1; if (s.kind === 'trap') { S.ents.filter(w => w.k === 'wall' && w.own === e.own).forEach(w => { w.ttl = 0; }); spawn(S, { k: 'wall', own: e.own, mv: e.mv, x: clamp(A.x + d * 1.1, -BOUND, BOUND), y: 0, vx: 0, vy: 0, ttl: TURN * 2, dmg: 0 }, ev); } else spawn(S, { k: 'cat', own: e.own, mv: e.mv, x: A.x - d * .5, y: 2.3, vx: 0, vy: 0, ttl: 110, dmg: e.dmg }, ev); kill(); }
    if (e.k === 'echo' && e.t >= e.ttl) { if (hurt(o) && !S.cine) land(S, e.own, q, ev, { from: A.x, dmg: e.dmg, echo: true }); kill(); }
  }
  S.ents = S.ents.filter(e => { const on = e.ttl > 0 && e.t < e.ttl && Math.abs(e.x) < BOUND + 3; if (!on && e.k !== 'echo' && e.k !== 'gen') ev.push({ k: 'gone', i: e.own, ent: { ...e } }); return on; });
}

/** Plays one frame. The two numbers are the keys each player holds. What happened is added to `ev` for the picture and the sound. */
export function step(S: Sim, keys: readonly [number, number], ev: Ev[] = []): Ev[] {
  if (S.stop > 0) { S.stop--; S.f.forEach((f, i) => { const n = f.bufN; read(f, keys[i]); f.tf--; f.tb--; f.td--; if (f.buf && f.bufN < 9) f.bufN = n; }); return ev; }
  S.t++; if (!S.free && !S.over && !S.cine) S.time--; const [a, b] = S.f, gap0 = b.x - a.x;
  act(S, 0, keys[0], ev); act(S, 1, keys[1], ev);
  if (S.cine) set_piece(S, ev);
  else {
    // both blows are found first and then arrive together, so neither side has an edge
    const due = ([0, 1] as const).filter(i => { const f = S.f[i], o = S.f[1 - i]; if (f.st !== 'atk' || f.con) return false; const q = now(f); if (!['strike', 'grab', 'cone', 'super', 'burst'].includes(q.act) || f.t <= q.up || f.t > q.up + q.on) return false; const d = (o.x - f.x) * f.face, dy = o.y - f.y; return d > -.35 && d <= q.reach && dy < q.top && dy > -1.9; }).map(i => [i, now(S.f[i])] as const);
    if (due.length === 2 && due.some(([, q]) => q.h === 'grab') && due.some(([, q]) => q.h !== 'grab')) due.splice(due.findIndex(([, q]) => q.h === 'grab'), 1);   // attacks beat grabs
    for (const [i, q] of due) if (!S.cine) land(S, i, q, ev, { from: S.f[i].x });
    things(S, ev);
  }
  // bodies take up room, the place has walls, and nobody walks out of the picture
  const cross = a.y > 1.1 || b.y > 1.1, room = .86; let g = b.x - a.x;
  if (!cross && Math.abs(g) < room && !S.cine) { const s = Math.abs(gap0) > .01 ? Math.sign(gap0) : a.face, over = (room - Math.abs(g)) * (Math.sign(g) === s ? 1 : -1) + (Math.sign(g) === s ? 0 : room * 2), p = Math.min(.14, over / 2); a.x -= s * p; b.x += s * p; }
  for (const w of S.ents) if (w.k === 'wall') { const o = S.f[1 - w.own], d = o.x - w.x; if (Math.abs(d) < .5 && o.y < 1.6) { if (o.st === 'atk' && now(o).lvl === 3 && o.t > now(o).up) { w.ttl = 0; } else o.x = w.x + (Math.sign(d) || 1) * .5; } }
  g = b.x - a.x; if (Math.abs(g) > WIDE) { const s = Math.sign(g), m = (Math.abs(g) - WIDE) / 2; if (a.vx * s < 0 && b.vx * s <= 0) a.x += s * m * 2; else if (b.vx * s > 0 && a.vx * s >= 0) b.x -= s * m * 2; else { a.x += s * m; b.x -= s * m; } }
  for (const [i, f] of S.f.entries()) if (Math.abs(f.x) > BOUND) { f.x = Math.sign(f.x) * BOUND; if (f.st === 'fly' && Math.abs(f.vx) > .1 && !f.splatted && !f.safe && f.hp > 0) { f.splatted = true; set(f, 'splat', 26); f.vx = f.vy = 0; S.stop = 7; ev.push({ k: 'splat', i: i as 0 | 1 }); } else if (f.st === 'fly') f.vx *= -.2; }
  if (Math.abs(b.x - a.x) < room && !cross && !S.cine && (Math.abs(a.x) >= BOUND || Math.abs(b.x) >= BOUND)) { const w = Math.abs(a.x) >= BOUND ? a : b, o = w === a ? b : a; o.x = w.x - Math.sign(w.x) * room; }
  if (S.free) { for (const f of S.f) if (f.hp < 40 && !hurt(f) && f.st !== 'down') f.hp = HP; } else if (!S.over) {
    const dead = S.f.map(f => f.hp <= 0), end = S.time <= 0 && !S.cine; if (dead[0] || dead[1] || end) {
      const d = a.hp - b.hp; S.over = dead[0] && dead[1] ? 3 : dead[0] ? 2 : dead[1] ? 1 : d > 0 ? 1 : d < 0 ? 2 : 3; S.f.forEach((f, i) => { if (!dead[i]) return; ev.push({ k: 'ko', i: i as 0 | 1 }); if (f.st !== 'fly' && f.st !== 'held') { const s = -f.face; set(f, 'fly'); f.vy = .13; f.vx = s * .08; f.y = Math.max(f.y, .02); } }); S.ents = S.ents.filter(e => { if (e.k !== 'echo' && e.k !== 'gen') ev.push({ k: 'gone', i: e.own, ent: { ...e } }); return false; });
    }
  }
  return ev;
}
/** grabs and big supers: the blows come at fixed moments and the last one throws them away */
function set_piece(S: Sim, ev: Ev[]) {
  const c = S.cine!, A = S.f[c.a], V = S.f[1 - c.a], q = mv(A.who, c.mv), s = A.face, v = (1 - c.a) as 0 | 1, sup = q.act === 'super'; c.t++;
  if (c.grab && !sup && c.t < 12 && V.buf === 'LH') { S.cine = null; for (const [f, d] of [[A, -s], [V, s]] as const) { set(f, 'land', 18); f.vx = d * .11; } V.y = 0; V.buf = null; ev.push({ k: 'tech', i: v }); return; }
  if (c.grab || q.src.style === 'rush') { const want = clamp(V.x, -BOUND, BOUND) - s * .95; A.x += (want - A.x) * .3; }
  for (const [at, share] of c.hits) if (c.t === at) { const last = at === c.hits[c.hits.length - 1][0], base = q.dmg + (fxOn(A, 'mecha') ? 5 : 0) + (passive(A) === 'tipsy' ? A.stack * 2 : 0), dmg = Math.max(1, Math.round(base * share * c.scale)); wound(S, c.a, dmg, q, ev, !last); if (!sup || last) S.stop = last ? 12 : 5; ev.push({ k: 'hit', i: c.a, v, mv: c.mv, dmg, n: V.combo, pw: last ? 1 : .35, x: V.x - s * .15, y: V.y + 1.1, last: last && V.hp <= 0 || undefined }); }
  if (c.t >= c.len) {
    S.cine = null; if (q.src.gain) stack(A, q.src.gain, S, ev, 0); if (q.src.extra === 'steal') { const m = Math.min(25, V.meter); V.meter -= m; A.meter = Math.min(300, A.meter + m); } if (q.src.extra === 'lockSpecial') { const m = cmdOf(V.who, 'S'); V.cd[m.id] = Math.max(V.cd[m.id] ?? 0, m.cd); } if (c.grab && ['charge', 'fund'].includes(passive(V))) V.stack = passive(V) === 'charge' ? 0 : Math.max(0, V.stack - 1);
    set(V, 'fly'); V.safe = true; V.y = .05; V.vx = s * c.end[0]; V.vy = c.end[1]; set(A, 'land', 16); A.vx = 0;
  }
}
