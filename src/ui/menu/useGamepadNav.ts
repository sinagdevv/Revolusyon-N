import { useEffect } from 'react';

const FOCUSABLE = 'button:not(:disabled),[href],input:not(:disabled),[tabindex]:not([tabindex="-1"])';
const key = (el: EventTarget, k: string) => el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));

/** Menu navigation from a gamepad: D-pad or left stick sends arrow keys to the focused control, A clicks it, B sends Escape.
 *  If nothing is focused the first control is. Pass `on=false` during a fight so it never competes with the game's own pad code.
 *  Elements that handle arrows themselves (rings, sliders) get them; otherwise focus moves to the next control in reading order. */
export function useGamepadNav(on: boolean) {
  useEffect(() => {
    if (!on || typeof navigator === 'undefined' || !navigator.getGamepads) return;
    let raf = 0, held = '', since = 0; const was: Record<string, boolean> = {};
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick); const pad = [...navigator.getGamepads()].find(Boolean); if (!pad) return;
      const ax = pad.axes[0] ?? 0, ay = pad.axes[1] ?? 0, b = (i: number) => !!pad.buttons[i]?.pressed;
      const dir = b(14) || ax < -.6 ? 'ArrowLeft' : b(15) || ax > .6 ? 'ArrowRight' : b(12) || ay < -.6 ? 'ArrowUp' : b(13) || ay > .6 ? 'ArrowDown' : '';
      const el = (document.activeElement && document.activeElement !== document.body ? document.activeElement : null) as HTMLElement | null;
      if (dir && (dir !== held || t - since > (held === dir ? 180 : 0))) {
        const first = held !== dir; if (first || t - since > 180) {
          held = dir; since = t + (first ? 220 : 0);
          if (!el) document.querySelector<HTMLElement>(FOCUSABLE)?.focus();
          else if (el.matches('input[type=range]') && (dir === 'ArrowLeft' || dir === 'ArrowRight')) { const r = el as HTMLInputElement; if (dir === 'ArrowLeft') r.stepDown(); else r.stepUp(); r.dispatchEvent(new Event('input', { bubbles: true })); }
          else if (key(el, dir)) { // not handled: step focus through the page
            const all = [...document.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(x => x.offsetParent !== null), i = all.indexOf(el), d = dir === 'ArrowLeft' || dir === 'ArrowUp' ? -1 : 1;
            all[(i + d + all.length) % all.length]?.focus();
          }
        }
      } else if (!dir) held = '';
      const edge = (name: string, down: boolean, fn: () => void) => { if (down && !was[name]) fn(); was[name] = down; };
      edge('a', b(0), () => el?.click()); edge('b', b(1), () => key(document.activeElement ?? window, 'Escape'));
    };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [on]);
}
