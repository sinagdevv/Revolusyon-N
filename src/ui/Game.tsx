'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Engine } from '@/engine/engine';
import { Crossing, type SignId } from '@/engine/scenes/crossing';
import { Alley } from '@/engine/scenes/alley';
import { Barangay } from '@/engine/scenes/barangay';
import { Cafe } from '@/engine/scenes/cafe';
import { Arenas } from '@/engine/scenes/arenas';
import { Battle } from '@/battle/battle';
import { Suntukan as Brawl } from '@/suntukan/stage';
import { sound } from '@/engine/sound';
import { music } from '@/audio';
import { useSettings } from '@/state/settings';
import { next, START, useMatch } from '@/state/match';
import { useProgress } from '@/training/progress';
import { TUTORIAL } from '@/training/scenario';
import { last as lastStage } from './stages/last';
import { Fight } from './Fight';
import { Intro } from './Intro';
import { Options } from './Options';
import { Select } from './Select';
import { Subtitles } from './Subtitles';
import { Suntukan } from './Suntukan';
import { NavOverlay } from './menu/NavOverlay';
import { useGamepadNav } from './menu/useGamepadNav';
import { LoadingBar } from './menu/Loading';
import { fightLoad, sceneLoad } from './menu/loadSource';
import { HintayanPause } from './menu/Pause';
import { ControlsGuide, quickStartSeen } from './onboarding/QuickStart';
import { presetPatch } from './settings/presets';
import { tierLabel, useTier } from './settings/tier';

type Screen = 'loading' | 'menu' | 'diving' | 'select' | 'fight' | 'error';
const SIGNS: [SignId, string][] = [['options', 'Options'], ['start', 'Huss it out']];

export function Game() {
  const root = useRef<HTMLElement>(null), closing = useRef(false), done = useRef(() => {}), host = useRef<HTMLDivElement>(null), eng = useRef<Engine | null>(null), city = useRef<Crossing | null>(null), btns = useRef<Partial<Record<SignId, HTMLButtonElement | null>>>({});
  const [screen, setScreen] = useState<Screen>('loading'), [intro, setIntro] = useState<'on' | 'leaving' | 'done'>('on'), [open, setOpen] = useState(false), [tries, setTries] = useState(0), [alley, setAlley] = useState<Alley | null>(null), [cafe, setCafe] = useState<Cafe | null>(null), [town, setTown] = useState<Barangay | null>(null), [arenas, setArenas] = useState<Arenas | null>(null), [engine, setEngine] = useState<Engine | null>(null), ready = useRef(false), broken = useRef(false), step = useMatch(m => m.step), [fight, setFight] = useState<Battle | Brawl | null>(null), bout = useRef<Battle | Brawl | null>(null), [tipped, setTipped] = useState(false), game = useMatch(m => m.game), mode = useMatch(m => m.mode), [paused, setPaused] = useState(false);
  useGamepadNav(screen !== 'fight' || paused);

  // the intro film has the machine to itself: the crossing isn't drawn, and the next scenes don't load, until it ends
  const gate = () => { let go = () => {}; const done = new Promise<void>(r => { go = r; }), g = { yes: false, done, open: () => { g.yes = true; go(); } }; return g; }, opened = useRef<ReturnType<typeof gate>>(null!); opened.current ??= gate();
  const reveal = () => { opened.current.open(); if (eng.current) eng.current.paused = false; };

  useEffect(() => {
    let stop = () => {}, live = true, raf = 0, later = 0, l: Alley | undefined, k: Cafe | undefined, b: Barangay | undefined, a: Arenas | undefined; broken.current = ready.current = false; useMatch.getState().go(START); void useSettings.persist.rehydrate(); void useProgress.persist.rehydrate(); let e: Engine;
    // a fresh canvas each time: letting go of the old one is the only way to hand all its graphics memory back
    const cv = document.createElement('canvas'); cv.className = 'stage'; host.current!.replaceChildren(cv);
    try { e = eng.current = new Engine(cv); e.paused = !opened.current.yes; } catch (x) { console.error(x); setScreen('error'); return; }
    // the Auto governor's current tier, for the Settings screen (ponytail: reads the engine's private factor; swap for Agent 1's perf API)
    const gov = window.setInterval(() => useTier.getState().set(tierLabel((e as unknown as { auto: number }).auto, e.ms)), 1000); stop = () => clearInterval(gov);
    Crossing.load(e).then(async c => { if (live) { e.stage = c; c.update(.001, 0); await e.warm(c.scene); if (live) { e.once(); } } return c; }).then(c => {
      if (!live) return c.dispose(); city.current = c; e.stage = c; setScreen('menu'); setEngine(e); c.nextReady = false;
      // the alley, the café, the barangay, then the arenas load behind the menu
      later = window.setTimeout(async () => { await opened.current.done; if (!live) return; e.loading = true; try { l = await Alley.load(e); if (!live) return l.dispose(); setAlley(l); ready.current = c.nextReady = true; k = await Cafe.load(e); if (!live) return k.dispose(); setCafe(k); b = await Barangay.load(e); if (!live) return b.dispose(); setTown(b); if (process.env.NODE_ENV === 'development') Object.assign(window, { alley: l, cafe: k, town: b }); a = await Arenas.load(e); if (!live) return a.dispose(); setArenas(a); if (process.env.NODE_ENV === 'development') Object.assign(window, { arenas: a }); e.loading = false; } catch (x) { console.error(x); if (live) { broken.current = true; c.nextReady = true; if (e.stage !== c) setScreen('error'); } } }, 900);
      if (process.env.NODE_ENV === 'development') Object.assign(window, { rev: { e, city: c }, snd: sound });
      // the real buttons ride on top of the signs as the camera moves
      const follow = () => { raf = requestAnimationFrame(follow); const p = c.optionsView; root.current?.style.setProperty('--p', p.toFixed(4)); if (closing.current && p < .3) { closing.current = false; done.current(); } const w = innerWidth, h = innerHeight; for (const [id] of SIGNS) { const b = btns.current[id], r = b && c.rect(id, w, h); if (!b || !r) continue; const loose = r.x + r.w * .2 < 0 || r.x + r.w * .8 > w; b.classList.toggle('loose', loose); if (loose) { b.style.cssText = ''; continue; } const bw = Math.max(48, r.w + 16), bh = Math.max(48, r.h + 16); b.style.transform = `translate(${r.x + r.w / 2 - bw / 2}px,${r.y + r.h / 2 - bh / 2}px)`; b.style.width = bw + 'px'; b.style.height = bh + 'px'; } }; follow();
    }).catch(x => { console.error(x); if (live) setScreen('error'); });
    const wake = () => sound.wake(); addEventListener('pointerdown', wake); addEventListener('keydown', wake); sound.ambience('street'); music.play('menu', 'menu');
    return () => { stop(); live = false; cancelAnimationFrame(raf); clearTimeout(later); removeEventListener('pointerdown', wake); removeEventListener('keydown', wake); sound.ambience(null); const c = city.current; bout.current?.dispose(); bout.current = null; setFight(null); city.current = null; eng.current = null; e.dispose(); c?.dispose(); l?.dispose(); k?.dispose(); b?.dispose(); a?.dispose(); e.gl.forceContextLoss(); cv.remove(); };
  }, [tries]);

  // Hintayan pause: Esc (when nothing else wanted it) or the Pause button; the world stops while it is open
  const hz = screen === 'fight' && fight instanceof Battle && fight.match.mode !== 'training';
  useEffect(() => { if (!hz) { setPaused(false); return; } const on = () => setPaused(true), k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.repeat) setTimeout(() => { if (!e.defaultPrevented) on(); }); }; addEventListener('rev:pause', on); addEventListener('keydown', k); return () => { removeEventListener('rev:pause', on); removeEventListener('keydown', k); }; }, [hz]);
  useEffect(() => { const e = eng.current; if (!paused || !e) return; e.paused = true; return () => { e.paused = false; }; }, [paused]);
  // everything is picked: build the fight in the arena that is already on screen, then cut to it
  useEffect(() => {
    if (step !== 'ready' || screen !== 'select' || !engine || !arenas) return; if (useMatch.getState().game === 'suntukan' && !tipped && !quickStartSeen()) return; let live = true; const m = useMatch.getState();
    // the tutorial skips the stage screen, so its stage may not be loaded yet
    Promise.resolve(m.drill === 'tutorial' ? arenas.show(m.arena!) : true).then((): Promise<Battle | Brawl> => (m.game === 'suntukan' ? Brawl : Battle).load(engine, arenas.place(m.arena!), m)).then(b => { if (!live) return b.dispose(); bout.current = b; setFight(b); engine.swap(b, .8); arenas.leave(); setScreen('fight'); if (process.env.NODE_ENV === 'development') Object.assign(window, { fight: b }); }, x => { console.error(x); if (live) setScreen('error'); });
    return () => { live = false; };
  }, [step, screen, engine, arenas, tipped]);
  const endFight = () => { const b = bout.current; bout.current = null; setFight(null); if (b) setTimeout(() => b.dispose(), 0); };
  const toFighters = () => { setPaused(false); const { mode, level, game } = useMatch.getState(); useMatch.getState().go({ ...START, step: 'p1', mode, level, game }); setScreen('select'); endFight(); music.play('select', 'select'); };
  const toMenu = () => { setPaused(false); back(); useMatch.getState().go(START); endFight(); };

  const hover = (id: SignId | null) => { const c = city.current; if (!c || c.diving) return; if (id && c.hover !== id) sound.hover(); c.hover = id; };
  const press = (id: SignId) => { sound.press(); if (id === 'options') { closing.current = false; city.current!.focusOptions(true); return setOpen(true); } setScreen('diving'); sound.dive(); city.current!.dive(() => { setScreen(ready.current && !broken.current ? 'select' : 'error'); }); };
  // Options > Replay tutorial: close the panel and dive straight into the tutorial fight
  const replay = () => { const c = city.current; if (!c || c.diving || !ready.current || broken.current) return; setOpen(false); c.focusOptions(false); lastStage.id = TUTORIAL.arena; useMatch.getState().go(next.drill(START, 'tutorial')); setScreen('diving'); sound.dive(); c.dive(() => { setScreen(ready.current && !broken.current ? 'select' : 'error'); }); };
  const close = useCallback(() => { setOpen(false); requestAnimationFrame(() => btns.current.options?.focus()); }, []);
  useEffect(() => { done.current = close; }, [close]);
  const back = () => { const c = city.current, e = eng.current; if (!c || !e) return; e.swap(c); c.reset(); sound.ambience('street'); music.play('menu', 'menu'); setScreen('menu'); requestAnimationFrame(() => btns.current.start?.focus()); };
  const arrows = (e: React.KeyboardEvent, i: number) => { const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0; if (d) { e.preventDefault(); btns.current[SIGNS[(i + d + SIGNS.length) % SIGNS.length][0]]?.focus(); } };

  return <main ref={root} data-open={open || undefined}>
    <h1 className="sr">Revolusyon</h1>
    <div ref={host} className="view" aria-hidden="true" data-off={screen === 'loading' || undefined} />
    {screen === 'menu' && intro !== 'on' && <nav aria-label="Main menu">{SIGNS.map(([id, label], i) => <button key={id} ref={b => { btns.current[id] = b; }} className="sign" aria-label={label} onPointerEnter={() => hover(id)} onPointerLeave={() => hover(null)} onFocus={() => hover(id)} onBlur={() => hover(null)} onKeyDown={e => arrows(e, i)} onClick={() => press(id)}><span aria-hidden="true">{label}</span></button>)}</nav>}
    {screen === 'menu' && intro !== 'on' && !open && <p className="nav-hints solo" aria-hidden="true"><span><kbd>Arrows / D-pad</kbd> Choose</span><span><kbd>Enter / A</kbd> Confirm</span></p>}
    {open && <Options onReplay={replay} onLeave={() => { closing.current = true; city.current?.focusOptions(false); }} />}
    {/* the camera comes down over the crossing as the intro flies out of the fire */}
    {intro !== 'done' && screen !== 'error' && <Intro key={tries} ready={screen === 'menu'} onHeld={reveal} onLeave={() => { city.current?.reset(); setIntro('leaving'); }} onDone={() => setIntro('done')} />}
    {screen === 'error' && <div className="center" role="alert"><h2>The street didn&apos;t load</h2><p>Check your connection, and that this browser has 3D graphics (WebGL) turned on.</p><p>If this device cannot draw 3D well, Low settings use far less graphics power.</p><button className="btn" onClick={() => { useSettings.getState().set(presetPatch('low')); setScreen('loading'); setIntro('on'); setAlley(null); setCafe(null); setTown(null); setArenas(null); setTries(t => t + 1); }}>Use Low settings and try again</button><button className="btn main" onClick={() => { setScreen('loading'); setIntro('on'); setAlley(null); setCafe(null); setTown(null); setArenas(null); setTries(t => t + 1); }}>Try again</button></div>}
    {screen === 'select' && engine && alley && <Select e={engine} alley={alley} cafe={cafe} town={town} arenas={arenas} onLeave={back} />}
    {screen === 'fight' && fight && (fight instanceof Brawl ? <Suntukan b={fight} onFighters={toFighters} onMenu={toMenu} /> : <Fight b={fight} onFighters={toFighters} onMenu={toMenu} />)}
    {hz && !paused && <button className="hz-btn" onClick={() => setPaused(true)}>Pause <kbd>Esc</kbd></button>}
    {hz && paused && <HintayanPause onResume={() => setPaused(false)} onMenu={toMenu} />}
    {screen === 'select' && <NavOverlay />}
    {screen === 'select' && step === 'ready' && !fight && <LoadingBar {...fightLoad} center />}
    {screen === 'menu' && intro !== 'on' && !arenas && !broken.current && <LoadingBar {...sceneLoad([alley, cafe, town, arenas].filter(Boolean).length)} />}
    {screen === 'select' && step === 'ready' && game === 'suntukan' && !tipped && !quickStartSeen() && <ControlsGuide first pvp={mode === 'pvp'} onClose={() => setTipped(true)} />}
    <Subtitles />
  </main>;
}

