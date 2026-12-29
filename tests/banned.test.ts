import { describe, expect, it } from 'vitest';
import { Fighter } from '@/battle/show/fighter';

/** the real show(), on a bare object: no WebGL needed */
const ghost = (banned: boolean) => { const g = Object.create(Fighter.prototype) as Fighter; Object.assign(g, { root: { visible: false }, jump: false, banned }); return g; };

describe('Fighter.banned', () => {
  it('keeps a banned ghost hidden even when show(true) is called', () => { const g = ghost(true); g.show(true); expect(g.root.visible).toBe(false); });
  it('shows an allowed ghost', () => { const g = ghost(false); g.show(true); expect(g.root.visible).toBe(true); g.show(false); expect(g.root.visible).toBe(false); });
});
