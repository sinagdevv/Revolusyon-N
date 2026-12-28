import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { KITS } from '@/battle/rules/rules';
import { LOOKS } from '@/battle/show/looks';
import { POSE } from '@/battle/show/poses';
import { drawn } from '@/ui/pixels';

/** the clip names inside a GLB: its first chunk is plain JSON */
const clips = (id: string) => { const b = readFileSync(`public/models/fighters/${id}.glb`), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()); return new Set<string>(j.animations.map((a: { name: string }) => a.name)); };
describe('how each fighter performs', () => { for (const K of Object.values(KITS)) it(`${K.name} only uses moves and clips that exist`, () => { const L = LOOKS[K.id], ids = new Set(K.moves.map(m => m.id)), have = clips(K.id); expect(L).toBeTruthy(); for (const [id, [clip, hit]] of Object.entries(L.clips)) { expect(ids, id).toContain(id); expect(have, clip).toContain(clip); expect(hit).toBeGreaterThan(0); expect(hit).toBeLessThan(1); } for (const id of Object.keys(L.parts)) expect(ids, id).toContain(id); for (const c of ['Idle', L.win, L.intro[0], L.pose[0], ...Object.values(L.ride ?? {}).map(q => q[0]), ...Object.values(L.mecha?.poses ?? {}).map(q => q[0]), ...Object.values(L.mecha?.clips ?? {}).map(q => q[0])]) expect(have, c).toContain(c); if (L.ride) for (const p of Object.keys(POSE)) { expect(L.ride, p).toHaveProperty(p); } for (const m of K.moves) if (m.id !== 'hold') expect(drawn(m.id), `icon for ${m.id}`).toBe(true); }); });
