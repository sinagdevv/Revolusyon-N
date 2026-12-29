import { POOLS, SLOT, poolKey } from './lines';
import type { Clip, Slot } from './types';

export interface Ask { who: string; slot: Slot; key?: string; /** overrides the slot's usual chance, 0..1 */ chance?: number; /** overrides the slot's cooldown for this speaker */ cooldownMs?: number }
export interface Live { clip: Clip; until: number }

const MAX_LIVE = 2;           // never more than two people talking at once
const LONG = 1.0;             // seconds: a sentence longer than this counts as a "long line"
const SENTENCE_GAP = 6000;    // the same sentence is not repeated sooner than this

/**
 * Decides who may speak, which line, and what it interrupts. Pure: time and randomness are passed in, nothing here touches audio.
 * Rules: only recorded (available) lines are candidates; each moment speaks with a chance; a speaker's slot has a cooldown;
 * recent lines in a pool are skipped so variants rotate; two people never talk over each other with long lines unless one clearly matters more;
 * a fighter says one thing at a time; a more important line cuts a less important one.
 */
export class Director {
  live: Live[] = []; private slotAt = new Map<string, number>(); private clipAt = new Map<string, number>(); private recent = new Map<string, string[]>();
  constructor(private available: (c: Clip) => boolean, private rng: () => number = Math.random) {}

  choose(a: Ask, now: number): { clip: Clip; steal: Live[] } | null {
    const key = poolKey(a.who, a.slot, a.key), all = POOLS.get(key); if (!all) return null;
    const pool = all.filter(this.available); if (!pool.length) return null;
    const base = SLOT[a.slot]; if (this.rng() >= (a.chance ?? base.chance)) return null;
    const sk = `${a.who}|${a.slot}`; if (now - (this.slotAt.get(sk) ?? -1e9) < (a.cooldownMs ?? base.cooldownMs)) return null;
    const hist = this.recent.get(key) ?? [];
    let cand = pool.filter(c => !hist.includes(c.id) && (c.effort || now - (this.clipAt.get(c.id) ?? -1e9) >= SENTENCE_GAP));
    if (!cand.length) cand = pool.filter(c => c.id !== hist[hist.length - 1]);
    if (!cand.length) cand = pool;
    const clip = cand[Math.floor(this.rng() * cand.length)];

    this.live = this.live.filter(l => l.until > now);
    const steal: Live[] = [], dominated = (l: Live) => clip.priority > l.clip.priority;
    const same = this.live.find(l => l.clip.who === clip.who);
    if (same) { if (!dominated(same)) return null; steal.push(same); }
    const rest = this.live.filter(l => !steal.includes(l));
    if (!clip.effort && clip.dur > LONG) { const talking = rest.find(l => !l.clip.effort && l.clip.dur > LONG); if (talking) { if (!dominated(talking)) return null; steal.push(talking); } }
    const left = rest.filter(l => !steal.includes(l));
    if (left.length >= MAX_LIVE) { const weakest = left.reduce((w, l) => l.clip.priority < w.clip.priority || l.clip.priority === w.clip.priority && l.until < w.until ? l : w); if (!dominated(weakest)) return null; steal.push(weakest); }

    this.live = this.live.filter(l => !steal.includes(l)); this.live.push({ clip, until: now + clip.dur * 1000 });
    this.slotAt.set(sk, now); this.clipAt.set(clip.id, now); this.recent.set(key, [...hist, clip.id].slice(-Math.min(3, pool.length - 1 || 1)));
    return { clip, steal };
  }
  /** a recording turned out shorter or longer than estimated, or was stopped */
  settle(id: string, until: number) { const l = this.live.find(x => x.clip.id === id); if (l) l.until = until; }
  reset() { this.live = []; this.slotAt.clear(); this.clipAt.clear(); this.recent.clear(); }
}
