'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Engine } from '@/engine/engine';
import type { Alley, AlleySign } from '@/engine/scenes/alley';
import type { Arenas } from '@/engine/scenes/arenas';
import type { Barangay } from '@/engine/scenes/barangay';
import type { Cafe } from '@/engine/scenes/cafe';
import { sound } from '@/engine/sound';
import { voice } from '@/voice';
import { audio, music } from '@/audio';
import { CAST, fighter, type Cat, type Fighter, type Move } from '@/battle/rules/cast';
import { canFight, KITS } from '@/battle/rules/rules';
import { mirrored, next, START, useMatch, type Level, type Match } from '@/state/match';
import type { Drill } from '@/training/scenario';
import { useProgress } from '@/training/progress';
import { CafeSigns } from './CafeSigns';
import './card.css';
import { PassiveIcon } from './passives';
import { SkillIcon } from './icons/SkillIcon';
import { StageSelect } from './stages/StageSelect';
import { last as lastStage } from './stages/last';

const CATS: [Cat, string][] = [['attack', 'Attack'], ['special', 'Special'], ['super', 'Super'], ['defense', 'Defense'], ['movement', 'Movement']];
/** left to right round the fire, so arrow keys and the side arrows follow what you see */
const RING = ['marites', 'hoardencia', 'suga-roll', 'promptita', 'boy-bakal', 'lola-volta', 'mayor-bulsa', 'tomas-tagay'];
const DRILL_SIGNS: [AlleySign, Drill, string][] = [['tr_tutorial', 'tutorial', 'Training: tutorial'], ['tr_free', 'free', 'Training: free practice']];
const LEVEL_SIGNS: [AlleySign, Level][] = [['lv_easy', 'easy'], ['lv_normal', 'normal'], ['lv_hard', 'hard']], TAGS: Partial<Record<Move['tag'], string>> = { grab: 'Grab', heavy: 'Heavy', generated: 'Generated' };
const css = (f: Fighter) => ({ '--c': f.color }) as React.CSSProperties;
const turns = (n: number) => `${n} turn${n === 1 ? '' : 's'}`;
/** arrow keys move between the buttons of a row */
function arrows(e: React.KeyboardEvent<HTMLElement>) { const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0; if (!d) return; const all = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('button')], i = all.indexOf(document.activeElement as HTMLButtonElement); if (i < 0) return; e.preventDefault(); e.stopPropagation(); all[(i + d + all.length) % all.length].focus(); }

/** the icon library is keyed by rules-kit skill id; the card's cast data has none, so match by name, else by position */
const sid = (f: Fighter, m: Move) => { const k = KITS[f.id]?.moves ?? []; return (k.find(x => x.name === m.name || x.own === m.name) ?? k.filter(x => (x.cat as string) === m.cat)[f.moves.filter(x => x.cat === m.cat).indexOf(m)])?.id ?? ''; };
function Moves({ f, town }: { f: Fighter; town: Barangay | null }) {
  const wait = useRef(0), demo = (id: string, now = false) => { clearTimeout(wait.current); const go = () => town?.demo(id); if (now) go(); else wait.current = window.setTimeout(go, 100); };
  useEffect(() => () => clearTimeout(wait.current), []);
  const [cat, setCat] = useState<Cat>('attack');
  return <div className="moves">
    <div role="tablist" aria-label="Moves" onKeyDown={arrows}>{CATS.map(([c, label]) => <button key={c} role="tab" id={`t-${c}`} aria-selected={cat === c} aria-controls="moves" tabIndex={cat === c ? 0 : -1} onFocus={() => setCat(c)} onClick={() => { sound.hover(); setCat(c); }}>{label}</button>)}</div>
    <ul id="moves" role="tabpanel" onPointerLeave={() => demo('', true)} aria-labelledby={`t-${cat}`}>{f.moves.filter(m => m.cat === cat).map(m => <li key={m.name} tabIndex={0} onPointerEnter={() => demo(sid(f, m))} onFocus={() => demo(sid(f, m))}><span className="mico"><SkillIcon fighter={f.id} skill={sid(f, m)} state="available" size={56} /></span><h4>{m.name}</h4><p className="num">{[TAGS[m.tag], m.lock ? `Locks ${turns(m.lock)}` : ''].filter(Boolean).map(s => <span key={s}>{s}</span>)}{m.dmg ? <b className="dmg">{m.dmg}{m.hits ? ` × ${m.hits}` : ''}<small> damage</small></b> : null}</p><p>{m.text}</p></li>)}</ul>
  </div>;
}

/** Everything between the main page and the fight: who plays, which game, both fighters, arena. The 3D scenes behind it follow these choices. */
export function Select({ e, alley, cafe, town, arenas, onLeave }: { e: Engine; alley: Alley; cafe: Cafe | null; town: Barangay | null; arenas: Arenas | null; onLeave: () => void }) {
  const m = useMatch(), go = useMatch(s => s.go), [seen, setSeen] = useState<string | null>(null), [over, setOver] = useState<string | null>(null), tag = useRef<HTMLDivElement>(null), box = useRef<HTMLDivElement>(null), dots = useRef<Record<string, HTMLButtonElement | null>>({});
  const picking = m.step === 'p1' || m.step === 'p2', f = seen ? fighter(seen) : null, inArena = m.step === 'arena' || m.step === 'ready', twin = m.step === 'p2' && seen === m.p1;
  const who = m.step === 'p1' ? 'Player 1' : 'Player 2';

  // which 3D scene is on. Every change of scene goes through e.swap, so nothing ever cuts or fades to black
  const where = m.step === 'mode' ? 'alley' : m.step === 'game' ? 'cafe' : picking ? 'town' : 'arenas', last = useRef<string | null>(null);
  useEffect(() => {
    const came = last.current;
    if (where === 'alley') { e.swap(alley); alley.enter(came === null || came === 'arenas'); sound.ambience('night'); music.play('menu', 'mode'); }
    if (where === 'cafe' && cafe) { e.swap(cafe, 1.1); cafe.enter(came === 'alley'); sound.ambience('night'); music.play('menu', 'mode'); }
    if (where === 'town' && town) { if (e.stage !== town) { const on = came === 'alley' || came === 'cafe'; e.swap(town, on ? 1.1 : .9); town.enter(on); } /* else: walked in from the café, and already there */ sound.ambience('barangay'); music.play('select', 'select'); }
    if (where === 'arenas') { if (!arenas) return; const { p1, p2 } = useMatch.getState(); void arenas.fighters(p1!, p2!); e.swap(arenas); arenas.enter(lastStage.id); }
    const t = setTimeout(() => { last.current = where; }); return () => { clearTimeout(t); if (where === 'arenas') arenas?.leave(); };
  }, [where, e, alley, cafe, town, arenas]);
  useEffect(() => { if (arenas) arenas.picked = m.step === 'ready'; }, [m.step, arenas, inArena]);
  useEffect(() => { if (inArena || !town) return; town.choose(seen); if (seen) town.tint(seen, twin); }, [seen, twin, town, inArena]);
  useEffect(() => { if (cafe) cafe.gate = town; }, [cafe, town]);
  useEffect(() => { if (town) town.hover = over; }, [over, town]);
  useEffect(() => { if (picking && over) voice.hover(over); else voice.hoverEnd(); }, [over, picking]);
  useEffect(() => { if (m.step === 'p1') voice.announce('select', .6, 90000); return () => voice.hoverEnd(); }, [m.step]);
  // put the keyboard where the next choice is
  useEffect(() => { const q = m.step === 'mode' || m.step === 'game' ? '.sign' : m.step === 'arena' ? '.stagesel .tile[aria-pressed=true]' : m.step === 'ready' ? '.done .main' : '.ring button'; box.current?.querySelector<HTMLElement>(q)?.focus({ preventScroll: true }); }, [m.step]);

  const open = useCallback((id: string | null) => { if (id) { sound.fighterHover(); void audio.preloadFighter(id); } setSeen(id); setOver(null); }, []);
  const step = (n: Match) => { const picked = m.step === 'p1' ? n.p1 : m.step === 'p2' ? n.p2 : null; if (picked) { sound.fighterLock(picked); voice.pick(picked); } else { sound.confirm(); sound.accent(); } setSeen(null); setOver(null); go(n); };
  const [levels, setLevels] = useState(false), [drills, setDrills] = useState(false), [gone, setGone] = useState(false), signs = useRef<Partial<Record<AlleySign, HTMLButtonElement | null>>>({});
  useEffect(() => { alley.levels(levels && m.step === 'mode'); alley.drills(drills && m.step === 'mode'); }, [alley, levels, drills, m.step]);
  const back = useCallback(() => {
    if (alley.flying && useMatch.getState().step === 'mode' || cafe?.flying) return; if (levels) { sound.hover(); setLevels(false); signs.current.sign_bot?.focus(); return; } if (drills) { sound.hover(); setDrills(false); signs.current.sign_training?.focus(); return; }
    if (seen) { sound.hover(); setSeen(null); dots.current[seen]?.focus(); return; } const n = next.back(useMatch.getState()); sound.press(); setOver(null); if (n) go(n); else { go(START); onLeave(); }
  }, [seen, go, onLeave, alley, cafe, levels, drills]);
  useEffect(() => { const k = (x: KeyboardEvent) => { if (x.key === 'Escape') { x.preventDefault(); back(); } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [back]);
  // the alley's signs: real buttons laid over them, moved along with the camera
  useEffect(() => { if (m.step !== 'mode') return; let raf = 0; const loop = () => { raf = requestAnimationFrame(loop); for (const [id, b] of Object.entries(signs.current)) { const q = b && alley.rect(id as AlleySign, innerWidth, innerHeight); if (!b) continue; b.style.visibility = q ? 'visible' : 'hidden'; if (!q) continue; const w = Math.max(44, q.w + 8), h = Math.max(LEVEL_SIGNS.some(l => l[0] === id) || DRILL_SIGNS.some(l => l[0] === id) ? 0 : 44, q.h + 6); b.style.transform = `translate(${q.x + q.w / 2 - w / 2}px,${q.y + q.h / 2 - h / 2}px)`; b.style.width = w + 'px'; b.style.height = h + 'px'; } }; loop(); return () => cancelAnimationFrame(raf); }, [m.step, alley, levels, drills]);
  // the way out of the alley leads to the café, or for training straight to the barangay: wait for whichever it is
  const flight = useRef(false); useEffect(() => { alley.nextReady = flight.current ? !!town : !!cafe; }, [alley, cafe, town]);
  const leave = (id: AlleySign, n: Match) => { if (alley.flying) return; sound.press(); sound.whip(); setGone(true); flight.current = n.mode === 'training'; alley.nextReady = flight.current ? !!town : !!cafe; alley.fly(id, () => { setGone(false); setLevels(false); setDrills(false); go(n); }); };
  const sign = (id: AlleySign, label: string, press: () => void) => <button key={id} ref={b => { signs.current[id] = b; }} className="sign" aria-label={label} onPointerEnter={() => { if (alley.hover !== id) sound.hover(); alley.hover = id; }} onPointerLeave={() => { alley.hover = null; }} onFocus={() => { alley.hover = id; }} onBlur={() => { alley.hover = null; }} onClick={press} />;

  // the name over whoever the pointer is on
  useEffect(() => { if (!picking || !over || seen || !town) return; let raf = 0; const loop = () => { raf = requestAnimationFrame(loop); const p = town.label(over, innerWidth, innerHeight), t = tag.current; if (t && p) t.style.transform = `translate(${Math.min(innerWidth - 90, Math.max(90, p.x))}px,${Math.max(120, p.y)}px) translate(-50%,-100%)`; }; loop(); return () => cancelAnimationFrame(raf); }, [picking, over, seen, town]);
  const spot = (x: React.PointerEvent) => town!.at(x.clientX / innerWidth * 2 - 1, 1 - x.clientY / innerHeight * 2);

  const beside = (d: number) => open(RING[(RING.indexOf(seen!) + d + RING.length) % RING.length]);
  const random = () => { const ids = CAST.map(c => c.id).filter(i => i !== seen && canFight(i)); open(ids[Math.floor(Math.random() * ids.length)]); };
  const o = over ? fighter(over) : null;
  return <div ref={box} className="select" data-step={m.step} data-seen={f ? '' : undefined}>
    {picking && <div className="catch" data-hot={over ? '' : undefined} onPointerMove={x => { if (x.pointerType === 'touch') return; const id = spot(x); if (id !== over) { if (id) sound.hover(); setOver(id); } }} onPointerLeave={() => setOver(null)} onClick={x => { const id = spot(x as unknown as React.PointerEvent); if (id && id !== seen) open(id); else if (!id && seen) back(); }} />}
    {!inArena && <header>{!gone && <button className="back" onClick={back}><span aria-hidden="true">‹ </span>Back</button>}
      {m.step === 'mode' && !gone && <h2>{levels ? 'How tough a bot?' : drills ? 'Training' : 'Who\'s fighting?'}</h2>}
      {m.step === 'game' && !gone && <h2>What&apos;s the game?</h2>}
      {picking && !f && <h2>{m.mode !== 'pvp' ? (m.step === 'p1' ? 'Choose your fighter' : 'Choose who you fight') : `${who}, choose your fighter`}</h2>}
      {picking && !f && <button className="back random" onClick={random}>Random</button>}
    </header>}

    {m.step === 'mode' && !gone && <nav aria-label="Who's fighting?" onKeyDown={arrows}>
      {sign('sign_bot', 'Versus bot, 1 player', () => { sound.press(); setDrills(false); setLevels(v => !v); })}{levels && LEVEL_SIGNS.map(([id, l]) => sign(id, `Bot: ${l}`, () => leave(id, next.mode(m, 'bot', l))))}{sign('sign_training', 'Training, tutorial and free practice', () => { sound.press(); setLevels(false); setDrills(v => !v); })}{drills && DRILL_SIGNS.map(([id, d, label]) => sign(id, label, () => { const first = !useProgress.getState().seen; if (first) useProgress.getState().mark({ seen: true }); const n = next.drill(m, first ? 'tutorial' : d); if (n.arena) lastStage.id = n.arena; leave(id, n); }))}{sign('sign_pvp', 'Player versus player, 2 players', () => leave('sign_pvp', next.mode(m, 'pvp')))}</nav>}

    {m.step === 'game' && cafe && <CafeSigns cafe={cafe} busy={setGone} onPick={g => go(next.game(useMatch.getState(), g))} />}

    {picking && o && !f && <div ref={tag} className="tag" style={css(o)} aria-hidden="true"><b>{o.name}</b>{o.title && <span>{o.title}</span>}{m.step === 'p2' && m.p1 === o.id && <span>{m.mode === 'pvp' ? 'Player 1 has this one' : 'Your fighter'}</span>}</div>}
    {picking && f && <section className="card" data-f={f.id} style={css(f)} aria-label={f.name}>
      <div className="head" style={{ ['--art' as string]: `url(/portraits/${f.id}.webp)` }}><img className="cportrait" src={`/portraits/${f.id}.webp`} alt="" draggable={false} /><h2 data-long={f.name.length > 14 ? '' : undefined}>{f.name}</h2>{f.title && <p className="title">{f.title}</p>}</div>
      <div className="passive"><PassiveIcon id={f.id} /><h3>{f.passive.name}</h3><p>{f.passive.text}</p></div>
      <Moves f={f} town={town} key={f.id} />
      <div className="act"><button className="btn main pick" disabled={!canFight(f.id)} onClick={() => { (town as { confirm?: (id: string) => void } | null)?.confirm?.(f.id); step(next.fighter(m, f.id)); }}>{!canFight(f.id) ? 'Not ready to fight yet' : `${m.step === 'p2' && m.mode !== 'pvp' ? 'Fight against' : 'Select'} ${f.name}`}</button><button className="btn" aria-label="Previous fighter" onClick={() => beside(-1)}>‹</button><button className="btn" aria-label="Next fighter" onClick={() => beside(1)}>›</button></div>
    </section>}
    {/* the fighters themselves are the buttons; these stand in for them on the keyboard and in screen readers */}
    {picking && <nav className="ring" aria-label="Fighters" onKeyDown={arrows}>{RING.map(id => { const c = fighter(id); return <button key={id} ref={b => { dots.current[id] = b; }} aria-pressed={seen === id} aria-label={c.name + (m.p1 === id && m.step === 'p2' ? `, picked by ${m.mode === 'pvp' ? 'player 1' : 'you'}` : '')} onFocus={x => { if (x.currentTarget.matches(':focus-visible')) setOver(id); }} onBlur={() => setOver(null)} onClick={() => open(id)} />; })}</nav>}

    {/* the roster: eight portraits rendered from the game models; the selected one lifts, P1's pick is marked in the second round */}
    {picking && <div className="roster" role="group" aria-label="Roster">{RING.map(id => { const c = fighter(id), mine = m.step === 'p2' && m.p1 === id; return <button key={id} type="button" className="rtile" style={css(c)} data-on={(seen ?? over) === id ? '' : undefined} aria-label={c.name} onPointerEnter={() => { if (id !== over) { sound.hover(); setOver(id); } }} onPointerLeave={() => setOver(null)} onClick={() => open(id)}><img src={`/portraits/${id}.webp`} alt="" draggable={false} /><span>{c.name.split(' ')[0]}</span>{mine ? <i>{m.mode === 'pvp' ? 'P1' : 'YOU'}</i> : null}</button>; })}<button type="button" className="rtile rrand" onClick={random}><b aria-hidden="true">?</b><span>Random</span></button></div>}
    {inArena && !arenas && <><button className="back" style={{ position: 'absolute', left: 'var(--pad)', top: 'var(--pad)', zIndex: 5 }} onClick={back}><span aria-hidden="true">‹ </span>Back</button><p className="center" role="status">Loading the arenas</p></>}
    {inArena && arenas && <StageSelect arenas={arenas} locked={m.step === 'ready'} onBack={back} onPick={id => { setSeen(null); setOver(null); go(next.arena(useMatch.getState(), id)); }} />}
  </div>;
}
