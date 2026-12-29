import type { IconDef } from './types';
import { build, common } from './compose';
import { ebike, battery, wheelBolt, horn, headlight, veg, bolt } from './parts';
import { P, R, C, T, at } from './parts';

const acc = P('M-7-1Q-8-9 0-10T7-1Q4-5-7-1Z', 'paper', 'stroke-width="1.6"') + C(0, -10.5, 3, 'paper', 'stroke-width="1.6"');
const g = common({ acc, guard: ebike(), mini: battery() });
export const lolaVolta: Record<string, IconDef> = {
  ...g,
  ...build([
    ['parry', 'parry', horn()], ['bonus', 'bonus', ebike()], ['wheel', 'big', wheelBolt()], ['mecha', 'boost', ebike()],
    ['market', 'cone', veg()], ['beam', 'throw', headlight()], ['trap', 'trap', bolt()], ['charge', 'boost', battery()],
    ['quick', 'jab', ebike()], ['mid', 'swing', ebike()], ['grab', 'grab', ebike()], ['heavy', 'slam', wheelBolt()], ['late', 'late', headlight()],
  ]),
};
void [P, R, C, T, at];
