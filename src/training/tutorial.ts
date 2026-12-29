import { by, why } from '@/battle/rules/rules';
import type { Choice, State } from '@/battle/rules/types';
import { LESSONS } from './lessons';
import type { Hint, Lesson, Round, Setup, Step, TurnInfo, Until } from './types';

/** what the player has open in the menu, as the wheel reports it */
interface Menu { cat: string | null; /** 1: a category is open and its skills show */ level: 0 | 1; skill: string | null; denied: string | null }
const EMPTY: Menu = { cat: null, level: 0, skill: null, denied: null };
/** the coach's three levers, in the shape Battle.coach takes */
export interface Coaching { hint: Hint | null; only: string[] | null; hold: string | null }
/** everything the panel may show. Never the opponent's coming move. */
export interface TutorialView { lesson: number; of: number; title: string; goal: string; text: string; /** the step is a Continue page */ page: boolean; toast: { id: number; text: string; ok: boolean } | null; done: boolean; round: number; rounds: number }
export interface Outcome { passed: boolean; lessonDone: boolean; finished: boolean }

/**
 * The tutorial as a state machine. It never touches the game: the screen tells it what the player did in the menu (`ui`) and what the real engine made of the turn
 * (`turn`), and asks it what to highlight (`coaching`), what the opponent does (`foe`) and which clean state to start from (`takeSetup`).
 * The opponent's next move is decided only when `foe` is called at lock-in and is kept in a private field: nothing readable holds it before then.
 */
export class Tutorial {
  lesson = 0; round = 0; done = false; /** the compact list has no categories to open */ list = false; #menu: Menu = { ...EMPTY }; #acks = new Set<number>(); #fails = 0; #foe = ''; #setup: Setup | null; #toast: TutorialView['toast'] = null; #id = 0; #locking = false; #falls = 0;
  constructor(readonly lessons: Lesson[] = LESSONS) { this.#setup = lessons[0].setup; }

  get now(): Lesson | null { return this.done ? null : this.lessons[this.lesson]; }
  get current(): Round | null { return this.now?.rounds[this.round] ?? null; }
  /** the step after the furthest one the player has reached (a later step done means the earlier ones were), or -1 when all are */
  get step(): number { const r = this.current; if (!r) return -1; let j = -1; r.steps.forEach((s, i) => { if (this.#ok(s, i)) j = i; }); return j + 1 < r.steps.length ? j + 1 : -1; }
  get fallbacks() { return this.#falls; }
  #ok(s: Step, i: number): boolean {
    const u = s.until, m = this.#menu;
    if ('cat' in u) return this.list || (m.cat === u.cat && m.level === 1) || (!!m.skill && this.#catOf(m.skill) === u.cat);
    if ('skill' in u) return m.skill === u.skill; if ('denied' in u) return m.denied === u.denied; if ('next' in u) return this.#acks.has(i); return false;
  }
  #catOf(id: string): string | null { const q = by('tomas-tagay')[id]; return q ? q.cat === 'Control' ? 'Movement' : q.cat : null; }

  /** what the wheel should show right now */
  coaching(): Coaching {
    const r = this.current; if (!r) return { hint: null, only: null, hold: null }; const i = this.step, s = i >= 0 ? r.steps[i] : null, u: Until | null = s?.until ?? null;
    const hint: Hint | null = !s ? r.text ? { text: r.text } : null : 'cat' in s.until ? { cat: s.until.cat, text: s.text } : 'skill' in s.until ? { skill: s.until.skill, text: s.text } : 'denied' in s.until ? { skill: s.until.denied, text: s.text } : 'lock' in s.until ? { lock: true, text: s.text } : { text: s.text };
    return { hint, only: r.only, hold: r.steps.length && !(u && 'lock' in u) ? 'Follow the highlighted step.' : null };
  }
  view(): TutorialView {
    const L = this.now ?? this.lessons[this.lessons.length - 1], r = this.current, i = this.step, s = r && i >= 0 ? r.steps[i] : null;
    return { lesson: this.lesson, of: this.lessons.length, title: L.title, goal: L.goal, text: s?.text ?? r?.text ?? '', page: !!s && 'next' in s.until, toast: this.#toast, done: this.done, round: this.round, rounds: L.rounds.length };
  }
  /** a reset the next planning phase should apply, once */
  takeSetup(): Setup | null { const s = this.#setup; this.#setup = null; return s; }

  /** the menu reports a press */
  ui(e: { kind: string; cat?: string; id?: string }) {
    if (this.done) return; const m = this.#menu;
    if (e.kind === 'category') { m.cat = e.cat!; m.level = 1; }
    else if (e.kind === 'skill') { m.skill = e.id!; }
    else if (e.kind === 'denied') { m.denied = e.id!; }
    else if (e.kind === 'cancel') { if (m.level === 1) m.level = 0; else m.skill = null; }
    else if (e.kind === 'locked') { this.#locking = true; this.#mine = e.id!; }
  }
  #mine = '';
  /** the Continue button */
  next() {
    const r = this.current; if (!r) return; const i = this.step; if (i < 0 || !('next' in r.steps[i].until)) return; this.#acks.add(i);
    if (this.step < 0 && !r.steps.some(s => 'lock' in s.until)) this.#advance(false, true);
  }
  /** the opponent's move, chosen as the player locks in. Null: the bot decides. */
  foe(S: State, _turn: number): Choice | null {
    const id = this.current?.foe ?? null; if (!id) { this.#foe = ''; return null; }
    if (why(S, 1, id)) { this.#falls++; this.#foe = 'wait'; return { id: 'wait' }; }
    this.#foe = id; return { id };
  }
  /** the engine has played the turn */
  turn(t: Omit<TurnInfo, 'mine' | 'foe'> & { mine?: string }): Outcome {
    const none = { passed: false, lessonDone: false, finished: false }, r = this.current; if (!r || this.done) return none;
    if (!this.#locking && !t.mine) return none;   // a turn we did not see the lock-in of
    const info: TurnInfo = { ...t, mine: t.mine ?? this.#mine, foe: this.#foe }; this.#locking = false; this.#menu = { ...EMPTY }; this.#acks.clear();
    const over = t.S.over > 0, ok = over || !r.check || r.check(info);
    if (!ok && ++this.#fails < 2) { this.#say(r.retry ?? 'Not quite. Try again.', false); this.#setup = { hp: true, locks: true }; return none; }
    const forced = !ok; return this.#advance(true, !forced, over);
  }
  #advance(played: boolean, clean: boolean, over = false): Outcome {
    const L = this.lessons[this.lesson]; this.#fails = 0; this.#menu = { ...EMPTY }; this.#acks.clear(); this.round++;
    if (this.round < L.rounds.length && !over) { if (played && clean) this.#say('Good.', true); this.#setup = L.rounds[this.round].setup ?? null; return { passed: true, lessonDone: false, finished: false }; }
    return this.#finishLesson(clean);
  }
  #finishLesson(clean: boolean): Outcome {
    const L = this.lessons[this.lesson]; this.#say(clean ? L.success : 'Moving on.', clean);
    this.lesson++; this.round = 0; if (this.lesson >= this.lessons.length) { this.lesson = this.lessons.length - 1; this.done = true; return { passed: true, lessonDone: true, finished: true }; }
    this.#setup = this.lessons[this.lesson].setup; return { passed: true, lessonDone: true, finished: false };
  }
  /** skip the lesson that is showing. Never needs anything from the player. */
  skipLesson(): Outcome { if (this.done) return { passed: false, lessonDone: false, finished: true }; this.#menu = { ...EMPTY }; this.#acks.clear(); this.#fails = 0; this.#locking = false; const o = this.#finishLesson(false); this.#toast = null; return o; }
  /** leave the tutorial at once */
  skipAll() { this.done = true; this.#toast = null; this.#menu = { ...EMPTY }; }
  #say(text: string, ok: boolean) { this.#toast = { id: ++this.#id, text, ok }; }
}
