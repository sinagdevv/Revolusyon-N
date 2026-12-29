'use client';
import { useEffect, useRef, useState } from 'react';
import { useStore } from 'zustand';
import type { Battle, Draft } from '@/battle/battle';
import { advOf, bail, canWC, has, CATS, isAttack, kit, move, side, tuned, unit, why } from '@/battle/rules/rules';
import type { Cat, Move, State, Vec } from '@/battle/rules/types';
import { useSettings } from '@/state/settings';
import { icon } from './pixels';

const KEYS = 'QWERASDFT', HEIGHT = { mid: 'mid', low: 'low', over: 'overhead', grab: 'grab' }, ZERO: Vec = { x: 0, y: 0 };
const DIRS = ['right', 'up right', 'up', 'up left', 'left', 'down left', 'down', 'down right'], eighth = (v: Vec) => (Math.round(Math.atan2(v.y, v.x) / (Math.PI / 4)) + 8) % 8;
const lineup = (S: State, i: number, cat: Cat) => kit(S.f[i].who).moves.filter(m => m.cat === cat);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** A round dial: drag the dot or use the arrow keys. A free one can rest in the middle. */
function Wheel({ label, v, set, up, free }: { label: string; v: Vec; set: (v: Vec) => void; up?: boolean; free?: boolean }) {
  const [drag, setDrag] = useState<Vec | null>(null), p = drag ?? v;
  const fit = (x: number, y: number): Vec => { const l = Math.hypot(x, y); if (free && l < .22) return ZERO; if (l > 1 || !free) { x /= l || 1; y /= l || 1; } if (up && y < .35) { y = .35; x = Math.sign(x || 1) * .937; } return { x, y }; };
  const at = (e: React.PointerEvent<HTMLElement>) => { const r = e.currentTarget.getBoundingClientRect(); return fit((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); };
  return <div className="wheel"><span>{label}</span><div className="dial" tabIndex={0} role="slider" aria-label={label} aria-valuemin={0} aria-valuemax={7} aria-valuenow={eighth(p)} aria-valuetext={Math.hypot(p.x, p.y) < .12 ? 'none' : DIRS[eighth(p)]}
    onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); setDrag(at(e)); }} onPointerMove={e => { if (drag) setDrag(at(e)); }} onPointerUp={e => { if (drag) { set(at(e)); setDrag(null); } }} onPointerCancel={() => setDrag(null)} onDoubleClick={() => { if (free) set(ZERO); }}
    onKeyDown={e => { const k = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as Record<string, number[]>)[e.key]; if (k) set(fit(v.x + k[0] * .75, v.y + k[1] * .75)); else if (e.key === 'Home') set(free ? ZERO : { x: 1, y: 0 }); else return; e.preventDefault(); e.stopPropagation(); }}>
    <svg viewBox="-50 -50 100 100" aria-hidden="true"><circle r="46" /><path d="M-46 0H46M0-46V46M-32.5-32.5L32.5 32.5M-32.5 32.5L32.5-32.5" /><line x2={p.x * 40} y2={-p.y * 40} /><rect width="14" height="14" x={p.x * 40 - 7} y={-p.y * 40 - 7} /></svg></div></div>;
}
const Toggle = ({ on, set, k, off, title, children }: { on: boolean; set: () => void; k?: string; off?: boolean; title?: string; children: React.ReactNode }) => <button className="sw" type="button" aria-pressed={on} disabled={off} title={title} onClick={set}>{k && <kbd>{k}</kbd>}{children}<i /></button>;

/** what a skill does, in one line */
function Info({ S, i, id, d, mine, rumor }: { S: State; i: number; id: string | null; d: Draft; mine: boolean; rumor: Cat | null }) {
  if (!id) return <p className="info" aria-live="polite">{has(S.f[i], 'blind') && <b>Blinded by the headlight: no preview this turn. </b>}{rumor && <b>Rumor: they will use {rumor}. </b>}{S.f[i].reel ? 'You are reeling. Use Defense or Movement, and set DI to drift out of the combo.' : 'Pick a skill, set its direction, then lock in. The ghosts show how it plays against your guess.'}</p>;
  const q = tuned(S, i, move(S, i, id)), pay = bail(S, i, id), w = why(S, i, id, d), st: string[] = [], sg = (n: number) => (n < 0 ? '−' : '+') + Math.abs(n);
  if (q.fr < 99) st.push(`${q.fr} frames`); if (q.dmg) st.push(`${q.dmg} damage`); if (q.bars) st.push(`${q.bars} bar${q.bars > 1 ? 's' : ''}`); if (isAttack(q)) st.push(HEIGHT[q.h!]); if (q.adv) st.push(`${sg(q.adv[0])} on hit`, `${sg(q.adv[1])} blocked`); if (q.lock) st.push(`locks ${q.lock} turns`);
  const far = !w && mine && q.range > 0 && q.range < 9 && Math.abs(S.f[0].x - S.f[1].x) > q.range;
  return <p className="info">{rumor && <b>Rumor: they will use {rumor}. </b>}<b>{q.name}{q.own && ` (${q.own})`}</b> {pay && mine ? <em>Locked. {d.pay === id ? 'Press again to keep your money. ' : pay.left ? `Press to pay 1 Fund: ${pay.left} turn${pay.left > 1 ? 's' : ''} left instead of ${pay.left + 1}. ` : 'Press to pay 3 Funds and use it now. '}</em> : w && <em>Unavailable: {w}. </em>}{q.info}{far && <em> Out of range from here.</em>} <span>{st.join(' · ')}</span></p>;
}

export function Deck({ b, caption, onLeave }: { b: Battle; /** what happened last turn */ caption: string; onLeave: () => void }) {
  const { seat, draft, rumor } = useStore(b.view), coach = useStore(b.coach), S = b.eyes(), s = useSettings(), foe = 1 - seat, box = useRef<HTMLElement>(null);
  /** 0 your side, 1 your guess */
  const [on, setOn] = useState(0), [cat, setCat] = useState<Cat>(S.f[seat].reel ? 'Defense' : 'Attack'), [over, setOver] = useState<[number, string] | null>(null), [quit, setQuit] = useState(false), who = on ? foe : seat, cur = draft[who], adv = advOf(S, seat);
  const pick = (i: number, id: string) => { const q = move(S, i, id); if (q.cat !== 'Control') setCat(q.cat); setOn(i === seat ? 0 : 1); if (!b.choose(i, id)) { setOver([i, id]); if (i === seat) b.ui?.({ kind: 'denied', id }); } else { setOver(null); if (i === seat) b.ui?.({ kind: 'skill', id }); } };
  const look = (n: number) => { setOn(n); setOver(null); const id = draft[n ? foe : seat].id, c = id && move(S, n ? foe : seat, id).cat; if (c && c !== 'Control') setCat(c); };
  const change = (p: Partial<typeof s>) => { s.set(p); b.refresh(); };

  // one hand on the keys: numbers pick a category, letters the skill, arrows steer, Space locks in
  const keys = useRef((_: KeyboardEvent) => {});
  useEffect(() => { keys.current = e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const at = document.activeElement as HTMLElement | null, field = !!at?.matches('.dial,input'), k = e.key.toUpperCase(), q = cur.id ? move(S, who, cur.id) : null, f = S.f[who];
    if (k.length === 1 && k >= '1' && k <= '5') setCat(CATS[+k - 1]); else if (e.code === 'Space') { if (!e.repeat) b.lock(); } else if (k === '`' || k === 'G') look(1 - on); else if (k === 'X') pick(who, 'hold');
    else if (k === 'Z') { if (q?.flip) b.patch(who, { flip: !cur.flip }); } else if (k === 'C') { if (f.fc && q && isAttack(q)) b.patch(who, { fc: !cur.fc }); } else if (k === 'V') { if (canWC(S, who)) b.patch(who, { wc: !cur.wc }); }
    else if (k.startsWith('ARROW') && !field) {
      const d = ({ ARROWLEFT: [-1, 0], ARROWRIGHT: [1, 0], ARROWUP: [0, 1], ARROWDOWN: [0, -1] } as Record<string, number[]>)[k], full = b.full(who);
      if (!e.shiftKey && q?.dist) b.patch(who, { dist: clamp(full.dist + (d[1] || d[0] * side(S, who) * (q.neg || cur.flip ? -1 : 1)) * .3, q.dist[0], q.dist[1]) });
      else { const aim = !e.shiftKey && !!q?.aim, v = aim ? full.aim : cur.di ?? ZERO, x = v.x + d[0] * .75, y = v.y + d[1] * .75, l = Math.hypot(x, y), n = !aim && l < .3 ? ZERO : l > 1 || aim ? unit(x, y) : { x, y }; b.patch(who, aim ? { aim: n } : { di: n }); }
    } else if (k.length === 1 && KEYS.includes(k)) { const m = lineup(S, who, cat)[KEYS.indexOf(k)]; if (!m) return; pick(who, m.id); } else return;
    e.preventDefault();
  }; });
  useEffect(() => { const h = (e: KeyboardEvent) => keys.current(e); addEventListener('keydown', h); return () => removeEventListener('keydown', h); }, []);
  // Space must lock in, not press whichever button was clicked last
  useEffect(() => { box.current?.focus({ preventScroll: true }); }, []);

  const half = (n: number) => {
    const i = n ? foe : seat, f = S.f[i], d = draft[i], q = d.id ? move(S, i, d.id) : null, K = kit(f.who), full = b.full(i);
    return <section className="half" key={n} data-n={n} data-on={on === n || undefined} aria-label={n ? 'Your guess' : 'Your move'}>
      <div className="stat"><div className="lv"><span>Level {Math.floor(f.meter / 100)}</span><i style={{ '--v': f.meter / 300 } as React.CSSProperties} /><span>Burst {f.burst}%</span><i className="bu" style={{ '--v': f.burst / 100 } as React.CSSProperties} /><span>{K.stack} {f.stack}/3{K.passive === 'scatter' && ` · ${S.sym}`}</span></div>
        <Wheel label="DI" v={d.di ?? ZERO} free set={v => b.patch(i, { di: v })} />{q?.aim && <Wheel label={q.aim === 'shot' ? 'Aim' : 'Direction'} v={full.aim} up={q.aim === 'up'} set={v => b.patch(i, { aim: v })} />}
        {q?.dist && <label className="dist"><span>Distance {full.dist.toFixed(1)} m</span><input type="range" min={q.dist[0]} max={q.dist[1]} step={.1} value={full.dist} onChange={e => b.patch(i, { dist: +e.target.value })} /></label>}</div>
      <div className="cats">{CATS.map((c, k) => <div key={c} data-cat={c} data-on={on === n && cat === c || undefined}>
        <h3 data-hot={q?.cat === c || undefined}><button type="button" tabIndex={-1} onClick={() => { setOn(n); setCat(c); }}>{on === n && <kbd>{k + 1}</kbd>}{q?.cat === c ? q.name : c}</button></h3>
        <div className="grid">{lineup(S, i, c).map((m, j) => <Tile key={m.id} S={S} i={i} m={m} d={d} coach={n === 0 && coach.hint?.skill === m.id} dim={n === 0 && !!coach.only && !coach.only.includes(m.id)} hint={on === n && cat === c ? KEYS[j] : ''} press={() => pick(i, m.id)} over={x => setOver(x ? [i, m.id] : null)} />)}</div></div>)}</div>
    </section>;
  };
  const core = (n: number) => { const i = n ? foe : seat, f = S.f[i], d = draft[i], q = d.id ? move(S, i, d.id) : null; return <div className="core" key={n} data-n={n} data-on={on === n || undefined}>
    <h3>{n ? 'Guess' : b.pvp ? `Player ${seat + 1}` : 'You'}</h3>{n === 0 && <button type="button" className="lock" data-hint={coach.hint?.lock || undefined} disabled={!d.id || !!coach.hold} onClick={() => b.lock()}>Lock In<kbd>Space</kbd></button>}
    <button type="button" className="hold" aria-pressed={d.id === 'hold'} onClick={() => pick(i, 'hold')} onPointerEnter={() => setOver([i, 'hold'])} onPointerLeave={() => setOver(null)}>Hold</button>
    <Toggle on={!!d.flip} off={!q?.flip} title="Reverse the direction of this skill" set={() => b.patch(i, { flip: !d.flip })}>Flip</Toggle><Toggle on={!!d.fc} off={!f.fc || !q || !isAttack(q)} title="If this attack leaves you behind, cancel its recovery" set={() => b.patch(i, { fc: !d.fc })}>Free Cancel {f.fc}</Toggle>
    {kit(f.who).passive === 'stock' && <Toggle on={!!d.spend && f.stack > 0} off={!f.stack || q?.cat !== 'Special'} title="Spend 1 Stock so this Special doesn't lock, even if it misses" set={() => b.patch(i, { spend: !d.spend })}>Spend Stock</Toggle>}
    {canWC(S, i) && <Toggle on={!!d.wc} title="Spend 35 Burst to erase your disadvantage. No Movement or Defense next turn" set={() => b.patch(i, { wc: !d.wc })}>Whiff Cancel</Toggle>}</div>; };
  const shown = over ?? [who, cur.id] as [number, string | null];
  return <section ref={box} className="deck" tabIndex={-1} data-on={on} aria-label="Choose your move">
    {caption && <p className="caption" role="status">{caption}</p>}
    <nav className="tabs">{[0, 1].map(n => { const id = draft[n ? foe : seat].id, q = id ? move(S, n ? foe : seat, id) : null; return <button key={n} type="button" aria-pressed={on === n} onClick={() => look(n)}><small>{n ? 'Your guess' : 'Your move'}</small>{q?.name ?? 'Pick a skill'}</button>; })}</nav>
    <p className="adv" data-s={Math.sign(adv)}>advantage: {adv > 0 ? '+' : adv < 0 ? '−' : ''}{Math.abs(adv)}</p>
    <div className="row2">{half(0)}<div className="cores">{core(0)}{core(1)}</div>{half(1)}</div>
    <Info S={S} i={shown[0]} id={shown[1]} d={draft[shown[0]]} mine={shown[0] === seat} rumor={rumor} />
    <div className="opts"><Toggle on={s.ghosts} set={() => change({ ghosts: !s.ghosts })}>show prediction</Toggle><Toggle on={s.afterimages} set={() => change({ afterimages: !s.afterimages })}>afterimages</Toggle><Toggle on={s.freeze} set={() => change({ freeze: !s.freeze })}>play prediction once</Toggle><Toggle on={s.slow} set={() => s.set({ slow: !s.slow })}>slow prediction</Toggle>
      <span className="end">{quit ? <>Leave the fight? <button type="button" onClick={onLeave}>Leave</button><button type="button" autoFocus onClick={() => setQuit(false)}>Stay</button></> : <button type="button" onClick={() => setQuit(true)}>Leave</button>}</span></div>
  </section>;
}
function Tile({ S, i, m, d, hint, coach, dim, press, over }: { S: State; i: number; m: Move; d: Draft; hint: string; coach: boolean; dim: boolean; press: () => void; over: (on: boolean) => void }) {
  const pay = bail(S, i, m.id), w = why(S, i, m.id, d), f = S.f[i], lk = w && (f.locks[m.id] || m.cat === 'Special' && f.locks.allsp);
  return <button type="button" className="tile" data-hint={coach || undefined} data-dim={dim || undefined} aria-label={m.name + (w ? `, unavailable: ${w}` : '')} aria-disabled={!!w && !pay} data-pay={d.pay === m.id || undefined} aria-pressed={m.kind === 'mod' ? !!d.ic : d.id === m.id} onClick={press} onPointerEnter={e => { if (e.pointerType !== 'touch') over(true); }} onPointerLeave={() => over(false)} onFocus={e => { if (e.currentTarget.matches(':focus-visible')) over(true); }} onBlur={() => over(false)}>
    <img src={icon(m.id, m.cat)} alt="" width={32} height={32} /><span>{m.name}</span>{lk ? <em>{d.pay === m.id && pay ? pay.left : lk}</em> : !w && hint && <kbd>{hint}</kbd>}</button>;
}
