import type { IconDef } from './types';
import { build, common } from './compose';
import { phone, kitten, pixels, loading, shield } from './parts';
import { P, R, C, T, at } from './parts';

const acc = P('M-7-1Q-8-10 0-10T7-1V7Q4 3 4-1H-4Q-4 3-7 7Z', 'ink', 'stroke-width="1.6"') + R(-6.2, -2, 5, 3.4, 'c1', 1, 'stroke-width="1.1"') + R(1.2, -2, 5, 3.4, 'c1', 1, 'stroke-width="1.1"');
const g = common({ acc, guard: shield(), mini: phone() });
export const promptita: Record<string, IconDef> = {
  ...g,
  ...build([
    ['parry', 'parry', shield()], ['bonus', 'bonus', pixels()], ['twin', 'boost', pixels()], ['master', 'big', kitten()],
    ['cat', 'throw', kitten()], ['wall', 'trap', shield()], ['copy', 'boost', pixels()], ['undo', 'boost', loading()],
    ['quick', 'jab', phone()], ['mid', 'swing', phone()], ['grab', 'grab', phone()], ['heavy', 'slam', pixels()], ['late', 'late', loading()],
  ]),
};
void [P, R, C, T, at];
