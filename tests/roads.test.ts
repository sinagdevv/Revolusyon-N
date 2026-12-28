import { expect, test } from 'vitest';
import { Flow, Lights, overlap } from '@/engine/scenes/roads';
import { People } from '@/engine/scenes/people';

/** two and a half minutes of the real street: lights, cars and people together */
function run(seed: number) {
  const f = new Flow(undefined, seed), l = new Lights(), p = new People(120, seed + 70), hits = new Map<string, string>(), trips = new Set<number>(); let jump = 0, cycles = 0, wait = 0, last = 0, onWalk = 0;
  for (let t = 0; t < 150; t += 1 / 30) {
    const was = f.cars.map(c => [c.x, c.z, c.off] as const), go = l.step(1 / 30, () => f.busy(), p.onRoad); if (l.phase !== last) { last = l.phase; if (!last) cycles++; } wait = Math.max(wait, l.t);
    f.update(1 / 30, go); p.update(1 / 30, l.mayStart);
    f.cars.forEach((a, i) => { if (a.off) { if (!was[i][2]) trips.add(i); return; } if (!was[i][2]) jump = Math.max(jump, Math.hypot(a.x - was[i][0], a.z - was[i][1])); if (l.phase === 2 && Math.abs(a.x) < 20 && a.z > -8) onWalk++; for (let j = 0; j < i; j++) { const b = f.cars[j]; if (!b.off && (a.x - b.x) ** 2 + (a.z - b.z) ** 2 < 130 && overlap(a, b)) hits.set(`${a.id}-${b.id}`, `${b.kind}/${a.kind} at ${a.x.toFixed(0)},${a.z.toFixed(0)} t=${t.toFixed(0)}`); } });
  }
  return { hits: [...hits.values()], jump, cycles, wait, trips: trips.size, total: f.cars.length, onWalk };
}
test.each([5, 11, 23])('vehicles never touch, and traffic keeps moving (seed %i)', seed => {
  const r = run(seed); if (process.env.SHOW) console.log(JSON.stringify(r));
  expect(r.hits).toEqual([]); expect(r.jump).toBeLessThan(.4); expect(r.cycles).toBeGreaterThanOrEqual(2); expect(r.wait).toBeLessThan(45); expect(r.trips).toBeGreaterThan(r.total * .6); expect(r.onWalk).toBe(0);
}, 30_000);
test('driving costs little per frame', () => { const f = new Flow(), t = performance.now(); for (let i = 0; i < 600; i++) f.update(1 / 60, i % 300 < 150 ? 0 : 1); const ms = (performance.now() - t) / 600; if (process.env.SHOW) console.log('ms per step', ms.toFixed(3)); expect(ms).toBeLessThan(1.5); });
