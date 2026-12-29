'use client';
import { useEffect, useState } from 'react';
import './menu.css';

/** Key hints that only appear once the player has used the keyboard or a gamepad, and fade away after a few idle seconds.
 *  A mouse or touch never sees them; moving the pointer hides them again. */
export function KeyHint({ hints, idle = 4200 }: { hints: [string, string][]; idle?: number }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let t = 0, pad = false; const show = () => { setOn(true); clearTimeout(t); t = window.setTimeout(() => setOn(false), idle); }, hide = () => { clearTimeout(t); setOn(false); };
    const key = (e: KeyboardEvent) => { if (/^(Arrow|Tab|Enter| |Escape)/.test(e.key)) show(); }, poll = window.setInterval(() => { if (!navigator.getGamepads) return; const g = [...navigator.getGamepads()].find(Boolean); if (!g) return; const live = g.buttons.some(b => b.pressed) || Math.abs(g.axes[0] ?? 0) > .6 || Math.abs(g.axes[1] ?? 0) > .6; if (live) { pad = true; show(); } else if (pad) pad = false; }, 250);
    addEventListener('keydown', key); addEventListener('pointerdown', hide);
    return () => { clearTimeout(t); clearInterval(poll); removeEventListener('keydown', key); removeEventListener('pointerdown', hide); };
  }, [idle]);
  return <p className="key-hint" data-on={on || undefined} aria-hidden="true">{hints.map(([k, v]) => <span key={v}><kbd>{k}</kbd> {v}</span>)}</p>;
}
