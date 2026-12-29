import type { Fighter } from '@/battle/show/fighter';
import type { PoseName } from '@/battle/show/poses';
import CONTACT from './contacts.json';
import { leadOf, mv } from './moves';
import { now, type Body, type Sim } from './sim';

/** how each fighter dashes, hops back and sidesteps */
const GO: Record<string, [dash: string, hop: string, side: string]> = {
  'suga-roll': ['ChaseTheLoss', 'CashOut', 'LuckySlip'], marites: ['RushToTheScene', 'NotMyBusiness', 'SideStepLeft'], 'boy-bakal': ['Bulldoze', 'BackOff', 'SideStepLeft'], 'lola-volta': ['FullThrottle', 'Reverse', 'LaneChangeLeft'],
  promptita: ['FastForward', 'Backspace', 'SwipeLeft'], 'tomas-tagay': ['ChairSlide', 'NotToday', 'StumbleLeft'], hoardencia: ['DoorsOpen', 'WrongAisle', 'CutLeft'], 'mayor-bulsa': ['Motorcade', 'OfficialLeave', 'SidestepLeft'],
};
/** clips this mode uses that the turn mode has no use for. A model without one falls back to a pose */
const EXTRA: Record<string, Record<string, [string, number]>> = {
  'suga-roll': { heavy: ['LeverPull', .5], late: ['SlowSpin', .55], mid: ['CrouchLight', .5], grab: ['BorrowMoney', .5], parry: ['DoubleOrNothing', .5], boost: ['PowerBankBoost', .5], reel: ['ReelShot', .5], coins: ['CoinScatter', .5], trap: ['CoinScatter', .5], bonus: ['Heavy', .5], jackpot: ['Jackpot777', .5], allin: ['ChaseTheLoss', .6], quick4: ['Heavy', .5] },
  marites: { quick4: ['TowelWhip', .5] }, 'boy-bakal': { quick4: ['SteelSwing', .5] }, 'lola-volta': { quick4: ['TailSwing', .5] }, promptita: { quick4: ['LowSwipe', .5] }, 'tomas-tagay': { quick4: ['ClogKick', .5] }, hoardencia: { quick4: ['BagSwing', .5] }, 'mayor-bulsa': { quick4: ['LoaferKick', .5] },
};
/** moves without a clip: how they wind up and how they strike */
const POSED: Record<string, [PoseName, PoseName]> = { quick: ['wind', 'jabR'], quick2: ['wind', 'jabL'], quick3: ['wind', 'elbow'], quick4: ['wind', 'kick'], mid: ['low', 'upper'], heavy: ['over', 'smash'], late: ['wind', 'round'], grab: ['wind', 'grab'], parry: ['guard', 'parry'], airlight: ['fly', 'kick'], airheavy: ['over', 'axe'], bonus: ['low', 'upper'], burst: ['low', 'call'] };

/** Turns one side of the rules into a moving fighter. It watches for a change of state and picks the clip or pose that shows it. */
/** where the blow really lands in a clip (0 to 1), measured from the model's own animation by tools/suntukan-contact.mjs; the look's guess if it was not measured */
export const contactOf = (who: string, clip: string, guess: number) => { const c = (CONTACT as Record<string, number>)[`${who}/${clip}`]; return c === undefined ? guess : Math.min(.9, Math.max(.22, c)); };
export class Puppet {
  private st = ''; private serial = -1; private swung = true; private wait = false; private pose = 0; private last = 0;
  constructor(readonly f: Fighter) {}
  /** forget what was shown: the next frame starts the picture again */
  reset(b: Body) { this.st = ''; this.serial = b.st === 'atk' ? b.serial - 1 : b.serial; this.wait = false; this.last = 0; const f = this.f; f.show(true); f.free(); f.place(b.x, b.y); f.face = b.face; f.white = f.jit = f.flash = 0; f.mecha = (b.fx.mecha ?? 0) > 0; f.snap('idle'); f.idle = 1; }
  private len(clip: string) { return this.f.model.clips.get(clip)?.duration ?? 0; }
  private hold(clip: string, lead = .1, hit = .5) { return this.f.own(clip, { lead, hit, hold: true, stop: true }); }
  private loop(clip: string, rate = 1) { const f = this.f, d = this.len(clip); if (!d) return; f.own(clip, { lead: d * .05, hit: .05, hold: true }); f.model.play(clip, { loop: true, fade: .08, at: d * .05, rate }); }
  private m(clip: string) { const c = `Mecha${clip}`; return this.f.mecha && this.len(c) ? c : clip; }
  private clipOf(id: string): [string, number] | undefined { const f = this.f, c = (f.mecha && f.look.mecha?.clips[id]) || EXTRA[f.who]?.[id]; const r = c && this.len(c[0]) ? c : f.look.clips[id]; return r && [r[0], contactOf(f.who, r[0], r[1])]; }
  /** `dt` is the time the rules have moved on, `real` the time that passed. True on the frame a swing starts to cut the air. */
  sync(S: Sim, i: 0 | 1, dt: number, real: number): boolean {
    const f = this.f, b = S.f[i], still = S.stop > 0; f.x = b.x; f.y = b.y; f.face = b.face; f.mecha = (b.fx.mecha ?? 0) > 0; f.z = b.st === 'side' ? Math.sin(Math.PI * Math.min(1, b.t / 26)) * .8 : 0; let cut = false;
    if (b.st === 'atk' && b.serial !== this.serial) { this.serial = b.serial; this.st = 'atk'; this.swung = false; this.pose = 0; f.spin = f.whirl = 0; f.idle = 0; if (S.stop > 12) { this.wait = true; f.free(); f.set('call', 30); } else this.start(b); }
    else if (b.st !== this.st || b.st === 'hit' && b.combo !== this.last) this.change(S, b);
    if (this.wait && S.stop <= 4) { this.wait = false; if (b.st === 'atk') this.start(b); }
    if (b.st === 'atk' && b.mv) { const q = now(b); if (!this.swung && b.t >= q.up - 1) this.swung = cut = true; if (this.pose === 1 && b.t >= q.up - 4) { this.pose = 2; f.set(POSED[b.mv]?.[1] ?? 'throw', 60); } }
    if (b.st === 'fly') { if (b.y > .5) f.spin += (b.air > 0 ? 8 : 4.8) * dt * (f.look.ride ? .25 : 1); else f.spin *= Math.exp(-dt * 14); } else if (f.spin) f.spin = 0;
    this.last = b.combo; f.jit = still && ['hit', 'fly', 'held'].includes(b.st) ? .03 : 0; f.flash *= Math.exp(-real * 14);
    f.update(this.wait ? real : still ? dt * .05 : dt); return cut;
  }
  private start(b: Body) {
    const f = this.f, id = b.mv!, q = now(b), c = this.clipOf(id), lead = leadOf(q), follow = (q.on + q.off) / 60, sup = q.act === 'super';
    // the string alternates between the fighter's own jab and plain blows, so four presses don't look like one
    if (id === 'quick2' || id === 'quick3' || id === 'airlight' || id === 'airheavy') { const jab = this.clipOf('quick'); if (f.look.ride && jab) f.own(jab[0], { lead, hit: jab[1], from: .2, follow }); else { f.free(); this.pose = 1; f.set(POSED[id][0], 60); } return; }
    if (id === 'hustle') { f.own(f.look.pose[0], { lead, hit: f.look.pose[1], follow }); return; }
    if (c) { f.own(c[0], { lead: sup ? lead * 1.4 : lead, hit: sup ? c[1] * .55 : c[1], from: q.up < 12 && !sup ? .18 : 0, follow: sup ? 1.6 : follow }); return; }
    f.free(); this.pose = 1; f.set(POSED[id]?.[0] ?? 'wind', 45);
  }
  private change(S: Sim, b: Body) {
    const f = this.f, was = this.st, go = GO[f.who]; this.st = b.st; if (b.st !== 'fly') f.spin = 0; f.idle = 0;
    switch (b.st) {
      case 'idle': f.free(); f.set('idle', 20); f.idle = 1; break;
      case 'walk': this.loop(f.mecha ? 'MechaWalk' : 'WalkForward', 1.15); break;
      case 'back': this.loop(this.m('WalkBack')); break;
      case 'crouch': this.hold(this.m('Crouch')); break;
      case 'dash': if (!f.own(this.m(go[0]), { lead: .1, hit: .5, follow: .2 })) f.set('dash', 60); break;
      case 'hop': if (!f.own(this.m(go[1]), { lead: .14, hit: .5, follow: .22 })) f.set('back', 50); break;
      case 'side': if (!f.own(go[2], { lead: .16, hit: .5, follow: .28 })) f.set('lean', 50); break;
      case 'spring': f.free(); f.set('low', 60); break;
      case 'air': if (was !== 'atk') this.hold(f.mecha ? 'MechaJump' : 'Air', .14); else { f.free(); f.set('air', 30); } break;
      case 'land': f.free(); f.set('land', 50); break;
      case 'guard': this.hold(this.m(b.low ? 'BlockCrouch' : 'Block'), .05); break;
      case 'hit': f.free(); f.set(b.combo % 2 ? 'hurt' : 'hurt2', 70); f.squash = .2; break;
      case 'fly': f.free(); f.set(b.air > 2 ? 'star' : 'curl', 50); f.squash = .3; break;
      case 'splat': f.free(); f.set('star', 60); f.squash = .4; break;
      case 'down': case 'ko': f.free(); f.set('down', 30); break;
      case 'rise': f.free(); f.set('land', 24); break;
      case 'reel': f.free(); f.set('dizzy', 30); break;
      case 'held': f.free(); f.set('hurt', 60); break;
      case 'cine': { const c = S.cine; if (!c) break; const k = this.clipOf(c.mv), sup = mv(f.who, c.mv).act === 'super'; if (k) f.own(k[0], { lead: c.hits[c.hits.length - 1][0] / 60, from: k[1] * (sup ? .5 : .8), hit: Math.min(.92, k[1] + (c.grab ? .15 : .1)), follow: .4 }); else { f.free(); f.set('toss', 40); } break; }
    }
  }
}
