import { mv, cmdOf, isQuick, STRING, type Cmd, type Mv } from './moves';
import { KEY, can, free, hurt, now, type Body, type Sim } from './sim';

/** a line of a script: a command, a movement, or `w` and a number of frames to wait */
export type Step = Cmd | 'dash' | 'hop' | 'side' | 'jump' | 'hold' | `w${number}`;
const B: Record<string, number> = { L: KEY.light, H: KEY.heavy, S: KEY.special, U: KEY.super };
/** the keys of a command, for someone looking this way */
export const keysOf = (c: Cmd, face: number) => { let k = 0; for (const x of c) k |= B[x] ?? (x === '2' ? KEY.down : x === '6' ? (face > 0 ? KEY.right : KEY.left) : x === '4' ? (face > 0 ? KEY.left : KEY.right) : 0); return k; };
/** where somebody in the air will be `n` frames from now */
export const soon = (f: Body, n: number) => f.y <= 0 && f.vy <= 0 ? 0 : Math.max(0, f.y + f.vy * n - .0092 * (f.st === 'fly' ? 1.02 + Math.min(.5, f.air * .045) : 1) * n * n / 2);
/** what a command would turn into: the next blow of a string, for example */
const would = (f: Body, c: Cmd): Mv => c === 'L' && isQuick(f.mv) && f.con ? mv(f.who, STRING[Math.min(3, STRING.indexOf(f.mv!) + 1)]) : cmdOf(f.who, c);

/** Plays a script as a player would: it only holds keys, waits for its chances and walks up when it is too far away. The bot, the demonstrations and the combo tests all use it. */
export class Pilot {
  n = 0; /** frames spent on this line */ t = 0; private up = 0; private tap = 0; private sent = false;
  constructor(readonly i: 0 | 1, public steps: Step[], /** give up on a line after so many frames */ readonly patience = 150) {}
  get done() { return this.n >= this.steps.length; } /** gave up */ lost = false;
  private go() { this.n++; this.t = 0; this.tap = 0; this.sent = false; }
  tick(S: Sim): number {
    if (this.done || this.lost) return 0; if (this.up > 0) { this.up--; return 0; }
    const f = S.f[this.i], o = S.f[1 - this.i], s = this.steps[this.n], F = f.face > 0 ? KEY.right : KEY.left, A = f.face > 0 ? KEY.left : KEY.right; if (S.stop > 0) return 0; if (++this.t > this.patience) { this.lost = true; return 0; }
    if (s[0] === 'w') { if (this.t >= +s.slice(1)) this.go(); return 0; }
    if (s === 'hold') { if (this.t > 44) this.go(); return A; }
    if (s === 'jump') { if (f.st === 'air') { this.go(); return 0; } return free(f) || f.st === 'spring' ? KEY.up | F : 0; }
    if (s === 'dash' || s === 'hop' || s === 'side') { const k = s === 'dash' ? F : s === 'hop' ? A : KEY.down; if (!this.tap && !free(f)) return 0; const n = this.tap++; if (n < 2) return k; if (n < 5) return 0; if (n < 7) return k; this.go(); return 0; }
    const c = s as Cmd, q = would(f, c); if (this.sent) { this.sent = false; this.go(); return 0; }
    if (c[0] === 'j') { if (f.st !== 'air' || !(f.vy < .02 && f.y < 1.85)) { if (f.y === 0 && f.st !== 'spring') this.lost = this.t > 40; return 0; } }
    else if (!can(S, this.i, c)) return 0;
    else if (['strike', 'grab', 'cone', 'super'].includes(q.act)) {
      const gap = Math.abs(o.x - f.x), up = now(f, q.id).up + 1, room = q.reach + q.lunge * up * .75 - .06, late = f.st === 'atk' && f.t - f.conT > 14, there = gap + (o.vx * f.face) * Math.min(up, 14) * (o.y > 0 ? 1 : .4);
      if (o.y > 0 && !late) { const y = soon(o, up); if (y > q.top - .15 && !(q.slam && y < q.top)) return 0; }
      if (there > room && free(f)) return F; if (o.y === 0 && ['down', 'rise'].includes(o.st) && !hurt(o)) return 0;
    }
    this.sent = true; return keysOf(c, f.face);
  }
}
