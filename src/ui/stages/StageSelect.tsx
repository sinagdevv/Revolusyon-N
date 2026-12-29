'use client';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { Arenas } from '@/engine/scenes/arenas';
import { sound } from '@/engine/sound';
import { ARENAS, type ArenaId } from '@/state/match';
import { last } from './last';
import { padStep, wrap } from './nav';
import './stages.css';

const N = ARENAS.length + 1;   // cell 0 is the Random tile, then the stages in order
const id = (c: number) => ARENAS[c - 1]?.id as ArenaId | undefined;
/**
 * The stage screen: the highlighted stage's live 3D scene fills the screen; its name, place and time sit upper left,
 * a grid of thumbnails (Random first) sits in the lower third. Keyboard, mouse, wheel and gamepad all move the same cursor.
 */
export function StageSelect({ arenas, onPick, onBack, locked }: { arenas: Arenas; onPick: (id: ArenaId) => void; onBack: () => void; locked: boolean }) {
  const [cur, setCur] = useState(() => ARENAS.findIndex(a => a.id === last.id) + 1), [shown, setShown] = useState<ArenaId>(last.id), [rolled, setRolled] = useState(0), [going, setGoing] = useState(false), [dev, setDev] = useState<'kb' | 'pad'>('kb');
  const live = useSyncExternalStore(arenas.subscribe.bind(arenas), () => arenas.live, () => null);
  const grid = useRef<HTMLDivElement>(null), cells = useRef<(HTMLButtonElement | null)[]>([]), busy = useRef(false), at = useRef(cur), who = useRef(shown); at.current = cur; who.current = shown;
  const info = ARENAS.find(a => a.id === shown)!, random = cur === 0, cover = live !== shown && !arenas.warm(shown);

  /** move the cursor; a stage cell also puts that stage on screen */
  const go = useCallback((c: number, quiet = false) => { if (busy.current || c === at.current) return; if (!quiet) sound.hover(); at.current = c; setCur(c); const s = id(c); if (s) { last.id = s; who.current = s; setShown(s); void arenas.show(s); } }, [arenas]);
  const cols = () => Math.max(1, getComputedStyle(grid.current!).gridTemplateColumns.split(' ').length);
  const step = useCallback((dx: number, dy = 0) => { const c = at.current; if (dy) { const k = cols(), t = c + dy * k; if (t >= 0 && t < N) go(t); else if (dy > 0 && Math.floor(c / k) < Math.floor((N - 1) / k)) go(N - 1); return; } go(wrap(c, dx, N)); }, [go]);
  const roll = useCallback(() => { if (busy.current) return; const ids = ARENAS.map(a => a.id).filter(x => x !== who.current); setRolled(r => r + 1); sound.whip(); go(ARENAS.findIndex(a => a.id === ids[Math.floor(Math.random() * ids.length)]) + 1, true); }, [go]);
  const confirm = useCallback(async () => {
    if (busy.current || locked) return; if (at.current === 0) roll();   // Random: the bell picks
    busy.current = true; const pick = who.current; sound.confirm(); sound.accent(); setGoing(true); arenas.picked = true;
    // the camera starts pushing in now; the match step follows once the secondary UI has faded
    const ok = await arenas.show(pick); if (!ok) { busy.current = false; setGoing(false); arenas.picked = false; return; }
    await new Promise(r => setTimeout(r, 420)); onPick(pick);
  }, [arenas, onPick, locked, roll]);
  useEffect(() => { if (!locked) { busy.current = false; setGoing(false); } }, [locked]);

  // keyboard
  useEffect(() => {
    const k = (x: KeyboardEvent) => {
      if (x.ctrlKey || x.metaKey || x.altKey) return; setDev('kb'); const onBtn = (x.target as HTMLElement | null)?.closest?.('button:not(.tile)'), key = x.key;
      if (key === 'ArrowLeft' || key === 'a' || key === 'A') { x.preventDefault(); step(-1); } else if (key === 'ArrowRight' || key === 'd' || key === 'D') { x.preventDefault(); step(1); }
      else if (key === 'ArrowUp' || key === 'w' || key === 'W') { x.preventDefault(); step(0, -1); } else if (key === 'ArrowDown' || key === 's' || key === 'S') { x.preventDefault(); step(0, 1); }
      else if (key === 'Home') { x.preventDefault(); go(1); } else if (key === 'End') { x.preventDefault(); go(N - 1); }
      else if (key === 'r' || key === 'R') { x.preventDefault(); roll(); } else if ((key === 'Enter' || key === ' ') && !onBtn) { x.preventDefault(); if (!x.repeat) void confirm(); }
    };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, [step, go, roll, confirm]);
  // mouse wheel anywhere
  useEffect(() => { let t = 0; const w = (x: WheelEvent) => { const d = Math.abs(x.deltaX) > Math.abs(x.deltaY) ? x.deltaX : x.deltaY; if (!d || x.timeStamp - t < 120) return; t = x.timeStamp; step(d > 0 ? 1 : -1); }; addEventListener('wheel', w, { passive: true }); return () => removeEventListener('wheel', w); }, [step]);
  // gamepad: d-pad / stick / bumpers move, A confirms, B backs out, Y rolls
  useEffect(() => {
    let raf = 0; const held: Record<string, number> = {}, poll = () => { raf = requestAnimationFrame(poll); const p = navigator.getGamepads?.().find(Boolean); if (!p) return; const ay = p.axes[1] ?? 0, dy = p.buttons[12]?.pressed || ay < -.6 ? -1 : p.buttons[13]?.pressed || ay > .6 ? 1 : 0, now = performance.now();
      if (dy) { if (held.v === undefined || now - held.v > 260) { held.v = now; setDev('pad'); step(0, dy); } } else delete held.v;
      for (const s of padStep(p, held, now)) { setDev('pad'); if (s === 'ok') void confirm(); else if (s === 'back') { if (!busy.current) onBack(); } else if (s === 'random') roll(); else step(s); } };
    raf = requestAnimationFrame(poll); return () => cancelAnimationFrame(raf);
  }, [step, roll, confirm, onBack]);
  useEffect(() => { cells.current[cur]?.scrollIntoView({ inline: 'nearest', block: 'nearest' }); }, [cur]);

  const g = dev === 'pad';
  return <div className="stagesel" data-going={going ? '' : undefined} data-cover={cover ? '' : undefined} data-dev={dev}>
    <picture className="stcover" aria-hidden="true"><source srcSet={`/stages/${shown}.webp`} type="image/webp" /><img src={`/stages/${shown}.jpg`} alt="" decoding="async" /></picture>
    <div className="shade" aria-hidden="true" />
    <div className="title" aria-live="polite"><p className="kick">Arena</p>
      {random ? <><h2 key="r">Random</h2><p key="rp"><span>A stage chosen at the bell</span></p></>
        : <><h2 key={shown}>{info.name}</h2><p key={shown + 'p'}><span>{info.location}</span><span>{info.time}</span>{info.weather && <span className="wx">{info.weather}</span>}</p></>}</div>
    <div ref={grid} className="grid" role="group" aria-label="Stages">
      <button ref={b => { cells.current[0] = b; }} className="tile dice" data-on={random ? '' : undefined} aria-pressed={random} aria-label="Random stage" tabIndex={random ? 0 : -1}
        onPointerEnter={e => { if (e.pointerType === 'mouse') go(0); }} onClick={() => { if (random) void confirm(); else go(0); }}><span className="art"><b key={rolled} data-roll={rolled ? '' : undefined} aria-hidden="true">?</b></span></button>
      {ARENAS.map((a, n) => <button key={a.id} ref={b => { cells.current[n + 1] = b; }} className="tile" data-on={cur === n + 1 ? '' : undefined} aria-pressed={cur === n + 1} aria-label={`${a.name}, ${a.location}, ${a.time}`} tabIndex={cur === n + 1 ? 0 : -1}
        onPointerEnter={e => { if (e.pointerType === 'mouse') go(n + 1); }} onClick={() => { if (cur === n + 1) void confirm(); else go(n + 1); }}>
        <span className="art"><picture><source srcSet={`/stages/${a.id}.webp`} type="image/webp" /><img src={`/stages/${a.id}.jpg`} alt="" draggable={false} decoding="async" /></picture></span></button>)}
    </div>
    <div className="keys">
      <span className="hint"><i className="gl dp" aria-hidden="true">{g ? '✚' : '←↑↓→'}</i>Select</span>
      <button className="hint go" onClick={() => void confirm()} disabled={going || locked} aria-label={random ? 'Confirm: random stage' : `Confirm ${info.name}`}><i className="gl a" aria-hidden="true">{g ? 'A' : '⏎'}</i>Confirm</button>
      <button className="hint" onClick={onBack} disabled={going} aria-label="Back to fighter select"><i className="gl b" aria-hidden="true">{g ? 'B' : 'Esc'}</i>Back</button>
    </div>
  </div>;
}
