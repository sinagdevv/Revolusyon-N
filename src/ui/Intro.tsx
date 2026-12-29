'use client';
import { useEffect, useRef, useState } from 'react';
import { useSettings } from '@/state/settings';
import './intro-main.css';

/**
 * Plays while the game loads. A short film shot in the game's own streets (tools/film-intro.mjs) runs down to the barangay, past the eight
 * fighters and up to their fire; the title lands there and waits, and once the crossing is ready the camera flies on through it.
 * Both films are in the page the server sends, and the rest moves only with transforms and opacity, so all of it keeps running while the
 * 3D is being built. A click or a key skips ahead.
 */
export function Intro({ ready, onHeld, onLeave, onDone }: { ready: boolean; onHeld: () => void; onLeave: () => void; onDone: () => void }) {
  const film = useRef<HTMLVideoElement>(null), fire = useRef<HTMLVideoElement>(null), [title, setTitle] = useState(false), [held, setHeld] = useState(false), [out, setOut] = useState(false), call = useRef({ onHeld, onLeave, onDone });
  useEffect(() => { call.current = { onHeld, onLeave, onDone }; });
  // the film, or straight to the title when it can't or shouldn't play
  useEffect(() => {
    const v = film.current!, end = () => setTitle(true); void useSettings.persist.rehydrate();
    if (matchMedia('(prefers-reduced-motion:reduce)').matches || useSettings.getState().reducedMotion) { v.pause(); fire.current!.pause(); end(); return; }
    if (v.ended || v.error) { end(); return; }
    v.muted = true; v.play().catch(end); v.addEventListener('ended', end); v.addEventListener('error', end); const stuck = setTimeout(() => { if (v.currentTime < .05) end(); }, 3500);
    return () => { clearTimeout(stuck); v.removeEventListener('ended', end); v.removeEventListener('error', end); };
  }, []);
  // long enough to read the title
  useEffect(() => { if (!title) return; const f = fire.current!; f.muted = true; if (!matchMedia('(prefers-reduced-motion:reduce)').matches && !useSettings.getState().reducedMotion) f.play().catch(() => {}); const t = setTimeout(() => setHeld(true), 1900); return () => clearTimeout(t); }, [title]);
  useEffect(() => { const skip = () => { film.current?.pause(); setTitle(true); if (ready) setHeld(true); }; addEventListener('pointerdown', skip); addEventListener('keydown', skip); return () => { removeEventListener('pointerdown', skip); removeEventListener('keydown', skip); }; }, [ready]);
  // two frames of the crossing are drawn behind the picture before it opens
  useEffect(() => { if (!ready || !held) return; call.current.onHeld(); let raf = requestAnimationFrame(() => { raf = requestAnimationFrame(() => { call.current.onLeave(); setOut(true); }); }); return () => cancelAnimationFrame(raf); }, [ready, held]);
  useEffect(() => { if (!out) return; const t = setTimeout(() => call.current.onDone(), 1300); return () => clearTimeout(t); }, [out]);
  return <div className="in" data-title={title || undefined} data-out={out || undefined}>
    <div className="in-world" aria-hidden="true">
      <video ref={fire} src="/video/intro-fire.mp4" poster="/video/intro-fire.jpg" muted loop playsInline preload="auto" tabIndex={-1} />
      <video ref={film} className="in-film" src="/video/intro.mp4" muted autoPlay playsInline preload="auto" tabIndex={-1} />
      <i />
    </div>
    {/* the placard lands whole, then breaks along the crack; each part is a picture of its own, so only transforms move */}
    <div className="in-title" aria-hidden="true"><div className="in-logo">{['top', 'bottom', 'chips'].map(k => <img key={k} className={`in-${k}`} src={`/logo/${k}.svg`} alt="" draggable={false} decoding="sync" />)}</div></div>
    <p className="in-load" role="status">{ready ? <span>Skip</span> : <><span>Loading</span><i aria-hidden="true" /></>}</p>
  </div>;
}
