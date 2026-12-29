import { createStore } from 'zustand';
import type { Battle, UIEvent } from '@/battle/battle';
import { audio } from '@/audio';
import { makeScript, type PresetId } from './presets';
import { Tutorial, type TutorialView } from './tutorial';
import { useProgress } from './progress';
import type { Drill } from './scenario';
import { useSettings } from '@/state/settings';

export type { Drill };
export interface SessionState { drill: Drill; tutorial: TutorialView | null; preset: PresetId; /** the tutorial ended or was left, and the fight carries on as practice */ over: boolean }
const SEEN = new Set(['hit', 'block', 'parry', 'dodge']);
type Reset = Parameters<Battle['resetPractice']>[0];

/**
 * Connects Training to one Battle: the opponent's script, the coach, the menu events and the turn results. It uses only what Battle exposes
 * (script, coach, ui, practice, resetPractice, feedback, view) and never calls resolve(). It refuses any battle that is not in Training mode.
 */
export class Session {
  readonly store = createStore<SessionState>()(() => ({ drill: 'free', tutorial: null, preset: 'dummy', over: false }));
  readonly tutorial: Tutorial | null; #last: string | null = null; #events: { k: string; a: number; b: number }[] = []; #off: (() => void)[] = []; #gone = false; #prev: string;
  constructor(readonly b: Battle, readonly drill: Drill) {
    if (b.match.mode !== 'training') throw new Error('Training sessions only run in Training mode');
    this.tutorial = drill === 'tutorial' ? new Tutorial() : null; b.practice = true; this.#prev = b.v.phase; this.store.setState({ drill });
    this.setPreset('dummy');
    b.ui = (e: UIEvent) => { this.tutorial?.ui(e); if (e.kind === 'locked') this.#last = e.id; this.sync(); };
    this.#off.push(b.feedback.on(e => { if (e.kind === 'bothCommitted') this.#events = []; else if (SEEN.has(e.kind)) this.#events.push({ k: e.kind, a: e.a, b: e.b }); }));
    this.#off.push(b.view.subscribe(v => { const was = this.#prev; if (v.phase === was) return; this.#prev = v.phase; if (was === 'act' && (v.phase === 'plan' || v.phase === 'over')) this.#turn(); else if (v.phase === 'plan' && was !== 'plan') this.sync(); }));
    this.sync();
  }
  /** Free Practice: how the opponent behaves from the next turn on */
  setPreset(p: PresetId) {
    this.store.setState({ preset: p });
    if (this.tutorial && !this.tutorial.done) { const t = this.tutorial; this.b.script = { foe: (S, n) => t.foe(S, n) }; return; }
    this.b.script = makeScript(p, () => this.#last);
  }
  /** Free Practice: put numbers back. Does nothing outside planning. */
  reset(o: Reset | 'all') { this.b.resetPractice(o === 'all' ? { hp: true, meter: true, locks: true, positions: true } : o); }
  #turn() {
    const t = this.tutorial; if (!t || t.done) return; const S = this.b.v.S, o = t.turn({ S, events: this.#events, mine: this.#last ?? undefined });
    if (o.lessonDone) audio.play('ui.tutorial_ok'); this.#after(o.finished);
  }
  #after(finished: boolean) { if (finished) this.#finish(); this.sync(); }
  #finish() { this.b.script = makeScript(this.store.getState().preset, () => this.#last); this.b.coach.setState({ hint: null, only: null, hold: null }); useProgress.getState().mark({ done: true, seen: true }); this.store.setState({ over: true }); }
  /** the panel's buttons */
  next() { this.tutorial?.next(); this.sync(); }
  skipLesson() { const t = this.tutorial; if (!t || t.done) return; const o = t.skipLesson(); this.#after(o.finished); }
  skipAll() { const t = this.tutorial; if (!t || t.done) return; t.skipAll(); this.#finish(); this.sync(); }
  /** after any change: tell the wheel what to show, and apply a pending clean start at the next planning phase */
  sync() {
    if (this.#gone) return; const t = this.tutorial;
    if (t && !t.done) {
      t.list = useSettings.getState().skillLayout === 'list'; this.b.coach.setState(t.coaching());
      if (this.b.v.phase === 'plan') { const s = t.takeSetup(); if (s) setTimeout(() => { if (!this.#gone && this.b.v.phase === 'plan') { this.b.resetPractice(s); this.b.coach.setState(t.coaching()); } }, 0); }
    }
    this.store.setState({ tutorial: t ? t.view() : null });
  }
  dispose() { this.#gone = true; this.#off.forEach(f => f()); this.b.script = null; this.b.ui = undefined; this.b.coach.setState({ hint: null, only: null, hold: null }); this.b.practice = false; }
}
