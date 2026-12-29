'use client';
import { useEffect, useRef, useState } from 'react';
import type { Cafe } from '@/engine/scenes/cafe';
import { sound } from '@/engine/sound';
import type { Game } from '@/state/match';
import './cafe.css';

const INFO: Record<Game, [string, string]> = { hintayan: ['TURN-BASED STRATEGY', 'Choose your move in secret. Predict your opponent. Make every turn count.'], suntukan: ['REAL-TIME FIGHTING', 'Fight in real time. Chain attacks, counter your opponent, and dominate the arena.'] };
const GAMES: [id: Game, name: string, says: string][] = [['hintayan', 'Hintayan', 'Take turns. You both pick a move in secret, then clash.'], ['suntukan', 'Suntukan', 'Real time. Punch, block, juggle and combo with the same skills.']];
/** The two neon signs in the shop windows: real buttons laid over them, moved along with the camera. */
export function CafeSigns({ cafe, onPick, busy }: { cafe: Cafe; onPick: (g: Game) => void; busy: (on: boolean) => void }) {
  const btns = useRef<Partial<Record<Game, HTMLButtonElement | null>>>({}), [on, setOn] = useState<Game | null>(null), [gone, setGone] = useState(false), [touch, setTouch] = useState(false);
  useEffect(() => { setTouch(!matchMedia('(any-pointer: fine)').matches); }, []);
  // the signs can only take the keyboard once the camera has them in view
  useEffect(() => { let raf = 0, first = true; const loop = () => { raf = requestAnimationFrame(loop); for (const [id] of GAMES) { const b = btns.current[id], q = b && cafe.rect(id, innerWidth, innerHeight); if (!b) continue; b.style.visibility = q ? 'visible' : 'hidden'; if (!q) continue; const w = Math.max(48, q.w + 10), h = Math.max(48, q.h + 10); b.style.transform = `translate(${q.x + q.w / 2 - w / 2}px,${q.y + q.h / 2 - h / 2}px)`; b.style.width = w + 'px'; b.style.height = h + 'px'; } if (first && cafe.rect('hintayan', innerWidth, innerHeight)) { first = false; if (!document.activeElement || document.activeElement === document.body) btns.current.hintayan?.focus({ preventScroll: true }); } }; loop(); return () => cancelAnimationFrame(raf); }, [cafe]);
  const light = (id: Game | null) => { if (cafe.flying) return; if (id && cafe.hover !== id) sound.hover(); cafe.hover = id; setOn(id); };
  const go = (id: Game) => { if (cafe.flying) return; sound.press(); sound.whip(); setGone(true); busy(true); cafe.fly(id, () => { busy(false); onPick(id); }); };
  const arrows = (e: React.KeyboardEvent) => { if (!e.key.startsWith('Arrow')) return; e.preventDefault(); const i = GAMES.findIndex(([id]) => btns.current[id] === document.activeElement); btns.current[GAMES[i === 0 ? 1 : 0][0]]?.focus(); }, says = GAMES.find(g => g[0] === on);
  return <><nav aria-label="Game mode" onKeyDown={arrows}>{GAMES.map(([id, name, text]) => <button key={id} ref={b => { btns.current[id] = b; }} className="sign" aria-label={`${name}. ${text}`} onPointerEnter={() => light(id)} onPointerLeave={() => light(null)} onFocus={() => light(id)} onBlur={() => light(null)} onClick={() => go(id)} />)}</nav>
    {!gone && <aside className="cafe-says" data-on={says ? '' : undefined} data-game={says?.[0]} aria-hidden="true"><b>{says ? INFO[says[0]][0] : ' '}</b><span>{says ? INFO[says[0]][1] + (touch && says[0] === 'suntukan' ? ' Needs a keyboard.' : '') : ' '}</span></aside>}
    {gone && <div className="cafe-go" data-game={on ?? undefined} aria-hidden="true" />}</>;
}
