'use client';
import { useEffect, useRef, useState } from 'react';
import { audio } from '@/audio';
import { Cinema } from '@/battle/ult/film';
import { Engine } from '@/engine/engine';
import { sound } from '@/engine/sound';
import { Subtitles } from '@/ui/Subtitles';
import { voice } from '@/voice';

/** /lab?ult=suga-roll/jackpot plays the film of one super over and over. Drag the slider to stop at a moment. Click once for sound. */
export default function Reel({ q }: { q: string }) {
  const cv = useRef<HTMLCanvasElement>(null), hold = useRef<number | null>(null), [len, setLen] = useState(0), [err, setErr] = useState('');
  useEffect(() => {
    let live = true; const e = new Engine(cv.current!), c = new Cinema(e), [who, move] = q.split('/'); e.post.reset(.1, 180, 46, e.cam);
    Promise.all([c.load([who]), voice.prepare([who])]).then(async () => { const f = c.all[0]; if (!live) return; if (!f) throw Error(`${q} has no film`); await e.warm(f.scene); c.start(who, move, false); setLen(f.length); e.stage = { scene: f.scene, update: dt => { if (hold.current !== null) f.play(hold.current, 0); else if (!c.tick(dt)) c.start(who, move, false); }, dispose() {} }; Object.assign(window, { rev: { e }, film: f, cinema: c }); }).catch(x => { console.error(x); if (live) setErr(String(x)); });
    const wake = () => { sound.wake(); const w = q.split('/')[0]; voice.release([w]); void audio.whenReady().then(() => audio.preloadFighter(w)); void voice.prepare([w]); }; addEventListener('pointerdown', wake, { once: true });
    return () => { live = false; removeEventListener('pointerdown', wake); voice.stopAll(); e.stage = null; c.dispose(); e.dispose(); };
  }, [q]);
  return <main data-film><canvas ref={cv} className="stage" /><Subtitles />{err && <p className="center" role="alert">{err}</p>}{len > 0 && <input aria-label="Moment" type="range" min={0} max={len} step={.01} defaultValue={0} style={{ position: 'fixed', inset: 'auto 5% 12px', width: '90%' }} onChange={x => { hold.current = Number(x.target.value); }} onDoubleClick={() => { hold.current = null; }} />}</main>;
}
