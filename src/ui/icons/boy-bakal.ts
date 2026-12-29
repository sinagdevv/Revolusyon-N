import type { IconDef } from './types';
import { build, common } from './compose';
import { pipe, hardhat, sparks, can, crack, rebar, smoke } from './parts';
import { P, R, C, T, at } from './parts';

const acc = P('M-7.5-1Q-7.5-10 0-10T7.5-1Z', 'c1', 'stroke-width="2"') + R(-9.5, -2, 19, 3, 'c2', 1, 'stroke-width="1.8"');
const g = common({ acc, guard: pipe(), mini: hardhat() });
export const boyBakal: Record<string, IconDef> = {
  ...g,
  ...build([
    ['parry', 'parry', hardhat()], ['bonus', 'bonus', pipe()], ['overtime', 'boost', can()], ['demo', 'big', rebar()],
    ['pipe', 'throw', pipe()], ['splash', 'cone', can()], ['smoke', 'boost', smoke()], ['ground', 'cone', crack()],
    ['quick', 'jab', pipe()], ['mid', 'swing', pipe()], ['grab', 'grab', rebar()], ['heavy', 'slam', pipe()], ['late', 'late', pipe()],
  ]),
};
void [P, R, C, T, at];
