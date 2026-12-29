import { describe, expect, it } from 'vitest';
import { fightLoad, sceneLoad } from '@/ui/menu/loadSource';
import { GAME_INFO } from '@/ui/menu/NavOverlay';

describe('loading source', () => {
  it('maps ready scene count to a 0..1 ratio and names what is next', () => {
    expect(sceneLoad(0)).toEqual({ ratio: 0, label: 'Loading the alley' });
    expect(sceneLoad(2).ratio).toBe(.5);
    expect(sceneLoad(3).label).toBe('Loading the arenas');
    expect(sceneLoad(4)).toEqual({ ratio: 1, label: 'Ready' });
  });
  it('never leaves 0..1, even on bad input', () => {
    expect(sceneLoad(9).ratio).toBe(1);
    expect(sceneLoad(-1).ratio).toBe(0);
  });
  it('the fight build is honestly indeterminate', () => { expect(fightLoad.ratio).toBeNull(); });
});

describe('game descriptions on the mode step', () => {
  it('both games say what they are and who they suit', () => {
    for (const g of ['hintayan', 'suntukan'] as const) { const i = GAME_INFO[g]; expect(i.name.toLowerCase()).toBe(g); expect(i.tag).toBeTruthy(); expect(i.text.length).toBeGreaterThan(20); expect(i.best.length).toBeGreaterThan(10); }
    expect(GAME_INFO.hintayan.tag).not.toBe(GAME_INFO.suntukan.tag);
  });
});
