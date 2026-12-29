import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { KITS } from '@/battle/rules/rules';
import { demoClip } from '@/engine/scenes/gestures';

const clips = (id: string) => { const b = readFileSync(`public/models/fighters/${id}.glb`), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()); return new Set<string>(j.animations.map((a: { name: string }) => a.name)); };
describe('hovering a skill has a clip to show', () => { for (const K of Object.values(KITS)) it(K.name, () => { const have = clips(K.id), bad = K.moves.filter(m => !have.has(demoClip(K.id, m.id) ?? '')).map(m => `${m.id}->${demoClip(K.id, m.id)}`); expect(bad, `unmapped: ${bad}`).toEqual([]); }); });
