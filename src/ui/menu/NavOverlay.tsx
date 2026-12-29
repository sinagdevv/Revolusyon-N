'use client';
import { useMatch, type Game, type Step } from '@/state/match';
import './menu.css';

const CRUMBS: [Step[], string][] = [[['mode'], 'Opponent'], [['game'], 'Game'], [['p1', 'p2'], 'Character'], [['arena'], 'Arena'], [['ready'], 'Fight']];
/** what each game is, in words a first-time player can act on (shown on the Game step, and as a reminder on the steps after it) */
export const GAME_INFO: Record<Game, { name: string; tag: string; text: string; best: string }> = {
  hintayan: { name: 'Hintayan', tag: 'Turn-based', text: 'Pick a skill in secret, guess what your rival will do, then watch both play out.', best: 'Thinking, mind games, any device, trying every skill.' },
  suntukan: { name: 'Suntukan', tag: 'Real-time', text: 'Move, dodge, block and land hits yourself, round by round.', best: 'Quick reflexes, keyboard or gamepad, fighting-game fans.' },
};
const ORDER: Game[] = ['hintayan', 'suntukan'];
const Icon = ({ g }: { g: Game }) => <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{g === 'hintayan' ? <path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9" /> : <path d="M13 2 4 14h7l-1 8 9-12h-7z" />}</svg>;
const WHO = { bot: 'vs Bot', pvp: 'Couch PvP', training: 'Training' } as const;

/** Where you are in Main Menu, Opponent, Game, Character, Arena, Fight; which player is choosing in Couch PvP; the difference between the two games;
 *  and the keys that work right now. Never takes pointer events, so it cannot block anything. */
export function NavOverlay() {
  const m = useMatch(), at = CRUMBS.findIndex(([s]) => s.includes(m.step)), pvp = m.mode === 'pvp', picking = m.step === 'p1' || m.step === 'p2', later = picking || m.step === 'arena' || m.step === 'ready';
  const crumbs = m.mode === 'training' ? CRUMBS.filter(([s]) => !s.includes('game')) : CRUMBS, info = GAME_INFO[m.game];
  const hint: [string, string][] = [['Arrows / D-pad', 'Move'], ['Enter / A', 'Confirm'], ['Esc / B', m.step === 'mode' ? 'Main menu' : 'Back']];
  return <div className="nav-ov" aria-hidden={false}>
    <ol className="nav-crumbs" aria-label="Progress">{['Main menu', ...crumbs.map(c => c[1])].map((t, i) => { const cur = i === 0 ? -1 : CRUMBS.findIndex(c => c[1] === t); return <li key={t} aria-current={cur === at ? 'step' : undefined} data-done={cur >= 0 && cur < at || i === 0 || undefined}>{t}</li>; })}</ol>
    {later && m.mode !== 'training' && <p className="nav-chip" title={`${info.name}: ${info.text}`}><b>{info.name}</b> {info.tag} · {WHO[m.mode]}{m.mode === 'bot' ? `, ${m.level}` : ''}</p>}
    {pvp && picking && <p className="nav-pvp" data-p={m.step === 'p1' ? 1 : 2} role="status"><b>Player {m.step === 'p1' ? 1 : 2}</b> is choosing{m.step === 'p2' ? '. Player 1 look away if you like.' : ''}</p>}
    {m.step === 'game' && <div className="nav-games" role="group" aria-label="The two games">{ORDER.map(g => { const i = GAME_INFO[g]; return <section key={g} data-game={g}><Icon g={g} /><div><h3>{i.name} <small>{i.tag}</small></h3><p>{i.text}{g === 'suntukan' && <span className="nav-touch"> Needs a keyboard.</span>}</p><p className="best"><b>Best for</b> {i.best}</p></div></section>; })}</div>}
    {!later && <p className="nav-hints" aria-label="Controls">{hint.map(([k, v]) => <span key={v}><kbd>{k}</kbd> {v}</span>)}</p>}
  </div>;
}
