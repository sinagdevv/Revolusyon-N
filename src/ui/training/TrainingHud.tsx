'use client';
import { useEffect, useRef, useState } from 'react';
import { useStore } from 'zustand';
import type { Battle } from '@/battle/battle';
import { PRESETS } from '@/training/presets';
import { useProgress } from '@/training/progress';
import type { Session } from '@/training/session';
import { useSettings } from '@/state/settings';
import { sound } from '@/engine/sound';
import './training.css';

/** The Training screen furniture: the tutorial card (top left) or the Free Practice panel (top right). Neither sits on the wheel or the health bars. */
export function TrainingHud({ b, session, onFighters, onMenu }: { b: Battle; session: Session; onFighters: () => void; onMenu: () => void }) {
  const st = useStore(session.store), phase = useStore(b.view, v => v.phase), layout = useSettings(s => s.skillLayout), tut = st.tutorial, live = !!tut && !tut.done && !st.over;
  return <>
    {live && tut && <Lesson b={b} session={session} v={tut} plan={phase === 'plan'} list={layout === 'list'} onMenu={onMenu} />}
    {!live && <Panel b={b} session={session} phase={phase} onFighters={onFighters} onMenu={onMenu} finished={!!tut} />}
    {phase === 'over' && <Over b={b} onFighters={onFighters} onMenu={onMenu} />}
  </>;
}

function Lesson({ b, session, v, plan, list, onMenu }: { b: Battle; session: Session; v: NonNullable<ReturnType<Session['store']['getState']>['tutorial']>; plan: boolean; list: boolean; onMenu: () => void }) {
  // the wheel already prints the coach line on itself: show it once, not twice
  const onWheel = useStore(b.coach).hint?.text, text = plan && (v.page || list) && (list || v.text !== onWheel) ? v.text : '', next = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (v.page && plan) next.current?.focus({ preventScroll: true }); }, [v.page, plan, v.round, v.lesson]);
  return <aside className="tr tr-lesson" aria-label="Tutorial">
    <p className="tr-step"><b>Lesson {v.lesson + 1}/{v.of}</b><span>{v.title}</span></p>
    <p className="tr-goal">{v.goal}</p>
    {text && <p className="tr-text" role="status">{text}</p>}
    {v.page && plan && <button ref={next} type="button" className="tr-btn main" onClick={() => { sound.press(); session.next(); }}>Continue</button>}
    {v.toast && <p key={v.toast.id} className="tr-toast" data-ok={v.toast.ok || undefined} role="status">{v.toast.text}</p>}
    <div className="tr-row"><button type="button" className="tr-btn" onClick={() => { sound.press(); session.skipLesson(); }}>Skip lesson</button><button type="button" className="tr-btn" onClick={() => { sound.press(); session.skipAll(); }}>Skip tutorial</button><button type="button" className="tr-btn" onClick={onMenu}>Leave</button></div>
    <ol className="tr-pips" aria-hidden="true">{Array.from({ length: v.of }, (_, i) => <li key={i} data-on={i < v.lesson || undefined} data-now={i === v.lesson || undefined} />)}</ol>
  </aside>;
}

const RESETS: [string, 'hp' | 'meter' | 'locks' | 'positions' | 'all'][] = [['Health', 'hp'], ['Meter, burst, stacks', 'meter'], ['Locks and effects', 'locks'], ['Positions', 'positions'], ['Everything', 'all']];
function Panel({ b, session, phase, onFighters, onMenu, finished }: { b: Battle; session: Session; phase: string; onFighters: () => void; onMenu: () => void; finished: boolean }) {
  const open = useProgress(s => s.panel), mark = useProgress(s => s.mark), preset = useStore(session.store, s => s.preset), can = phase === 'plan', [seen, setSeen] = useState(finished);
  useEffect(() => { if (!finished) return; const t = setTimeout(() => setSeen(false), 6000); return () => clearTimeout(t); }, [finished]);
  return <aside className="tr tr-free" data-open={open || undefined} aria-label="Practice tools">
    <button type="button" className="tr-head" aria-expanded={open} aria-controls="tr-body" onClick={() => { sound.press(); mark({ panel: !open }); }}>Practice tools<span aria-hidden="true">{open ? '▴' : '▾'}</span></button>
    {seen && <p className="tr-toast" data-ok role="status">Tutorial complete. This is Free Practice now.</p>}
    {open && <div id="tr-body" className="tr-body">
      <h3>Opponent</h3>
      <div className="tr-chips" role="group" aria-label="Opponent behaviour">{PRESETS.map(p => <button key={p.id} type="button" className="tr-chip" aria-pressed={preset === p.id} title={p.help} onClick={() => { sound.press(); session.setPreset(p.id); }}>{p.label}</button>)}</div>
      <h3>Reset</h3>
      <div className="tr-chips" role="group" aria-label="Reset">{RESETS.map(([label, k]) => <button key={k} type="button" className="tr-chip" disabled={!can} onClick={() => { sound.press(); session.reset(k === 'all' ? 'all' : { [k]: true }); }}>{label}</button>)}</div>
      <div className="tr-row"><button type="button" className="tr-btn" disabled={phase !== 'plan' && phase !== 'over'} onClick={() => { sound.press(); b.rematch(); }}>Rematch</button><button type="button" className="tr-btn" onClick={onFighters}>Change fighter</button><button type="button" className="tr-btn" onClick={onMenu}>Menu</button></div>
    </div>}
  </aside>;
}

/** a K.O. in Training only offers a fresh start: nothing is counted */
function Over({ b, onFighters, onMenu }: { b: Battle; onFighters: () => void; onMenu: () => void }) {
  const first = useRef<HTMLButtonElement>(null); useEffect(() => { first.current?.focus({ preventScroll: true }); }, []);
  return <div className="tr-over" role="dialog" aria-label="Round over"><h2>K.O.</h2><p>Practice only. Nothing is counted.</p><div className="tr-row"><button ref={first} type="button" className="tr-btn main" onClick={() => b.rematch()}>Reset</button><button type="button" className="tr-btn" onClick={onFighters}>Change fighter</button><button type="button" className="tr-btn" onClick={onMenu}>Main menu</button></div></div>;
}
