/** index of the tile `d` steps away, wrapping */
export const wrap = (i: number, d: number, n: number) => ((i + d) % n + n) % n;
/** gamepad d-pad / stick / bumper presses become -1 / +1 / 'ok' / 'back' / 'random', once per press (with repeat on a held stick) */
export function padStep(p: Gamepad, held: Record<string, number>, now: number): (-1 | 1 | 'ok' | 'back' | 'random')[] {
  const out: (-1 | 1 | 'ok' | 'back' | 'random')[] = [], b = (i: number) => !!p.buttons[i]?.pressed, ax = p.axes[0] ?? 0;
  const edge = (k: string, on: boolean, v: -1 | 1 | 'ok' | 'back' | 'random', repeat = 0) => { if (!on) { delete held[k]; return; } if (held[k] === undefined || (repeat && now - held[k] > repeat)) { held[k] = now; out.push(v); } };
  edge('l', b(14) || b(4) || ax < -.6, -1, b(14) || ax < -.6 ? 260 : 0); edge('r', b(15) || b(5) || ax > .6, 1, b(15) || ax > .6 ? 260 : 0); edge('a', b(0), 'ok'); edge('b', b(1), 'back'); edge('y', b(3), 'random'); return out;
}
