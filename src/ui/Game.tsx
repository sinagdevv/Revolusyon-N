'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Engine } from '@/engine/engine';
import { Crossing, type SignId } from '@/engine/scenes/crossing';
import { sound } from '@/engine/sound';
import { useSettings } from '@/state/settings';
import { Options } from './Options';

type Screen = 'loading' | 'menu' | 'diving' | 'street' | 'error';
const SIGNS: [SignId, string][] = [['options', 'Options'], ['start', 'Huss it out']];

export function Game() {
  const root = useRef<HTMLElement>(null), closing = useRef(false), done = useRef(() => {}), cv = useRef<HTMLCanvasElement>(null), eng = useRef<Engine | null>(null), city = useRef<Crossing | null>(null), btns = useRef<Partial<Record<SignId, HTMLButtonElement | null>>>({});
  const [screen, setScreen] = useState<Screen>('loading'), [open, setOpen] = useState(false), [tries, setTries] = useState(0);

  useEffect(() => {
    let live = true, raf = 0; void useSettings.persist.rehydrate(); let e: Engine;
    try { e = eng.current = new Engine(cv.current!); } catch (x) { console.error(x); setScreen('error'); return; }
    Crossing.load(e).then(c => {
      if (!live) return c.dispose(); city.current = c; e.stage = c; setScreen('menu'); if (process.env.NODE_ENV === 'development') Object.assign(window, { rev: { e, city: c } });
      // the real buttons ride on top of the signs as the camera moves
      const follow = () => { raf = requestAnimationFrame(follow); const p = c.optionsView; root.current?.style.setProperty('--p', p.toFixed(4)); if (closing.current && p < .3) { closing.current = false; done.current(); } const w = innerWidth, h = innerHeight; for (const [id] of SIGNS) { const b = btns.current[id], r = b && c.rect(id, w, h); if (!b || !r) continue; const loose = r.x + r.w * .2 < 0 || r.x + r.w * .8 > w; b.classList.toggle('loose', loose); if (loose) { b.style.cssText = ''; continue; } const bw = Math.max(48, r.w + 16), bh = Math.max(48, r.h + 16); b.style.transform = `translate(${r.x + r.w / 2 - bw / 2}px,${r.y + r.h / 2 - bh / 2}px)`; b.style.width = bw + 'px'; b.style.height = bh + 'px'; } }; follow();
    }, x => { console.error(x); if (live) setScreen('error'); });
    const wake = () => sound.wake(); addEventListener('pointerdown', wake); addEventListener('keydown', wake); sound.ambience(true);
    return () => { live = false; cancelAnimationFrame(raf); removeEventListener('pointerdown', wake); removeEventListener('keydown', wake); sound.ambience(false); city.current = null; eng.current = null; e.dispose(); };
  }, [tries]);

  const hover = (id: SignId | null) => { const c = city.current; if (!c || c.diving) return; if (id && c.hover !== id) sound.hover(); c.hover = id; };
  const press = (id: SignId) => { sound.press(); if (id === 'options') { closing.current = false; city.current!.focusOptions(true); return setOpen(true); } setScreen('diving'); sound.dive(); city.current!.dive(() => { sound.ambience(false); setScreen('street'); }); };
  const close = useCallback(() => { setOpen(false); requestAnimationFrame(() => btns.current.options?.focus()); }, []);
  useEffect(() => { done.current = close; }, [close]);
  const back = () => { const c = city.current; if (!c) return; c.reset(); sound.ambience(true); setScreen('menu'); requestAnimationFrame(() => btns.current.start?.focus()); };
  const arrows = (e: React.KeyboardEvent, i: number) => { const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0; if (d) { e.preventDefault(); btns.current[SIGNS[(i + d + SIGNS.length) % SIGNS.length][0]]?.focus(); } };

  return <main ref={root} data-open={open || undefined}>
    <h1 className="sr">Revolusyon</h1>
    <canvas ref={cv} className="stage" aria-hidden="true" data-off={screen === 'loading' || undefined} />
    {screen === 'menu' && <nav aria-label="Main menu">{SIGNS.map(([id, label], i) => <button key={id} ref={b => { btns.current[id] = b; }} className="sign" aria-label={label} onPointerEnter={() => hover(id)} onPointerLeave={() => hover(null)} onFocus={() => hover(id)} onBlur={() => hover(null)} onKeyDown={e => arrows(e, i)} onClick={() => press(id)}><span aria-hidden="true">{label}</span></button>)}</nav>}
    {open && <Options onLeave={() => { closing.current = true; city.current?.focusOptions(false); }} />}
    {screen === 'loading' && <p className="center" role="status">Loading</p>}
    {screen === 'error' && <div className="center" role="alert"><h2>The street didn&apos;t load</h2><p>Check your connection, and that this browser has 3D graphics (WebGL) turned on.</p><button className="btn main" onClick={() => { setScreen('loading'); setTries(t => t + 1); }}>Try again</button></div>}
    {screen === 'street' && <div className="center"><h2>Character select comes next</h2><button className="btn main" autoFocus onClick={back}>Back to the crossing</button></div>}
  </main>;
}
