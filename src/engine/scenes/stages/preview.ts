import type { PreviewKey, V3 } from './types';

export interface Shot { eye: [number, number, number]; aim: [number, number, number]; fov: number }
const same = (a: V3, b: V3) => a.every((v, i) => Math.abs(v - b[i]) < 1e-6);
/** null when the keys make a valid seamless loop, otherwise what is wrong */
export function checkKeys(k: readonly PreviewKey[]): string | null {
  if (k.length < 4) return 'need at least 4 keys (3 distinct + the repeated first)';
  if (k[0].t !== 0) return 'first key must be t = 0';
  for (let i = 0; i < k.length; i++) { const x = k[i]; if (![x.t, x.fov, ...x.eye, ...x.aim].every(Number.isFinite)) return `key ${i} has a non-finite number`; if (i && x.t <= k[i - 1].t) return `key ${i} is not after key ${i - 1}`; }
  const f = k[0], l = k[k.length - 1]; if (!same(f.eye, l.eye) || !same(f.aim, l.aim) || f.fov !== l.fov) return 'last key must repeat the first';
  const d = l.t; return d < 8 || d > 12 ? `loop is ${d}s, want 8 to 12` : null;
}
/** Cubic Hermite through the keys with time-aware tangents taken across the loop seam, so position AND velocity match at the wrap. */
export function sample(keys: readonly PreviewKey[], time: number, out: Shot = { eye: [0, 0, 0], aim: [0, 0, 0], fov: 0 }): Shot {
  const n = keys.length - 1, D = keys[n].t, t = ((time % D) + D) % D; let i = 0; while (i < n - 1 && keys[i + 1].t <= t) i++;
  const at = (j: number) => ((j % n) + n) % n, p0 = keys[at(i - 1)], a = keys[i], b = keys[i + 1], p3 = keys[at(i + 2)];
  const h = b.t - a.t, u = (t - a.t) / h, u2 = u * u, u3 = u2 * u, h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
  // neighbour times, unwrapped across the seam
  const tPrev = i === 0 ? a.t - (D - keys[n - 1].t) : p0.t, tNext = i + 1 >= n ? b.t + (keys[1].t - 0) : p3.t;
  const m = (pa: number, pb: number, ta: number, tb: number) => (pb - pa) / (tb - ta);
  const go = (get: (k: PreviewKey) => number) => { const v0 = get(a), v1 = get(b), m0 = m(get(p0), v1, tPrev, b.t), m1 = m(v0, get(p3), a.t, tNext); return h00 * v0 + h10 * h * m0 + h01 * v1 + h11 * h * m1; };
  for (let c = 0; c < 3; c++) { out.eye[c] = go(k => k.eye[c]); out.aim[c] = go(k => k.aim[c]); } out.fov = go(k => k.fov); return out;
}
