import * as THREE from 'three';
import { createStore } from 'zustand';
import { audio, music } from '@/audio';
import type { Engine, Stage } from '@/engine/engine';
import type { Arena } from '@/engine/scenes/arenas';
import { sound } from '@/engine/sound';
import { mirrored, type Match } from '@/state/match';
import { kit } from '@/battle/rules/rules';
import type { Prop, State } from '@/battle/rules/types';
import { Aura } from '@/battle/show/aura';
import { Fighter } from '@/battle/show/fighter';
import { signatureHit } from '@/battle/show/signature';
import { Fx, koAccent, parryBurst, shardPal, type Director } from '@/battle/show/fx';
import { HOT } from '@/battle/show/looks';
import type { Marks } from '@/battle/show/marks';
import { Poster } from '@/battle/show/poster';
import { Victory } from '@/battle/show/victory';
import { voice } from '@/voice';
import { Bot } from './bot';
import { gapFor, stageFor } from './combos';
import { Keys } from './keys';
import { HP, cmdOf, isQuick, mv, type Cmd } from './moves';
import { noise, whoosh } from './noise';
import { Pilot, type Step } from './pilot';
import { Puppet } from './puppet';
import { KEY, free, fresh, now, step, type Ent, type Ev, type Sim } from './sim';

const V = THREE.Vector3, clamp = THREE.MathUtils.clamp, rnd = (a: number, b: number) => a + Math.random() * (b - a), F1 = 1 / 60;
/** call: "Round 1", nobody can act yet. end: the last blow, slowed down. over: the result */
export type Phase = 'call' | 'fight' | 'end' | 'over';
import { clearTally, matchStats, newTally, type MatchStats, type Tally } from './stats';
export type { Tally };
export interface View { phase: Phase; round: number; wins: [number, number]; paused: boolean; /** the winner once the match is decided, -1 for a draw */ won: number | null; demo: boolean; /** practice: no clock, no K.O., meters full, and the other side is a dummy */ practice: boolean; dummy: Dummy }
/** what the practice dummy does: stands, holds block (low against a low blow), or fights back like a bot */
export type Dummy = 'stand' | 'block' | 'bot';
const BITS: Partial<Record<Prop, THREE.Color[]>> = { pipe: [HOT.fire, HOT.gold], drink: [HOT.cyan, HOT.white], quake: [HOT.dust, HOT.fire], beams: [HOT.fire, HOT.dust], veg: [HOT.leaf, HOT.fire], light: [HOT.white, HOT.gold], wheel: [HOT.cyan, HOT.white], cat: [HOT.teal, HOT.gold], bigcat: [HOT.teal, HOT.gold], ghost: [HOT.teal, HOT.white], foam: [HOT.white, HOT.beer], chair: [HOT.red, HOT.white], notes: [HOT.pink, HOT.cyan], cake: [HOT.choco, HOT.paper], choco: [HOT.choco, HOT.gold], cart: [HOT.white, HOT.gold], boxes: [HOT.paper, HOT.gold], tape: [HOT.red, HOT.white], scissors: [HOT.gold, HOT.white], cash: [HOT.green, HOT.paper], stamp: [HOT.red, HOT.gold] };
const ROUNDS = 2, SECONDS = 60;

/** Suntukan: a real-time match, first to two rounds. The rules run 60 times a second in `sim.ts`; this shows them, asks the keys or the bot what to do, and keeps the rounds. */
export class Suntukan implements Stage {
  readonly scene: THREE.Scene; readonly view; readonly names: [string, string]; readonly colors: [string, string]; readonly pvp: boolean; readonly tally: [Tally, Tally] = [newTally(), newTally()]; private fightFrames = 0;
  /** the numbers for the result screen */ stats(): MatchStats { return matchStats(this.tally, this.fightFrames, this.v.won); }
  marks: Marks | null = null; /** called on every drawn frame, for the bars */ onFrame: ((S: Sim) => void) | null = null; /** the keys the demonstration holds right now, and how far its script is */ onDemo: ((keys: number, line: number) => void) | null = null;
  S: Sim; private P: [Puppet, Puppet]; private keys: Keys; private bot: Bot | null; private auras: Aura[]; private fx: Fx; private poster = new Poster(); private win = new Victory(() => this.e.settings); private own: { dispose(): void }[] = []; private before: Set<THREE.Object3D>; private ents = new Map<number, THREE.Group>();
  private d: Director = { dimV: 0, dimT: 0, zoom: 0, lineV: 0, lineT: 0, impT: 0 }; private acc = 0; private clock = 0; private t = 0; private wait = 0; private slowT = 0; private gone = false; private cut = true; private winner = 0; private signs = ['', '']; private lastImp = -9; private called = false; private trainee = 0;
  private cam = { x: 0, y: 1.5, r: 6, a: 0, ty: 1.1 }; private goal = { x: 0, y: 1.5, r: 6, a: 0, ty: 1.1 }; private shift = 0; private shot: { t: number; x: number; y: number; r: number; a: number } | null = null; private tuned = false;
  private demo: { side: 0 | 1; steps: Step[]; gap: number; pilot: Pilot; S: Sim; rest: number } | null = null; private a = new V(); private b = new V();

  static async load(e: Engine, arena: Arena, m: Match) {
    const twin = mirrored(m), ids = [m.p1!, m.p2!]; void Promise.all([...ids.map(id => audio.preloadFighter(id)), music.preload('battle')]).catch(() => { /* it plays without sound */ });
    const F = await Promise.all(ids.map((id, i) => Fighter.load(id, { twin: twin && i === 1 }))), s = new Suntukan(e, arena, m, F as [Fighter, Fighter]); try { await s.warm(); } catch (x) { s.dispose(); throw x; } return s;
  }
  private constructor(private e: Engine, private arena: Arena, readonly match: Match, private F: [Fighter, Fighter]) {
    this.scene = arena.scene; this.before = new Set(this.scene.children); this.pvp = match.mode === 'pvp'; const K = F.map(f => kit(f.who)); this.names = K.map((k, i) => k.name + (K[0] === K[1] ? ` ${i + 1}` : '')) as [string, string]; this.colors = [K[0].color, mirrored(match) ? '#6fc4ff' : K[1].color];
    this.fx = new Fx(e, this.scene); this.own.push(this.win); F.forEach(f => this.scene.add(f.root)); this.P = [new Puppet(F[0]), new Puppet(F[1])]; this.auras = F.map((f, i) => { const a = new Aura(f, i, this.fx, this.colors[i]); this.scene.add(a.root); this.own.push(a); return a; }); this.scene.add(this.poster.mesh); this.own.push(this.poster);
    this.keys = new Keys(!this.pvp); this.keys.onPause = () => this.pause(true);this.bot = this.pvp ? null : new Bot(1, match.level, Date.now() % 9973 + 1); this.S = fresh(F[0].who, F[1].who, SECONDS); this.view = createStore<View>()(() => ({ phase: 'call', round: 1, wins: [0, 0], paused: false, won: null, demo: false, practice: false, dummy: 'stand' })); this.begin(1); if (match.mode === 'training') this.drill(true);
    if (/[?&]perf/.test(location.search)) Object.assign(window, { __skt: this });   // measurement hook (tools/perf), opt-in by URL
  }
  private async warm() {
    const { e, fx, scene } = this, some = [fx.reel(1), fx.bubble('Uy!', 1), fx.trapMesh('coin'), fx.trapMesh('soap'), ...this.F.flatMap(f => { const ps = kit(f.who).moves.flatMap(m => m.prop ? [m.prop] : []); return [...ps, ...(ps.includes('bigcat') ? ['wall' as const] : []), ...(f.who === 'mayor-bulsa' ? ['guard' as const] : []), ...(f.who === 'lola-volta' ? ['wire' as const] : [])].map(p => fx.things.get(f, p)).concat(['veg', 'boxes'].flatMap(k => ps.includes(k as 'veg') ? [1, 2, 3, 4, 5].map(n => fx.things.get(f, k as 'veg', n)) : [])); })];
    this.F.forEach(f => fx.after(f)); scene.add(...some); e.post.aim(); const p = e.gl.compileAsync(scene, e.cam); e.gl.setRenderTarget(null); await p; if (this.gone) return; e.rehearse(scene, scene.children.filter(o => !this.before.has(o))); scene.remove(...some); fx.clear();
  }
  get v() { return this.view.getState(); }
  private set(p: Partial<View>) { this.view.setState(p); }

  /* ---------- rounds ---------- */
  private begin(round: number) {
    this.poster.hide(); this.win.hide(); this.S = fresh(this.F[0].who, this.F[1].who, SECONDS, round > 1 ? this.S : undefined); this.show(this.S); this.wait = round > 1 ? 1.5 : 2.4; this.called = false; this.slowT = 0; this.shot = null; this.cut = true; this.set({ phase: 'call', round, won: null }); this.keys.clear(); this.keys.on = true; music.resetHealth(); if (this.tuned) music.set('act', .5);
    if (round === 1) this.F.forEach(f => { const [c, at] = f.look.intro; f.idle = 0; f.own(c, { lead: .8, hit: at, follow: .7 }); });
  }
  /** puts a state on stage from scratch: a new round, a demonstration, or the fight after one */
  private show(S: Sim) { this.fx.clear(); this.marks?.clear(); this.ents.forEach(o => this.scene.remove(o)); this.ents.clear(); this.signs = ['', '']; this.P.forEach((p, i) => p.reset(S.f[i])); S.ents.forEach(e => this.spawn(e)); this.acc = 0; this.shot = null; this.d.dimT = this.d.impT = this.d.lineT = this.d.zoom = 0; }
  rematch() { this.tally.forEach(clearTally); this.fightFrames = 0; this.set({ wins: [0, 0] }); this.S = fresh(this.F[0].who, this.F[1].who, SECONDS); this.begin(1); }
  pause(on: boolean) { if (this.v.phase === 'over' || on === this.v.paused) return; if (!on) this.teach(null); this.keys.clear(); this.keys.on = !on; this.set({ paused: on }); }
  private endRound() {
    const { over } = this.S, wins = [...this.v.wins] as [number, number]; if (over & 1) wins[0]++; if (over & 2) wins[1]++; this.set({ wins }); const a = wins[0] >= ROUNDS, b = wins[1] >= ROUNDS; if (!a && !b) return this.begin(this.v.round + 1);
    const won = a && b ? -1 : a ? 0 : 1; this.keys.on = false; this.set({ phase: 'over', won }); music.set('over', .3); music.stinger(won >= 0 && (this.pvp || won === 0) ? 'victory' : 'defeat'); if (won >= 0) this.crown(won);
  }
  private crown(w: number) { const W = this.F[w], [clip, at] = W.look.pose; this.winner = w; this.show(this.S); this.F[1 - w].show(false); W.place(W.x, 0); W.mecha = false; W.idle = 0; W.free(); W.snap('win'); const lead = Math.max(.45, W.lasts(clip) * at); W.own(clip, { lead, hit: at, hold: true }); this.win.show(W); this.win.arm(lead); this.poster.show(this.colors[w], W.tones[1], this.fx.still); this.cut = true; if (!this.fx.still && !this.e.settings.reducedFlash) this.d.impT = .07; }

  /* ---------- practice ---------- */
  /** Practice: the fight starts over with no clock and no K.O., meters full and a dummy on the other side. Off: a fresh match. Reachable from the pause menu, or by loading a Match whose mode is 'training'. */
  drill(on: boolean, dummy: Dummy = this.v.dummy) {
    if (!on) { this.set({ practice: false }); this.pbot = null; this.rematch(); this.keys.on = true; return; }
    this.teach(null); this.tally.forEach(clearTally); this.fightFrames = 0; this.keys.clear(); this.S = fresh(this.F[0].who, this.F[1].who, SECONDS); this.S.free = true; this.S.f.forEach(f => { f.meter = 300; f.burst = 100; }); this.pbot = null;
    this.show(this.S); this.cut = true; this.called = true; this.wait = 0; this.slowT = 0; this.keys.on = true; this.set({ practice: true, dummy, paused: false, phase: 'fight', round: 1, wins: [0, 0], won: null });
  }
  setDummy(dummy: Dummy) { this.pbot = null; this.set({ dummy }); }
  private pbot: Bot | null = null;
  private dummyKeys(S: Sim): number {
    const o = S.f[1], a = S.f[0], d = this.v.dummy; if (d === 'stand') return 0; if (d === 'bot') return (this.pbot ??= new Bot(1, 'normal', 11)).tick(S);
    const q = a.st === 'atk' && a.mv ? now(a) : null; return (o.face > 0 ? KEY.left : KEY.right) | (q?.h === 'low' ? KEY.down : 0);
  }

  /* ---------- demonstrations ---------- */
  /** Plays a script by side `side` over and over, in place of the paused fight. null puts the fight back exactly as it was. */
  teach(side: 0 | 1 | null, steps: Step[] = [], gap = 1.2) {
    if (side === null) { if (!this.demo) return; this.demo = null; this.P = [new Puppet(this.F[0]), new Puppet(this.F[1])]; this.trainee = 0; this.show(this.S); this.cut = true; this.set({ demo: false }); this.onDemo?.(0, -1); return; }
    this.P = [new Puppet(this.F[side]), new Puppet(this.F[1 - side])]; this.trainee = side; this.cut = !this.demo; this.demo = { side, steps, gap, pilot: new Pilot(0, steps, 120), S: this.lesson(side, gap), rest: 0 }; this.show(this.demo.S); this.set({ demo: true });
  }
  /** a move's script and how far away its partner stands */
  static script(who: string, cmd: Cmd): [Step[], number] { return [cmd[0] === 'j' ? ['jump', cmd] : [cmd], gapFor(cmd, cmdOf(who, cmd))]; }
  private lesson(side: number, gap: number) { return stageFor(this.F[side].who, this.F[1 - side].who, gap); }
  private practise(dt: number) {
    const D = this.demo!, ev: Ev[] = []; this.acc += dt;
    // the partner stands still, then blocks as soon as they can: what still lands is a real combo. For a parry they attack first
    while (this.acc >= F1 - 1e-6) { this.acc -= F1; const o = D.S.f[1], parry = D.steps[0] === 'HS', keys = D.rest > 0 || D.S.t < 24 ? 0 : D.pilot.tick(D.S); step(D.S, [keys, parry ? D.S.t === 22 ? KEY.light : 0 : o.combo || o.st === 'guard' ? KEY.right : 0], ev); this.onDemo?.(keys, D.pilot.n); }
    this.play(ev, D.S); if ((D.pilot.done || D.pilot.lost) && free(D.S.f[0]) && !D.S.cine && !D.S.ents.some(e => ['gen', 'echo', 'proj', 'wave'].includes(e.k)) && (free(D.S.f[1]) || D.S.f[1].st === 'guard')) D.rest += dt; if (D.rest > .8) { D.S = this.lesson(D.side, D.gap); D.pilot = new Pilot(0, D.steps, 120); D.rest = 0; this.show(D.S); } return D.S;
  }

  /* ---------- every frame ---------- */
  update(dt: number) {
    if (this.gone) return; if (!this.tuned) { this.tuned = true; music.play('battle', 'act', 1.6); } const raw = Math.min(dt, .05), still = this.fx.still; let d = Math.abs(raw - F1) < .003 ? F1 : raw, S = this.S; this.fx.after_ = this.e.settings.afterimages; this.t += raw; const { paused } = this.v; if (paused && !this.demo) d = 0;
    if (this.slowT > 0 && d) { this.slowT -= raw; if (!still) d *= .28; }
    if (this.demo) S = this.practise(d);
    else if (d && this.v.phase !== 'over') {
      if (this.v.phase === 'call') this.count(raw); const ev: Ev[] = []; this.acc += d;
      while (this.acc >= F1 - 1e-6) { this.acc -= F1; const on = this.v.phase === 'fight'; if (on && !this.v.practice && !S.cine) this.fightFrames++; const k = this.keys.read([S.f[0].face, S.f[1].face]); if (on && this.v.practice) k[1] = this.dummyKeys(S); else if (on && this.bot) k[1] = this.bot.tick(S); step(S, on ? k : [0, 0], ev); if (S.free) S.f.forEach(f => { f.meter = 300; f.burst = 100; }); if (this.v.phase === 'call') S.time = SECONDS * 60; }
      this.play(ev, S); if (this.v.phase === 'end' && (this.wait -= raw) <= 0) { this.endRound(); S = this.S; d = Math.min(d, F1); }
    }
    if (this.poster.on) { this.F[this.winner].update(raw); this.poster.tick(raw, this.e.cam.aspect, still); this.win.tick(raw, this.e.cam); }
    else if (d) { const intro = !this.demo && this.v.phase === 'call' && this.v.round === 1 && this.wait > .75; this.P.forEach((p, i) => { if (intro) p.f.update(d); else if (p.sync(S, i as 0 | 1, d, raw)) this.swing(S, i as 0 | 1); }); this.things(S, d); this.signsOf(S); }
    this.fx.tick(this.d, d ? raw : 0, S.stop > 0 ? d * .15 : d); this.clock += d; this.e.post.u.inkFar.value = this.poster.on ? 5 : 60; this.auras.forEach(a => a.tick(d, !this.poster.on));
    this.look(raw, S); this.marks?.tick(d ? raw : 0, this.e.cam, this.F, false); this.arena.update(this.e, this.clock, d); if (!this.demo) this.onFrame?.(this.S);
  }
  private count(dt: number) {
    const was = this.wait; this.wait -= dt; if (!this.called && this.wait < 1.25) { this.called = true; this.marks?.shout(this.v.wins[0] === ROUNDS - 1 && this.v.wins[1] === ROUNDS - 1 ? 'Last round' : `Round ${this.v.round}`, '#f0b03c', .6); sound.spot(); }
    if (this.wait <= .35 && was > .35) { this.marks?.shout('HUSS!', '#ff3b30', .7); sound.huss(); voice.announce('start', .5); if (!this.fx.still) { this.d.zoom = .16; this.fx.shake = .08; } this.set({ phase: 'fight' }); }
  }

  /* ---------- what happened, as light and noise ---------- */
  /** the colour of slot i: in a demonstration slot 0 is whoever is being shown */
  private color(i: number) { return this.colors[this.demo ? i ? 1 - this.trainee : this.trainee : i]; }
  private play(ev: Ev[], S: Sim) {
    const { fx, d } = this;
    for (const e of ev) {
      noise(e, S); const f = this.P[e.i].f, b = S.f[e.i], at = new V(b.x, b.y + 1.05, 0), T = f.tones, c = this.color(e.i), note = (s: string, col = c) => this.marks?.float(s, b.x, b.y + 2.2, { big: true, color: col });
      switch (e.k) {
        case 'hit': this.hit(e, S); break;
        case 'block': { const p = new V(e.x, e.y, .2); fx.put(fx.rings, p, { size: .75, col: HOT.cyan, life: .22, thick: .35 }); fx.burst(p, 9, { v: 7, col: [HOT.cyan, HOT.white], size: .05, life: .25, g: 2 }); fx.shake = Math.max(fx.shake, .015 + e.pw * .03); if (e.dmg) this.marks?.float(String(e.dmg), e.x, e.y + .5); break; }
        case 'super': { const q = mv(b.who, e.mv!), big = q.lvl >= 6; f.flash = 1; d.dimV = big ? .94 : .6; d.dimT = big ? .85 : .3; this.marks?.shout(q.name, c, big ? 1 : .55); fx.put(fx.rings, at, { size: big ? 3 : 1.6, col: T[0], life: .4, thick: .5 }); fx.put(fx.wedges, at, { size: big ? 2.6 : 1.3, col: T[0], col2: T[1], ang: rnd(0, 6), life: .35 }); if (big) { fx.burst(at, 26, { v: 4, col: [T[0], HOT.white], size: .06, life: .8, g: -1.5, drag: 1.4 }); this.shot = { t: .62, x: b.x, y: 1.35, r: 3.3, a: b.face * -.42 }; } this.punch(.08, .03, b.x, 1.1); break; }
        case 'dash': this.dust(b.x, 8, -b.face); fx.after(f, .28, .6); fx.put(fx.slashes, at, { size: .9, ang: b.face > 0 ? Math.PI : 0, a0: -1.5, sweep: 3, col: HOT.cyan, col2: HOT.blue, life: .26 }); break;
        case 'hop': this.dust(b.x, 7, b.face); fx.after(f, .24, .5); break; case 'side': this.dust(b.x, 6); fx.after(f, .3, .6); break; case 'jump': this.dust(b.x, 8); break; case 'land': this.dust(b.x, 6); break; case 'down': this.dust(b.x, 14); fx.shake = Math.max(fx.shake, .04); break;
        case 'bounce': fx.crack(b.x, 2.6); fx.put(fx.rings, new V(b.x, .05, 0), { size: 2.6, flat: 1, col: HOT.gold, life: .45, thick: .35 }); this.dust(b.x, 16); this.punch(.06, .09, b.x, .4); this.arena.impact(1); break;
        case 'splat': { const w = new V(b.x + Math.sign(b.x) * .3, b.y + 1, 0); fx.put(fx.wedges, w, { size: 1.8, col: HOT.white, col2: T[0], life: .3 }); fx.put(fx.rings, w, { size: 2.2, col: HOT.white, life: .35, thick: .4 }); fx.burst(w, 20, { v: 8, col: [HOT.dust, HOT.white], size: .09, life: .6, g: 12, sp: 8 }); this.punch(.08, .11, b.x, 1); this.arena.impact(2); break; }
        case 'parry': f.flash = 1; parryBurst(fx, at, shardPal(f.who, f.tones), .8); fx.put(fx.rings, at, { size: 2, col: HOT.white, life: .35, thick: .5 }); fx.put(fx.wedges, at, { size: 1.6, col: HOT.white, col2: HOT.cyan, life: .3 }); note('Parry', '#fff8ea'); this.punch(.08, .04, b.x, 1.1); d.dimV = .7; d.dimT = .22; break;
        case 'tech': fx.put(fx.rings, at, { size: 1.6, col: HOT.gold, life: .3, thick: .5 }); note('Grab broken', '#fff8ea'); break;
        case 'cancel': f.flash = 1; fx.after(f, .4, .8, 1); fx.put(fx.rings, at, { size: 1.8, col: HOT.cyan, life: .32, thick: .5 }); fx.burst(at, 18, { v: 7, col: [HOT.cyan, HOT.white], size: .06, life: .4, g: 0 }); note('Instant Cancel', '#7fdcff'); break;
        case 'burst': f.flash = 1; fx.put(fx.rings, at, { size: 3.4, col: HOT.fire, life: .45, thick: .6 }); fx.put(fx.wedges, at, { size: 3, col: HOT.gold, col2: HOT.fire, life: .35 }); fx.burst(at, 30, { v: 11, col: [HOT.fire, HOT.gold, HOT.white], size: .08, life: .5 }); this.marks?.shout('Burst', '#ff7a3c', .5); this.punch(.14, .1, b.x, 1.1); this.arena.impact(2); break;
        case 'boost': f.flash = .7; for (let k = 0; k < 3; k++) fx.put(fx.rings, new V(b.x, .05, 0), { size: 1.2 + k * .3, flat: 1, col: T[0], life: .5, wait: k * .09, thick: .4 }); fx.burst(at, 16, { v: 3, col: [T[0], HOT.white], size: .055, life: .8, g: -3, drag: 1.4 }); if (e.mv && e.mv !== 'hustle') note(mv(b.who, e.mv).name); break;
        case 'warp': fx.after(f, .4, .8, 1); fx.burst(at, 16, { v: 6, col: [HOT.teal, HOT.white], size: .06, life: .35, g: 0 }); break; case 'type': note(mv(b.who, e.mv!).name); break;
        case 'armor': f.flash = .8; fx.put(fx.rings, at, { size: 1.2, col: HOT.fire, life: .25, thick: .5 }); break; case 'guarded': note('Bodyguard'); fx.put(fx.rings, at, { size: 1.5, col: HOT.green, life: .3, thick: .5 }); break; case 'full': note(`${kit(b.who).stack} full`); break; case 'empty': this.marks?.float('Not ready', b.x, b.y + 2.1); break;
        case 'spawn': this.spawn(e.ent); break; case 'gone': this.drop(e.ent); break;
        case 'cine': { const q = mv(b.who, e.mv!), x = (b.x + S.f[1 - e.i].x) / 2; if (q.act === 'super') { const t = S.cine ? S.cine.len / 60 : 1; this.shot = { t: t + .15, x, y: 1.5, r: 4.4, a: b.face * .5 }; d.dimV = .9; d.dimT = t; } else this.shot = { t: .62, x, y: 1.45, r: 3.9, a: b.face * .32 }; break; }
        case 'ko': if (this.v.phase === 'fight') { this.wait = 2.5; this.slowT = 1.05; this.set({ phase: 'end' }); music.stinger('ko_break'); if (S.over < 3) { const W = this.P[S.over - 1].f; koAccent(this.fx, new V(b.x, b.y + 1, .3), shardPal(W.who, W.tones), .7); } this.marks?.shout(S.over === 3 ? 'Double K.O.!' : 'K.O.!', '#ff3b30', 1.2); this.impact(); this.arena.impact(3); this.shot = { t: 1.1, x: b.x, y: 1.4, r: 4.4, a: b.face * .3 }; } break;
      }
    }
    if (!this.demo && S.over && this.v.phase === 'fight') { this.wait = 2; this.set({ phase: 'end' }); this.marks?.shout('Time', '#f0b03c', 1.1); sound.spot(); }
    if (!this.demo && ev.some(e => e.k === 'hit')) music.setHealth(Math.min(S.f[0].hp, S.f[1].hp) / HP);
  }
  private hit(e: Extract<Ev, { k: 'hit' | 'block' }>, S: Sim) {
    const { fx, d } = this, A = this.P[e.i].f, B = this.P[e.v].f, q = mv(A.who, e.mv), s = S.f[e.i].face, pw = e.pw, p = new V(e.x, e.y, .15), bits = shardPal(A.who, A.tones), g = q.slam ? -Math.PI / 2 : q.launch ? Math.PI / 2 - s * .5 : s > 0 ? .35 : Math.PI - .35; B.flash = .5 + pw * .4;
    fx.burst(p, Math.round(7 + pw * 20), { dir: g, wide: pw > .7 ? 5 : 2.4, v: 6 + pw * 8, col: [bits[0], HOT.white, bits[1]], size: .055 + pw * .05, life: .4 + pw * .3 });
    if (pw > .3) { fx.put(fx.wedges, p, { size: .55 + pw * 1.15, ang: rnd(0, 6), col: bits[0], col2: bits[1], life: .2 + pw * .16 }); fx.put(fx.rings, p, { size: .7 + pw * 1.6, col: bits[0], life: .3, thick: .35 }); } else fx.put(fx.wedges, p, { size: .45, ang: rnd(0, 6), col: HOT.white, col2: bits[0], life: .14 });
    signatureHit(fx, A.who, p, g, pw, .7, q?.src.id);
    this.punch(.02 + pw * .1, .012 + pw * .08, e.x, e.y); if (pw > .7) this.arena.impact(2); if (e.counter) { this.marks?.float('Counter', e.x, e.y + 1.1, { big: true, color: '#ff7a3c' }); fx.put(fx.rings, p, { size: 2, col: HOT.fire, life: .35, thick: .5 }); }
    if (e.dmg) this.marks?.float(String(e.dmg), e.x, e.y + .45, { big: pw > .7, color: pw > .7 ? '#ffcf5a' : undefined }); if (pw > .75 && !e.echo) this.marks?.word(e.x + rnd(-.8, .8), e.y + .9, this.color(e.i)); if (e.n > 1) this.marks?.combo(e.n, 'hits', this.demo ? 1 : e.i);
    if (q.act === 'super') { this.rain(q.src.prop, A, S.f[e.v].x, pw); if (pw > .9) { this.impact(); fx.crack(S.f[e.v].x, 3.6); } } if (e.last && !this.demo && !fx.still) { d.lineV = .9; d.lineT = .5; this.e.post.u.radial.value = 1; }
    if (!this.demo) { const t = this.tally[e.i]; t.damage += e.dmg; if (!e.echo) t.landed++; t.hits = Math.max(t.hits, e.n); t.best = Math.max(t.best, S.f[e.v].taken); }
  }
  /** a big super drops its things on the opponent, one for every blow; a rush cuts instead */
  private rain(prop: Prop | undefined, A: Fighter, x: number, pw: number) {
    const { fx } = this, big = pw > .9, cut = (c: THREE.Color[], size: number) => fx.put(fx.slashes, new V(x + rnd(-.3, .3), rnd(.8, 1.6), .2), { size, ang: rnd(0, 6), a0: -1.4, sweep: 3.2, col: c[0], col2: c[1], life: .28, flip: A.face });
    if (!prop) { cut(A.tones, big ? 2.2 : 1.3); fx.after(A, .22, .5); if (A.who === 'suga-roll' && big) for (let i = 0; i < 6; i++) { const m = fx.bubble('7', .6, '#ffd76a'), vx = rnd(-3, 3); fx.add(m, (t, _d, o) => { o.position.set(x + vx * t, 1 + 4 * t - 6 * t * t, .3); }, .7); } return; }
    if (['bigcat', 'wheel', 'stamp'].includes(prop) && !big) { cut(BITS[prop]!, 1.4); return; }
    const m = fx.things.get(A, prop, Math.floor(rnd(0, 6))), dx = rnd(-.7, .7), spin = rnd(-7, 7), h = big ? 3.4 : 2.6, s = A.face; if (big && prop !== 'bigcat') m.scale.setScalar(1.5); m.position.set(x - s * 1.4, h, .1);
    fx.add(m, (t, _d, o) => { const k = Math.min(1, t / .16), z = Math.max(0, t - .16); o.position.set(x + (dx - s * 1.4) * (1 - k) + dx * z * 5, Math.max(.3, h + (.75 - h) * k + z * 5 - z * z * 16), .1); if (prop !== 'bigcat' && prop !== 'stamp') o.rotation.z = spin * t; }, big ? .75 : .5);
  }
  private punch(z: number, shake: number, x: number, y: number) { const { fx, d } = this; if (fx.still) return; d.zoom = Math.max(d.zoom, z); fx.shake = Math.max(fx.shake, shake); fx.fov = Math.max(-7, fx.fov - z * 22); this.b.set(x, y, 0).project(this.e.cam); this.e.post.u.foc.value.set(clamp(this.b.x * .5 + .5, .1, .9), clamp(this.b.y * .5 + .5, .1, .9)); }
  private impact() { if (this.fx.still || this.e.settings.reducedFlash || this.t - this.lastImp < 1.1) return; this.lastImp = this.t; this.d.impT = .07; this.d.dimV = .93; this.d.dimT = Math.max(this.d.dimT, .1); }
  private dust(x: number, n: number, s = 0) { for (let k = 0; k < n; k++) this.fx.shard(this.a.set(x + rnd(-.2, .2), .06, rnd(-.2, .3)), this.b.set((s || rnd(-1, 1)) * rnd(1, 4), rnd(.6, 2.6), rnd(-1, 1)), { col: HOT.dust, size: rnd(.05, .12), life: .5, g: 5, drag: 3, sp: 9 }); }
  /** the moment a blow cuts the air */
  private swing(S: Sim, i: 0 | 1) {
    const b = S.f[i], q = b.mv && now(b); if (!q) return; const { fx } = this, f = this.P[i].f, T = f.tones, s = b.face, p = new V(b.x + s * .5, b.y + (q.h === 'low' ? .6 : 1.1), .1), bits = BITS[q.src.prop!] ?? T; whoosh(S, i, q);
    if (q.act === 'cone') { fx.burst(p, 34, { dir: s > 0 ? .12 : Math.PI - .12, wide: .9, v: 13, col: [bits[0], bits[1], HOT.white], size: .085, life: .42, g: 5 }); const thrown = q.src.prop === 'veg' ? 5 : q.src.prop === 'scissors' ? 1 : 0; for (let n = 0; n < thrown; n++) { const m = fx.things.get(f, q.src.prop!, n), v = rnd(6, 10), u = rnd(1, 4), x = b.x; fx.add(m, (t, _d, o) => { o.position.set(x + s * (.6 + v * t), 1.1 + u * t - 9 * t * t, .1); o.rotation.z = -s * t * 14; }, .42); } return; }
    if (q.act !== 'strike' && q.act !== 'grab' && q.act !== 'super') return; const up = q.id === 'mid' || q.id === 'bonus', down = !!q.slam;
    fx.put(fx.slashes, p, { size: .6 + Math.min(2.6, q.reach) * .2 + (q.lvl >= 3 ? .2 : 0), ang: up ? .5 : down ? -.5 : 0, a0: up ? -1.9 : down ? 1.7 : -1.2, sweep: down ? -3 : 3, flip: s, thick: .5, sq: up || down ? .95 : .5, col: T[0], col2: T[1], life: isQuick(q.id) ? .2 : .3 }); fx.trail(f, ['quick3', 'airlight', 'bonus'].includes(q.id) ? 'footR' : 'foreR', T[0], .18, .13); if (q.lvl >= 3) fx.after(f, .24, .45);
  }

  /* ---------- things that fly, roll and lie about ---------- */
  private spawn(e: Ent) {
    if (e.k === 'gen' || e.k === 'echo' || this.ents.has(e.id)) return; const f = this.P[e.own].f, s = mv(f.who, e.mv).src, { fx } = this, g = new THREE.Group();
    g.add(e.k === 'trap' ? s.style === 'wire' ? fx.things.floor(f, 'wire') : fx.trapMesh(s.style) : e.k === 'wall' ? fx.things.floor(f, 'wall') : s.style === 'reel' ? fx.reel(.36) : s.style === 'bubble' ? fx.bubble('Uy, alam mo ba?', 1.3) : s.prop ? fx.things.get(f, s.prop) : fx.trapMesh('coin')); g.position.set(e.x, e.k === 'trap' || e.k === 'wall' ? 0 : e.y, 0); this.scene.add(g); this.ents.set(e.id, g);
  }
  private drop(e: Ent) { const g = this.ents.get(e.id); if (!g) return; this.scene.remove(g); this.ents.delete(e.id); const f = this.P[e.own].f, c = BITS[mv(f.who, e.mv).src.prop!] ?? f.tones; this.fx.burst(new V(e.x, Math.max(.2, e.y), 0), 14, { v: 6, col: [c[0], c[1], HOT.white], size: .07, life: .45, g: 8 }); }
  private things(S: Sim, d: number) {
    const run = S.stop > 0 ? 0 : d; for (const e of S.ents) {
      const g = this.ents.get(e.id); if (!g) continue; const c = g.children[0]; if (e.k === 'trap') { if (c.userData.spin) c.rotation.y += run * 2.4; continue; } if (e.k === 'wall') continue; const f = this.P[e.own].f, s = mv(f.who, e.mv).src, p = g.position, flat = s.style === 'bubble'; p.x += (e.x - p.x) * .7; p.y = e.k === 'wave' ? s.prop === 'quake' ? .05 : s.prop === 'choco' ? .42 : .6 : e.y; g.rotation.y = e.vx < 0 && !flat ? Math.PI : 0;
      if (s.style === 'reel' || ['choco', 'pipe', 'chair', 'cake', 'tape', 'cash'].includes(s.prop!)) c.rotation.z -= run * 14; if (s.prop === 'quake' && e.t % 5 === 1 && run) { this.fx.crack(e.x, 1.5); this.dust(e.x, 5); } if (run && Math.random() < .5) this.fx.shard(this.a.set(e.x, p.y + rnd(-.15, .15), 0), this.b.set(-Math.sign(e.vx) * 2, rnd(-.4, .8), 0), { col: (BITS[s.prop!] ?? f.tones)[0], size: .05, life: .3, g: 1 });
    }
  }
  /** passives and lasting effects beside each fighter: only touched when they change */
  private signsOf(S: Sim) { this.F.forEach((_, i) => { const n = this.demo ? i === this.trainee ? 0 : 1 : i, b = S.f[n], fx = Object.fromEntries(Object.entries(b.fx).filter(([, t]) => t! > 0)), gen = S.ents.find(e => e.k === 'gen' && e.own === n), key = `${b.stack}${Object.keys(fx)}${gen?.mv ?? ''}`; if (key === this.signs[i]) return; this.signs[i] = key; const f: unknown[] = [{}, {}]; f[i] = { stack: b.stack, fx, who: b.who, typing: gen && { id: gen.mv } }; this.auras[i].sync({ f } as unknown as State); }); }

  /* ---------- camera ---------- */
  private look(dt: number, S: Sim) {
    const { goal: g, fx, e } = this, tall = e.cam.aspect < 1, [a, b] = S.f, gap = Math.abs(a.x - b.x), hi = Math.max(a.y, b.y);
    if (this.poster.on) { const W = this.F[this.winner], q = W.face * (W.look.pose[2] * W.face > 0 ? Math.PI - .95 : .95), off = tall ? 0 : Math.min(.86, e.cam.aspect * .48); g.a = q; g.y = tall ? 1.2 : 1; g.r = (tall ? 3.75 : 2.5) * (W.look.ride ? 1.45 : 1); g.x = W.x - Math.cos(q) * off; g.ty = tall ? .7 : 1.24; this.put(dt, 7, Math.sin(q) * off); return; }
    if (this.shot && ((this.shot.t -= dt) <= 0 || fx.still)) this.shot = null; const wide = tall ? 1.6 : 1;
    if (this.shot) { g.x = this.shot.x; g.y = this.shot.y; g.r = this.shot.r * wide; g.a = this.shot.a; g.ty = 1.12 + hi * .4; }
    else { g.x = (a.x + b.x) / 2; g.r = clamp(3.7 + gap * .62 + hi * .85, 4.5, 8.8) * wide; g.y = 1.5 + hi * .3; g.ty = 1.22 + hi * .42; g.a = fx.still ? 0 : Math.sin(this.t * .25) * .05; }
    this.put(dt, this.shot ? 11 : 7, 0);
  }
  private put(dt: number, speed: number, z: number) {
    const { goal: g, cam: c, fx, e } = this, cam = e.cam, still = fx.still, k = this.cut ? 1 : 1 - Math.exp(-dt * (still ? 30 : speed)); for (const n of ['x', 'y', 'r', 'a', 'ty'] as const) c[n] += (g[n] - c[n]) * k; const sh = still ? 0 : fx.shake * e.settings.shake, t = this.t;
    cam.up.set(0, 1, 0); cam.position.set(c.x + Math.sin(c.a) * c.r + sh * Math.sin(t * 71), Math.max(.35, c.y + sh * Math.sin(t * 83)), z + Math.cos(c.a) * c.r); cam.lookAt(c.x, c.ty, z); cam.rotateZ(sh * .25 * Math.sin(t * 57)); cam.fov = (cam.aspect < 1 ? 54 : 42) + (still ? 0 : fx.fov);
    // the list of moves covers the left of the window (the bottom on a phone), so the lesson moves out of its way
    const want = this.demo && cam.aspect >= 1 ? -.23 : 0; this.shift = this.cut ? want : this.shift + (want - this.shift) * (1 - Math.exp(-dt * 9)); this.cut = false; const w = innerWidth, h = innerHeight; const up = this.demo && cam.aspect < 1 ? h * .29 : 0; if (Math.abs(this.shift) > .002 || up) cam.setViewOffset(w, h, w * this.shift, up, w, h); else if (cam.view?.enabled) cam.clearViewOffset(); cam.updateProjectionMatrix();
  }
  dispose() { if (this.gone) return; this.gone = true; this.keys.dispose(); voice.stopAll(); voice.release(); music.resetHealth(); this.marks?.clear(); this.ents.forEach(o => this.scene.remove(o)); this.ents.clear(); this.fx.dispose(); this.F.forEach(f => f.dispose()); this.own.forEach(o => o.dispose()); this.e.post.u.inkFar.value = 60; this.e.cam.clearViewOffset(); this.e.cam.up.set(0, 1, 0); }
}
