'use client';
import { useEffect, useRef } from 'react';
import { useStore } from 'zustand';
import type { Battle } from '@/battle/battle';
import { kit, move } from '@/battle/rules/rules';
import { fighter } from '@/battle/rules/cast';
import { Marks } from '@/battle/show/marks';
import { useSettings } from '@/state/settings';
import { Deck } from './Deck';
import { icon } from './pixels';

const css = (o: Record<string, string | number>) => o as React.CSSProperties;
export function Fight({ b, onFighters, onMenu }: { b: Battle; onFighters: () => void; onMenu: () => void }) {
  const { phase, S, hp, seat, caption, spot, replay, turns } = useStore(b.view), floats = useRef<HTMLDivElement>(null), hits = useRef<HTMLDivElement>(null), call = useRef<HTMLDivElement>(null), locks = useRef<HTMLDivElement[]>([]), drag = useRef<[number, number] | null>(null), main = useRef<HTMLButtonElement>(null);
  useEffect(() => { const m = b.marks = new Marks(floats.current!, hits.current!, call.current!, locks.current, () => useSettings.getState().reducedMotion); return () => { m.clear(); b.marks = null; }; }, [b]);
  useEffect(() => { main.current?.focus({ preventScroll: true }); }, [phase, seat]);
  useEffect(() => { if (phase !== 'intro' && phase !== 'replay') return; const h = (e: KeyboardEvent) => { if (['Escape', 'Enter', ' '].includes(e.key)) { e.preventDefault(); if (phase === 'intro') b.skipIntro(); else b.skipReplay(); } }; addEventListener('keydown', h); return () => removeEventListener('keydown', h); }, [phase, b]);
  const plan = phase === 'plan', won = S.over === 3 ? -1 : S.over - 1, card = spot === 0 || spot === 1 ? fighter(S.f[spot].who) : null, who = (i: number) => b.pvp ? `Player ${i + 1}` : i ? 'Bot' : 'You';
  return <div className="fight" data-phase={phase}>
    <div className="catch" data-orbit={plan || undefined} onClick={() => { if (phase === 'intro') b.skipIntro(); }} onPointerDown={e => { if (plan) { e.currentTarget.setPointerCapture(e.pointerId); drag.current = [e.clientX, e.clientY]; } }} onPointerMove={e => { const d = drag.current; if (!d) return; b.turn(e.clientX - d[0], e.clientY - d[1]); drag.current = [e.clientX, e.clientY]; }} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} onWheel={e => b.zoom(Math.exp(e.deltaY * .001))} />

    {phase !== 'intro' && <header className="hud">{[0, 1].map(i => { const f = S.f[i], K = kit(f.who); return <section key={i} data-side={i} style={css({ '--c': b.colors[i] })} aria-label={`${b.names[i]}, ${Math.round(hp[i])} health`}>
      <p className="who"><b>{b.names[i]}</b><span>{who(i)}</span></p>
      <div className="hp" style={css({ '--v': hp[i] / 100 })}><i /><i /><b>{Math.round(hp[i])}</b></div>
      <div className="meters"><div className="mt" data-full={f.meter >= 100 || undefined} style={css({ '--v': f.meter / 300 })}><i /></div><div className="bt" data-full={f.burst >= 100 || undefined} style={css({ '--v': f.burst / 100 })}><i /></div><span>{K.stack} {f.stack}/3{K.passive === 'scatter' && f.stack >= 3 && ', Free Spin ready'}</span></div></section>; })}
      <p className="turn">{phase === 'replay' ? <>Replay<b>{replay + 1}/{turns}</b></> : <>Turn<b>{S.turn}</b></>}</p></header>}

    <div ref={floats} className="floats" aria-hidden="true" /><div ref={hits} className="combo" aria-hidden="true" /><div ref={call} className="shout" aria-hidden="true" />
    {[0, 1].map(i => <div key={i} ref={d => { if (d) locks.current[i] = d; }} className="overhead" hidden={!plan} aria-label={`${b.names[i]}: locked skills`}>
      {plan && <>{i !== seat && <div>{Object.entries(S.f[i].locks).map(([id, n]) => { const q = id === 'allsp' ? null : move(S, i, id); return <span key={id} title={`${q?.name ?? 'Every Special'}: locked ${n} more turn${n > 1 ? 's' : ''}`}><img src={icon(id, q?.cat ?? 'Special')} alt={q?.name ?? 'Every Special'} width={26} height={26} />{n}</span>; })}</div>}{!!S.f[i].reel && <b>Reeling</b>}</>}</div>)}

    {phase === 'intro' && <>{card && (spot === 0 || spot === 1) && <div className="intro" key={spot} data-side={spot} style={css({ '--c': b.colors[spot] })}><p>{who(spot)}</p><h2>{card.name}</h2>{card.title && <h3>{card.title}</h3>}</div>}<button className="back skip" onClick={() => b.skipIntro()}>Skip</button></>}
    {phase === 'cover' && <div className="cover" style={css({ '--c': b.colors[seat] })} role="dialog" aria-label={`Pass to Player ${seat + 1}`}><h2>Pass to Player {seat + 1}</h2><p>Player {2 - seat}, look away while {b.names[seat]} picks.</p><button ref={main} className="btn main" onClick={() => b.ready()}>I&apos;m Player {seat + 1}</button><button className="back" onClick={onMenu}>Leave the fight</button></div>}
    {(plan || phase === 'over') && caption && <p className="caption" role="status">{caption}</p>}
    {plan && <Deck key={`${S.turn}-${seat}`} b={b} onLeave={onMenu} />}
    {phase === 'replay' && <button className="back skip" onClick={() => b.skipReplay()}>Skip replay</button>}
    {phase === 'over' && <div className="result" style={css({ '--c': won < 0 ? '#f3ead9' : b.colors[won] })} role="dialog" aria-label="Result"><h2>{won < 0 ? 'Double KO' : `${b.names[won]} wins`}</h2><p>{won < 0 ? 'Both of you missed the last jeep home.' : kit(S.f[won].who).win}</p>
      <div><button ref={main} className="btn main" onClick={() => b.rematch()}>Rematch</button><button className="btn" onClick={() => b.replay()}>Watch replay</button><button className="btn" onClick={onFighters}>Change fighter</button><button className="btn" onClick={onMenu}>Main menu</button></div></div>}
  </div>;
}
