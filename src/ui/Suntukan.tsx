'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from 'zustand';
import { kit } from '@/battle/rules/rules';
import type { Effect } from '@/battle/rules/types';
import { Marks } from '@/battle/show/marks';
import { sound } from '@/engine/sound';
import { useSettings } from '@/state/settings';
import { COMBOS, score, share } from '@/suntukan/combos';
import { CAPS, ORDER } from '@/suntukan/keys';
import { HP, PASSIVE, cmdOf, moveList, type Cmd } from '@/suntukan/moves';
import type { Step } from '@/suntukan/pilot';
import { KEY, type Sim } from '@/suntukan/sim';
import { Suntukan as Fight, type Dummy } from '@/suntukan/stage';
import { Crest } from './hud/Crest';
import { HealthBar } from './hud/HealthBar';
import { SkillIcon } from './icons/SkillIcon';
import { Options } from './Options';
import { ControlsGuide } from './onboarding/QuickStart';
import { isPause, labelFor, pauseLabel, useBindings } from '@/state/bindings';
import './suntukan.css';

const css = (o: Record<string, string | number>) => o as React.CSSProperties;
const EFFECT: Record<Effect, string> = { overtime: 'Overtime', mecha: 'Mecha Lola', twin: 'Duplicate', smoke: 'Smoke', guard: 'Bodyguard', slow: 'Slowed', bound: 'Tied up', blind: 'Blinded', law: 'New Ordinance' };
const DUMMIES: Dummy[] = ['stand', 'block', 'bot'];
const SPECIALS: Cmd[] = ['S', '6S', '2S', '4S'];
interface Side { hp: number; stack: number; fx: string; full: boolean; burst: boolean }
const sideOf = (S: Sim, i: number): Side => { const f = S.f[i]; return { hp: Math.ceil(f.hp / HP * 100), stack: f.stack, fx: Object.entries(f.fx).filter(([, t]) => t! > 0).map(([k]) => EFFECT[k as Effect]).join(', '), full: f.meter >= 100, burst: f.burst >= 100 }; };
/** moves the focus through the buttons of a menu with the arrow keys */
const arrows = (e: React.KeyboardEvent<HTMLElement>) => { const d = ['ArrowRight', 'ArrowDown'].includes(e.key) ? 1 : ['ArrowLeft', 'ArrowUp'].includes(e.key) ? -1 : 0; if (!d) return; const all = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('button')], i = all.indexOf(document.activeElement as HTMLButtonElement); e.preventDefault(); all[(i + d + all.length) % all.length]?.focus(); };

export function Suntukan({ b, onFighters, onMenu }: { b: Fight; onFighters: () => void; onMenu: () => void }) {
  const { phase, round, wins, paused, won, demo, practice, dummy } = useStore(b.view), floats = useRef<HTMLDivElement>(null), hits = useRef<HTMLDivElement>(null), call = useRef<HTMLDivElement>(null), bars = useRef<(HTMLElement | null)[]>([]), [sides, setSides] = useState<[Side, Side]>(() => [sideOf(b.S, 0), sideOf(b.S, 1)]), [secs, setSecs] = useState(60);
  useEffect(() => { const m = b.marks = new Marks(floats.current!, hits.current!, call.current!, [], () => useSettings.getState().reducedMotion); m.warm(); return () => { m.clear(); b.marks = null; }; }, [b]);
  // bars that move every frame are written straight to the page; React only hears about changes in the numbers
  useEffect(() => {
    let was = ''; b.onFrame = S => {
      S.f.forEach((f, i) => { const el = bars.current[i]; if (!el) return; el.style.setProperty('--m', String(f.meter / 300)); el.style.setProperty('--b', String(f.burst / 100)); SPECIALS.forEach((c, n) => { const q = cmdOf(f.who, c); el.style.setProperty(`--c${n}`, String(Math.max(0, f.cd[q.id] ?? 0) / Math.max(1, q.cd))); }); });
      const s: [Side, Side] = [sideOf(S, 0), sideOf(S, 1)], t = Math.max(0, Math.ceil(S.time / 60)), key = JSON.stringify([s, t]); if (key !== was) { was = key; setSides(s); setSecs(t); }
    }; return () => { b.onFrame = null; };
  }, [b]);
  // Escape pauses; leaving the window pauses too, so nobody is hit while they are away
  useEffect(() => { const key = (e: KeyboardEvent) => { if (isPause(e.code) && !e.repeat && !b.v.paused && b.v.phase !== 'over') { e.preventDefault(); sound.press(); b.pause(true); } }, away = () => { if (b.v.phase !== 'over') b.pause(true); }; addEventListener('keydown', key); addEventListener('blur', away); return () => { removeEventListener('keydown', key); removeEventListener('blur', away); }; }, [b]);
  const who = (i: number) => b.pvp ? `Player ${i + 1}` : i ? 'Bot' : 'You', caps = (i: number) => CAPS[i];
  return <div className="fight skt" data-phase={phase} data-paused={paused || undefined} data-demo={demo || undefined}>
    <header className="hud">{([0, 1] as const).map(i => <section key={i} data-side={i} style={css({ '--c': b.colors[i] })} aria-label={`${b.names[i]}, ${sides[i].hp} health, ${wins[i]} rounds won`}>
      <HealthBar key={round} who={b.match[i ? 'p2' : 'p1']!} side={i} hp={sides[i].hp} tag={b.pvp ? `P${i + 1}` : i ? 'BOT' : 'YOU'} name={b.names[i]} stack={sides[i].stack} passive={kit(b.match[i ? 'p2' : 'p1']!).stack} />
      <p className="skt-wins" aria-hidden="true">{[0, 1].map(n => <i key={n} data-on={wins[i] > n || undefined} />)}{sides[i].fx && <span>{sides[i].fx}</span>}</p></section>)}
      <Crest label="Time" value={secs} /></header>
    <div ref={floats} className="floats" aria-hidden="true" /><div ref={hits} className="combo" aria-hidden="true" /><div ref={call} className="shout" aria-hidden="true" />
    {phase !== 'over' && <footer className="skt-foot">{[0, 1].map(i => { const id = b.match[i ? 'p2' : 'p1']!; return <section key={i} ref={el => { bars.current[i] = el; }} data-side={i} style={css({ '--c': b.colors[i] })}>
      <div className="skt-sp">{SPECIALS.map((c, n) => <span key={c} style={css({ '--cd': `var(--c${n},0)` })}><SkillIcon fighter={id} skill={cmdOf(id, c).src.id} size={44} title={cmdOf(id, c).name} /><i /><kbd>{(i || !b.pvp) && !(b.pvp || i) ? <Keycap c={c} caps={caps(0)} face={1} /> : <Keycap c={c} caps={caps(i)} face={i ? -1 : 1} />}</kbd></span>)}</div>
      <div className="skt-meter" data-full={sides[i].full || undefined} role="img" aria-label="Super meter"><i /><i /><i /></div><div className="skt-burst" data-full={sides[i].burst || undefined}><i /><span>{sides[i].burst ? 'Burst ready' : 'Burst'}</span></div></section>; })}</footer>}
    {phase !== 'over' && !demo && <div key={round} className="skt-hint" aria-hidden="true">{[0, 1].map(i => { const c = CAPS[b.pvp ? i : 0]; return (i === 0 || b.pvp) && <p key={i} style={css({ '--c': b.colors[i] })}><b>{b.pvp ? `P${i + 1}` : 'You'}</b><kbd>{c[0]}</kbd><kbd>{c[1]}</kbd> move <kbd>{c[4]}</kbd> light <kbd>{c[5]}</kbd> heavy <kbd>{c[6]}</kbd> special <kbd>{c[7]}</kbd> super <kbd>{labelFor(useBindings.getState().bindings[(b.pvp ? i : 0) as 0 | 1].block[0] ?? '')}</kbd> block <kbd>{labelFor(useBindings.getState().bindings[(b.pvp ? i : 0) as 0 | 1].grab[0] ?? '')}</kbd> grab</p>; })}<p>{pauseLabel()}: pause, move list and practice</p></div>}
    {phase !== 'over' && !paused && <button className="back skt-pause" onClick={() => { sound.press(); b.pause(true); }}>Pause <kbd>{pauseLabel()}</kbd></button>}
    {practice && !paused && phase !== 'over' && <div role="group" aria-label="Practice" style={{ position: 'absolute', top: 'clamp(84px,12vh,130px)', left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: 8, alignItems: 'center', zIndex: 6 }}><b>Practice</b><button className="back" style={{ position: 'static' }} onClick={() => { sound.press(); b.setDummy(DUMMIES[(DUMMIES.indexOf(dummy) + 1) % DUMMIES.length]); }}>Dummy: {dummy}</button><button className="back" style={{ position: 'static' }} onClick={() => { sound.press(); b.drill(true); }}>Reset</button><button className="back" style={{ position: 'static' }} onClick={() => { sound.press(); b.drill(false); }}>Leave</button></div>}
    {paused && <Pause b={b} onMenu={onMenu} />}
    {phase === 'over' && won !== null && <Result b={b} won={won} who={who} wins={wins} onFighters={onFighters} onMenu={onMenu} />}
  </div>;
}

/** short label under a Special: the direction and the button */
function Keycap({ c, caps, face }: { c: Cmd; caps: string[]; face: number }) { return <>{keysFor(c, caps, face).join(' ')}</>; }
/** the keys of a command as printed on the keyboard, for someone who looks this way */
function keysFor(c: Cmd, caps: string[], face = 1) { if (c === 'LH') return [caps[9]]; const at: Record<string, string> = { '6': caps[face > 0 ? 1 : 0], '4': caps[face > 0 ? 0 : 1], '2': caps[3], j: caps[2], L: caps[4], H: caps[5], S: caps[6], U: caps[7] }; return [...c].map(x => at[x]); }

type Page = 'menu' | 'moves' | 'settings' | 'controls';
function Pause({ b, onMenu }: { b: Fight; onMenu: () => void }) {
  const practice = useStore(b.view, v => v.practice);
  const [page, setPage] = useState<Page>('menu'), [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null), from = useRef<Page>('menu');
  const back = useCallback(() => { sound.back(); if (page === 'menu') b.pause(false); else { from.current = page; b.teach(null); setPage('menu'); } }, [page, b]);
  useEffect(() => { if (page === 'settings') return; const k = (e: KeyboardEvent) => { if (isPause(e.code) && !e.repeat) { e.preventDefault(); back(); } }; const t = setTimeout(() => addEventListener('keydown', k)); return () => { clearTimeout(t); removeEventListener('keydown', k); }; }, [page, back]);
  useEffect(() => { if (page === 'menu') box.current?.querySelectorAll<HTMLButtonElement>('nav button')[from.current === 'moves' ? 1 : from.current === 'settings' ? 4 : from.current === 'controls' ? 3 : 0]?.focus({ preventScroll: true }); if (page !== 'settings') return; const r = requestAnimationFrame(() => setOpen(true)); return () => cancelAnimationFrame(r); }, [page]);
  const go = (p: Page) => { sound.press(); setPage(p); };
  if (page === 'moves') return <Moves b={b} onBack={back} />;
  if (page === 'controls') return <ControlsGuide pvp={b.pvp} onClose={back} />;
  if (page === 'settings') return <div className="skt-set" data-open={open || undefined}><Options onLeave={() => { setOpen(false); setTimeout(() => { from.current = 'settings'; setPage('menu'); }, 260); }} /></div>;
  return <div ref={box} className="skt-menu" role="dialog" aria-modal="true" aria-label="Paused"><h2>Paused</h2><nav onKeyDown={arrows}>
    <button onClick={() => { sound.press(); b.pause(false); }}>Resume</button><button onClick={() => go('moves')}>Character Moves</button><button onClick={() => { sound.press(); b.drill(!practice); }}>{practice ? 'Leave Practice' : 'Practice'}</button><button onClick={() => go('controls')}>Controls</button><button onClick={() => go('settings')}>Settings</button><button onClick={() => { sound.press(); onMenu(); }}>Back to Main Menu</button></nav></div>;
}

const GROUPS: [string, Cmd[]][] = [['Attacks', ['L', '2L', 'H', '6H', 'LH', 'jL', 'jH']], ['Specials', ['S', '6S', '2S', '4S']], ['Supers', ['U', '6U', '2U']], ['Defense', ['HS', 'LS', '4U']]];
const MOVE_TEXT: [string, Step[], string, number][] = [['Dash', ['dash'], 'Tap towards them twice', 3.2], ['Back hop', ['hop'], 'Tap away twice', 1.4], ['Sidestep', ['side'], 'Tap down twice: straight attacks miss', 1.6], ['Block', ['hold'], 'Hold away. Add down against low attacks', 1.6]];
/** what a move is good for, in a few words */
function about(who: string, c: Cmd) {
  const q = cmdOf(who, c), out: string[] = []; if (c === 'HS') return 'Turns their attack aside and leaves them open'; if (c === 'LS') return 'Taunt for meter. Right after a hit: Instant Cancel, 1 bar'; if (c === '4U') return 'Escape a combo. Needs a full Burst gauge';
  if (q.cost) out.push(`${q.cost / 100} bar${q.cost > 100 ? 's' : ''}`); if (q.dmg && q.act !== 'boost') out.push(`${share(q.dmg)}% damage`); if (q.act === 'grab') out.push('beats blocking'); else if (q.dmg && q.h === 'low') out.push('must be blocked low'); else if (q.dmg && q.h === 'over') out.push('must be blocked standing');
  if (c === '2L' || c === 'U') out.push('launches'); if (q.act === 'wave') out.push('jump over it'); if (q.act === 'trap') out.push('stays on the floor'); if (q.cd) out.push(`${(q.cd / 60).toFixed(0)}s wait`); const t = out.join(', '); return t.charAt(0).toUpperCase() + t.slice(1);
}
const isCmd = (s: Step): s is Cmd => /^j?[246]?[LHSU]+$/.test(s);
/** a script written out as keys: each group is pressed together */
function Script({ steps, caps, line }: { steps: Step[]; caps: string[]; line: number }) {
  const parts: { keys: string[]; hold?: string }[] = steps.map(s => isCmd(s) ? { keys: s[0] === 'j' ? keysFor(s.slice(1) as Cmd, caps) : keysFor(s, caps) } : s === 'dash' ? { keys: [caps[1], caps[1]] } : s === 'hop' ? { keys: [caps[0], caps[0]] } : s === 'side' ? { keys: [caps[3], caps[3]] } : s === 'jump' ? { keys: [caps[2]] } : { keys: [caps[8]], hold: 'hold' });
  return <span className="skt-script" aria-label={parts.map(p => p.keys.join(' and ')).join(', then ')}>{parts.map((p, i) => <span key={i} data-on={line > i || undefined} data-next={line === i || undefined}>{p.hold && <em>{p.hold}</em>}{p.keys.map((k, n) => <kbd key={n}>{k}</kbd>)}</span>)}</span>;
}
/** Every move and combo of both fighters. The one that is picked is performed over and over beside the list. */
function Moves({ b, onBack }: { b: Fight; onBack: () => void }) {
  const [side, setSide] = useState<0 | 1>(0), [on, setOn] = useState('c0'), [line, setLine] = useState(-1), board = useRef<HTMLDivElement>(null), who = b.match[side ? 'p2' : 'p1']!, caps = CAPS[b.pvp ? side : 0], K = kit(who);
  const rows = useMemo(() => { const m = new Map<string, { name: string; steps: Step[]; gap: number; text: string; icon?: string }>(); COMBOS[who].forEach((c, i) => { const r = score(who, c.steps); m.set(`c${i}`, { name: c.name, steps: c.steps, gap: 1.2, text: `${r.hits} hits, ${share(r.damage)}% damage` }); }); for (const { cmd, mv } of moveList(who)) { const [steps, gap] = Fight.script(who, cmd); m.set(cmd, { name: mv.name, steps, gap, text: about(who, cmd), icon: mv.src.id }); } MOVE_TEXT.forEach(([name, steps, text, gap]) => m.set(name, { name, steps, gap, text })); return m; }, [who]);
  const cur = rows.get(on)!;
  const steps = useRef<Step[]>([]); steps.current = cur.steps;
  useEffect(() => { let was = -9; b.onDemo = (keys, l) => { ORDER.forEach((k, i) => { board.current?.children[i]?.toggleAttribute('data-down', !!(keys & k)); }); const ch = board.current?.children, hold = steps.current.includes('hold'); ch?.[8]?.toggleAttribute('data-down', hold && !!(keys & (KEY.left | KEY.right))); ch?.[9]?.toggleAttribute('data-down', steps.current.includes('LH') && !!(keys & KEY.light) && !!(keys & KEY.heavy)); if (l !== was) { was = l; setLine(l); } }; return () => { b.onDemo = null; }; }, [b]);
  useEffect(() => { b.teach(side, cur.steps, cur.gap); }, [b, side, cur]);
  const list = useRef<HTMLDivElement>(null); useEffect(() => { list.current?.scrollTo(0, 0); list.current?.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus({ preventScroll: true }); }, [side]);
  const item = (id: string) => { const r = rows.get(id)!, mine = on === id; return <li key={id}><button aria-pressed={mine} onFocus={e => { if (e.currentTarget.matches(':focus-visible')) setOn(id); }} onClick={() => { sound.hover(); setOn(id); }}>{r.icon && <SkillIcon fighter={who} skill={r.icon} size={34} title="" />}<b>{r.name}</b><Script steps={r.steps} caps={caps} line={mine ? line : -1} /><small>{r.text}</small></button></li>; };
  return <div className="skt-moves" style={css({ '--c': b.colors[side] })} role="dialog" aria-modal="true" aria-label="Character Moves">
    <section className="skt-list"><header><button className="back" onClick={onBack}><span aria-hidden="true">‹ </span>Back</button><div role="group" aria-label="Fighter">{([0, 1] as const).map(i => <button key={i} aria-pressed={side === i} style={css({ '--c': b.colors[i] })} onClick={() => { sound.hover(); setOn('c0'); setSide(i); }}>{b.names[i]}</button>)}</div></header>
      <div ref={list} className="skt-scroll" onKeyDown={arrows}>
        <h3>Combos</h3><ul>{COMBOS[who].map((_, i) => item(`c${i}`))}</ul>{GROUPS.map(([h, cs]) => <div key={h}><h3>{h}</h3><ul>{cs.map(c => item(c))}</ul></div>)}<h3>Movement</h3><ul>{MOVE_TEXT.map(m => item(m[0]))}</ul>
        <h3>{PASSIVE[who][0]}</h3><p>{PASSIVE[who][1]}</p></div></section>
    <aside><h2>{cur.name}</h2><p>{cur.text}</p><div ref={board} className="skt-keys" aria-hidden="true">{caps.map((k, i) => <kbd key={i} data-k={i}>{k}<small>{['Left', 'Right', 'Jump', 'Crouch', 'Light', 'Heavy', 'Special', 'Super', 'Block', 'Grab'][i]}</small></kbd>)}</div><span className="sr">{K.name}</span></aside>
  </div>;
}

function Result({ b, won, who, wins, onFighters, onMenu }: { b: Fight; won: number; who: (i: number) => string; wins: [number, number]; onFighters: () => void; onMenu: () => void }) {
  const first = useRef<HTMLButtonElement>(null), draw = won < 0, name = draw ? 'Double K.O.' : b.names[won], T = b.stats(); useEffect(() => { first.current?.focus({ preventScroll: true }); }, []);
  const rows: [string, (i: number) => React.ReactNode][] = [['Time', () => `${Math.floor(T.durationSec / 60)}:${String(T.durationSec % 60).padStart(2, '0')}`], ['Rounds', i => wins[i]], ['Damage dealt', i => T.damageDealt[i]], ['Hits landed', i => T.hitsLanded[i]], ['Longest combo', i => T.maxCombo[i] > 1 ? `${T.maxCombo[i]} hits` : 'None'], ['Best combo', i => `${share(T.bestComboDamage[i])}%`]];
  return <div className="result" data-outcome={draw ? 'draw' : T.perfect ? 'perfect' : undefined} data-draw={draw || undefined} data-perfect={T.perfect || undefined} data-seconds={T.durationSec} data-long={name.length > 9 || undefined} data-wrap={name.length > 14 || undefined} style={css({ '--c': draw ? '#f3ead9' : b.colors[won] })} role="dialog" aria-label={draw ? name : `${name} wins`}>
    <h2>{!draw && <small>{who(won)}</small>}{name}{!draw && <span>{T.perfect ? 'Perfect win' : 'Wins'}</span>}</h2><blockquote>{draw ? 'Both of you missed the last jeep home.' : `“${kit(b.match[won ? 'p2' : 'p1']!).win}”`}</blockquote>
    <table><thead><tr><th scope="col"><span className="sr">Match</span></th>{[0, 1].map(i => <th scope="col" key={i} style={css({ color: b.colors[i] })}>{b.names[i]}</th>)}</tr></thead><tbody>{rows.map(([l, cell]) => <tr key={l}><th scope="row">{l}</th><td>{cell(0)}</td><td>{cell(1)}</td></tr>)}</tbody></table>
    <nav onKeyDown={arrows} aria-label="What next"><button ref={first} className="btn main" onClick={() => b.rematch()}>Rematch</button><button className="btn" onClick={onFighters}>Change fighter</button><button className="btn" onClick={onMenu}>Main menu</button></nav></div>;
}
