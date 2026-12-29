import { toBits } from '@/input/mapper';
import { pads, padActions } from '@/input/pad';
import { ACTIONS, labelFor, useBindings, type Action } from '@/state/bindings';
import { KEY } from './sim';

/** the bits in the order the caps are listed: left, right, up, down, light, heavy, special, super */
export const ORDER = [KEY.left, KEY.right, KEY.up, KEY.down, KEY.light, KEY.heavy, KEY.special, KEY.super];
const CAP_ACTIONS: Action[] = ['left', 'right', 'up', 'down', 'light', 'heavy', 'special', 'super'];
/** the caps of one player's keys, in the order of ORDER, then Block and Grab, as set in the bindings */
export const capsOf = (player: 0 | 1): string[] => ([...CAP_ACTIONS, 'block', 'grab'] as Action[]).map(a => labelFor(useBindings.getState().bindings[player][a][0] ?? ''));
/** `CAPS[player]` read fresh each time, so the on-screen hints follow a remap */
export const CAPS = { get 0() { return capsOf(0); }, get 1() { return capsOf(1); } } as unknown as [string[], string[]];

/** Which keys and pads are down. A tap shorter than one frame still counts; auto-repeat is ignored and lost focus lets everything go. */
export class Keys {
  private down = new Set<string>(); private tapped = new Set<string>(); private pad: [Set<Action>, Set<Action>] = [new Set(), new Set()]; on = false;
  /** called when a pad's Start goes down */ onPause: (() => void) | null = null;
  /** `alone`: with a bot on the other side, player 1 may use either half of the keyboard and any pad */
  constructor(private alone: boolean) { addEventListener('keydown', this.press); addEventListener('keyup', this.lift); addEventListener('blur', this.clear); document.addEventListener('visibilitychange', this.hide); }
  private bound = (code: string) => { const b = useBindings.getState().bindings; return ([0, 1] as const).some(p => ACTIONS.some(a => a !== 'pause' && b[p][a].includes(code))); };
  private press = (e: KeyboardEvent) => { if (!this.on || !this.bound(e.code) || e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); if (e.repeat) return; this.down.add(e.code); this.tapped.add(e.code); };
  private lift = (e: KeyboardEvent) => { this.down.delete(e.code); };
  private hide = () => { if (document.hidden) this.clear(); };
  clear = () => { this.down.clear(); this.tapped.clear(); this.pad = [new Set(), new Set()]; };
  /** what both sides hold for the next frame; `face` is which way each looks, so Block follows when they swap sides */
  read(face: [number, number] = [1, -1]): [number, number] {
    const b = useBindings.getState().bindings, held = [new Set<Action>(), new Set<Action>()], tap = [new Set<Action>(), new Set<Action>()], now: [Set<Action>, Set<Action>] = [new Set(), new Set()];
    for (const p of [0, 1] as const) { const to = this.alone ? 0 : p; for (const a of ACTIONS) for (const c of b[p][a]) { if (this.down.has(c)) held[to].add(a); if (this.tapped.has(c)) tap[to].add(a); } }
    pads().slice(0, 2).forEach((g, n) => { for (const a of padActions(g)) now[this.alone ? 0 : n].add(a); });
    for (const n of [0, 1]) for (const a of now[n]) { held[n].add(a); if (!this.pad[n].has(a)) { tap[n].add(a); if (a === 'pause' && this.on) this.onPause?.(); } }
    this.pad = now; this.tapped.clear();
    return [toBits(held[0], tap[0], face[0]), toBits(held[1], tap[1], face[1])];
  }
  dispose() { removeEventListener('keydown', this.press); removeEventListener('keyup', this.lift); removeEventListener('blur', this.clear); document.removeEventListener('visibilitychange', this.hide); }
}
