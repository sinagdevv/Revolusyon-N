import { describe, expect, it } from 'vitest';
import { KITS } from '@/battle/rules/rules';
import { ICON_COUNT, hasIcon, iconFor } from '@/ui/icons/registry';

const all = Object.entries(KITS).flatMap(([f, k]) => k.moves.map(m => [f, m.id] as const));
const VARS = new Set(['ink', 'c1', 'c2', 'paper', 'hot']);

function balanced(s: string) {
  const stack: string[] = [];
  for (const m of s.matchAll(/<(\/?)([a-zA-Z]+)([^>]*?)(\/?)>/g)) {
    const [, close, tag, , self] = m;
    if (self) continue;
    if (close) { if (stack.pop() !== tag) return false; } else stack.push(tag);
  }
  return stack.length === 0;
}

describe('skill icons', () => {
  it('every kit move has an explicit icon', () => {
    const missing = all.filter(([f, s]) => !hasIcon(f, s));
    expect(missing).toEqual([]);
    expect(ICON_COUNT).toBeGreaterThanOrEqual(all.length);
  });
  it('unknown ids fall back without throwing', () => {
    expect(iconFor('nobody', 'nothing').body.length).toBeGreaterThan(10);
    expect(iconFor('tomas-tagay', 'nothing').body.length).toBeGreaterThan(10);
  });
  it('bodies are clean, small, well-formed SVG', () => {
    let total = 0;
    for (const [f, s] of all) {
      const b = iconFor(f, s).body, id = `${f}/${s}`;
      expect(balanced(b), id).toBe(true);
      expect(b, id).not.toMatch(/<script|onload|onerror|href=|url\(\s*['"]?http|https?:\/\//i);
      for (const tag of b.match(/<[a-z][^>]*>/g) ?? []) {
        const names = [...tag.matchAll(/\s([a-z-]+)=/g)].map(x => x[1]);
        expect(new Set(names).size, `${id} duplicate attribute in ${tag.slice(0, 60)}`).toBe(names.length);
      }
      for (const v of b.matchAll(/var\(--([a-z0-9]+)\)/g)) expect(VARS.has(v[1]), `${id} var ${v[1]}`).toBe(true);
      expect(b, id).not.toMatch(/#[0-9a-f]{3,6}\b|rgb\(|hsl\(/i);
      expect(b.length, id).toBeLessThanOrEqual(6 * 1024);
      total += b.length;
    }
    expect(total).toBeLessThanOrEqual(700 * 1024);
  });
});
