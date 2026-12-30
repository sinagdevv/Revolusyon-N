'use client';
import { useEffect, useRef, useState } from 'react';
import { useStore } from 'zustand';
import type { Battle } from '@/battle/battle';
import { by, has, kit, move } from '@/battle/rules/rules';
import type { Effect, State } from '@/battle/rules/types';
import { fighter } from '@/battle/rules/cast';
import { Marks } from '@/battle/show/marks';
import { turnsPlayed } from '@/battle/rules/tally';
import { useSettings } from '@/state/settings';
import { victoryTheme } from '@/battle/show/victoryThemes';
import { Deck } from './Deck';
import { Radial } from './radial/Radial';
import { HealthBar } from './hud/HealthBar';
import { Crest } from './hud/Crest';
import { icon } from './pixels';
import './intro.css';
import { Session } from '@/training/session';
import { ControlsKey } from './training/Controls';
import { TrainingHud } from './training/TrainingHud';

/** lasting effects, as the bar under a name calls them */
const EFFECT: Record<Effect, string> = { overtime: 'Overtime', mecha: 'Mecha Lola', twin: 'Duplicate', smoke: 'Locks hidden', guard: 'Bodyguard', slow: 'Slowed', bound: 'Tied up', blind: 'Blinded', law: 'New Ordinance' };
const css = (o: Record<string, string | number>) => o as React.CSSProperties;
export function Fight({ b, onFighters, onMenu }: { b: Battle; onFighters: () => void; onMenu: () => void }) {
  const { phase, S, hp, seat, caption, spot, replay, turns, film } = useStore(b.view), floats = useRef<HTMLDivElement>(null), hits = useRef<HTMLDivElement>(null), call = useRef<HTMLDivElement>(null), locks = useRef<HTMLDivElement[]>([]), drag = useRef<[number, number] | null>(null), main = useRef<HTMLButtonElement>(null);
  useEffect(() => { const m = b.marks = new Marks(floats.current!, hits.current!, call.current!, locks.current, () => useSettings.getState().reducedMotion); m.warm(); return () => { m.clear(); b.marks = null; }; }, [b]);
  const reduced = useSettings(s => s.reducedMotion);
  useEffect(() => { main.current?.focus({ preventScroll: true }); }, [phase, seat]);
  // the radial wheel is mounted (hidden) during the intro so its first-use cost is paid before the first plan; it also stays mounted for a moment after planning ends, so it can close smoothly
  const layout = useSettings(s => s.skillLayout), [shown, setShown] = useState(phase === 'plan' || phase === 'intro');
  useEffect(() => { b.planLift = layout === 'radial' ? .05 : .17; }, [b, layout]);
  useEffect(() => { if (phase === 'plan' || phase === 'intro') { setShown(true); return; } const t = setTimeout(() => setShown(false), 190); return () => clearTimeout(t); }, [phase]);
  useEffect(() => { if (phase !== 'intro' && phase !== 'replay') return; const h = (e: KeyboardEvent) => { if (!e.repeat && ['Escape', 'Enter', ' '].includes(e.key)) { e.preventDefault(); if (phase === 'intro') b.skipIntro(); else b.skipReplay(); } }; addEventListener('keydown', h); return () => removeEventListener('keydown', h); }, [phase, b]);
  useEffect(() => { if (film < 0) return; const h = (e: KeyboardEvent) => { if (['Escape', 'Enter', ' '].includes(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) b.skipFilm(); } }; addEventListener('keydown', h, true); return () => removeEventListener('keydown', h, true); }, [film, b]);
  // Training: scripted opponent, coach and practice tools for this one battle. Never set up in VS BOT or PVP.
  const [train, setTrain] = useState<Session | null>(null);
  useEffect(() => { if (b.match.mode !== 'training') return; const s = new Session(b, b.match.drill ?? 'free'); setTrain(s); if (process.env.NODE_ENV === 'development') Object.assign(window, { train: s }); return () => { s.dispose(); setTrain(null); }; }, [b]);
  const plan = phase === 'plan', won = S.over === 3 ? -1 : S.over - 1, card = spot === 0 || spot === 1 ? fighter(S.f[spot].who) : null, who = (i: number) => b.pvp ? `Player ${i + 1}` : i ? (b.match.mode === 'training' ? 'Dummy' : 'Bot') : 'You';
  return <div className="fight" data-phase={phase} data-film={film >= 0 || undefined}>
    <div className="catch" data-orbit={plan || undefined} onClick={() => { if (phase === 'intro') b.skipIntro(); else if (film >= 0) b.skipFilm(); }} onPointerDown={e => { if (plan) { e.currentTarget.setPointerCapture(e.pointerId); drag.current = [e.clientX, e.clientY]; } }} onPointerMove={e => { const d = drag.current; if (!d) return; b.turn(e.clientX - d[0], e.clientY - d[1]); drag.current = [e.clientX, e.clientY]; }} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} onWheel={e => b.zoom(Math.exp(e.deltaY * .001))} />

    <header className="hud" inert={phase === "intro" || undefined} style={phase === "intro" ? { opacity: .01 } : undefined}>{[0, 1].map(i => { const f = S.f[i], K = kit(f.who); return <section key={i} data-side={i} style={css({ '--c': b.colors[i] })} aria-label={`${b.names[i]}, ${Math.round(hp[i])} health`}>
      <HealthBar who={f.who} side={i as 0 | 1} hp={hp[i]} tag={b.pvp ? `P${i + 1}` : i ? 'BOT' : 'YOU'} name={b.names[i]} stack={f.stack} passive={K.stack} />
      <div className="meters"><div className="mt" data-full={f.meter >= 100 || undefined} style={css({ '--v': f.meter / 300 })}><i /></div><div className="bt" data-full={f.burst >= 100 || undefined} style={css({ '--v': f.burst / 100 })}><i /></div>{K.passive === 'scatter' && f.stack >= 3 && <span>Free Spin ready</span>}{f.fx && Object.entries(f.fx).map(([e, n]) => <span className="fx" key={e}>{EFFECT[e as Effect]} {n}</span>)}{f.typing && <span className="fx">{by(f.who)[f.typing.id].name} next turn</span>}</div></section>; })}
      <Crest label={phase === 'replay' ? 'Replay' : 'Turn'} value={phase === 'replay' ? `${replay + 1}/${turns}` : phase === 'over' ? turnsPlayed(S) : S.turn} /></header>

    <div ref={floats} className="floats" aria-hidden="true" /><div ref={hits} className="combo" aria-hidden="true" /><div ref={call} className="shout" aria-hidden="true" />
    {[0, 1].map(i => <div key={i} ref={d => { if (d) locks.current[i] = d; }} className="overhead" hidden={!plan} aria-label={`${b.names[i]}: locked skills`}>
      {plan && <>{i !== seat && has(S.f[i], 'smoke') && <b>Locks hidden</b>}{i !== seat && !has(S.f[i], 'smoke') && <div>{Object.entries(S.f[i].locks).map(([id, n]) => { const q = id === 'allsp' ? null : move(S, i, id); return <span key={id} title={`${q?.name ?? 'Every Special'}: locked ${n} more turn${n > 1 ? 's' : ''}`}><img src={icon(id, q?.cat ?? 'Special')} alt={q?.name ?? 'Every Special'} width={26} height={26} />{n}</span>; })}</div>}{!!S.f[i].reel && <b>Reeling</b>}</>}</div>)}

    {phase === 'intro' && <>{card && (spot === 0 || spot === 1) && <div className="intro" key={spot} data-side={spot} style={css({ '--c': b.colors[spot] })}><p>{who(spot)}</p><h2>{card.name}</h2>{card.title && <h3>{card.title}</h3>}</div>}{spot === 2 && <div className={`faceoff${reduced ? ' calm' : ''}`} aria-hidden><span className="n">{b.names[0]}</span><span className="vs">VS</span><span className="n">{b.names[1]}</span></div>}<button className="back skip" onClick={() => b.skipIntro()}>Skip</button></>}
    {phase === 'cover' && <div className="cover" style={css({ '--c': b.colors[seat] })} role="dialog" aria-label={`Pass to Player ${seat + 1}`}><h2>Pass to Player {seat + 1}</h2><p>Player {2 - seat}, look away while {b.names[seat]} picks.</p><button ref={main} className="btn main" onClick={() => b.ready()}>I&apos;m Player {seat + 1}</button><button className="back" onClick={onMenu}>Leave the fight</button></div>}
    {layout === 'radial' ? shown && <Radial key={`${S.turn}-${seat}`} b={b} open={plan} idle={phase === 'intro'} onLeave={onMenu} /> : plan && <Deck key={`${S.turn}-${seat}`} b={b} caption={caption} onLeave={onMenu} />}
    {film >= 0 && <button className="back skip" onClick={() => b.skipFilm()}>Skip</button>}
    {phase === 'replay' && film < 0 && <button className="back skip" onClick={() => b.skipReplay()}>Skip replay</button>}
    {train && <TrainingHud b={b} session={train} onFighters={onFighters} onMenu={onMenu} />}<ControlsKey show={plan} />
    {phase === 'over' && !train && b.match.mode !== 'training' && <Result b={b} S={S} won={won} who={who} onFighters={onFighters} onMenu={onMenu} />}
  </div>;
}

/** who won, what they have to say about it, and the match in numbers */
function Result({ b, S, won, who, onFighters, onMenu }: { b: Battle; S: State; won: number; who: (i: number) => string; onFighters: () => void; onMenu: () => void }) {
  const [T] = useState(() => b.tally()), [skip, setSkip] = useState(false), first = useRef<HTMLButtonElement>(null), draw = won < 0, name = draw ? 'Double K.O.' : b.names[won];
  useEffect(() => { first.current?.focus({ preventScroll: true }); const k = () => setSkip(true); addEventListener('pointerdown', k); addEventListener('keydown', k); return () => { removeEventListener('pointerdown', k); removeEventListener('keydown', k); }; }, []);
  const step = (e: React.KeyboardEvent<HTMLElement>) => { const d = ['ArrowRight', 'ArrowDown'].includes(e.key) ? 1 : ['ArrowLeft', 'ArrowUp'].includes(e.key) ? -1 : 0; if (!d) return; e.preventDefault(); const B = [...e.currentTarget.querySelectorAll('button')], i = B.indexOf(document.activeElement as HTMLButtonElement); B[(i + d + B.length) % B.length].focus(); };
  const [ST] = useState(() => b.stats), th = victoryTheme(draw ? 'suga-roll' : S.f[won].who), perfect = !draw && ST.perfect, mm = Math.floor(ST.durationSec / 60), ss = Math.round(ST.durationSec % 60), fx = useSettings(x => x.particles);
  const rows: [string, (i: number) => React.ReactNode][] = [['Time', () => `${mm}:${String(ss).padStart(2, '0')}`], ['Health left', i => <Count n={Math.round(S.f[i].hp)} skip={skip} />], ['Damage dealt', i => <Count n={ST.damageDealt[i]} skip={skip} />], ['Hits landed', i => <Count n={ST.hitsLanded[i]} skip={skip} />], ['Best combo', i => <Count n={ST.maxCombo[i]} skip={skip} />]];
  return <div className="result" data-winner={draw ? undefined : S.f[won].who} data-outcome={draw ? 'draw' : perfect ? 'perfect' : !b.pvp && won === 1 ? 'defeat' : 'victory'} data-fx={fx < .5 ? 'lite' : undefined} data-skip={skip || undefined} data-draw={draw || undefined} data-long={name.length > 9 || undefined} data-wrap={name.length > 14 || undefined} style={css({ '--c': draw ? '#f3ead9' : th.accent, '--c2': th.palette[0] })} role="dialog" aria-label={draw ? name : `${name} wins`}>
    <h2>{!draw && <small>{who(won)}</small>}{name}{!draw && <span>{perfect ? 'Perfect win' : 'Wins'}</span>}</h2>
    <blockquote>{draw ? 'Both of you missed the last jeep home.' : <>{`“${th.quote.fil}”`}<small>{th.quote.en}</small></>}</blockquote>
    <table><thead><tr><th scope="col">{turnsPlayed(S)} {turnsPlayed(S) === 1 ? 'turn' : 'turns'}</th>{[0, 1].map(i => <th scope="col" key={i} style={css({ color: b.colors[i] })}>{b.names[i]}</th>)}</tr></thead><tbody>{rows.map(([label, cell]) => <tr key={label}><th scope="row">{label}</th><td>{cell(0)}</td><td>{cell(1)}</td></tr>)}</tbody></table>
    <nav onKeyDown={step} aria-label="What next"><button ref={first} className="btn main" onClick={() => b.rematch()}>Rematch</button><button className="btn" onClick={() => b.replay()}>Watch replay</button><button className="btn" onClick={onFighters}>Change fighter</button><button className="btn" onClick={onMenu}>Main menu</button></nav></div>;
}

/** a number that counts up to its value; any input (or reduced motion) shows it at once */
function Count({ n, skip }: { n: number; skip: boolean }) {
  const [v, setV] = useState(0), still = useSettings(s => s.reducedMotion);
  useEffect(() => { if (skip || still || n <= 0) { setV(n); return; } let raf = 0; const t0 = performance.now() + 900, tick = (t: number) => { const k = Math.min(1, Math.max(0, (t - t0) / 900)); setV(Math.round(n * (1 - (1 - k) ** 3))); if (k < 1) raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf); }, [n, skip, still]);
  return <>{v}</>;
}
