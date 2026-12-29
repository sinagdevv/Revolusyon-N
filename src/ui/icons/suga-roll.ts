import type { IconDef } from './types';
import { build, common } from './compose';
import { reels, coin, coinStack, clover, beltbag, slipper, lever, reelOne, phone, cap, seven } from './parts';
import { P, R, C, T, at } from './parts';

const acc = cap();
const g = common({ acc, guard: beltbag(), mini: coin() });
export const sugaRoll: Record<string, IconDef> = {
  ...g,
  ...build([
    ['parry', 'parry', coin()], ['bonus', 'bonus', lever()], ['jackpot', 'big', reels()], ['allin', 'big', coinStack()],
    ['reel', 'throw', reelOne()], ['coins', 'cone', coin()], ['trap', 'trap', coin()], ['boost', 'boost', phone(at(seven(), 0, 0, 0.9, 0))],
    ['quick', 'jab', clover()], ['mid', 'swing', slipper()], ['grab', 'grab', coinStack()], ['heavy', 'slam', lever()], ['late', 'late', reels()],
  ]),
};
void [P, R, C, T, at];
