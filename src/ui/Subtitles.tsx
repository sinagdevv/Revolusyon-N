'use client';
import { useSettings } from '@/state/settings';
import { useSubs } from '@/voice';
import './subtitles.css';

/** Dialogue captions. They appear when a voice starts and go when it ends (the voice system drives the list), sit in the open sky band between the two health bars and the fighters, and never cover the wheel, Lock In, Tune or the bars. */
export function Subtitles() {
  const lines = useSubs(s => s.lines), on = useSettings(s => s.subtitles), size = useSettings(s => s.subtitleSize), en = useSettings(s => s.subtitleEn), bg = useSettings(s => s.subtitleBg);
  if (!on || !lines.length) return null;
  return <div className="subs" data-size={size} role="status" aria-live="polite" style={{ '--bg': bg } as React.CSSProperties}>
    {lines.map(l => <p key={l.id} className="sub"><b>{l.name}</b><span lang="fil">{l.text}</span>{en && l.en && <i lang="en">{l.en}</i>}</p>)}
  </div>;
}
