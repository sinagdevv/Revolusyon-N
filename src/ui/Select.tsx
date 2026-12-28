'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Engine } from '@/engine/engine';
import type { Alley, AlleySign } from '@/engine/scenes/alley';
import type { Arenas } from '@/engine/scenes/arenas';
import type { Barangay } from '@/engine/scenes/barangay';
import { sound } from '@/engine/sound';
import { CAST, fighter, type Cat, type Fighter, type Move } from '@/battle/rules/cast';
import { ARENAS, mirrored, next, START, useMatch, type ArenaId, type Level, type Match } from '@/state/match';

const CATS: [Cat, string][] = [['attack', 'Attack'], ['special', 'Special'], ['super', 'Super'], ['defense', 'Defense'], ['movement', 'Movement']];
/** left to right round the fire, so arrow keys and the side arrows follow what you see */
const RING = ['marites', 'hoardencia', 'suga-roll', 'promptita', 'boy-bakal', 'lola-volta', 'mayor-bulsa', 'tomas-tagay'];
const LEVEL_SIGNS: [AlleySign, Level][] = [['lv_easy', 'easy'], ['lv_normal', 'normal'], ['lv_hard', 'hard']], TAGS: Partial<Record<Move['tag'], string>> = { grab: 'Grab', heavy: 'Heavy', generated: 'Generated' };
const css = (f: Fighter) => ({ '--c': f.color }) as React.CSSProperties;
const turns = (n: number) => `${n} turn${n === 1 ? '' : 's'}`;
/** arrow keys move between the buttons of a row */
function arrows(e: React.KeyboardEvent<HTMLElement>) { const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0; if (!d) return; const all = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('button')], i = all.indexOf(document.activeElement as HTMLButtonElement); if (i < 0) return; e.preventDefault(); e.stopPropagation(); all[(i + d + all.length) % all.length].focus(); }

function Moves({ f }: { f: Fighter }) {
  const [cat, setCat] = useState<Cat>('attack');
  return <div className="moves">
    <div role="tablist" aria-label="Moves" onKeyDown={arrows}>{CATS.map(([c, label]) => <button key={c} role="tab" id={`t-${c}`} aria-selected={cat === c} aria-controls="moves" tabIndex={cat === c ? 0 : -1} onFocus={() => setCat(c)} onClick={() => { sound.hover(); setCat(c); }}>{label}</button>)}</div>
    <ul id="moves" role="tabpanel" aria-labelledby={`t-${cat}`}>{f.moves.filter(m => m.cat === cat).map(m => <li key={m.name}><h4>{m.name}</h4><p className="num">{[TAGS[m.tag], m.dmg ? `${m.dmg}${m.hits ? ` × ${m.hits}` : ''} damage` : '', m.lock ? `Locks ${turns(m.lock)}` : ''].filter(Boolean).join(', ')}</p><p>{m.text}</p></li>)}</ul>
  </div>;
}

/** Everything between the main page and the fight: mode, both fighters, arena. The 3D scenes behind it follow these choices. */
export function Select({ e, alley, town, arenas, onLeave }: { e: Engine; alley: Alley; town: Barangay | null; arenas: Arenas | null; onLeave: () => void }) {
  const m = useMatch(), go = useMatch(s => s.go), [seen, setSeen] = useState<string | null>(null), [over, setOver] = useState<string | null>(null), [place, setPlace] = useState<ArenaId>('malacanan'), tag = useRef<HTMLDivElement>(null), box = useRef<HTMLDivElement>(null), dots = useRef<Record<string, HTMLButtonElement | null>>({});
  const picking = m.step === 'p1' || m.step === 'p2', f = seen ? fighter(seen) : null, inArena = m.step === 'arena' || m.step === 'ready', twin = m.step === 'p2' && seen === m.p1;
  const who = m.step === 'p1' ? 'Player 1' : 'Player 2';

  // which 3D scene is on. Every change of scene goes through e.swap, so nothing ever cuts or fades to black
  const where = m.step === 'mode' ? 'alley' : picking ? 'town' : 'arenas', last = useRef<string | null>(null);
  useEffect(() => {
    const came = last.current;
    if (where === 'alley') { e.swap(alley); alley.enter(came !== 'town'); sound.ambience('night'); }
    if (where === 'town' && town) { e.swap(town, came === 'alley' ? 1.1 : .9); town.enter(came === 'alley'); sound.ambience('barangay'); }
    if (where === 'arenas') { if (!arenas) return; const { p1, p2 } = useMatch.getState(); void arenas.fighters(p1!, p2!); e.swap(arenas); arenas.enter(place); sound.ambience(place === 'datacenter' ? 'hall' : 'night'); }
    const t = setTimeout(() => { last.current = where; }); return () => { clearTimeout(t); if (where === 'arenas') arenas?.leave(); };
    // `place` only sets where the arenas open
  }, [where, e, alley, town, arenas]);
  useEffect(() => { if (arenas) arenas.picked = m.step === 'ready'; }, [m.step, arenas, inArena]);
  useEffect(() => { if (inArena || !town) return; town.choose(seen); if (seen) town.tint(seen, twin); }, [seen, twin, town, inArena]);
  useEffect(() => { alley.nextReady = !!town; }, [alley, town]);
  useEffect(() => { if (town) town.hover = over; }, [over, town]);
  // put the keyboard where the next choice is
  useEffect(() => { const q = m.step === 'mode' ? '.sign' : m.step === 'arena' ? '.places [aria-pressed=true]' : m.step === 'ready' ? '.done .main' : '.ring button'; box.current?.querySelector<HTMLElement>(q)?.focus({ preventScroll: true }); }, [m.step]);

  const open = useCallback((id: string | null) => { if (id) sound.press(); setSeen(id); setOver(null); }, []);
  const step = (n: Match) => { sound.press(); setSeen(null); setOver(null); go(n); };
  const [levels, setLevels] = useState(false), [gone, setGone] = useState(false), signs = useRef<Partial<Record<AlleySign, HTMLButtonElement | null>>>({});
  useEffect(() => { alley.levels(levels && m.step === 'mode'); }, [alley, levels, m.step]);
  const back = useCallback(() => {
    if (alley.flying && useMatch.getState().step === 'mode') return; if (levels) { sound.hover(); setLevels(false); signs.current.sign_bot?.focus(); return; }
    if (seen) { sound.hover(); setSeen(null); dots.current[seen]?.focus(); return; } const n = next.back(useMatch.getState()); sound.press(); setOver(null); if (n) go(n); else { go(START); onLeave(); }
  }, [seen, go, onLeave, alley, levels]);
  useEffect(() => { const k = (x: KeyboardEvent) => { if (x.key === 'Escape') { x.preventDefault(); back(); } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [back]);
  // the alley's signs: real buttons laid over them, moved along with the camera
  useEffect(() => { if (m.step !== 'mode') return; let raf = 0; const loop = () => { raf = requestAnimationFrame(loop); for (const [id, b] of Object.entries(signs.current)) { const q = b && alley.rect(id as AlleySign, innerWidth, innerHeight); if (!b) continue; b.style.visibility = q ? 'visible' : 'hidden'; if (!q) continue; const w = Math.max(44, q.w + 8), h = Math.max(LEVEL_SIGNS.some(l => l[0] === id) ? 0 : 44, q.h + 6); b.style.transform = `translate(${q.x + q.w / 2 - w / 2}px,${q.y + q.h / 2 - h / 2}px)`; b.style.width = w + 'px'; b.style.height = h + 'px'; } }; loop(); return () => cancelAnimationFrame(raf); }, [m.step, alley, levels]);
  const leave = (id: AlleySign, n: Match) => { if (alley.flying) return; sound.press(); sound.whip(); setGone(true); alley.fly(id, () => { setGone(false); setLevels(false); go(n); }); };
  const sign = (id: AlleySign, label: string, press: () => void) => <button key={id} ref={b => { signs.current[id] = b; }} className="sign" aria-label={label} onPointerEnter={() => { if (alley.hover !== id) sound.hover(); alley.hover = id; }} onPointerLeave={() => { alley.hover = null; }} onFocus={() => { alley.hover = id; }} onBlur={() => { alley.hover = null; }} onClick={press} />;
  const visit = (id: ArenaId) => { if (id === place) return; sound.whip(); setPlace(id); arenas?.show(id); sound.ambience(id === 'datacenter' ? 'hall' : 'night'); };
  const turn = (d: number) => visit(ARENAS[(ARENAS.findIndex(a => a.id === place) + d + ARENAS.length) % ARENAS.length].id);

  // the name over whoever the pointer is on
  useEffect(() => { if (!picking || !over || seen || !town) return; let raf = 0; const loop = () => { raf = requestAnimationFrame(loop); const p = town.label(over, innerWidth, innerHeight), t = tag.current; if (t && p) t.style.transform = `translate(${Math.min(innerWidth - 90, Math.max(90, p.x))}px,${Math.max(120, p.y)}px) translate(-50%,-100%)`; }; loop(); return () => cancelAnimationFrame(raf); }, [picking, over, seen, town]);
  const spot = (x: React.PointerEvent) => town!.at(x.clientX / innerWidth * 2 - 1, 1 - x.clientY / innerHeight * 2);

  const beside = (d: number) => open(RING[(RING.indexOf(seen!) + d + RING.length) % RING.length]);
  const random = () => { const ids = CAST.map(c => c.id).filter(i => i !== seen); open(ids[Math.floor(Math.random() * ids.length)]); };
  const o = over ? fighter(over) : null;
  return <div ref={box} className="select" data-step={m.step} data-seen={f ? '' : undefined}>
    {picking && <div className="catch" data-hot={over ? '' : undefined} onPointerMove={x => { if (x.pointerType === 'touch') return; const id = spot(x); if (id !== over) { if (id) sound.hover(); setOver(id); } }} onPointerLeave={() => setOver(null)} onClick={x => { const id = spot(x as unknown as React.PointerEvent); if (id && id !== seen) open(id); else if (!id && seen) back(); }} />}
    <header>{!gone && <button className="back" onClick={back}><span aria-hidden="true">‹ </span>Back</button>}
      {m.step === 'mode' && !gone && <h2>{levels ? 'How tough a bot?' : 'Who\'s fighting?'}</h2>}
      {picking && !f && <h2>{m.mode === 'bot' ? (m.step === 'p1' ? 'Choose your fighter' : 'Choose who you fight') : `${who}, choose your fighter`}</h2>}
      {m.step === 'arena' && <h2>Choose the arena</h2>}
      {picking && !f && <button className="back random" onClick={random}>Random</button>}
    </header>

    {m.step === 'mode' && !gone && <nav aria-label="Who's fighting?" onKeyDown={arrows}>
      {sign('sign_bot', 'Versus bot, 1 player', () => { sound.press(); setLevels(v => !v); })}{levels && LEVEL_SIGNS.map(([id, l]) => sign(id, `Bot: ${l}`, () => leave(id, next.mode(m, 'bot', l))))}{sign('sign_pvp', 'Player versus player, 2 players', () => leave('sign_pvp', next.mode(m, 'pvp')))}</nav>}

    {picking && o && !f && <div ref={tag} className="tag" style={css(o)} aria-hidden="true"><b>{o.name}</b>{o.title && <span>{o.title}</span>}{m.step === 'p2' && m.p1 === o.id && <span>{m.mode === 'pvp' ? 'Player 1 has this one' : 'Your fighter'}</span>}</div>}
    {picking && f && <section className="card" style={css(f)} aria-label={f.name}>
      <div className="head"><h2>{f.name}</h2>{f.title && <p className="title">{f.title}</p>}</div>
      <div className="passive"><h3>{f.passive.name}</h3><p>{f.passive.text}</p></div>
      <Moves f={f} key={f.id} />
      <div className="act"><button className="btn main pick" onClick={() => step(next.fighter(m, f.id))}>{m.step === 'p2' && m.mode === 'bot' ? 'Fight against' : 'Select'} {f.name}</button><button className="btn" aria-label="Previous fighter" onClick={() => beside(-1)}>‹</button><button className="btn" aria-label="Next fighter" onClick={() => beside(1)}>›</button></div>
    </section>}
    {/* the fighters themselves are the buttons; these stand in for them on the keyboard and in screen readers */}
    {picking && <nav className="ring" aria-label="Fighters" onKeyDown={arrows}>{RING.map(id => { const c = fighter(id); return <button key={id} ref={b => { dots.current[id] = b; }} aria-pressed={seen === id} aria-label={c.name + (m.p1 === id && m.step === 'p2' ? `, picked by ${m.mode === 'pvp' ? 'player 1' : 'you'}` : '')} onFocus={x => { if (x.currentTarget.matches(':focus-visible')) setOver(id); }} onBlur={() => setOver(null)} onClick={() => open(id)} />; })}</nav>}

    {inArena && !arenas && <p className="center" role="status">Loading the arenas</p>}
    {inArena && arenas && <footer className="venue">
      <p className="versus"><b style={css(fighter(m.p1!))}>{fighter(m.p1!).name}</b> vs <b style={css(fighter(m.p2!))}>{fighter(m.p2!).name}</b>{mirrored(m) && ' in blue'}</p>
      {m.step === 'arena' ? <><h2 key={place}>{ARENAS.find(a => a.id === place)!.name}</h2>
        <nav className="places" aria-label="Arenas" onKeyDown={x => { const d = x.key === 'ArrowRight' ? 1 : x.key === 'ArrowLeft' ? -1 : 0; if (d) { x.preventDefault(); turn(d); const i = ARENAS.findIndex(a => a.id === place); x.currentTarget.querySelectorAll('button')[(i + d + 3) % 3].focus(); } }}>{ARENAS.map(a => <button key={a.id} aria-pressed={a.id === place} onClick={() => visit(a.id)}>{a.name}</button>)}</nav>
        <button className="btn main" onClick={() => step(next.arena(m, place))}>Fight here</button></>
        : <div className="done"><h2>The fight comes next</h2><p>Battle is the next part to be built.</p><div><button className="btn" onClick={() => { go(START); setSeen(null); onLeave(); }}>Main page</button><button className="btn main" onClick={() => step({ ...START, step: 'p1', mode: m.mode, level: m.level })}>Pick again</button></div></div>}
    </footer>}
  </div>;
}
