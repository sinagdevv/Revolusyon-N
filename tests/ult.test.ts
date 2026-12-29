import { existsSync, readdirSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { Engine } from '@/engine/engine';
import { fresh, kit, legal, resolve } from '@/battle/rules/rules';
import type { Fighter } from '@/battle/show/fighter';
import type { Fx } from '@/battle/show/fx';
import { LOOKS } from '@/battle/show/looks';
import { showKit } from '@/battle/show/show';
import { hasFilm } from '@/battle/ult/film';
import { CAST } from '@/battle/rules/cast';
import { FILM_LINES } from '@/voice/lines';
import { voice } from '@/voice';
import type { VoiceManifest } from '@/voice/types';
import type { MusicManifest } from '@/audio/logic';

vi.mock('@/engine/sound', () => ({ sound: new Proxy({}, { get: () => () => {} }) }));
type At = { x: number; y: number };
const actor = (who: string) => ({ who, look: LOOKS[who], tones: LOOKS[who].tones, x: 0, y: 0, z: 0, face: 1, spin: 0, whirl: 0, white: 0, flash: 0, idle: 0, jit: 0, squash: 0, mecha: false, model: { uid: who }, place(this: At, x: number, y: number) { this.x = x; this.y = y; }, set() {}, snap() {}, own: () => true, free() {}, lasts: () => 1, clip(id: string) { return LOOKS[who].clips[id]; }, update() {}, show() {}, mid(this: At, v: THREE.Vector3) { return v.set(this.x, this.y + 1, 0); }, tip(this: At, _: string, v = new THREE.Vector3()) { return v.set(this.x, this.y + 1, 0); } }) as unknown as Fighter;
const effects = (still: boolean) => ({ still, shake: 0, fov: 0, roll: 0, slashes: {}, wedges: {}, rings: {}, things: { get: () => new THREE.Group() }, put() {}, burst() {}, shard() {}, after() {}, crack() {}, trail() {}, reel: () => new THREE.Group(), bubble: () => new THREE.Sprite(new THREE.SpriteMaterial()), add() {} }) as unknown as Fx;
const engine = { cam: new THREE.PerspectiveCamera(), settings: {}, post: { u: { foc: { value: new THREE.Vector2() }, ldir: { value: new THREE.Vector2() }, radial: { value: 0 } } } } as unknown as Engine;

/** plays one turn and says which films it asked for */
function turn(mine: string, theirs: string, { ghost = false, still = false, side = 0 } = {}) {
  const who = side ? ['marites', 'suga-roll'] : ['suga-roll', 'marites'], S = fresh(who[0], who[1], 5); S.f.forEach(f => { f.meter = 300; });
  const p = [{ id: mine }, { id: theirs }], T = resolve(S, side ? [p[1], p[0]] : [p[0], p[1]]), asked: string[] = [], Show = showKit(engine, effects(still));
  const show = new Show([actor(who[0]), actor(who[1])], ghost, { film: (i: number, id: string) => hasFilm(who[i], id), roll: (i: number, id: string) => { asked.push(`${i} ${id}`); } }); show.play(T); for (let k = 0; k < 900 && !show.done; k++) show.tick(.05);
  return { asked, done: show.done, beats: T.beats.map(b => b.k) };
}
describe("a super's film", () => {
  it('plays once when the super is used, and the turn goes on after it', () => { expect(turn('jackpot', 'wait')).toMatchObject({ asked: ['0 jackpot'], done: true }); });
  it('plays for the fighter on the right too', () => { expect(turn('jackpot', 'wait', { side: 1 })).toMatchObject({ asked: ['1 jackpot'], done: true }); });
  it('never plays twice, however the super is answered', () => { const S = fresh('suga-roll', 'marites', 5); S.f.forEach(f => { f.meter = 300; }); const kinds = new Set<string>(); for (const { id } of legal(S, 1)) { const r = turn('jackpot', id); expect(r.done, id).toBe(true); expect(r.asked.length, `${id}: ${r.beats}`).toBeLessThanOrEqual(1); if (r.asked.length) r.beats.forEach(k => kinds.add(k)); } expect(kinds.size).toBeGreaterThan(1); });
  it('is never part of the preview, nor shown to someone who asked for less motion', () => { expect(turn('jackpot', 'wait', { ghost: true })).toMatchObject({ asked: [], done: true }); expect(turn('jackpot', 'wait', { still: true })).toMatchObject({ asked: [], done: true }); });
  it('leaves other moves alone', () => { expect(turn('wait', 'wait').asked).toEqual([]); expect(hasFilm('marites', 'jackpot')).toBe(false); });
  it('every fighter has one, with lines of its own that wait their turn', () => {
    for (const { id } of CAST) { const mv = kit(id).moves.filter(m => hasFilm(id, m.id)); expect(mv.length, id).toBe(1); const l = FILM_LINES.get(`${id}/${mv[0].id}`)!; expect(l.length, id).toBeGreaterThanOrEqual(3); l.forEach((x, i) => { expect(x.clip).toMatchObject({ who: id, slot: 'film', key: mv[0].id }); expect(x.clip.en, x.clip.id).toBeTruthy(); if (i) expect(x.at, x.clip.id).toBeGreaterThanOrEqual(l[i - 1].at + l[i - 1].clip.dur); }); }
    for (const k of FILM_LINES.keys()) { const [who, move] = k.split('/'); expect(hasFilm(who, move), k).toBe(true); }
  });
  it('has a recording for every line, each over before the next one starts', () => {
    const takes = (JSON.parse(readFileSync('public/audio/voices/voices.manifest.json', 'utf8')) as VoiceManifest).clips;
    for (const l of FILM_LINES.values()) l.forEach(({ at, clip }, i) => { const t = takes[clip.id]; expect(t, clip.id).toMatchObject({ file: clip.file }); expect(existsSync(`public/audio/${t.file}`), t.file).toBe(true); expect(t.license, clip.id).toBeTruthy(); if (l[i + 1]) expect(at + t.dur, clip.id).toBeLessThanOrEqual(l[i + 1].at); });
  });
  it('has music written to its length', () => {
    const scores = (JSON.parse(readFileSync('public/audio/music/music.manifest.json', 'utf8')) as MusicManifest).scores!, films = readdirSync('src/battle/ult').map(f => readFileSync(`src/battle/ult/${f}`, 'utf8')); expect(Object.keys(scores).sort()).toEqual(CAST.map(c => c.id).sort());
    for (const [who, d] of Object.entries(scores)) { const f = films.find(x => x.includes(`Shoot.cast('${who}')`)); expect(Number(f?.match(/\bend: ([\d.]+)/)?.[1]), who).toBeCloseTo(d.film, 2); expect(d.duration, who).toBeGreaterThan(d.film + 1); expect(existsSync(`public/audio/${d.file}`), who).toBe(true); }
  });
  it('speaks for itself: the usual line of the super stays out of it', () => {
    const m = kit('marites').moves.find(x => x.id === 'town')!, e = (kind: string, beat: number) => ({ id: 1, at: 0, kind, tag: 'x', a: 0, b: 1, fighters: ['marites', 'suga-roll'], power: 1, combo: 0, dmg: 0, x: 0, y: 0, z: 0, turn: 91, beat, move: m }) as never;
    vi.stubGlobal('window', globalThis); voice.dry = true; const n = voice.log.length; voice.onEvent(e('superStart', 1), true); voice.onEvent(e('release', 1)); expect(voice.log.length).toBe(n); voice.onEvent(e('superStart', 2)); expect(voice.log.length).toBe(n + 1); voice.stopAll(); voice.dry = false; vi.unstubAllGlobals();
  });
});
