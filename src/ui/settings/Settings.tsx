'use client';
import { useEffect, useRef, useState } from 'react';
import { useSettings, type FpsCap, type Preset, type Settings as S } from '@/state/settings';
import { sound } from '@/engine/sound';
import { PRESETS, presetPatch } from './presets';
import { ACTIONS, labelFor, useBindings, type Action, type Player } from './bindingsAdapter';
import { useTier } from './tier';
import './settings.css';

type Num = 'particles' | 'crowd' | 'scale' | 'shake' | 'master' | 'music' | 'combat' | 'ui' | 'ambience' | 'voice' | 'announcer';
type Bool = 'shadows' | 'post' | 'screenFx' | 'reducedFlash' | 'reducedMotion' | 'muted';
const TABS = ['Graphics', 'Audio', 'Controls'] as const;
const PRESET_NOTE: Record<Preset, string> = { auto: 'Starts high and lowers itself if your machine cannot keep up.', low: 'Best for older laptops and phones.', medium: 'Balanced.', high: 'Full effects.', ultra: 'Everything at maximum.' };
const ACTION_LABEL: Record<Action, string> = { left: 'Move left', right: 'Move right', up: 'Jump', down: 'Crouch', light: 'Light attack', heavy: 'Heavy attack', special: 'Special', block: 'Block', grab: 'Grab', super: 'Super', pause: 'Pause' };

function Range({ k, label, min = 0 }: { k: Num; label: string; min?: number }) {
  const v = useSettings(s => s[k]), set = useSettings(s => s.set), pct = Math.round(v * 100);
  return <label className="st-row"><span>{label}</span><input type="range" min={min} max={100} step={5} value={pct} aria-valuetext={`${pct}%`} onChange={e => set({ [k]: +e.target.value / 100 } as Partial<S>)} /><output>{pct}%</output></label>;
}
function Toggle({ k, label, hint }: { k: Bool; label: string; hint?: string }) {
  const v = useSettings(s => s[k]), set = useSettings(s => s.set);
  return <label className="st-row"><span>{label}{hint && <small>{hint}</small>}</span><input type="checkbox" role="switch" checked={v} onChange={e => { set({ [k]: e.target.checked } as Partial<S>); sound.press(); }} /><output>{v ? 'On' : 'Off'}</output></label>;
}
function Seg<T extends string | number>({ name, label, v, opts, on }: { name: string; label: string; v: T; opts: [T, string][]; on: (v: T) => void }) {
  return <fieldset className="st-row st-seg"><legend>{label}</legend><div>{opts.map(([o, t]) => <label key={String(o)}><input type="radio" name={name} checked={v === o} onChange={() => { on(o); sound.press(); }} /><span>{t}</span></label>)}</div></fieldset>;
}

function Graphics() {
  const preset = useSettings(s => s.preset), cap = useSettings(s => s.fpsCap), set = useSettings(s => s.set), tier = useTier(t => t.label);
  return <>
    <Seg name="preset" label="Preset" v={preset} on={p => set(presetPatch(p))} opts={[['auto', 'Auto'], ...PRESETS.map(p => [p, p[0].toUpperCase() + p.slice(1)] as [Preset, string])]} />
    <p className="st-note" role="status">{PRESET_NOTE[preset]}{preset === 'auto' && <> Right now: <b>{tier}</b>.</>}</p>
    <Range k="scale" label="Render resolution" min={50} />
    <Toggle k="shadows" label="Shadows" />
    <Range k="particles" label="Particles" />
    <Range k="crowd" label="Crowd density" />
    <Toggle k="post" label="Post-processing" hint="Painted look, bloom, grain" />
    <Seg<FpsCap> name="fps" label="Frame rate limit" v={cap} on={v => set({ fpsCap: v })} opts={[[30, '30'], [60, '60'], [0, 'Uncapped']]} />
    <Toggle k="screenFx" label="Screen effects" />
    <Range k="shake" label="Screen shake" />
    <Toggle k="reducedFlash" label="Reduce flashes" />
    <Toggle k="reducedMotion" label="Reduced motion" />
  </>;
}
function Audio() {
  return <><Toggle k="muted" label="Mute all" /><Range k="master" label="Master volume" /><Range k="music" label="Music" /><Range k="combat" label="Sound effects" /><Range k="ui" label="Menu sounds" /><Range k="ambience" label="Ambience" /><Range k="voice" label="Voices" /><Range k="announcer" label="Announcer" /></>;
}
function Keys() {
  const [p, setP] = useState<Player>(0), [wait, setWait] = useState<Action | null>(null), [msg, setMsg] = useState(''), { bindings, rebind, reset, conflicts } = useBindings(), b = bindings[p];
  useEffect(() => {
    if (!wait) return;
    // capture the next key before anything else sees it; Escape cancels
    const h = (e: KeyboardEvent) => { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); if (e.code === 'Escape' && wait !== 'pause') { setWait(null); setMsg('Cancelled.'); return; }
      const hit = conflicts(e.code).filter(c => !(c.player === p && c.action === wait)); rebind(p, wait, e.code); setWait(null);
      setMsg(hit.length ? `${labelFor(e.code)} is also used by ${hit.map(c => `Player ${c.player + 1} ${ACTION_LABEL[c.action]}`).join(', ')}. It was taken off that action.` : `${ACTION_LABEL[wait]} is now ${labelFor(e.code)}.`); };
    addEventListener('keydown', h, true); return () => removeEventListener('keydown', h, true);
  }, [wait, p, rebind, conflicts]);
  return <>
    <Seg<Player> name="who" label="Player" v={p} on={v => { setP(v); setWait(null); }} opts={[[0, 'Player 1'], [1, 'Player 2']]} />
    <ul className="st-keys">{ACTIONS.map(a => { const dup = conflicts(b[a][0]).filter(c => !(c.player === p && c.action === a)); return <li key={a} data-bad={dup.length || undefined}>
      <span>{ACTION_LABEL[a]}</span>
      <button type="button" className="st-btn" aria-label={`${ACTION_LABEL[a]}: ${labelFor(b[a][0])}. Press to rebind`} onClick={() => { setWait(wait === a ? null : a); setMsg(''); sound.press(); }}>{wait === a ? 'Press a key...' : <kbd>{labelFor(b[a][0])}</kbd>}</button>
      {dup.length > 0 && <em role="note">Shared with {dup.map(c => `P${c.player + 1} ${ACTION_LABEL[c.action]}`).join(', ')}</em>}</li>; })}</ul>
    <p className="st-note" role="status" aria-live="polite">{wait ? `Press the new key for ${ACTION_LABEL[wait]}. Esc cancels.` : msg || 'Select an action, then press the key you want.'}</p>
    <button type="button" className="st-btn" onClick={() => { reset(p); setMsg(`Player ${p + 1} controls reset.`); sound.press(); }}>Reset Player {p + 1} to default</button>
  </>;
}

/** Graphics, audio and controls in one keyboard / gamepad navigable dialog. Arrow keys also move between rows. */
export function SettingsDialog({ onClose, tab: first = 'Graphics' }: { onClose: () => void; tab?: (typeof TABS)[number] }) {
  const d = useRef<HTMLDialogElement>(null), [tab, setTab] = useState<(typeof TABS)[number]>(first), reset = useSettings(s => s.reset);
  useEffect(() => { void useBindings.persist.rehydrate(); const x = d.current!; if (!x.open) x.showModal(); return () => x.close(); }, []);
  const leave = () => { sound.press(); onClose(); };
  const tabKey = (e: React.KeyboardEvent) => { const i = TABS.indexOf(tab), n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : -1; if (n < 0) return; e.preventDefault(); const t = TABS[(n + TABS.length) % TABS.length]; setTab(t); requestAnimationFrame(() => d.current?.querySelector<HTMLElement>(`#st-tab-${t}`)?.focus()); };
  return <dialog ref={d} className="st" aria-label="Settings" onCancel={e => { e.preventDefault(); leave(); }} onClick={e => { if (e.target === d.current) leave(); }}>
    <div className="st-board">
      <h2>Settings</h2>
      <div role="tablist" aria-label="Settings sections" onKeyDown={tabKey}>{TABS.map(t => <button key={t} id={`st-tab-${t}`} role="tab" aria-selected={tab === t} aria-controls="st-panel" tabIndex={tab === t ? 0 : -1} onClick={() => { setTab(t); sound.hover(); }}>{t}</button>)}</div>
      <div id="st-panel" role="tabpanel" aria-labelledby={`st-tab-${tab}`} className="st-panel">{tab === 'Graphics' ? <Graphics /> : tab === 'Audio' ? <Audio /> : <Keys />}</div>
      <footer><button type="button" className="st-btn" onClick={() => { reset(); sound.press(); }}>Reset all</button><button type="button" className="st-btn main" autoFocus onClick={leave}>Done <kbd>Esc</kbd></button></footer>
    </div>
  </dialog>;
}
