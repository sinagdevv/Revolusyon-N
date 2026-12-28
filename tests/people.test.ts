import { expect, test } from 'vitest';
import { onRoad, People } from '@/engine/scenes/people';

const DT = 1 / 30, RED = 24;
/** runs the street through whole light cycles, watching every step */
function run(cycles: number) {
  const s = new People(360), waiting: number[] = [], alive: number[] = []; let jump = 0, strayed = 0, burst = 0, maxOut = 0, tight = 0, pairs = 0;
  for (let c = 0; c < cycles; c++) {
    let t = 0, out = 0, prev = s.all.filter(p => p.state === 'wait').length;
    const step = (walk: boolean) => { const was = s.all.map(p => [p.x, p.z, p.state] as const); s.update(DT, walk); s.all.forEach((p, i) => { const [x, z, q] = was[i]; if (q !== 'off' && p.state !== 'off') jump = Math.max(jump, Math.hypot(p.x - x, p.z - z)); if (p.state === 'cross' && q === 'wait') out++; }); t += DT; };
    for (let k = 0; t < RED; k++) { step(false); if (k % 30 === 29) { const w = s.all.filter(p => p.state === 'wait').length; if (c > 0 || t > 3) burst = Math.max(burst, w - prev); prev = w; waiting.push(w); alive.push(s.alive); strayed += s.all.filter(p => p.state === 'wait' && onRoad(p.x, p.z)).length; } }
    t = 0; let first = 0; while (t < 7) { step(true); if (t < .5) first = out; } maxOut = Math.max(maxOut, first / Math.max(1, out)); while (s.onRoad && t < 40) { step(false); if (Math.round(t * 30) % 15 === 0) { const m = s.all.filter(p => p.state === 'cross'); for (let i = 0; i < m.length; i++) for (let j = 0; j < i; j++) { pairs++; if (Math.hypot(m[i].x - m[j].x, m[i].z - m[j].z) < .25) tight++; } } } expect(t, 'the road empties so cars can go').toBeLessThan(30);
  }
  return { waiting, alive, jump, strayed, burst, maxOut, tight: tight / pairs };
}
const r = run(5);
test('the street fills up gradually', () => { expect(r.alive[0]).toBeLessThan(80); expect(Math.max(...r.alive)).toBeGreaterThan(200); expect(r.waiting[RED - 1]).toBeGreaterThan(r.waiting[2] + 10); });
test('the queue grows a few people at a time, never in a burst', () => expect(r.burst).toBeLessThanOrEqual(14));
test('people set off one after another, not all at once', () => expect(r.maxOut).toBeLessThan(.25));
test('nobody teleports, waits on the road, or walks through a crowd', () => { expect(r.jump).toBeLessThan(.12); expect(r.strayed).toBe(0); expect(r.tight).toBeLessThan(.01); });
if (process.env.SHOW) console.log(JSON.stringify({ ...r, waiting: r.waiting.join(' '), alive: r.alive.join(' ') }, null, 1));
