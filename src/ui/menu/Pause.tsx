'use client';
import { useEffect, useRef, useState } from 'react';
import { sound } from '@/engine/sound';
import { Options } from '../Options';
import { SettingsDialog } from '../settings/Settings';
import { useTier } from '../settings/tier';
import { useSettings } from '@/state/settings';
import './menu.css';

/** Hintayan's pause menu (Suntukan has its own). Esc / B resumes; every button is reachable by keyboard, pad and mouse. */
export function HintayanPause({ onResume, onMenu }: { onResume: () => void; onMenu: () => void }) {
  const [page, setPage] = useState<'menu' | 'graphics' | 'options'>('menu'), box = useRef<HTMLDivElement>(null), preset = useSettings(s => s.preset), tier = useTier(t => t.label);
  useEffect(() => { if (page === 'menu') box.current?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true }); }, [page]);
  useEffect(() => { if (page !== 'menu') return; const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); sound.back(); onResume(); } }; addEventListener('keydown', k, true); return () => removeEventListener('keydown', k, true); }, [page, onResume]);
  const arrows = (e: React.KeyboardEvent) => { const d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; e.preventDefault(); const b = [...e.currentTarget.querySelectorAll('button')], i = b.indexOf(document.activeElement as HTMLButtonElement); b[(i + d + b.length) % b.length]?.focus(); };
  const go = (p: 'graphics' | 'options') => { sound.press(); setPage(p); };
  return <>
    <div ref={box} className="hz-pause" role="dialog" aria-modal="true" aria-label="Paused"><h2>Paused</h2>
      <nav onKeyDown={arrows}><button onClick={() => { sound.press(); onResume(); }}>Resume <kbd>Esc</kbd></button><button onClick={() => go('graphics')}>Graphics, audio, controls<small>{preset === 'auto' ? `Auto: ${tier}` : preset}</small></button><button onClick={() => go('options')}>Options</button><button onClick={() => { sound.press(); onMenu(); }}>Back to main menu</button></nav></div>
    {page === 'graphics' && <SettingsDialog onClose={() => setPage('menu')} />}
    {page === 'options' && <Options onLeave={() => setPage('menu')} />}
  </>;
}
