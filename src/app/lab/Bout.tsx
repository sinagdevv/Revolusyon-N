'use client';
import { useEffect, useRef, useState } from 'react';
import { Battle } from '@/battle/battle';
import { Engine } from '@/engine/engine';
import { sound } from '@/engine/sound';
import { Arena } from '@/engine/scenes/arenas';
import { START, type ArenaId, type Level, type Mode } from '@/state/match';
import { useSettings } from '@/state/settings';
import { Fight } from '@/ui/Fight';
import { Subtitles } from '@/ui/Subtitles';

/** /lab?fight=suga-roll,marites,kanto,bot,normal goes straight into a fight. */
export default function Bout({ q }: { q: string }) {
  const cv = useRef<HTMLCanvasElement>(null), [b, setB] = useState<Battle | null>(null), [err, setErr] = useState('');
  useEffect(() => {
    void useSettings.persist.rehydrate(); let live = true, a: Arena | undefined, x: Battle | undefined; const e = new Engine(cv.current!), [p1, p2, arena = 'kanto', mode = 'bot', level = 'normal'] = q.split(','); e.post.reset(.1, 180, 60, e.cam);
    (async () => { a = await Arena.load(arena as ArenaId); if (!live) return a.dispose(); x = await Battle.load(e, a, { ...START, step: 'ready', mode: mode as Mode, level: level as Level, p1, p2, arena: arena as ArenaId }); if (!live) return x.dispose(); e.stage = x; setB(x); Object.assign(window, { rev: { e }, fight: x }); })().catch(y => { console.error(y); if (live) setErr(String(y)); });
    const wake = () => sound.wake(); addEventListener('pointerdown', wake); addEventListener('keydown', wake);
    return () => { live = false; removeEventListener('pointerdown', wake); removeEventListener('keydown', wake); e.stage = null; x?.dispose(); a?.dispose(); e.dispose(); };
  }, [q]);
  return <main><canvas ref={cv} className="stage" />{err && <p className="center" role="alert">{err}</p>}{b && <Fight b={b} onFighters={() => location.reload()} onMenu={() => location.reload()} />}<Subtitles /></main>;
}
