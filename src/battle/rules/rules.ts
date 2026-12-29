import type { Beat, Body, Cat, Choice, Effect, Kit, Kind, Move, State, Sym, Trap, Turn, Vec } from './types';
import { marites } from './fighters/marites';
import { sugaRoll } from './fighters/suga-roll';
import { boyBakal } from './fighters/boy-bakal';
import { hoardencia } from './fighters/hoardencia';
import { lolaVolta } from './fighters/lola-volta';
import { mayorBulsa } from './fighters/mayor-bulsa';
import { promptita } from './fighters/promptita';
import { tomasTagay } from './fighters/tomas-tagay';

/** The simultaneous turn: both choices go in, the next state and a list of beats to perform come out. No drawing, and no chance beyond the state's own seed, so a match replays exactly. */
/** closer than OVERLAP is "inside each other"; a leaper that would end there is put LAND away */
export const OVERLAP = .3, LAND = .9;
export const X = 4.6; /** arena half-width; past this is a wall splat */
export const BAR = 100, BARS = 3; /** Burst spent by a Whiff Cancel */ export const WC = 35;
export const CATS: Cat[] = ['Defense', 'Super', 'Special', 'Attack', 'Movement'];
export const KITS: Record<string, Kit> = Object.fromEntries([sugaRoll, marites, boyBakal, lolaVolta, promptita, tomasTagay, hoardencia, mayorBulsa].map(k => [k.id, k]));
const BY = new Map<Kit, Record<string, Move>>();
export const kit = (who: string) => KITS[who];
export const by = (who: string) => { const k = kit(who); let t = BY.get(k); if (!t) BY.set(k, t = Object.fromEntries(k.moves.map(q => [q.id, q]))); return t; };
/** can this fighter battle yet? */
export const canFight = (who: string) => who in KITS;

const ATTACKS: Kind[] = ['strike', 'grab', 'proj', 'cone', 'super'];
export const isAttack = (q: Move) => ATTACKS.includes(q.kind);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const SYM: Sym[] = ['Cherry', 'Bell', '7'];
export function fresh(a: string, b: string, seed = 1): State {
  const f = (who: string, x: number): Body => ({ who, x, y: 0, hp: 100, meter: 50, burst: 50, air: 2, fc: 2, stack: 0, locks: {}, last: null, reel: 0, know: 0, hit: 0, whiff: 0, noMD: 0, prev: null });
  return { turn: 1, seed: seed % 2147483646 + 1, sym: SYM[seed % 3], traps: [], over: 0, adv: 0, f: [f(a, -1.95), f(b, 1.95)] };
}
export const move = (S: State, i: number, id: string) => by(S.f[i].who)[id];
/** which way the opponent is: 1 right, -1 left */
export const side = (S: State, i: number) => Math.sign(S.f[1 - i].x - S.f[i].x) || (i ? -1 : 1);
export const advOf = (S: State, i: number) => i ? -S.adv : S.adv;
export const canIC = (S: State, i: number) => !!S.f[i].hit && S.f[i].meter >= BAR;
export const canWC = (S: State, i: number) => !!S.f[i].whiff && advOf(S, i) < 0 && S.f[i].burst >= WC;

export const has = (f: Body, e: Effect) => !!f.fx?.[e];
/** Kickback: what spending Funds on a locked skill costs and how many turns it leaves, or null if it can't be done */
export function bail(S: State, i: number, id?: string): { cost: number; left: number } | null {
  const f = S.f[i], n = id ? f.locks[id] : 0; if (!n || kit(f.who).passive !== 'fund' || !f.stack || !by(f.who)[id!] || by(f.who)[id!].cat === 'Super') return null;
  return f.stack >= 3 && n > 1 ? { cost: 3, left: 0 } : { cost: 1, left: n - 1 };
}
/** the move as it is right now, with everything that makes it faster, slower or stronger */
export function tuned(S: State, i: number, q: Move): Move {
  const f = S.f[i], p = kit(f.who).passive, hits = isAttack(q); let { fr, dmg } = q; if (fr >= 99) return q;
  if (hits && q.kind !== 'super') { if (has(f, 'overtime')) { fr = Math.max(2, fr - 4); dmg += 5; } if (has(f, 'mecha')) dmg += 6; if (p === 'charge' && f.stack >= 3 && q.cat !== 'Super') dmg += 5; }
  if (hits && p === 'tipsy' && (q.cat === 'Attack' || q.h === 'grab')) dmg += 2 * f.stack; if (p === 'stock' && f.stack >= 3 && q.heavy) dmg += 4;
  if (q.typed && f.stack >= 3) { fr = 4; if (q.dmg) dmg += 5; } if (has(f, 'slow')) fr += 5; return fr === q.fr && dmg === q.dmg ? q : { ...q, fr, dmg };
}
/** Why a move cannot be picked, or '' if it can. c carries the modifiers already switched on. */
export function why(S: State, i: number, id: string, c: { ic?: boolean; pay?: string } = {}): string {
  const f = S.f[i], q = move(S, i, id), n = (v: number) => v + (v > 1 ? ' turns' : ' turn'), up = f.y > .05;
  if (id === 'hold' || id === 'wait') return '';
  if (id === 'ic') return canIC(S, i) ? '' : f.hit ? 'Needs 1 bar' : 'Land a hit first';
  if (id === 'burst') return f.burst >= 100 ? '' : 'Needs full Burst';
  if (f.noMD && (q.cat === 'Movement' || q.cat === 'Defense')) return 'Whiff Cancel';
  if (f.reel && q.cat !== 'Defense' && q.cat !== 'Movement') return 'Reeling';
  if (f.reel && id === 'hustle') return 'Reeling';
  if (has(f, 'overtime') && q.kind === 'block') return 'On Overtime';
  if (has(f, 'mecha') && (q.kind === 'dodge' || q.kind === 'side')) return 'Too big';
  if (has(f, 'bound') && (id === 'dash' || q.kind === 'jump' || q.kind === 'air')) return 'Red Tape';
  if (q.kind === 'boost' && q.fx && has(f, q.fx[0])) return 'Already active';
  if (q.warp && f.was === undefined) return 'Nothing to undo';
  if (q.copy && !S.f[1 - i].dealt) return 'Nothing to copy';
  if (f.locks[id] && !(c.pay === id && bail(S, i, id)?.left === 0) && !(c.ic && canIC(S, i) && f.last === id)) return n(f.locks[id]);
  if (q.cat === 'Special' && f.locks.allsp) return n(f.locks.allsp);
  if (q.bars && f.meter - (c.ic ? BAR : 0) < q.bars * BAR) return `Needs ${q.bars} bar${q.bars > 1 ? 's' : ''}`;
  if (q.cost && f.hp <= q.cost) return 'Low health';
  if (q.kind === 'air' && !up) return 'Airborne only';
  if ((q.kind === 'move' || q.kind === 'side') && up) return 'On the ground only';
  if ((q.kind === 'air' || q.kind === 'jump') && up && f.air < 1) return 'No Air Options';
  return '';
}
export const legal = (S: State, i: number, c?: { ic?: boolean; pay?: string }) => kit(S.f[i].who).moves.filter(q => q.kind !== 'mod' && !why(S, i, q.id, c));
export const unit = (x: number, y: number): Vec => { const l = Math.hypot(x, y) || 1; return { x: x / l, y: y / l }; };
function autoAim(S: State, i: number, q: Move): Vec {
  const s = side(S, i), a = S.f[i], b = S.f[1 - i]; if (q.aim === 'up') return unit(s * .6, .8); if (q.aim === 'any') return unit(s, .15);
  const hi = b.y > .9, me = a.y > .9; return hi && !me ? unit(s, .55) : me && !hi ? unit(s, -.5) : { x: s, y: 0 };
}
/** fills in whatever a choice leaves out, and drops what the state doesn't allow */
export function norm(S: State, i: number, c: Choice): Required<Choice> {
  const q = move(S, i, c.id), aim = q.aim ? c.aim ? unit(c.aim.x, q.aim === 'up' ? Math.max(.35, c.aim.y) : c.aim.y) : autoAim(S, i, q) : c.aim ?? { x: 0, y: 0 };
  return { id: c.id, dist: q.dist ? clamp(c.dist ?? q.dist[2], q.dist[0], q.dist[1]) : c.dist ?? 0, aim, flip: !!(c.flip && q.flip), di: c.di ?? { x: 0, y: 0 }, ic: !!(c.ic && canIC(S, i)), wc: !!(c.wc && canWC(S, i)), fc: !!(c.fc && S.f[i].fc > 0 && isAttack(q)),
    spend: !!(c.spend && q.cat === 'Special' && S.f[i].stack && kit(S.f[i].who).passive === 'stock'), pay: bail(S, i, c.pay) ? c.pay! : '' };
}
/** Hold continues the last action, so it becomes that action here. */
function effective(S: State, i: number, c: Choice): Move {
  const q = move(S, i, c.id); if (q.id !== 'hold') return q; const p = S.f[i].prev;
  if (p?.block) return { ...move(S, i, p.block), name: 'Hold', held: true };
  if (p && (p.dx || p.y! > .05)) return { ...q, kind: 'move', held: true, go: p.dx! * .6 }; return q;
}
/** displacement of a movement skill: [dx, height] */
function shift(S: State, i: number, q: Move, c: Required<Choice>): [number, number] | null {
  const f = S.f[i], s = side(S, i); if (q.held) return [q.go || 0, 0];
  if (q.warp) return [(f.was ?? f.x) - f.x, 0];
  if (q.kind === 'move') return [s * c.dist * (q.id === 'dash' && f.stack >= 3 && kit(f.who).passive === 'stock' ? .65 : 1) * (q.neg ? -1 : 1) * (c.flip ? -1 : 1), 0];
  if (q.kind === 'jump') return [c.aim.x * 2.7, clamp(1 + c.aim.y * .8 + f.y * .35, 1.2, 2.5)];
  if (q.kind === 'air') return [c.aim.x * 3.2, clamp(f.y + c.aim.y * 1.1, 0, 2.5)]; return null;
}
const clone = (S: State): State => ({ ...S, traps: S.traps.map(t => ({ ...t })), f: S.f.map(f => ({ ...f, locks: { ...f.locks }, prev: f.prev && { ...f.prev }, ...(f.fx && { fx: { ...f.fx } }), ...(f.typing && { typing: { ...f.typing } }) })) as [Body, Body] });
const FLY = ['reel', 'bubble', 'coins', 'gust', 'thrown', 'spray', 'wave'];

/** A Generated skill is only typed this turn, unless three Tokens make it appear at once. Copy-Paste turns into what it copies. */
function cast(S: State, i: number, q: Move): Move {
  if (q.copy) { const o = move(S, 1 - i, S.f[1 - i].dealt!); q = { ...q, dmg: Math.max(1, Math.round((o?.dmg ?? 0) * q.copy)) }; }
  if (q.typed && S.f[i].stack < 3) return { ...q, kind: 'hold' }; return tuned(S, i, q);
}
export function resolve(S0: State, ids: Choice[]): Turn {
  const S = clone(S0), f = S.f, ch = [norm(S, 0, ids[0]), norm(S, 1, ids[1])], mv = [0, 1].map(i => cast(S, i, effective(S, i, ch[i]))), beats: Beat[] = [], say: string[] = [];
  const beat = (b: Partial<Beat> & Pick<Beat, 'k'>) => { const q = { a: 0, b: 1, m: mv[0], vs: mv[1], dmg: 0, x: 0, end: [], ...b } as Beat; beats.push(q); return q; };
  // Funds are spent before anything else
  ch.forEach((c, i) => { const p = bail(S0, i, c.pay); if (!p) return; f[i].stack -= p.cost; if (p.left) f[i].locks[c.pay] = p.left; else delete f[i].locks[c.pay]; });
  // cancels happen before anything moves
  let lead = S.adv; const mods: Turn['mods'] = [{}, {}];
  ch.forEach((c, i) => { const sg = i ? -1 : 1; if (c.wc) { f[i].burst -= WC; if (lead * sg < 0) lead = 0; mods[i].wc = true; } if (c.ic) { f[i].meter -= BAR; lead += 8 * sg; if (f[i].last) delete f[i].locks[f[i].last!]; mods[i].ic = true; } });
  const fr = (i: number) => mv[i].fr - Math.max(0, i ? -lead : lead), face = [0, 1].map(i => { const s = side(S, i); return (mv[i].kind === 'proj' ? Math.sign(ch[i].aim.x) || s : s) * (ch[i].flip ? -1 : 1); });
  let adv = 0; const gain = (i: number, v: number) => { adv = i ? -v : v; }, wasReel = f.map(q => q.reel);
  const nm = (i: number) => kit(f[i].who).name, dir = (i: number) => Math.sign(f[1 - i].x - f[i].x) || (i ? -1 : 1), gap = () => Math.abs(f[0].x - f[1].x);
  const landed = [false, false], reel = [0, 0]; let ended = false; const start = f.map(q => ({ x: q.x, y: q.y }));
  // movement goes first, so spacing decides what reaches
  const sh = [0, 1].map(i => shift(S0, i, mv[i], ch[i])), leaps = (i: number) => !!sh[i] && (sh[i]![1] > .05 || start[i].y > .05);
  f.forEach((q, i) => { if ((mv[i].kind === 'air' || mv[i].kind === 'jump') && start[i].y > .05) q.air--; });
  const wallFor = (i: number) => S.traps.find(t => t.wall && t.own !== i), between = (t: Trap | undefined, i: number) => !!t && (t.x - f[i].x) * (t.x - f[1 - i].x) < 0;
  [0, 1].forEach(i => { if (!sh[i] || leaps(i)) return; if (mv[i].warp) { f[i].x = clamp(f[i].x + sh[i]![0], -X, X); return; } const d = dir(i); let dx = sh[i]![0]; const w = wallFor(i); if (w && between(w, i) && dx * d > 0 && Math.abs(dx) > Math.abs(w.x - f[i].x) - .7) { dx = d * Math.max(0, Math.abs(w.x - f[i].x) - .7); say.push(`${nm(i)} runs into the ${by(f[w.own].who).wall.name}.`); } if (dx * d > 0) dx = d * Math.min(Math.abs(dx), Math.max(0, gap() - 1.3)); f[i].x = clamp(f[i].x + dx, -X, X); });
  [0, 1].forEach(i => { f[i].y = 0; if (leaps(i)) { f[i].x = clamp(f[i].x + sh[i]![0], -X, X); f[i].y = sh[i]![1]; } });
  const aloft = (i: number) => f[i].y > .9 || start[i].y > .9 && !wasReel[i] && isAttack(mv[i]), moved = f.map(q => ({ x: q.x, y: q.y })), from = start.map(q => q.x);
  // floor traps
  S.traps = S.traps.filter(t => {
    const v = 1 - t.own; if (t.wall || f[v].y > .05 || start[v].y > .05 || mv[v].kind === 'burst') return true;
    const a = Math.min(from[v], f[v].x) - .45, b = Math.max(from[v], f[v].x) + .45; if (t.x < a || t.x > b) return true;
    const q = by(f[t.own].who).trap; f[v].hp -= q.dmg; f[t.own].meter += 20; moved[v].x = t.x; f[v].x = t.x; beat({ k: 'trap', a: t.own, b: v, m: q, dmg: q.dmg, x: t.x }); if (q.stun) reel[v] = 1; say.push(`${nm(v)} hits ${q.name}.`); return false;
  });
  /** keeps both inside the arena and at least 1.3 apart, without swapping sides */
  const settle = () => {
    const s = Math.sign(f[1].x - f[0].x) || 1; for (const q of f) if (Math.abs(q.x) > X) { const o = q.x - Math.sign(q.x) * X; for (const z of f) z.x = clamp(z.x - (z === q ? o : 0), -X, X); }
    if (gap() < 1.3) { const c = clamp((f[0].x + f[1].x) / 2, -X + .65, X - .65); f[0].x = c - s * .65; f[1].x = c + s * .65; }
  };
  const hurt = (a: number, b: number, dmg: number, big?: boolean) => { f[b].hp -= dmg; f[a].meter += dmg * 2.4; f[b].meter += dmg * 1.5; f[b].burst += dmg * 1.1; if (big && f[b].stack && ['scatter', 'rumor', 'stock'].includes(kit(f[b].who).passive)) f[b].stack--; };
  const give = (i: number, e: Effect, n: number) => { f[i].fx = { ...f[i].fx, [e]: Math.max(f[i].fx?.[e] ?? 0, n + 1) }; }, stackUp = (i: number, n: number) => { f[i].stack = clamp(f[i].stack + n, 0, 3); }, grabs = (q: Move) => q.kind === 'grab' || q.h === 'grab', blocked = [false, false], hitBy = [false, false], charged = [0, 1].map(i => kit(f[i].who).passive === 'charge' && S0.f[i].stack >= 3);
  /** a wall or bodyguard in front of the other side stops attack q, and is used up or not */
  const shield = (a: number, q: Move) => {
    const b = 1 - a, w = wallFor(a), wall = between(w, a); if (q.arc || face[a] !== dir(a)) return false;
    if (wall && (q.heavy || q.kind === 'super')) { S.traps = S.traps.filter(t => t !== w); say.push(`${q.name} breaks the ${by(f[b].who).wall.name}.`); }
    else if (wall && q.kind === 'proj') { beat({ k: 'shield', a, b, m: q, vs: mv[b], x: w!.x, by: 'wall' }); say.push(`The ${by(f[b].who).wall.name} stops ${q.name}.`); return true; }
    if (!has(f[b], 'guard') || grabs(q) || q.kind === 'super') return false; delete f[b].fx!.guard; beat({ k: 'shield', a, b, m: q, vs: mv[b], x: f[b].x - dir(a) * .9, by: 'guard' }); say.push(`The bodyguard takes ${q.name}.`); return true;
  };
  const aimed = (a: number, q: Move) => { if (q.kind !== 'proj') return true; const y = ch[a].aim.y, hi = aloft(1 - a) || f[1 - a].y > .9 || !!wasReel[1 - a] && start[1 - a].y > .9, me = start[a].y > .9; return hi && !me ? y > .2 : me && !hi ? y < -.12 : Math.abs(y) < .35; };
  const height = (a: number, q: Move) => q.kind === 'strike' && start[a].y > .9 ? 'over' : q.h;
  type Contact = 'hit' | 'short' | 'jump' | 'block' | 'parry' | 'dodge' | 'side';
  /** what happens when attack q meets defence d */
  function contact(a: number, q: Move, d: Move): Contact {
    const b = 1 - a, turned = face[a] !== dir(a);
    if (d.kind === 'dodge' && ch[a].flip && gap() <= q.range) return 'hit';
    if (turned || !aimed(a, q) || gap() > q.range) return 'short';
    if (aloft(b) && q.kind !== 'proj' && !q.up && start[a].y < .9) return 'jump';
    if (d.kind === 'block') { const h = height(a, q); return h === 'grab' || h === 'low' && d.h === 'over' || h === 'over' && d.h === 'low' ? 'hit' : 'block'; }
    if (d.kind === 'parry') return grabs(q) ? 'hit' : 'parry';
    if (d.kind === 'dodge') return q.late ? 'hit' : 'dodge';
    if (d.kind === 'side') return q.dir === 'v' ? 'side' : 'hit';
    return 'hit';
  }
  function hit(a: number, q: Move, counter?: boolean) {
    const b = 1 - a, A = f[a], B = f[b], d = dir(a), K = kit(A.who); let dmg = q.dmg, note = '';
    if (q.extra === 'symbol') { if (S.sym === 'Cherry') { dmg += 4; note = ' Cherry: +4 damage.'; } else if (S.sym === '7') note = ' Lucky 7: launched!'; else note = ' Bell: reeling.'; }
    if (kit(B.who).passive === 'tipsy') dmg += 2 * B.stack;
    if (wasReel[b]) dmg = Math.max(1, Math.round(dmg * .8));
    const T = beat({ k: 'hit', sym: q.extra === 'symbol' ? S0.sym : '', a, b, m: q, vs: mv[b], dmg, counter }); hurt(a, b, dmg, q.heavy); landed[a] = hitBy[b] = true;
    let g = 2.4, ya = 0, yb = 0, r = 0, swap = false;
    switch (q.style) {
      case 'quick': g = 2.3; break;
      case 'spin': g = 1.7; yb = 1.15; r = 1; break;
      case 'slam': g = 1.35; ya = 1.75; yb = 2.05; r = 1; break;
      case 'late': g = 2.6; yb = 1.35; r = 1; swap = true; break;
      case 'grab': g = 3.2; swap = true; break;
      case 'reel': g = gap() + .9; if (S.sym === '7') { yb = 1.4; r = 1; } else if (S.sym === 'Bell') r = 1; break;
      case 'bubble': g = gap() + .6; break;
      case 'coins': g = gap() + 1; break;
      case 'gust': g = gap() + 2.2; break;
      case 'thrown': g = gap() + (q.push ?? .8); break;
      case 'spray': g = gap() + (q.push ?? .9); break;
      case 'wave': g = gap() + (q.push ?? .9); break;
      default: g = 3.4;
    }
    if (q.stun || charged[a] && q.cat !== 'Super') r = 1;
    const s = swap ? -d : d; if (FLY.includes(q.style!)) B.x = A.x + d * g; else { const c = (A.x + B.x) / 2 + s * .35; A.x = c - s * g / 2; B.x = c + s * g / 2; }
    if (Math.abs(B.x) > X) { const w = Math.sign(B.x); T.wall = w; B.x = w * X; if (Math.abs(A.x - B.x) < g) A.x = B.x - s * Math.min(g, 3); hurt(a, b, 3); T.dmg += 3; note += ' Wall splat!'; }
    // directional influence bends the victim's flight
    const di = ch[b].di; if (di.x || di.y) { B.x = clamp(B.x + di.x * 1.2, -X, X); if (yb) yb = clamp(yb + di.y * .7, .5, 2.5); }
    settle(); A.y = ya; B.y = yb; if (r && !wasReel[b]) reel[b] = 1; gain(a, q.adv![0]); A.hit = 1;
    if (q.extra === 'steal') { const t = Math.min(25, B.meter); B.meter -= t; A.meter += t; }
    if (q.extra === 'gossip' && B.last) { B.locks[B.last] = (B.locks[B.last] || 0) + 2; note += ` ${by(B.who)[B.last].name} stays locked.`; }
    if (q.extra === 'lockSpecial') { const o = kit(B.who).moves.find(z => z.cat === 'Special' && !B.locks[z.id]); if (o) { B.locks[o.id] = 3; note += ` ${o.name} is locked.`; } }
    if (q.extra === 'bribe' && B.stack) { B.stack--; note += ` ${nm(b)} loses 1 ${kit(B.who).stack}.`; }
    if (q.gain) stackUp(a, q.gain); if (q.fx) give(b, ...q.fx); if (charged[a] && q.cat !== 'Super') { A.stack = 0; note += ' Full Charge!'; }
    if (grabs(q)) { const p = kit(B.who).passive; if (p === 'charge') B.stack = 0; if (p === 'fund') stackUp(b, -1); }
    if (K.passive === 'fund' && q.cat !== 'Super') stackUp(a, 1);
    if (K.passive === 'scatter' && q.cat !== 'Super') A.stack = Math.min(3, A.stack + 1);
    T.swap = swap; const end = [{ x: 0, y: 0 }, { x: 0, y: 0 }]; end[a] = { x: A.x, y: A.y }; end[b] = { x: B.x, y: B.y }; T.end = end; say.push(`${q.name} lands for ${T.dmg}.${note}`);
    if (has(A, 'twin') && B.hp > 0 && q.dmg) { const e = Math.max(1, Math.round(q.dmg / 2)); hurt(a, b, e); beat({ k: 'echo', a, b, m: q, vs: mv[b], dmg: e, end: end.map(z => ({ ...z })) }); say.push(`The copy adds ${e}.`); }
    if (B.hp <= 0) ended = true;
  }
  /** resolves one attack against a non-attacking opponent */
  function meet(a: number, q: Move, d: Move) {
    const b = 1 - a, A = f[a], B = f[b], s = dir(a), c = contact(a, q, d), by0 = B.y; if ((c === 'hit' || c === 'block') && shield(a, q)) { A.whiff = 1; gain(a, q.adv![1]); settle(); return; } gain(a, c === 'block' ? q.adv![1] : q.adv![2]); if (c !== 'hit' && c !== 'block') A.whiff = 1;
    if (c === 'hit') { if (d.kind === 'block' && q.kind !== 'grab') say.push(height(a, q) === 'low' ? 'Low hit under a High Block.' : 'Overhead through a Low Block.'); hit(a, q); return; }
    let dmg = 0; const phys = q.kind === 'strike' || q.style === 'rush';
    if (c === 'block') { B.meter += 10; dmg = q.kind === 'super' ? Math.round(q.dmg * .3) : Math.round(q.dmg * .12); hurt(a, b, dmg); landed[a] = false; blocked[b] = true; if (kit(A.who).passive === 'fund' && q.cat !== 'Super') stackUp(a, 1); B.x = clamp(B.x + s * (q.kind === 'super' ? 1.4 : .7), -X, X); if (phys) A.x = B.x - s * 1.9; say.push(dmg ? `${d.name} holds. ${dmg} chip damage.` : `${d.name} holds.`); if (B.hp <= 0) ended = true; }
    if (c === 'parry') {
      landed[b] = true; reel[a] = q.kind === 'proj' ? 0 : 1; B.meter += 30; gain(a, -14); let best: string | null = null; for (const k in B.locks) if (k !== 'allsp' && (!best || B.locks[k] > B.locks[best])) best = k;
      if (best) delete B.locks[best]; if (phys) A.x = B.x - s * 2.4; say.push(`${d.name}! ${nm(a)} is ${reel[a] ? 'reeling' : 'denied'}.`);
    }
    if (c === 'dodge') { landed[b] = true; B.meter += 8; if (phys || q.kind === 'grab') { const bx = B.x; A.x = bx - s * .3; B.x = clamp(bx - s * 2.3, -X, X); if (Math.abs(A.x - B.x) < 1.3) A.x = B.x + s * 1.6; } say.push(`${d.name} slips past ${q.name}.`); }
    if (c === 'side') { B.meter += 6; if (q.kind === 'strike') A.x = B.x - s * 1.4; say.push(`${d.name} goes around ${q.name}.`); }
    if (c === 'jump') { B.meter += 10; if (q.kind === 'strike' || q.kind === 'grab') A.x = clamp(A.x + s * Math.min(1.2, Math.max(0, gap() - .9)), -X, X); say.push(`${q.name} passes under them.`); }
    if (c === 'short') {
      const z = face[a]; if (phys || q.kind === 'grab') A.x = clamp(A.x + z * (z === s ? Math.min(1.6, Math.max(0, gap() - 1.6)) : 1.4), -X, X); if (d.id === 'wait') { gain(b, -q.adv![2] + 4); B.meter += 15; }
      say.push(z !== s ? `${q.name} swings the wrong way.` : !aimed(a, q) ? `${q.name} is aimed ${aloft(b) ? 'too low' : 'off target'}.` : `${q.name} falls short.`);
    }
    settle(); A.y = 0; B.y = aloft(b) && !isAttack(d) ? by0 : 0; const end = [{ x: 0, y: 0 }, { x: 0, y: 0 }]; end[a] = { x: A.x, y: A.y }; end[b] = { x: B.x, y: B.y }; beat({ k: c, a, b, m: q, vs: d, dmg, sd: face[a], ay: ch[a].aim.y, end });
  }
  const raise = (i: number, q: Move) => { const x = clamp(f[i].x + dir(i) * 1.15, -X, X); S.traps = S.traps.filter(t => t.own !== i); S.traps.push({ own: i, x, ttl: 3, style: 'wall', wall: true }); beat({ k: 'set', a: i, b: 1 - i, m: q, x }); say.push(`${nm(i)} builds a ${q.name}.`); };
  const setup = (i: number) => {
    const q = mv[i], A = f[i], K = kit(A.who); landed[i] = true;
    if (q.style === 'wall') return raise(i, q);
    if (q.kind === 'trap') { const x = clamp(A.x + dir(i) * ch[i].dist * (q.neg ? -1 : 1), -X, X); S.traps = S.traps.filter((t: Trap) => t.own !== i); S.traps.push({ own: i, x, ttl: 4, style: q.style }); beat({ k: 'set', a: i, b: 1 - i, m: q, x }); say.push(`${nm(i)} sets ${q.name}.`); }
    else if (q.kind === 'hustle') { A.meter += 70; beat({ k: 'hustle', a: i, b: 1 - i, m: q }); say.push(`${nm(i)} hustles for 70 meter.`); }
    else {
      if (q.gain === undefined && !q.fx && !q.heal) A.meter += K.boost; const n = q.gain ?? (q.fx || q.heal ? 0 : 1); stackUp(i, n); if (q.heal) A.hp = Math.min(100, A.hp + q.heal); if (q.fx) give(['law'].includes(q.fx[0]) ? 1 - i : i, ...q.fx);
      beat({ k: 'boost', a: i, b: 1 - i, m: q }); say.push(n || q.heal ? `${q.name}: ${[n && `+${n} ${K.stack}`, q.heal && `+${q.heal} health`].filter(Boolean).join(', ')}.` : `${nm(i)} uses ${q.name}.`);
    }
  };
  f.forEach(q => { q.hit = q.whiff = 0; }); mv.forEach((q, i) => { if (q.cost) f[i].hp -= q.cost; if (q.bars) f[i].meter -= q.bars * BAR; });
  const O = [0, 1].filter(i => isAttack(mv[i])), P = [0, 1].filter(i => ['trap', 'boost', 'hustle'].includes(mv[i].kind)), BU = [0, 1].filter(i => mv[i].kind === 'burst'); if (f[0].hp <= 0 || f[1].hp <= 0) ended = true;
  const ends = () => f.map(q => ({ x: q.x, y: 0 }));
  if (!ended && BU.length) {   // burst beats everything, including another burst
    BU.forEach(i => { f[i].burst = 0; }); const a = BU[0], s = dir(a), c = (f[0].x + f[1].x) / 2, both = BU.length === 2;
    if (both) { f[a].x = c - s * 2.2; f[1 - a].x = c + s * 2.2; } else f[1 - a].x = f[a].x + s * Math.max(gap(), 4.2);
    settle(); f.forEach(q => { q.y = 0; }); gain(a, both ? 0 : 3); beat({ k: 'burst', a, b: 1 - a, both, vs: mv[1 - a], end: ends() }); say.push(both ? 'Both burst!' : `${nm(a)} bursts out!`);
  } else if (!ended) {
    if (O.length === 2) {
      const r = O.map(i => face[i] === dir(i) && aimed(i, mv[i]) && gap() <= mv[i].range && !(start[1 - i].y > .9 && !wasReel[1 - i] && mv[i].kind !== 'proj' && !mv[i].up && start[i].y < .9)).map((ok, i) => ok && !shield(i, mv[i])), stopped = beats.some(z => z.k === 'shield'); let [a, b] = fr(0) <= fr(1) ? [0, 1] : [1, 0];
      // supers push through anything; a tempered heavy, a robot and a drunk's grab push through what the sheet says they do
      const pow = O.map(i => { const q = mv[i], o = mv[1 - i], p = kit(f[i].who).passive; return q.kind === 'super' ? 2 : p === 'temper' && S0.f[i].stack >= 3 && q.heavy || has(S0.f[i], 'mecha') && o.cat === 'Attack' || p === 'tipsy' && S0.f[i].stack >= 3 && q.kind === 'grab' && o.kind === 'strike' && !o.lock ? 1 : 0; }), sup = pow[0] === pow[1] ? [] : [pow[0] > pow[1] ? 0 : 1], phys = (i: number) => mv[i].kind === 'strike' || mv[i].style === 'rush';
      if (sup.length === 1) { a = sup[0]; b = 1 - a; } else if (mv[a].kind === 'grab' && mv[b].kind === 'strike' && r[b]) [a, b] = [b, a];
      if (stopped && !r[0] && !r[1]) { settle(); f.forEach(q => { q.y = 0; q.whiff = 1; }); }
      else if (!r[0] && !r[1]) { const s = dir(0), c = (f[0].x + f[1].x) / 2; f[0].x = c - s * 1.1; f[1].x = c + s * 1.1; f[0].y = f[1].y = 0; beat({ k: 'whiffs', end: ends() }); say.push('Both attacks cut the air.'); }
      else if (r[0] && r[1] && sup.length !== 1 && Math.abs(fr(0) - fr(1)) < 2 && (phys(0) && phys(1) || mv[0].kind === mv[1].kind)) {
        const s = dir(0), c = clamp((f[0].x + f[1].x) / 2, -2.6, 2.6); f[0].x = c - s * 1.8; f[1].x = c + s * 1.8; f.forEach(q => { q.y = 0; q.meter += 30; q.hp -= Math.min(4, q.hp - 1); }); beat({ k: 'clash', end: ends() }); say.push('Clash! Both take 4.');
      } else {
        if (!r[a]) [a, b] = [b, a];
        if (pow[a] > pow[b] && mv[a].kind !== 'grab' && fr(b) < fr(a) && r[b]) { const d = pow[a] === 2 ? Math.round(mv[b].dmg / 2) : mv[b].dmg; f[a].hp = Math.max(1, f[a].hp - d); f[b].meter += 6; beat({ k: 'armor', a, b, m: mv[b], dmg: d }); say.push(`${nm(a)} powers through.`); }
        hit(a, mv[a], fr(b) - fr(a) > 3);
      }
    } else if (O.length === 1) {
      const a = O[0], b = 1 - a; if (P.length && (contact(a, mv[a], mv[b]) !== 'hit' || fr(b) < fr(a) && (mv[b].kind === 'trap' || mv[b].kind === 'boost' && mv[b].cat === 'Super'))) setup(b); meet(a, mv[a], mv[b]);
    } else { P.forEach(setup); if (!P.length && !mv.some(q => q.typed)) beat({ k: 'neutral' }); }
  }
  // Generated skills: this turn's is typed, unless she was hit; last turn's appears next to whatever she just did
  [0, 1].forEach(i => {
    const q = mv[i], o = 1 - i, d = mv[o], was = S0.f[i].typing; delete f[i].typing;
    if (was && !ended && f[i].hp > 0) {
      const g = move(S0, i, was.id), src = was.copy ? by(f[o].who)[was.copy] : null, dm = src ? Math.max(1, Math.round(src.dmg * g.copy!)) : g.dmg;
      if (g.style === 'wall') raise(i, g);
      else {
        const how = d.kind === 'burst' || d.kind === 'dodge' ? 'dodge' as const : d.kind === 'block' || d.kind === 'parry' ? 'block' as const : 'hit' as const, dmg = how === 'hit' ? dm + (kit(f[o].who).passive === 'tipsy' ? 2 * f[o].stack : 0) : how === 'block' ? Math.round(dm * .12) : 0;
        if (dmg) hurt(i, o, dmg); if (how === 'hit') { f[o].x = clamp(f[o].x + dir(i) * .5, -X, X); hitBy[o] = true; } if (how === 'block') blocked[o] = true;
        beat({ k: 'gen', a: i, b: o, m: src ? { ...g, name: `Copy-Paste: ${src.name}` } : g, vs: d, dmg, by: how, end: f.map(z => ({ x: z.x, y: z.y })) }); say.push(how === 'hit' ? `${src ? `Copy-Paste repeats ${src.name}` : g.name} hits for ${dmg}.` : how === 'block' ? `${g.name} is blocked.` : `${g.name} finds nobody.`); if (f[o].hp <= 0) ended = true;
      }
    }
    if (!q.typed) return;
    if (q.kind === 'hold') { if (hitBy[i]) { beat({ k: 'type', a: i, b: o, m: q, by: 'fail' }); say.push(`${q.name} glitches and fails.`); } else if (!ended) { landed[i] = true; f[i].typing = q.copy ? { id: q.id, copy: S0.f[o].dealt } : { id: q.id }; beat({ k: 'type', a: i, b: o, m: q, by: 'set' }); say.push(`${nm(i)} types ${q.name}. It appears next turn.`); } }
  });
  if (!(f[0].y > .9 || f[1].y > .9)) settle();
  // Nobody ends a turn standing inside the other. A leaper that would come down on top of the foe is set down beside them, on the side it came from. (FilPit let them share a spot; this is a deliberate, tested divergence.)
  if (Math.abs(f[0].x - f[1].x) < OVERLAP) {
    const d0 = Math.abs(f[0].x - start[0].x), d1 = Math.abs(f[1].x - start[1].x), j = d0 > d1 || d0 === d1 && f[0].y >= f[1].y ? 0 : 1, o = 1 - j;
    let s = Math.sign(start[j].x - f[o].x) || Math.sign(start[j].x - f[j].x) || (j ? 1 : -1); if (Math.abs(f[o].x + s * LAND) > X) s = -s; f[j].x = clamp(f[o].x + s * LAND, -X, X);
  }
  // Free Cancel: skip the recovery of an attack that left you behind
  ch.forEach((c, i) => { const mine = i ? -adv : adv; if (c.fc && mine < 0) { adv = 0; f[i].fc--; f[i].whiff = 0; mods[i].fc = true; say.push(`${nm(i)} free cancels.`); } });
  if (!O.length || BU.length) f.forEach(q => { q.fc = 2; });
  // meter, locks, stacks
  f.forEach((A, i) => {
    const q = mv[i], K = kit(A.who); A.meter = clamp(Math.round(A.meter + 6 + (q.id === 'wait' ? 6 : 0)), 0, BAR * BARS); A.burst = clamp(Math.round(A.burst + 5), 0, 100); A.hp = Math.max(0, Math.round(A.hp));
    for (const k in A.locks) if (--A.locks[k] <= 0) delete A.locks[k];
    if (q.warp) landed[i] = true;
    if (q.lock) {
      let n = q.lock + (landed[i] ? 0 : 1); if (K.passive === 'scatter' && q.cat === 'Special' && S0.f[i].stack >= 3) { n = 0; A.stack = Math.max(0, A.stack - 3); say.push('Free Spin! No lock.'); }
      if (n && has(S0.f[i], 'law')) n++; if (ch[i].spend) { n = 0; stackUp(i, -1); say.push('1 Stock spent. No lock.'); }
      if (n) A.locks[q.id] = n; A.last = q.id; const M = f[1 - i]; if (kit(M.who).passive === 'rumor') M.stack = Math.min(3, M.stack + 1);
    }
    if (!q.lock && isAttack(q)) A.last = null; if (q.kind === 'super' || q.cat === 'Super' && q.kind === 'boost') A.locks.allsp = 2;
    const p = K.passive, lost = S0.f[i].hp - (q.cost ?? 0) + (q.heal && landed[i] ? q.heal : 0) > A.hp + .01, idle = ch[i].id === 'wait' || ch[i].id === 'hold';
    if (p === 'temper') { if (S0.f[i].stack >= 3 && q.heavy) A.stack = 0; else if (lost || blocked[i]) stackUp(i, 1); }
    if (p === 'charge' && q.cat === 'Movement' && !idle) stackUp(i, 1); if (p === 'token') { if (q.typed && q.kind !== 'hold' && S0.f[i].stack >= 3) A.stack = 0; else stackUp(i, lost ? -1 : 1); A.was = start[i].x; }
    if (p === 'tipsy' && idle) stackUp(i, -1); if (p === 'stock' && idle) stackUp(i, 1);
    if (kit(f[1 - i].who).passive === 'token' && landed[i] && isAttack(q) && q.dmg && (q.cat === 'Attack' || q.cat === 'Special')) A.dealt = q.id;
    A.reel = reel[i]; A.noMD = ch[i].wc ? 1 : 0; if (A.y < .05) { A.y = 0; A.air = 2; }
    A.prev = q.kind === 'block' ? { block: q.id } : sh[i] ? { dx: sh[i]![0], y: A.y } : null;
  });
  f.forEach(A => { if (A.fx) { const x: Body['fx'] = {}; for (const k in A.fx) { const n = A.fx[k as Effect]! - 1; if (n > 0) x[k as Effect] = n; } if (Object.keys(x).length) A.fx = x; else delete A.fx; } });
  f.forEach(A => { A.know = 0; if (kit(A.who).passive === 'rumor' && A.stack >= 3) { A.stack = 0; A.know = 1; } });
  S.traps.forEach(t => t.ttl--); S.traps = S.traps.filter(t => t.ttl > 0);
  if (f[0].hp <= 0 || f[1].hp <= 0) S.over = f[0].hp <= 0 && f[1].hp <= 0 ? 3 : f[0].hp <= 0 ? 2 : 1;
  S.adv = adv; S.turn++; S.seed = S.seed * 16807 % 2147483647; S.sym = SYM[S.seed % 3];
  return { S, mv, ch, mods, moved, beats, end: f.map(q => ({ x: q.x, y: q.y })), start, text: say.join(' ') || 'Both fighters look for an opening.' };
}
/** the same numbers every time for the same seed */
export const rng = (seed: number) => () => { seed = seed * 16807 % 2147483647; return (seed - 1) / 2147483646; };
