'use client';
import { useMatch, type Step } from '@/state/match';
import './menu.css';

const CRUMBS: [Step[], string][] = [[['mode'], 'Opponent'], [['game'], 'Game'], [['p1', 'p2'], 'Character'], [['arena'], 'Arena'], [['ready'], 'Fight']];

/** Where you are in Main Menu, Opponent, Game, Character, Arena, Fight; which player is choosing in Couch PvP; the difference between the two games;
 *  and the keys that work right now. Never takes pointer events, so it cannot block anything. */
export function NavOverlay() {
  const m = useMatch(), at = CRUMBS.findIndex(([s]) => s.includes(m.step)), pvp = m.mode === 'pvp', picking = m.step === 'p1' || m.step === 'p2';
  const crumbs = m.mode === 'training' ? CRUMBS.filter(([s]) => !s.includes('game')) : CRUMBS;
  const hint: [string, string][] = [['Arrows / D-pad', 'Move'], ['Enter / A', 'Confirm'], ['Esc / B', m.step === 'mode' ? 'Main menu' : 'Back']];
  return <div className="nav-ov" aria-hidden={false}>
    <ol className="nav-crumbs" aria-label="Progress">{['Main menu', ...crumbs.map(c => c[1])].map((t, i) => { const cur = i === 0 ? -1 : CRUMBS.findIndex(c => c[1] === t); return <li key={t} aria-current={cur === at ? 'step' : undefined} data-done={cur >= 0 && cur < at || i === 0 || undefined}>{t}</li>; })}</ol>
    {pvp && picking && <p className="nav-pvp" data-p={m.step === 'p1' ? 1 : 2} role="status"><b>Player {m.step === 'p1' ? 1 : 2}</b> is choosing{m.step === 'p2' ? '. Player 1 look away if you like.' : ''}</p>}
    {m.step === 'game' && <div className="nav-games" aria-label="The two games">
      <p><b>Suntukan</b> Real-time brawl. Move, dodge and land hits yourself, round by round.</p>
      <p><b>Hintayan</b> Turn-based. Plan your skills, guess your rival, then watch both play out.</p></div>}
    <p className="nav-hints" aria-label="Controls">{hint.map(([k, v]) => <span key={v}><kbd>{k}</kbd> {v}</span>)}</p>
  </div>;
}
