import { expect, test } from 'vitest';
import { KITS } from '@/battle/rules/rules';
import { DEF, REG, keyOf } from '@/battle/show/vfx/registry';

test('every fighter x move has a registry entry or a category default', () => {
  const missing = Object.values(KITS).flatMap(k => k.moves.filter(m => !REG[keyOf(k.id, m.id)] && !DEF[m.cat]).map(m => keyOf(k.id, m.id)));
  expect(missing, `missing: ${missing.join(', ')}`).toEqual([]);
});
test('authored keys name real moves', () => {
  const bad = Object.keys(REG).filter(k => { const [w, id] = k.split('.'); return !KITS[w]?.moves.some(m => m.id === id); });
  expect(bad, `unknown: ${bad.join(', ')}`).toEqual([]);
});
