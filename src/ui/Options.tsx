'use client';
import { useEffect, useRef } from 'react';
import { useSettings, type Quality, type Settings } from '@/state/settings';
import { sound } from '@/engine/sound';

type Num = 'particles' | 'master' | 'music' | 'effects' | 'scale'; type Bool = 'shadows' | 'screenFx' | 'reducedMotion';
const at = (i: number) => ({ '--i': i }) as React.CSSProperties;
function Slider({ k, label, i, min = 0 }: { k: Num; label: string; i: number; min?: number }) {
  const v = useSettings(s => s[k]), set = useSettings(s => s.set), pct = Math.round(v * 100);
  return <label className="row" style={at(i)}><span>{label}</span><input type="range" min={min} max={100} step={5} value={pct} aria-valuetext={`${pct}%`} style={{ '--v': `${(pct - min) / (100 - min) * 100}%` } as React.CSSProperties} onChange={e => { set({ [k]: +e.target.value / 100 } as Partial<Settings>); sound.hover(); }} /><output>{pct}</output></label>;
}
function Switch({ k, label, i }: { k: Bool; label: string; i: number }) {
  const v = useSettings(s => s[k]), set = useSettings(s => s.set);
  return <label className="row" style={at(i)}><span>{label}</span><input type="checkbox" role="switch" checked={v} onChange={e => { set({ [k]: e.target.checked } as Partial<Settings>); sound.press(); }} /><output>{v ? 'On' : 'Off'}</output></label>;
}
/** Opens beside the OPTIONS sign once the camera gets there. Every change applies at once to the street behind and is remembered in this browser. */
export function Options({ onLeave }: { onLeave: () => void }) {
  const d = useRef<HTMLDialogElement>(null), q = useSettings(s => s.quality), set = useSettings(s => s.set), reset = useSettings(s => s.reset);
  useEffect(() => { const x = d.current!; if (!x.open) x.showModal(); x.firstElementChild!.scrollTo(0, 0); return () => x.close(); }, []);
  const leave = () => { sound.press(); onLeave(); };
  return <dialog ref={d} className="options" aria-label="Options" onCancel={e => { e.preventDefault(); leave(); }} onClick={e => { if (e.target === d.current) leave(); }}>
    <div className="board">
      <section><h2 style={at(0)}>Effects</h2><Slider i={1} k="particles" label="Particles" /><Switch i={2} k="screenFx" label="Screen effects" /></section>
      <section><h2 style={at(3)}>Sound</h2><Slider i={4} k="master" label="Master" /><Slider i={5} k="music" label="Ambience" /><Slider i={6} k="effects" label="Effects" /></section>
      <section><h2 style={at(7)}>Render</h2>
        <fieldset className="row" style={at(8)}><legend>Quality</legend><div className="tiles">{(['low', 'medium', 'high'] as Quality[]).map(o => <label key={o}><input type="radio" name="quality" checked={q === o} onChange={() => { set({ quality: o }); sound.press(); }} /><span>{o}</span></label>)}</div></fieldset>
        <Slider i={9} k="scale" label="Resolution" min={50} /><Switch i={10} k="shadows" label="Shadows" /><Switch i={11} k="reducedMotion" label="Reduced motion" /></section>
      <footer style={at(12)}><button className="btn" onClick={() => { reset(); sound.press(); }}>Reset</button><button className="btn main" autoFocus onClick={leave}>Done</button></footer>
    </div>
  </dialog>;
}
