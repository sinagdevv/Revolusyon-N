import type * as THREE from 'three';
import { audio, music } from '@/audio';
import type { Engine } from '@/engine/engine';
import { voice } from '@/voice';
import { FILM_LINES } from '@/voice/lines';
import { Approved } from './approved';
import { Avalanche } from './avalanche';
import { Demolition } from './demolition';
import { Jackpot } from './jackpot';
import { Karaoke } from './karaoke';
import { Masterpiece } from './masterpiece';
import { Mecha } from './mecha';
import { Town } from './town';

/** A super's own little film: a set of its own, and what every moment of it looks like. */
export interface Film {
  readonly scene: THREE.Scene; /** seconds */ readonly length: number;
  /** back to the first moment; `twin` puts the fighter in the second player's colours */ begin(twin: boolean): void;
  /** sets the picture at `t` seconds, `dt` after the last one */ play(t: number, dt: number): void;
  dispose(): void;
}
/** which supers have a film, by fighter and move */
const FILMS: Record<string, (e: Engine) => Promise<Film>> = { 'suga-roll/jackpot': Jackpot.load, 'boy-bakal/demo': Demolition.load, 'marites/town': Town.load, 'lola-volta/mecha': Mecha.load, 'promptita/master': Masterpiece.load, 'tomas-tagay/karaoke': Karaoke.load, 'hoardencia/avalanche': Avalanche.load, 'mayor-bulsa/approved': Approved.load };
export const hasFilm = (who: string, move: string) => `${who}/${move}` in FILMS;

/** Runs the films of the fighters in a match. While one is on, the fight waits. */
export class Cinema {
  private films = new Map<string, Film>(); private t = 0; private who = ''; private lines: { at: number; clip: Parameters<typeof voice.tell>[0] }[] = []; now: Film | null = null;
  constructor(private e: Engine) {}
  async load(who: string[]) { await Promise.all(Object.keys(FILMS).filter(k => who.includes(k.split('/')[0])).map(async k => { this.films.set(k, await FILMS[k](this.e)); })); }
  get all() { return [...this.films.values()]; }
  has(who: string, move: string) { return this.films.has(`${who}/${move}`); }
  start(who: string, move: string, twin: boolean) { const f = this.films.get(`${who}/${move}`); if (!f) return 0; this.e.brush(.28); this.now = f; this.t = 0; this.who = who; music.endScore(true); this.lines = [...FILM_LINES.get(`${who}/${move}`) ?? []]; f.begin(twin); return f.length; }
  /** false once the film is over */
  tick(dt: number) { const f = this.now; if (!f) return false; this.t += dt; if (this.t >= f.length) { this.stop(false); return false; } music.score(this.who, this.t); while (this.lines.length && this.lines[0].at <= this.t) voice.tell(this.lines.shift()!.clip); f.play(this.t, dt); return true; }
  /** `cut`: before its end */
  stop(cut = true) { if (!this.now) return; music.endScore(cut); if (cut) audio.hush('.film.'); this.e.brush(.4); this.now = null; const u = this.e.post.u; for (const k of ['zoom', 'lines', 'radial', 'imp', 'impRed', 'flash', 'fade'] as const) u[k].value = 0; u.bloom.value = 1; u.foc.value.set(.5, .5); }
  dispose() { if (this.now) { music.endScore(true); audio.hush('.film.'); } this.now = null; this.films.forEach(f => f.dispose()); this.films.clear(); }
}
