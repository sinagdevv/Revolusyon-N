import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { KITS } from '@/battle/rules/rules';
import { LOOKS } from '@/battle/show/looks';
import { selectClip } from '@/engine/scenes/barangay';

const clips = (id: string) => { const b = readFileSync(`public/models/fighters/${id}.glb`), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()); return new Set<string>(j.animations.map((a: { name: string }) => a.name)); };
describe('hovering a skill in character select previews the move the fight plays', () => {
  for (const K of Object.values(KITS)) it(K.name, () => {
    const have = clips(K.id), bad = K.moves.filter(m => !have.has(selectClip(K.id, m.id) ?? '')).map(m => m.id);
    expect(bad, `no clip for ${bad}`).toEqual([]);
    for (const m of K.moves) { const own = LOOKS[K.id]?.clips[m.id]?.[0]; if (own) expect(selectClip(K.id, m.id)).toBe(own); }
  });
  it('Suga-Roll Heavy shows Lever Pull, as in the fight', () => expect(selectClip('suga-roll', 'heavy')).toBe('LeverPull'));
});
