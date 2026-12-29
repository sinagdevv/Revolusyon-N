'use client';
import { useEffect, useRef, useState } from 'react';
import { useSettings, type Settings } from '@/state/settings';
import { sound } from '@/engine/sound';
import { SettingsDialog } from './settings/Settings';
import { useTier } from './settings/tier';
import { Controls } from './training/Controls';

type Num = 'particles' | 'master' | 'music' | 'combat' | 'ui' | 'ambience' | 'voice' | 'announcer' | 'subtitleBg' | 'scale' | 'shake'; type Bool = 'shadows' | 'screenFx' | 'reducedMotion' | 'reducedFlash' | 'muted' | 'skillHints' | 'subtitles' | 'subtitleEn' | 'subtitleEfforts';
const at = (i: number) => ({ '--i': i }) as React.CSSProperties;
function SubSize({ i }: { i: number }) {
  const v = useSettings(s => s.subtitleSize), set = useSettings(s => s.set), next = { m: 'l', l: 'xl', xl: 'm' } as const;
  return <label className="row" style={at(i)}><span>Subtitle size</span><button type="button" className="btn" onClick={() => { set({ subtitleSize: next[v] }); sound.hover(); }}>{v === 'm' ? 'Medium' : v === 'l' ? 'Large' : 'Extra large'}</button></label>;
}
function Slider({ k, label, i, min = 0 }: { k: Num; label: string; i: number; min?: number }) {
  const v = useSettings(s => s[k]), set = useSettings(s => s.set), pct = Math.round(v * 100);
  return <label className="row" style={at(i)}><span>{label}</span><input type="range" min={min} max={100} step={5} value={pct} aria-valuetext={`${pct}%`} style={{ '--v': `${(pct - min) / (100 - min) * 100}%` } as React.CSSProperties} onChange={e => { set({ [k]: +e.target.value / 100 } as Partial<Settings>); sound.hover(); }} /><output>{pct}</output></label>;
}
function Switch({ k, label, i }: { k: Bool; label: string; i: number }) {
  const v = useSettings(s => s[k]), set = useSettings(s => s.set);
  return <label className="row" style={at(i)}><span>{label}</span><input type="checkbox" role="switch" checked={v} onChange={e => { set({ [k]: e.target.checked } as Partial<Settings>); sound.press(); }} /><output>{v ? 'On' : 'Off'}</output></label>;
}
/** Opens beside the OPTIONS sign once the camera gets there. Every change applies at once to the street behind and is remembered in this browser. */
export function Options({ onLeave, onReplay }: { onLeave: () => void; onReplay?: () => void }) {
  const [keys, setKeys] = useState(false), [settings, setSettings] = useState(false);
  const d = useRef<HTMLDialogElement>(null), lay = useSettings(s => s.skillLayout), preset = useSettings(s => s.preset), tier = useTier(t => t.label), set = useSettings(s => s.set), reset = useSettings(s => s.reset);
  useEffect(() => { const x = d.current!; if (!x.open) x.showModal(); x.firstElementChild!.scrollTo(0, 0); return () => x.close(); }, []);
  const leave = () => { sound.press(); onLeave(); };
  return <dialog ref={d} className="options" aria-label="Options" onCancel={e => { e.preventDefault(); leave(); }} onClick={e => { if (e.target === d.current) leave(); }}>
    <div className="board">
      <section><div className="row" style={at(0)}><span>Graphics <small>{preset === 'auto' ? 'Auto: ' + tier : preset}</small></span><button type="button" className="btn main" onClick={() => { sound.press(); setSettings(true); }}>Graphics, audio, controls</button></div></section>
      <section><h2 style={at(0)}>Effects</h2><Slider i={1} k="particles" label="Particles" /><Switch i={2} k="screenFx" label="Screen effects" /><Slider i={3} k="shake" label="Camera shake" /><Switch i={4} k="reducedFlash" label="Reduce flashes" /></section>
      <section><h2 style={at(5)}>Sound</h2><Switch i={6} k="muted" label="Mute all" /><Slider i={7} k="master" label="Master" /><Slider i={8} k="music" label="Music" /><Slider i={9} k="combat" label="Combat" /><Slider i={10} k="ui" label="Menus" /><Slider i={11} k="ambience" label="Ambience" /><Slider i={12} k="voice" label="Voices" /><Slider i={13} k="announcer" label="Announcer" /><Switch i={14} k="subtitles" label="Subtitles" /><Switch i={15} k="subtitleEn" label="English under subtitles" /><Switch i={16} k="subtitleEfforts" label="Caption grunts too" /><Slider i={17} k="subtitleBg" label="Subtitle box" /><SubSize i={18} /></section>
      <section><h2 style={at(7)}>Render</h2>
        <fieldset className="row" style={at(13)}><legend>Skill menu</legend><div className="tiles">{([['radial', 'Wheel'], ['list', 'List']] as const).map(([o, t]) => <label key={o}><input type="radio" name="layout" checked={lay === o} onChange={() => { set({ skillLayout: o }); sound.press(); }} /><span>{t}</span></label>)}</div></fieldset>
        <Slider i={9} k="scale" label="Resolution" min={50} /><Switch i={10} k="shadows" label="Shadows" /><Switch i={11} k="reducedMotion" label="Reduced motion" /></section>
      <section><h2 style={at(14)}>Help</h2><Switch i={15} k="skillHints" label="Show skill descriptions" />
        <div className="row" style={at(16)}><span>Tutorial</span><button type="button" className="btn" onClick={() => { sound.press(); onReplay?.(); }}>Replay tutorial</button></div>
        <div className="row" style={at(17)}><span>Skill wheel keys</span><button type="button" className="btn" onClick={() => { sound.press(); setKeys(true); }}>Controls</button></div></section>
      <footer style={at(18)}><button className="btn" onClick={() => { reset(); sound.press(); }}>Reset</button><button className="btn main" autoFocus onClick={leave}>Done</button></footer>
    </div>
    {settings && <SettingsDialog onClose={() => setSettings(false)} />}
    {keys && <Controls onClose={() => setKeys(false)} />}
  </dialog>;
}
