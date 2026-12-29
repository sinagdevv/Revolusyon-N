import type { IconDef } from './types';
import { build, common } from './compose';
import { bundt, card, cart, dome, bag, boxes, slice, cakeWhole } from './parts';
import { P, R, C, T, at } from './parts';

const acc = P('M-7-1Q-8-10 0-10T7-1Q3-4-7-1Z', 'ink', 'stroke-width="1.6"') + C(0, -10.5, 3.2, 'ink', 'stroke-width="1.6"');
const g = common({ acc, guard: dome(), mini: bag() });
export const hoardencia: Record<string, IconDef> = {
  ...g,
  ...build([
    ['parry', 'parry', card()], ['bonus', 'bonus', bag()], ['panic', 'big', cart()], ['avalanche', 'big', boxes()],
    ['cake', 'throw', bundt()], ['choco', 'cone', cakeWhole()], ['cart', 'cone', cart()], ['taste', 'boost', slice()],
    ['quick', 'jab', bag()], ['mid', 'swing', bag()], ['grab', 'grab', bag()], ['heavy', 'slam', cakeWhole()], ['late', 'late', card()],
  ]),
};
void [P, R, C, T, at];
