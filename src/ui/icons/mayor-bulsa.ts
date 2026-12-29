import type { IconDef } from './types';
import { build, common } from './compose';
import { stamp, envelope, briefcase, tape, bills, scissors, ring } from './parts';
import { P, R, C, T, at } from './parts';

const acc = P('M-4.5 2.5Q0 0 4.5 2.5Q0 5-4.5 2.5Z', 'ink', 'stroke-width="1.2"') + P('M-6-2Q0-4 6-2', 'c2', 'fill="none" stroke-width="2"');
const g = common({ acc, guard: briefcase(), mini: stamp() });
export const mayorBulsa: Record<string, IconDef> = {
  ...g,
  ...build([
    ['parry', 'parry', stamp()], ['bonus', 'bonus', briefcase()], ['law', 'boost', stamp()], ['approved', 'big', stamp()],
    ['tape', 'throw', tape()], ['ribbon', 'cone', scissors()], ['bodyguard', 'boost', briefcase()], ['bribe', 'throw', envelope()],
    ['quick', 'jab', ring()], ['mid', 'swing', briefcase()], ['grab', 'grab', bills()], ['heavy', 'slam', stamp()], ['late', 'late', stamp()],
  ]),
};
void [P, R, C, T, at];
