import type { IconDef } from './types';
import { build, common } from './compose';
import { fan, bubble, washboard, soap, ear, rolledTowel } from './parts';
import { P, R, C, T, at } from './parts';

const acc = P('M-7-1Q-8-10 0-10T7-1Q3-4-7-1Z', 'ink', 'stroke-width="1.6"') + C(-5.5, -7, 2.2, 'hot', 'stroke-width="1.2"') + C(5.5, -7, 2.2, 'hot', 'stroke-width="1.2"');
const g = common({ acc, guard: washboard(), mini: fan() });
export const marites: Record<string, IconDef> = {
  ...g,
  ...build([
    ['parry', 'parry', fan()], ['bonus', 'bonus', rolledTowel()], ['town', 'big', bubble()], ['laundry', 'big', washboard()],
    ['rumor', 'throw', bubble()], ['gust', 'cone', fan()], ['trap', 'trap', soap()], ['boost', 'boost', ear()],
    ['quick', 'jab', fan()], ['mid', 'swing', rolledTowel()], ['grab', 'grab', ear()], ['heavy', 'slam', washboard()], ['late', 'late', bubble()],
  ]),
};
void [P, R, C, T, at];
