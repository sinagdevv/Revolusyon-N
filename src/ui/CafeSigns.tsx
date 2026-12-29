'use client';
import { useEffect, useRef, useState } from 'react';
import type { Cafe } from '@/engine/scenes/cafe';
import { sound } from '@/engine/sound';
import type { Game } from '@/state/match';
import './cafe.css';

const INFO: Record<Game, { tag: string; line: string; points: [string, string] }> = {
  hintayan: { tag: 'Turn-based', line: 'Choose your move in secret. Read your rival, predict their play, and make every turn count.', points: ['Strategy', 'Prediction'] },
  suntukan: { tag: 'Real-time', line: 'Fight live. Dodge, counter and chain combos with sharp reflexes, then dominate the arena.', points: ['Reflexes', 'Combos'] },
};
const GAMES: [id: Game, name: string, says: string][] = [['hintayan', 'Hintayan', 'Take turns. You both pick a move in secret, then clash.'], ['suntukan', 'Suntukan', 'Real time. Punch, block, juggle and combo with the same skills.']];
/** The two neon signs in the shop windows: real buttons laid over them, moved along with the camera. */
export function CafeSigns({ cafe, onPick, busy }: { cafe: Cafe; onPick: (g: Game) => void; busy: (on: boolean) => void }) {
  const btns = useRef<Partial<Record<Game, HTMLButtonElement | null>>>({}), [on, setOn] = useState<Game | null>(null), [gone, setGone] = useState(false), [touch, setTouch] = useState(false), cards = useRef<Partial<Record<Game, HTMLDivElement | null>>>({});
  useEffect(() => { setTouch(!matchMedia('(any-pointer: fine)').matches); }, []);
  // the signs can only take the keyboard once the camera has them in view
  useEffect(() => { let raf = 0, first = true; const loop = () => { raf = requestAnimationFrame(loop); for (const [id] of GAMES) { const b = btns.current[id], q = b && cafe.rect(id, innerWidth, innerHeight); if (!b) continue; b.style.visibility = q ? 'visible' : 'hidden'; if (!q) continue; const w = Math.max(48, q.w + 10), h = Math.max(48, q.h + 10); b.style.transform = `translate(${q.x + q.w / 2 - w / 2}px,${q.y + q.h / 2 - h / 2}px)`; b.style.width = w + 'px'; b.style.height = h + 'px'; const c = cards.current[id]; if (c) { const cw = c.offsetWidth, ch = c.offsetHeight, below = q.y + q.h + 16 + ch < innerHeight - 8; c.style.transform = `translate(${Math.min(Math.max(q.x + q.w / 2 - cw / 2, 12), Math.max(12, innerWidth - cw - 12))}px,${below ? q.y + q.h + 16 : Math.max(8, q.y - ch - 16)}px)`; c.dataset.side = below ? 'below' : 'above'; } } if (first && cafe.rect('hintayan', innerWidth, innerHeight)) { first = false; if (!document.activeElement || document.activeElement === document.body) btns.current.hintayan?.focus({ preventScroll: true }); } }; loop(); return () => cancelAnimationFrame(raf); }, [cafe]);
  const light = (id: Game | null) => { if (cafe.flying) return; if (id && cafe.hover !== id) sound.hover(); cafe.hover = id; setOn(id); };
  const go = (id: Game) => { if (cafe.flying) return; sound.press(); setGone(true); busy(true); cafe.fly(id, () => { busy(false); onPick(id); }); };
  const arrows = (e: React.KeyboardEvent) => { if (!e.key.startsWith('Arrow')) return; e.preventDefault(); const i = GAMES.findIndex(([id]) => btns.current[id] === document.activeElement); btns.current[GAMES[i === 0 ? 1 : 0][0]]?.focus(); }, says = GAMES.find(g => g[0] === on);
  return <><nav aria-label="Game mode" onKeyDown={arrows}>{GAMES.map(([id, name, text]) => <button key={id} ref={b => { btns.current[id] = b; }} className="sign" aria-label={`${name}. ${text}`} onPointerEnter={() => light(id)} onPointerLeave={() => light(null)} onFocus={() => light(id)} onBlur={() => light(null)} onClick={() => go(id)} />)}</nav>
    {GAMES.map(([id]) => { const i = INFO[id]; return <div key={id} ref={c => { cards.current[id] = c; }} className="sign-card" data-game={id} data-on={on === id && !gone || undefined} aria-hidden="true"><div><svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{id === 'hintayan' ? <><circle cx="12" cy="13" r="8" /><path d="M12 8v5l3 2M9 2h6" /></> : <path d="M13 2 4 14h7l-1 8 9-12h-7z" />}</svg><span className="tape">{i.tag}</span><p>{i.line}</p><ul>{i.points.map(x => <li key={x}>{x}</li>)}</ul></div></div>; })}
    {gone && <div className="cafe-go" data-game={on ?? undefined} aria-hidden="true" />}</>;
}
