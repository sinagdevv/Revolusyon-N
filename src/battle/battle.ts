import * as THREE from 'three';
import { createStore } from 'zustand';
import type { Engine, Stage } from '@/engine/engine';
import type { Arena } from '@/engine/scenes/arenas';
import { sound } from '@/engine/sound';
import { voice } from '@/voice';
import { audio, music } from '@/audio';
import { AudioFeedback } from './feedback/audio';
import { FeedbackBus, type FeedbackKind } from './feedback/events';
import { reactionLevel } from './feedback/cues';
import { mirrored, type Match } from '@/state/match';
import { bot } from './rules/bot';
import { advOf, bail, fresh, has, isAttack, kit, legal, move, norm, resolve, why } from './rules/rules';
import type { Cat, Choice, State, Style, Turn } from './rules/types';
import { Aura } from './show/aura';
import { Fighter } from './show/fighter';
import { FighterModel } from './show/model';
import { Fx } from './show/fx';
import { TWIN } from './show/looks';
import { Poster } from './show/poster';
import { Victory } from './show/victory';
import { passiveFx } from './feedback/passiveFx';
import { tally } from './rules/tally';
import { matchStats, type MatchStats } from './stats';
import { Marks } from './show/marks';
import { Cinema } from './ult/film';
import { showKit, type Show, type Shot } from './show/show';

const clamp = THREE.MathUtils.clamp, V = THREE.Vector3;
/** the spotlight intro: dark for INTRO_A, then INTRO_L on each fighter, then both (INTRO_BOTH). Input is ignored for SKIP_GRACE after it starts */
const INTRO_A = .55, INTRO_L = 1.75, INTRO_BOTH = INTRO_A + INTRO_L * 2, SKIP_GRACE = .7;
/** Training hooks. A script chooses the opponent's move (null: the bot decides); a coach highlights parts of the wheel and can restrict what may be picked; `ui` hears what the player does in the menu. None of this touches resolve(). */
export interface Script { foe?(S: State, turn: number): Choice | null }
export type Hint = { cat?: string; skill?: string; lock?: boolean; text?: string } | null;
export interface Coach { hint: Hint; /** when set, only these skill ids may be picked */ only: string[] | null; /** when set, locking in is refused with this reason */ hold: string | null }
export type UIEvent = { kind: 'category'; cat: string } | { kind: 'skill'; id: string } | { kind: 'locked'; id: string } | { kind: 'cancel' } | { kind: 'denied'; id: string };
/** intro: spotlights. cover: hand over the device. plan: picking. act: the clash. over: result. replay: the whole match again */
export type Phase = 'intro' | 'cover' | 'plan' | 'act' | 'over' | 'replay';
export type Draft = Omit<Choice, 'id'> & { id: string | null };
/** What the screen may show. A choice that is locked in never gets here: it stays inside Battle until both are in. */
export interface View {
  phase: Phase; /** the state everyone may see */ S: State; hp: [number, number]; /** who is picking */ seat: number; /** the seat's own move and its guess, by fighter */ draft: [Draft, Draft]; /** what Rumor told this seat */ rumor: Cat | null; caption: string; /** intro: who the light is on; 2 is both */ spot: -1 | 0 | 1 | 2; replay: number; turns: number; /** whose super's film is on, -1 for nobody */ film: number;
}
const none = (): Draft => ({ id: null });
type Past = Turn & { from: State };

/** One match in one arena: the turn order, the secrets, the camera and the fighters. The screen reads `view` and calls the methods. */
/** how fast a turn is played. Under 1, so quick blows get enough frames to be read as movement */
const PACE = .78;

export class Battle implements Stage {
  /** the arena with the fight in it */ readonly street: THREE.Scene; readonly view; readonly names: [string, string]; readonly colors: [string, string]; readonly pvp: boolean;
  /** where hit numbers and shouted move names are written; set by the screen */ marks: Marks | null = null;
  #locked: [Choice | null, Choice | null] = [null, null]; #foe: Choice | null = null;
  private past: Past[] = []; private show: Show; private gshow: Show; private own: { dispose(): void }[] = []; private traps: (THREE.Group | null)[] = [null, null]; private seed = Date.now() % 99991 + 1; private clock = 0; private loop = 0; private t = 0; private from = 0; /** the opponent's scripted moves, in Training */ script: Script | null = null; /** Free Practice: the player may reset health, meter, locks and positions. Never set in a real match. */ practice = false; readonly coach = createStore<Coach>()(() => ({ hint: null, only: null, hold: null })); ui?: (e: UIEvent) => void; /** how far the picture is lifted out of the way of the skill menu while planning (share of the screen height) */ planLift = .17; private lit = 0; private swing = .2; private ri = 0; private began = performance.now(); private ended = 0; private gone = false;
  private goal = { a: 0, y: 1.6, r: 7, t: new V(0, 1.1, 0) }; private cur = { a: 0, y: 1.6, r: 7, t: new V(0, 1.1, 0) }; private camK = 4.5; private orbit = { a: 0, y: 0, k: 1 }; private lift = 0; private beam: THREE.Mesh[] = []; private floor: ReturnType<typeof markers>; private jolt = 0;

  static async load(e: Engine, arena: Arena, m: Match) {
    const twin = mirrored(m), ids = [m.p1!, m.p2!], sounds = Promise.all([...ids.map(id => audio.preloadFighter(id)), music.preload('battle'), voice.prepare(ids)]), all = await Promise.all([...ids.map((id, i) => Fighter.load(id, { twin: twin && i === 1 })), ...ids.map((id, i) => Fighter.load(id, { twin: twin && i === 1, ghost: true }))]);
    await sounds;   // the first blow must not be silent
    const b = new Battle(e, arena, m, all.slice(0, 2), all.slice(2)); try { await b.cinema.load(ids); await b.warm(); } catch (x) { b.dispose(); throw x; } return b;
  }
  private constructor(private e: Engine, private arena: Arena, readonly match: Match, private F: Fighter[], private G: Fighter[]) {
    this.cinema = new Cinema(e); this.street = arena.scene; this.before = new Set(this.street.children); this.pvp = match.mode === 'pvp'; this.afb = new AudioFeedback(this.feedback, !this.pvp); this.feedback.on(e => voice.onEvent(e, !!this.cinema.now)); voice.room(String(match.arena ?? '')); FighterModel.light(String(match.arena ?? '')); this.feedback.on(e => this.environment(e)); const K = F.map(f => kit(f.who)); this.names = K.map((k, i) => k.name + (K[0] === K[1] ? ` ${i + 1}` : '')) as [string, string]; this.colors = [K[0].color, mirrored(match) ? '#6fc4ff' : K[1].color];
    this.fx = new Fx(e, this.street); const Kit = showKit(e, this.fx); { const T = F.map(f => f.tones.map(c => c.clone().multiplyScalar(2))); passiveFx(this.feedback, this.fx, i => this.F[i].root.position, i => T[i]); }
    this.show = new Kit(F, false, { hit: (a, b, d, n, p, pw) => this.onHit(a, b, d, n, p, pw), shout: (i, s, t) => this.marks?.shout(s, this.colors[i], t), note: (i, s) => this.marks?.float(s, F[i].x, F[i].y + 2.15, { big: true, color: this.colors[i] }), clash: () => this.marks?.combo(this.show.combo, 'clashes', 0), trap: (o, x, s) => this.setTrap(o, x, s), jolt: k => { this.jolt = Math.max(this.jolt, k); }, event: e => { this.feedback.emit(e); }, guard: i => this.auras[i].guarded(false), done: () => this.onDone(), ko: () => { this.marks?.clear(); this.marks?.shout('K.O.!', '#ff3b30', .95); }, crown: i => this.crown(i), film: (i, id) => this.cinema.has(F[i].who, id), roll: (i, id) => this.roll(i, id) });
    this.gshow = new Kit(G, true); this.gshow.rate = PACE; for (const f of [...F, ...G]) this.street.add(f.root); G.forEach(f => f.show(false));
    this.auras = F.map((f, i) => { const a = new Aura(f, i, this.fx, this.colors[i]); this.street.add(a.root); this.own.push(a); return a; });
    this.beam = [0, 1].map(() => { const m = beam(); this.own.push(m.geometry, m.material as THREE.Material); m.visible = false; this.street.add(m); return m; }); this.floor = markers(); this.floor.all.forEach(m => { this.street.add(m); this.own.push(m.geometry, m.material as THREE.Material); });
    this.street.add(this.poster.mesh); this.own.push(this.poster, this.win);
    this.view = createStore<View>()(() => this.blank()); this.begin(false);
  }
  /** every confirmed combat result; sound, the arena and the HUD listen here */ readonly feedback = new FeedbackBus(); private afb: AudioFeedback; private mus = false; private auras: Aura[]; private fx: Fx; private poster = new Poster(); private win = new Victory(() => this.e.settings); private cinema: Cinema; private winner = 0; private cut = false; /** what was in the arena before the fight moved in */ private before: Set<THREE.Object3D>;
  private blank(): View { return { phase: 'intro', S: fresh(this.F[0].who, this.F[1].who, this.seed), hp: [100, 100], seat: 0, draft: [none(), none()], rumor: null, caption: '', spot: -1, replay: 0, turns: 0, film: -1 }; }
  /** builds every shader ahead of time, for the picture buffer the fight is drawn into, so the first big move doesn't stutter */
  private async warm() { const { e, fx, street: scene } = this, some = [fx.reel(1), fx.bubble('Uy!', 1), fx.trapMesh('coin'), fx.trapMesh('soap'), ...this.F.flatMap(f => { const ps = kit(f.who).moves.flatMap(m => m.prop ? [m.prop] : []); return [...ps, ...(ps.includes('notes') ? ['note' as const] : []), ...(ps.includes('bigcat') ? ['wall' as const] : []), ...(f.who === 'mayor-bulsa' ? ['guard' as const] : []), ...(f.who === 'lola-volta' ? ['wire' as const] : [])].map(p => fx.things.get(f, p)).concat(['veg', 'boxes'].flatMap(k => ps.includes(k as 'veg') ? [1, 2, 3, 4, 5].map(n => fx.things.get(f, k as 'veg', n)) : [])); })]; this.F.forEach(f => fx.after(f)); scene.add(...some); e.post.aim(); const p = e.gl.compileAsync(scene, e.cam); e.gl.setRenderTarget(null); await p; if (this.gone) return; e.rehearse(scene, scene.children.filter(o => !this.before.has(o))); scene.remove(...some); fx.clear();
    for (const f of this.cinema.all) { if (this.gone) return; await e.warm(f.scene); } }
  get v() { return this.view.getState(); }
  /** what is on screen: the street, or the film of a super */
  get scene() { return this.cinema.now?.scene ?? this.street; }
  private set(p: Partial<View>) { if (p.phase === 'over') this.ended ||= performance.now(); this.view.setState(p); }

  /* ---------- a match ---------- */
  private begin(live = true) {
    this.unCrown(); this.feedback.reset(); music.resetHealth(); music.set('plan', .5); this.seed = this.seed * 16807 % 2147483647; this.past = []; this.began = performance.now(); this.ended = 0; this.#locked = [null, null]; this.#foe = null; this.fx.clear(); this.marks?.clear(); this.view.setState(this.blank(), true); const S = this.v.S; [0, 1].forEach(i => this.setTrap(i, null)); this.auras.forEach(a => a.sync(S));
    this.F.forEach((f, i) => { f.place(S.f[i].x, 0); f.face = i ? -1 : 1; f.turnA = i ? Math.PI : 0; f.show(true); f.white = 0; f.snap('idle'); f.idle = 1; f.model.dull([]); }); this.G.forEach(f => f.show(false)); this.floor.hide(); this.show.done = true;
    this.t = this.from = 0; this.lit = 0; this.fx.dark = live ? 0 : 1; if (live) this.toPick(); else this.F.forEach(f => { f.model.shade.value = 0; });
  }
  /** a rematch gets a short opening beat of its own: both fighters lit, then HUSS!, without the long introductions */
  rematch() { voice.say({ who: this.F[Math.round(Math.random())].who, slot: 'rematch' }); this.begin(false); this.t = INTRO_BOTH; this.from = this.t; this.lit = 0; }
  /** the place reacts to confirmed impacts: minor, heavy or finishing. Purely visual and audible; ordinary light hits do nothing, and minor reactions are rate-limited. */
  private envAt = -9;
  private environment(e: Parameters<typeof reactionLevel>[0]) { const l = reactionLevel(e); if (!l) return; const now = this.t; if (l === 1 && now - this.envAt < .35) return; if (l === 1) this.envAt = now; this.arena.jolt(l); }
  /** announces something that is not part of a beat: a lock-in, the plan starting. It never says what was chosen. */
  private note(kind: FeedbackKind, seat = -1) { this.feedback.emit({ kind, turn: this.v.S.turn, beat: -1, a: seat, b: seat < 0 ? -1 : 1 - seat, fighters: [this.F[0].who, this.F[1].who], power: 0, dmg: 0, combo: 0, seat }); }
  /** ignores input in the first moments, so the key or click that started the fight cannot also skip its opening */
  skipIntro() { if (this.v.phase === 'intro' && this.t - this.from > SKIP_GRACE) { voice.stopAll(); this.endIntro(); } }
  private endIntro() { this.fx.dark = 0; this.F.forEach(f => { f.model.shade.value = 1; f.free(); f.set('idle', 16); f.idle = 1; }); this.beam.forEach(b => { b.visible = false; }); this.marks?.clear(); this.set({ spot: -1 }); this.toPick(); }
  private toPick() {
    const S = this.v.S; this.#locked = [null, null]; this.#foe = null;
    if (!this.pvp) { if (S.f[0].know) this.#foe = bot(S, 1, this.match.level, Math.random); this.plan(0); }
    else this.cover(S.f[0].know && !S.f[1].know ? 1 : 0);   // whoever has read the other's mind picks second
  }
  private cover(seat: number) { this.floor.hide(); this.G.forEach(f => { f.banned = true; f.show(false); }); this.set({ phase: 'cover', seat, draft: [none(), none()], rumor: null }); this.aimAt(seat, true); }
  /** the player on the cover screen has the device */
  ready() { if (this.v.phase === 'cover') this.plan(this.v.seat); }
  private plan(seat: number) {
    this.note('planStart', seat);
    const S = this.v.S, foe = 1 - seat, hidden = this.#locked[foe] ?? this.#foe, rumor = S.f[seat].know && hidden ? move(S, foe, hidden.id).cat : null, L = legal(has(S.f[foe], 'smoke') ? { ...S, f: S.f.map((f, i) => i === seat ? f : { ...f, locks: {} }) as State['f'] } : S, foe).filter(q => q.id !== 'hold'), P = rumor ? L.filter(q => q.cat === rumor) : L;
    // the starting guess only uses what everyone has seen: the move they used last turn
    const last = this.past.at(-1)?.ch[foe].id, guess = P.find(q => q.id === last) ?? P.find(q => q.id === 'mid') ?? P.find(q => q.id === 'guard') ?? P[0] ?? L[0], draft: [Draft, Draft] = [none(), none()]; draft[foe] = { id: guess.id };
    this.orbit = { a: 0, y: 0, k: 1 }; this.set({ phase: 'plan', seat, draft, rumor }); this.aimAt(seat, false); this.F.forEach((f, i) => f.model.dull(Object.entries(f.look.parts).filter(([id]) => S.f[i].locks[id] && (i === seat || !has(S.f[i], 'smoke'))).map(([, p]) => p))); this.preview();
  }
  /** Free Practice only: put numbers back. Rules stay as they are; this just sets the state the next turn is resolved from. */
  resetPractice(o: { hp?: boolean; meter?: boolean; locks?: boolean; positions?: boolean } = {}) {
    if (!this.practice || this.v.phase !== 'plan') return; const S: State = JSON.parse(JSON.stringify(this.v.S)), z = fresh(S.f[0].who, S.f[1].who, S.seed);
    S.f.forEach((f, i) => { if (o.hp) f.hp = 100; if (o.meter) { f.meter = 50; f.burst = 50; f.stack = 0; f.fc = 2; f.air = 2; } if (o.locks) { f.locks = {}; f.reel = 0; f.fx = {}; f.last = null; f.typing = undefined; } if (o.positions) { f.x = z.f[i].x; f.y = 0; } });
    if (o.locks) S.traps = []; S.over = 0; S.adv = o.locks || o.positions ? 0 : S.adv; this.set({ S, hp: S.f.map(f => f.hp) as [number, number] }); if (o.positions) this.F.forEach((f, i) => { f.place(S.f[i].x, 0); f.face = i ? -1 : 1; }); this.auras.forEach(a => a.sync(S)); [0, 1].forEach(i => this.setTrap(i, null)); this.plan(this.v.seat);
  }
  /** the fight as the player who is picking sees it: smoke hides which skills the other side has locked */
  eyes(): State { const { S, seat } = this.v; return has(S.f[1 - seat], 'smoke') ? { ...S, f: S.f.map((f, i) => i === seat ? f : { ...f, locks: {} }) as State['f'] } : S; }
  /** a side's draft with everything filled in; no move yet counts as waiting */
  full(i: number) { const d = this.v.draft[i]; return norm(this.eyes(), i, { ...d, id: d.id ?? 'wait' }); }
  choose(i: number, id: string) {
    const { draft, phase } = this.v, S = this.eyes(); if (phase !== 'plan') return false; const only = this.coach.getState().only; if (only && i === this.v.seat && id !== 'ic' && !only.includes(id)) { this.ui?.({ kind: 'denied', id }); return false; } const o = draft[i], pay = bail(S, i, id);
    // Kickback: pressing a locked skill pays for it, pressing it again takes the money back
    if (pay) { const on = o.pay !== id; this.patch(i, { pay: on ? id : undefined, ...(on && !pay.left ? { id, flip: false, aim: undefined, dist: undefined } : {}) }); return true; }
    if (why(S, i, id, o)) return false;
    this.patch(i, id === 'ic' ? { ic: !o.ic } : o.id === id ? {} : { id, flip: false, aim: undefined, dist: undefined }); return true;
  }
  patch(i: number, p: Partial<Draft>) { if (this.v.phase !== 'plan') return; const draft = [...this.v.draft] as [Draft, Draft]; draft[i] = { ...draft[i], ...p }; const id = draft[i].id; if (id && why(this.eyes(), i, id, draft[i])) draft[i].id = null; this.set({ draft }); this.preview(); }
  lock() {
    const { phase, seat, draft, S } = this.v; if (phase !== 'plan' || !draft[seat].id || this.coach.getState().hold) return; const foe = 1 - seat; this.ui?.({ kind: 'locked', id: draft[seat].id! }); this.#locked[seat] = this.full(seat); this.set({ draft: [none(), none()], rumor: null }); this.floor.hide(); this.G.forEach(f => f.show(false)); this.gshow.forget(); this.note('committed', seat);
    if (this.pvp && !this.#locked[foe]) return this.cover(foe);
    if (!this.pvp) this.#locked[foe] = this.#foe ?? this.script?.foe?.(S, S.turn) ?? bot(S, foe, this.match.level, Math.random, S.f[foe].know ? move(S, seat, this.#locked[seat]!.id).cat : null);
    this.note('bothCommitted'); const T = resolve(S, this.#locked as Choice[]); this.#locked = [null, null]; this.#foe = null; this.past.push({ ...T, from: S }); this.perform(this.past[this.past.length - 1], 'act');
  }
  private perform(T: Past, phase: 'act' | 'replay') {
    if (phase === 'replay') this.feedback.reset();
    this.F.forEach(f => f.model.dull([])); const hp = T.from.f.map((f, i) => f.hp - (T.mv[i].cost ?? 0)) as [number, number]; this.syncTraps(T.from); this.auras.forEach(a => a.sync(T.from)); this.set({ phase, S: T.from, hp, caption: '', turns: this.past.length, replay: this.ri });
    const n = this.ri; this.swing = phase === 'replay' ? [-.55, .42, .12, -.3, .7][n % 5] : (Math.random() < .5 ? -1 : 1) * (.12 + Math.random() * .22); this.show.rate = phase === 'replay' ? .9 : PACE; this.show.play(T);
  }
  private onHit(a: number, b: number, d: number, n: number, p: THREE.Vector3, pw: number) { if (d > 0) { const hp = [...this.v.hp] as [number, number]; hp[b] = Math.max(0, hp[b] - d); this.set({ hp }); this.marks?.float(String(d), p.x, p.y + .45, { big: pw > .7, color: pw > .7 ? '#ffcf5a' : undefined }); } if (pw > .55) this.marks?.word(p.x + (Math.random() - .5) * 1.6, p.y + .9, this.colors[a]); if (n > 1) this.marks?.combo(n, 'hits', a); }
  /** a super with a film of its own: the fight holds still until it is over */
  private roll(i: number, id: string) { const f = this.F[i], len = this.cinema.start(f.who, id, f.tones === TWIN); if (!len) return; if (!music.scored(f.who)) audio.duck(7, len, .8); this.marks?.clear(); this.set({ film: i }); }
  private endFilm() { this.cinema.stop(); if (this.v.film >= 0) this.set({ film: -1 }); this.cut = true; }
  skipFilm() { if (this.v.film >= 0) { voice.stopAll(); this.endFilm(); } }
  private onDone() {
    const T = this.show.R as Past, S = T.S; this.set({ S, hp: S.f.map(f => f.hp) as [number, number], caption: T.text }); if (this.v.phase !== 'replay') music.setHealth(Math.min(S.f[0].hp, S.f[1].hp) / 100); if (!S.over) { this.syncTraps(S); this.auras.forEach(a => a.sync(S)); }
    if (this.v.phase === 'replay') { this.ri++; if (this.ri < this.past.length) this.perform(this.past[this.ri], 'replay'); else this.set({ phase: 'over' }); }
    else if (S.over) this.set({ phase: 'over' }); else this.toPick();
  }
  /** the winner alone, facing the camera, in front of the broken street */
  private crown(w: number) {
    const W = this.F[w], still = this.fx.still; this.winner = w; this.fx.clear(); this.marks?.clear(); [0, 1].forEach(i => this.setTrap(i, null)); this.F[1 - w].show(false); W.show(true); W.white = 0; W.idle = 0; W.jit = 0; W.free(); W.place(W.x, 0); /* a last blow in the air must not leave them up there */ W.snap('win'); const [clip, at] = W.look.pose, lead = Math.max(.45, W.lasts(clip) * at); W.own(clip, { lead, hit: at, hold: true }); this.win.show(W); this.win.arm(lead);   // plays to its peak at the clip's own speed, then creeps on (Victory.tick)
    this.poster.show(this.colors[w], W.tones[1], still); this.pose(); Object.assign(this.cur, { a: this.goal.a, y: this.goal.y, r: this.goal.r * (still ? 1 : 1.35) }); this.cur.t.copy(this.goal.t); if (!still) this.show.impT = .07;
  }
  /** back to the street, with a cut: the camera must not sweep round from the victory picture */
  private unCrown() { if (!this.poster.on) return; this.poster.hide(); this.win.hide(); this.F.forEach(f => f.show(true)); this.cut = true; }
  /** the camera for the victory picture: the winner to the right of the words, or above them on a tall screen */
  private pose() { const W = this.F[this.winner], tall = this.e.cam.aspect < 1, a = W.face * (W.look.pose[2] * W.face > 0 ? Math.PI - .95 : .95), off = tall ? 0 : Math.min(.86, this.e.cam.aspect * .48); this.camK = 7; this.goTo(a, tall ? 1.2 : 1.0, (tall ? 2.5 : 2.5) * (W.look.ride ? 1.45 : 1), W.x - Math.cos(a) * off, tall ? .7 : 1.24, Math.sin(a) * off); }
  /** the match in numbers, for the result */
  tally() { return tally(this.past); }
  /** damage, blows, best combo, duration and perfect-ness of this match, for the results screen (see stats.ts). Safe to read any time. */
  get stats(): MatchStats { return matchStats(this.past, this.v.S, ((this.ended || performance.now()) - this.began) / 1000); }
  replay() { if (this.v.phase !== 'over') return; this.unCrown(); this.ri = 0; this.fx.clear(); this.marks?.clear(); this.perform(this.past[0], 'replay'); }
  skipReplay() { if (this.v.phase !== 'replay') return; this.skipFilm(); const T = this.past[this.past.length - 1]; this.show.done = true; this.fx.clear(); this.marks?.clear(); this.syncTraps(T.S); this.F.forEach((f, i) => { f.show(true); f.place(T.end[i].x, 0); f.white = 0; f.free(); const dead = T.S.f[i].hp <= 0; f.idle = 0; f.snap(dead ? 'down' : 'win'); }); if (T.S.over < 3) this.crown(T.S.over - 1); this.set({ phase: 'over', S: T.S, hp: T.S.f.map(f => f.hp) as [number, number], caption: T.text }); }

  /* ---------- the picture ---------- */
  private setTrap(own: number, x: number | null, style?: Style): void { const o = this.traps[own]; if (o) { this.street.remove(o); this.traps[own] = null; } if (x !== null) { const m = style === 'wall' || style === 'wire' ? this.fx.things.floor(this.F[own], style) : this.fx.trapMesh(style); m.position.x = x; this.street.add(m); this.traps[own] = m; } }
  private syncTraps(S: State) { [0, 1].forEach(i => { const t = S.traps.find(q => q.own === i); this.setTrap(i, t ? t.x : null, t?.style); }); }
  private preview() {
    const { seat, draft } = this.v, S = this.eyes(), s = this.e.settings; this.fx.after_ = s.afterimages; if (this.v.phase !== 'plan') return; const mine = draft[seat].id, q = mine ? move(S, seat, mine) : null;
    this.G.forEach((f, i) => { f.mecha = has(S.f[i], 'mecha'); });
    if (!q || has(S.f[seat], 'blind')) { this.floor.hide(); this.G.forEach(f => f.show(false)); this.gshow.done = true; return; }
    const T = resolve(S, [this.full(0), this.full(1)]), c = this.full(seat), d = (Math.sign(S.f[1 - seat].x - S.f[seat].x) || 1) * (c.flip ? -1 : 1), aim = q.kind === 'proj' ? Math.sign(c.aim.x) || d : d;
    this.floor.show(T.moved[seat].x, isAttack(q) ? Math.min(9.2, q.range) * aim : 0, q.kind === 'trap' ? S.f[seat].x + d * c.dist : null, [0, 1].map(i => i === seat ? (s.ghosts ? T.end[i].x : T.moved[seat].x) : null),   // only the person planning sees their own predicted spot
     [this.F[0].tones[0], this.F[1].tones[0]], seat);
    if (s.ghosts) { this.gshow.play(T); this.loop = 0; this.G.forEach((f, i) => { f.banned = i !== seat; f.show(i === seat); f.snap('idle'); }); }   /* one translucent preview: the planner's, never the opponent's */ else { this.G.forEach(f => f.show(false)); this.gshow.done = true; }
  }
  /** the deck's switches changed */
  refresh() { this.preview(); }
  /** dragging the view while picking */
  turn(dx: number, dy: number) { if (this.v.phase !== 'plan') return; this.orbit.a = clamp(this.orbit.a - dx * .005, -1.2, 1.2); this.orbit.y = clamp(this.orbit.y + dy * .009, -1.6, 2.6); this.aimAt(this.v.seat, false); }
  zoom(k: number) { if (this.v.phase !== 'plan') return; this.orbit.k = clamp(this.orbit.k * k, .6, 1.35); this.aimAt(this.v.seat, false); }
  /** behind and above the shoulder of whoever is picking; neutral on the cover screen */
  private aimAt(seat: number, neutral: boolean) {
    const [p, q] = this.v.S.f, m = (p.x + q.x) / 2, g = Math.abs(p.x - q.x), h = (p.y + q.y) / 2, o = this.orbit, behind = (Math.sign(q.x - p.x) || 1) * (seat ? 1 : -1); this.camK = 4.5;
    if (neutral) this.goTo(0, 1.7, 8, m, 1, 0); else this.goTo(behind * .92 + o.a, 2.35 + h * .5 + o.y, clamp(3.6 + g * .58, 4.7, 7.6) * o.k, m + behind * -.15, .95 + h * .6, 0);
  }
  private goTo(a: number, y: number, r: number, x: number, ty: number, z: number) { const g = this.goal, tall = this.e.cam.aspect < 1 ? 1.5 : 1; g.a = a; g.y = y; g.r = r * tall; g.t.set(x, ty, z); }
  private look(dt: number) {
    const { cur: c, goal: g, e, fx } = this, still = fx.still, k = dt > 0 && !this.cut ? 1 - Math.exp(-dt * (still ? 60 : this.camK)) : 1, cam = e.cam, sh = fx.shake * fx.gain, rt = this.t, phase = this.v.phase, tall = cam.aspect < 1;
    this.cut = false; c.a += (g.a - c.a) * k; c.y += (g.y - c.y) * k; c.r += (g.r - c.r) * k; c.t.lerp(g.t, k); const a = c.a + (still || phase === 'plan' ? 0 : Math.sin(rt * .22) * .04);
    cam.position.set(c.t.x + Math.sin(a) * c.r + sh * Math.sin(rt * 71), Math.max(.35, c.y + sh * Math.sin(rt * 83)), c.t.z + Math.cos(a) * c.r); cam.up.set(0, 1, 0); cam.lookAt(c.t); cam.rotateZ((fx.roll + sh * .25 * Math.sin(rt * 57)) * (still ? 0 : 1)); cam.fov = (tall ? 54 : 42) + (still ? 0 : fx.fov);
    // the deck covers the bottom of the window, so the picture moves up out of its way
    const want = phase === 'plan' ? tall ? this.planLift * 1.6 : this.planLift : 0; this.lift += (want - this.lift) * (1 - Math.exp(-dt * 7)); const w = innerWidth, h = innerHeight; if (this.lift > .002) cam.setViewOffset(w, h, 0, h * this.lift, w, h); else if (cam.view?.enabled) cam.clearViewOffset(); cam.updateProjectionMatrix();
  }
  /** each fighter in their own light, then both, then HUSS! */
  private intro(dt: number) {
    const t = this.t, still = this.fx.still, L = INTRO_L, a = INTRO_A, spot = t < a ? -1 : t < a + L ? 0 : t < a + L * 2 ? 1 : 2;
    if (spot !== this.v.spot) {
      this.set({ spot }); if (spot >= 0) sound.spot();
      if (spot === 0 || spot === 1) { const f = this.F[spot], [clip, hold] = f.look.intro; f.idle = 0; f.set('idle', 10); f.own(clip, { lead: .75, hit: hold, follow: L }); this.marks?.clear(); voice.introLine(f.who); }
      if (spot === 2) { this.F.forEach(f => { f.idle = 1; f.set('idle', 10); f.free(); }); voice.banter(this.F[0].who, this.F[1].who); }
    }
    this.F.forEach((f, i) => { const on = spot === 2 || spot === i; f.model.shade.value += ((on ? 1 : .0) - f.model.shade.value) * (1 - Math.exp(-dt * (on ? 26 : 9))); const b = this.beam[i], u = (b.material as THREE.ShaderMaterial).uniforms; u.k.value = f.model.shade.value; b.visible = u.k.value > .02; b.position.x = f.x; });
    if (spot === 0 || spot === 1) { const f = this.F[spot], s = spot ? 1 : -1; this.camK = still ? 60 : 5; const g = s * -.8 + (still ? 0 : (t - a - spot * L) * .12 * s), off = this.e.cam.aspect < 1 ? 0 : -s * 1.05; this.goTo(g, 1.2, 3.7, f.x + Math.cos(g) * off, 1.08, -Math.sin(g) * off); } else this.goTo(0, 1.35, 6.4, 0, 1.15, 0);
    const on = a + L * 2; if (t > on + .55 && !this.lit) { this.lit = 1; this.fx.dark = 0; sound.huss(); this.marks?.shout('HUSS!', '#ff3b30', .95); voice.announce('start'); if (!still) { this.show.punch(.16, .1, 0, 1.2); this.show.impT = .09; this.show.lineV = .9; this.show.lineT = .4; this.e.post.u.radial.value = 1; } }
    if (t > on + .55 + 1.05) this.endIntro();
  }
  update(dt: number, _t: number) {
    if (this.gone) return; if (!this.mus) { this.mus = true; music.play('battle', 'plan', 1.6); } if (this.cinema.now) { if (this.cinema.tick(dt)) return; this.endFilm(); } const { fx, show, F } = this, phase = this.v.phase, pre = this.t; this.t += Math.min(dt, .05); let d = dt, pace = 1;
    if (!show.done) {
      d = show.tick(dt); pace = clamp(d / Math.max(dt, 1e-4), .02, 1); const v = show.view; v.t = (v.t ?? 0) - dt; const [a, b] = F, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, gap = Math.abs(a.x - b.x), hi = Math.max(a.y, b.y), on = v.t > 0, q: Shot = on ? v : {}, close = phase === 'replay' ? .86 : 1;
      if (!show.done || this.v.phase === 'over') { this.camK = on ? 12 : 9; this.goTo(q.a ?? this.swing + (phase === 'replay' ? Math.sin(this.t * .5) * .3 : 0), q.y ?? (phase === 'replay' ? .75 + this.ri % 3 * .5 : 1.3) + my * .6, q.r ?? clamp(3.5 + gap * .6 + Math.abs(a.y - b.y) * .5 + hi * .6, 4.2, 8.2) * close, q.x ?? mx, q.ty ?? 1.12 + my * .82, 0); }   // the last frame of a turn has already sent the camera to the next pick
      fx.roll += ((on ? (q.a || 0) * .09 : 0) - fx.roll) * (1 - Math.exp(-dt * 6));
    } else {
      const slow = phase === 'plan'; pace = slow ? .06 : 1; d = dt * (slow ? .2 : 1); F.forEach(f => f.update(slow && f.idle ? dt * .35 : dt)); fx.roll *= Math.exp(-dt * 6); if (phase === 'intro') { if (!pre) this.lit = 0; this.intro(dt); }
      const s = this.e.settings; if (slow && s.ghosts && this.v.draft[this.v.seat].id) { if (this.gshow.done) { this.loop += dt; if (this.loop > .55 && !s.freeze) { this.gshow.play(this.gshow.R); this.loop = 0; this.G.forEach(f => f.snap('idle')); } } else this.gshow.tick(dt * (s.slow ? .25 : 1)); }
    }
    this.clock += dt * pace; fx.tick(show, dt, d); this.e.post.u.inkFar.value = this.poster.on ? 5 : 60 - 51 * fx.dark; const showing = phase !== 'intro' && !this.poster.on; this.auras.forEach(a => a.tick(dt, showing, phase === 'plan')); for (const t of this.traps) if (t?.userData.spin) t.rotation.y += dt * 2.4;
    if (this.poster.on) { this.pose(); this.poster.tick(dt, this.e.cam.aspect, fx.still); this.win.tick(dt, this.e.cam); }
    this.look(dt); this.floor.tick(this.t); this.marks?.tick(dt, this.e.cam, F, phase === 'plan'); if (this.jolt) this.arena.jolt(this.jolt); this.jolt = 0; this.arena.update(this.e, this.clock, dt);
  }
  /** development only: makes the bot's next move this one */
  foeTest(c: Choice) { if (process.env.NODE_ENV === 'development' && !this.pvp) this.#foe = c; }
  /** frames ahead, seen from side i */
  lead(i: number) { return advOf(this.v.S, i); }
  dispose() { if (this.gone) return; this.gone = true; this.afb.dispose(); voice.stopAll(); voice.release(); music.resetHealth(); this.show.done = this.gshow.done = true; this.#locked = [null, null]; this.#foe = null; [0, 1].forEach(i => this.setTrap(i, null)); this.cinema.dispose(); this.fx.dispose(); this.F.concat(this.G).forEach(f => f.dispose()); this.beam.forEach(b => b.removeFromParent()); this.floor.all.forEach(m => m.removeFromParent()); this.own.forEach(o => o.dispose()); this.marks?.clear(); this.e.post.u.inkFar.value = 60; this.e.cam.clearViewOffset(); this.e.cam.up.set(0, 1, 0); }
}

/** a stage light from above, with the pool it makes on the floor */
function beam() {
  const g = new THREE.CylinderGeometry(.35, 1.25, 7, 40, 1, true); g.translate(0, 3.5, 0); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { k: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 n,v;varying float h;void main(){h=uv.y;n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform float k;varying vec3 n,v;varying float h;void main(){float e=pow(abs(dot(normalize(n),normalize(v))),1.6);gl_FragColor=vec4(vec3(1.,.86,.62)*e*(.05+.17*h)*k,1.);}' })); m.renderOrder = 8; m.frustumCulled = false;
  const pg = new THREE.CircleGeometry(1.35, 48).rotateX(-Math.PI / 2), pool = new THREE.Mesh(pg, new THREE.ShaderMaterial({ uniforms: (m.material as THREE.ShaderMaterial).uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 q;void main(){q=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float k;varying vec2 q;void main(){float r=length(q)*2.;gl_FragColor=vec4(vec3(.62,.5,.34)*(1.-smoothstep(.72,1.,r))*(1.-.45*r)*k,1.);}' })); pool.position.y = .02; pool.renderOrder = 7; m.add(pool); const kill = m.material.dispose.bind(m.material); m.material.dispose = () => { kill(); pg.dispose(); (pool.material as THREE.Material).dispose(); }; return m as THREE.Mesh;
}
/** what a move covers, drawn on the floor: its reach, where a trap would go, and where both fighters would end up */
function markers() {
  const flat = (w: number, h: number) => new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), mat = (f: string, u = {}) => new THREE.ShaderMaterial({ uniforms: { col: { value: new THREE.Color() }, t: { value: 0 }, ...u }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, vertexShader: 'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform vec3 col;uniform float t,len;varying vec2 q;void main(){${f}}` });
  const reach = new THREE.Mesh(flat(1, .8), mat('float x=q.x*len,a=step(.88,abs(q.y-.5)*2.)*.7+step(len-.09,x);float c=step(.5,fract((x-abs(q.y-.5)*.5)*1.7-t*1.2))*.22;gl_FragColor=vec4(col,clamp(a*.9+c,0.,1.)*(.35+.65*q.x));', { len: { value: 1 } }));
  const ring = () => new THREE.Mesh(flat(1.25, 1.25), mat('float r=length(q-.5)*2.,a=smoothstep(.76,.8,r)*(1.-smoothstep(.94,.98,r));float n=atan(q.y-.5,q.x-.5);gl_FragColor=vec4(col,a*step(.22,fract(n*1.2732+t*.15+len*0.))*.95);', { len: { value: 1 } })), ends = [ring(), ring()], dot = ring(); dot.scale.setScalar(.7); const all = [reach, ...ends, dot]; all.forEach(m => { m.position.y = .03; m.renderOrder = 5; m.visible = false; }); const col = (m: THREE.Mesh, c: THREE.Color, k: number) => { (m.material as THREE.ShaderMaterial).uniforms.col.value.copy(c).multiplyScalar(k); };
  return { all, hide() { all.forEach(m => { m.visible = false; }); }, tick(t: number) { for (const m of all) m.material.uniforms.t.value = t; },
    /** len is signed: which way the move goes */
    show(x: number, len: number, trap: number | null, end: (number | null)[], c: THREE.Color[], seat: number) { reach.visible = !!len; if (len) { reach.scale.set(Math.abs(len), 1, 1); reach.rotation.y = len < 0 ? Math.PI : 0; reach.position.x = x + len / 2; reach.material.uniforms.len.value = Math.abs(len); col(reach, c[seat], .7); } dot.visible = trap !== null; if (trap !== null) { dot.position.x = trap; col(dot, c[seat], .9); } ends.forEach((m, i) => { const p = end[i]; m.visible = p !== null && p !== undefined; if (m.visible) m.position.x = p!; col(m, c[i], i === seat ? .85 : .5); }); } };
}
