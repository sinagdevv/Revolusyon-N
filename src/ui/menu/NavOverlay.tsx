'use client';
import { useEffect, useRef } from 'react';
import { useMatch, type Game, type Step } from '@/state/match';
import { KeyHint } from './KeyHint';
import './menu.css';

const CRUMBS: [Step[], string][] = [[['mode'], 'Opponent'], [['game'], 'Game'], [['p1', 'p2'], 'Character'], [['arena'], 'Arena'], [['ready'], 'Fight']];
/** what each game is, in words a first-time player can act on (shown on the Game step, and as a reminder on the steps after it) */
export const GAME_INFO: Record<Game, { name: string; tag: string; text: string; best: string }> = {
  hintayan: { name: 'Hintayan', tag: 'Turn-based', text: 'Pick a skill in secret, guess what your rival will do, then watch both play out.', best: 'Thinking, mind games, any device, trying every skill.' },
  suntukan: { name: 'Suntukan', tag: 'Real-time', text: 'Move, dodge, block and land hits yourself, round by round.', best: 'Quick reflexes, keyboard or gamepad, fighting-game fans.' },
};
const WHO = { bot: 'vs Bot', pvp: 'Couch PvP', training: 'Training' } as const;

/** Where you are in Main Menu, Opponent, Game, Character, Arena, Fight; which player is choosing in Couch PvP; the difference between the two games;
 *  and the keys that work right now. Never takes pointer events, so it cannot block anything. */
export function NavOverlay() {
  const m = useMatch(), at = CRUMBS.findIndex(([s]) => s.includes(m.step)), pvp = m.mode === 'pvp', picking = m.step === 'p1' || m.step === 'p2', later = picking || m.step === 'arena' || m.step === 'ready';
  const crumbs = m.mode === 'training' ? CRUMBS.filter(([s]) => !s.includes('game')) : CRUMBS, info = GAME_INFO[m.game];
  const hint: [string, string][] = [['Arrows / D-pad', 'Move'], ['Enter / A', 'Confirm'], ['Esc / B', m.step === 'mode' ? 'Main menu' : 'Back']];
  // lower centre, scene by scene: above the roster / arena strip when there is one, else at the foot of the screen. Measured, so it follows any window shape
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const place = () => { const el = top.current; if (!el) return; const sel = m.step === 'p1' || m.step === 'p2' ? '.roster' : m.step === 'arena' || m.step === 'ready' ? '.stagesel .grid' : '', r = sel ? document.querySelector(sel)?.getBoundingClientRect() : null, tiles = sel === '.roster' ? [...document.querySelectorAll('.rtile')].map(t => t.getBoundingClientRect().top) : [], y = r && r.height > 0 ? Math.min(r.top, ...tiles) - 14 : innerHeight - 16; el.style.top = `${Math.max(90, Math.min(y, innerHeight - 10))}px`; const c = document.querySelector('.card')?.getBoundingClientRect(); el.style.left = c && c.width > 2 && c.left > innerWidth * .3 && c.left < innerWidth ? `${c.left / 2}px` : '50%'; };
    place(); const t = setInterval(place, 150); addEventListener('resize', place); return () => { clearInterval(t); removeEventListener('resize', place); };
  }, [m.step]);
  const labels = ['Main menu', ...crumbs.map(c => c[1])];
  return <div className="nav-ov" data-step={m.step} aria-hidden={false}>
    <div className="nav-top" ref={top}>
      <ol className="nav-crumbs" aria-label="Progress" style={{ '--n': labels.length } as React.CSSProperties}>{labels.map((t, i) => { const cur = i === 0 ? -1 : CRUMBS.findIndex(c => c[1] === t), now = cur === at, done = cur >= 0 && cur < at || i === 0; return <li key={t} aria-current={now ? 'step' : undefined} data-done={done || undefined}><i aria-hidden="true">{done ? '✓' : i}</i><span>{t}</span></li>; })}</ol>
      {later && m.mode !== 'training' && <p className="nav-chip" data-game={m.game} title={`${info.name}: ${info.text}`}><b>{info.name}</b> {info.tag} · {WHO[m.mode]}{m.mode === 'bot' ? `, ${m.level}` : ''}</p>}
      {pvp && picking && <p className="nav-pvp" data-p={m.step === 'p1' ? 1 : 2} role="status"><b>Player {m.step === 'p1' ? 1 : 2}</b> is choosing{m.step === 'p2' ? '. Player 1 look away if you like.' : ''}</p>}
    </div>
    {!later && <KeyHint hints={hint} />}
  </div>;
}
