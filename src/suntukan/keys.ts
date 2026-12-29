import { KEY } from './sim';

/** both players on one keyboard. The numpad does the same as K L I O */
const ONE: Record<string, number> = { KeyA: KEY.left, KeyD: KEY.right, KeyW: KEY.up, KeyS: KEY.down, KeyF: KEY.light, KeyG: KEY.heavy, KeyR: KEY.special, KeyT: KEY.super };
const TWO: Record<string, number> = { ArrowLeft: KEY.left, ArrowRight: KEY.right, ArrowUp: KEY.up, ArrowDown: KEY.down, KeyK: KEY.light, KeyL: KEY.heavy, KeyI: KEY.special, KeyO: KEY.super, Numpad1: KEY.light, Numpad2: KEY.heavy, Numpad4: KEY.special, Numpad5: KEY.super };
/** the bits in the order the caps are listed: left, right, up, down, light, heavy, special, super */
export const ORDER = [KEY.left, KEY.right, KEY.up, KEY.down, KEY.light, KEY.heavy, KEY.special, KEY.super];
export const CAPS: [string[], string[]] = [['A', 'D', 'W', 'S', 'F', 'G', 'R', 'T'], ['←', '→', '↑', '↓', 'K', 'L', 'I', 'O']];

/** Which keys are down. A tap shorter than one frame still counts. */
export class Keys {
  private down = new Set<string>(); private tapped = new Set<string>(); on = false;
  /** `alone`: with a bot on the other side, player 1 may use either half of the keyboard */
  constructor(private alone: boolean) { addEventListener('keydown', this.press); addEventListener('keyup', this.lift); addEventListener('blur', this.clear); }
  private press = (e: KeyboardEvent) => { if (!this.on || !(e.code in ONE || e.code in TWO) || e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); if (e.repeat) return; this.down.add(e.code); this.tapped.add(e.code); };
  private lift = (e: KeyboardEvent) => { this.down.delete(e.code); };
  clear = () => { this.down.clear(); this.tapped.clear(); };
  /** what both sides hold for the next frame */
  read(): [number, number] { const out: [number, number] = [0, 0]; for (const c of [...this.down, ...this.tapped]) { out[0] |= ONE[c] ?? 0; out[this.alone ? 0 : 1] |= TWO[c] ?? 0; } this.tapped.clear(); return out; }
  dispose() { removeEventListener('keydown', this.press); removeEventListener('keyup', this.lift); removeEventListener('blur', this.clear); }
}
