'use client';
import { useEffect, useRef, useState } from 'react';
import { sound } from '@/engine/sound';
import './training.css';

const ROWS: [string, [string, string][]][] = [
  ['Keyboard', [['W A S D or Arrow keys', 'Move the highlight round the wheel'], ['Q / E', 'Previous or next category'], ['1 to 9', 'Pick that item directly'], ['Enter or Space', 'Select, then Lock In'], ['Esc', 'Back, or cancel the selected skill'], ['H', 'Show or hide skill details'], ['G', 'Guess their move instead of choosing yours'], ['X / Z', 'Hold / Flip direction'], ['? or F1', 'This list']]],
  ['Mouse and touch', [['Move over a segment', 'Highlights it'], ['Click', 'Open a category, select a skill, click again to Lock In'], ['Right-click', 'Back'], ['Drag the scene, scroll', 'Turn and zoom the camera while choosing']]],
  ['Controller', [['Left stick or D-pad', 'Move the highlight'], ['A', 'Select, then confirm'], ['B', 'Back'], ['LB / RB', 'Previous or next category']]],
];

/** The controls of the skill wheel in one place. It swallows the keys while it is open, so the wheel behind never reacts. */
export function Controls({ onClose }: { onClose: () => void }) {
  const d = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const x = d.current!; if (!x.open) x.showModal(); const eat = (e: KeyboardEvent) => { if (e.key !== 'Tab') e.stopPropagation(); }; addEventListener('keydown', eat, true); return () => { removeEventListener('keydown', eat, true); x.close(); };
  }, []);
  const leave = () => { sound.press(); onClose(); };
  return <dialog ref={d} className="controls" aria-label="Controls" onCancel={e => { e.preventDefault(); leave(); }} onClick={e => { if (e.target === d.current) leave(); }}>
    <div className="tr-board"><h2>Controls</h2>
      {ROWS.map(([h, rows]) => <section key={h}><h3>{h}</h3><dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></section>)}
      <footer><button type="button" className="tr-btn main" autoFocus onClick={leave}>Done</button></footer></div>
  </dialog>;
}

/** the small ? in the corner of the fight, and the keys that open the same list */
export function ControlsKey({ show }: { show: boolean }) {
  const [open, setOpen] = useState(false);
  useEffect(() => { const h = (e: KeyboardEvent) => { if (e.key === 'F1' || (e.key === '?' && !(document.activeElement as HTMLElement | null)?.matches('input,textarea,select'))) { e.preventDefault(); setOpen(v => !v); } }; addEventListener('keydown', h); return () => removeEventListener('keydown', h); }, [setOpen]);
  return <>{show && <button type="button" className="tr-help" aria-label="Controls" title="Controls (?)" onClick={() => { sound.press(); setOpen(true); }}>?</button>}{open && <Controls onClose={() => setOpen(false)} />}</>;
}
