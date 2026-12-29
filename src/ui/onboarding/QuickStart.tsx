'use client';
import { useEffect, useRef } from 'react';
import { sound } from '@/engine/sound';
import { gamepadLabelFor } from '@/state/bindings';
import { ACTIONS, labelFor, useBindings, type Action } from '@/ui/settings/bindingsAdapter';
import './onboarding.css';

const SEEN = 'revolusyon-quickstart';
export const quickStartSeen = () => { try { return localStorage.getItem(SEEN) === '1'; } catch { return true; } };
const mark = () => { try { localStorage.setItem(SEEN, '1'); } catch { /* private mode: it will simply show again */ } };
const WHAT: Record<Action, string> = { left: 'Move left', right: 'Move right', up: 'Jump', down: 'Crouch', light: 'Light attack', heavy: 'Heavy attack', special: 'Special move', block: 'Block', grab: 'Grab (beats block)', super: 'Super (needs a full meter)', pause: 'Pause and move list' };
const padText = () => `Gamepad: stick or D-pad moves, ${(['light', 'heavy', 'special', 'grab', 'block', 'super', 'pause'] as Action[]).map(a => `${gamepadLabelFor(a)} ${a === 'pause' ? 'pauses' : WHAT[a].split(' (')[0]}`).join(', ')}.`;

/** The controls for the current key bindings, readable at a glance. Used as the first-match quick-start and reopened from the pause menu.
 *  `first` marks it as the quick-start: it remembers that it was shown and its button says Fight. */
export function ControlsGuide({ pvp, first, onClose }: { pvp: boolean; first?: boolean; onClose: () => void }) {
  const b = useBindings(s => s.bindings), ok = useRef<HTMLButtonElement>(null);
  useEffect(() => { void useBindings.persist.rehydrate(); ok.current?.focus(); }, []);
  useEffect(() => { const h = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); go(); } }; addEventListener('keydown', h, true); return () => removeEventListener('keydown', h, true); });
  const go = () => { if (first) mark(); sound.press(); onClose(); };
  const players = pvp ? [0, 1] as const : [0] as const;
  return <div className="qs" role="dialog" aria-modal="true" aria-labelledby="qs-h">
    <div className="qs-card">
      <h2 id="qs-h">{first ? 'How to fight' : 'Controls'}</h2>
      <div className="qs-cols" data-n={players.length}>{players.map(p => <section key={p} aria-label={`Player ${p + 1} controls`}>
        <h3>{pvp ? `Player ${p + 1}` : 'You'}</h3>
        <dl>{ACTIONS.filter(a => a !== 'pause' || p === 0).map(a => <div key={a}><dt><kbd>{labelFor(b[p][a][0])}</kbd></dt><dd>{WHAT[a]}</dd></div>)}</dl>
      </section>)}</div>
      <p className="qs-pad">{padText()}</p>
      <p className="qs-tip">Change keys any time in Settings, Controls. Open this guide again from the pause menu.</p>
      <button ref={ok} type="button" className="btn main" onClick={go}>{first ? 'Fight' : 'Done'} <kbd>Enter</kbd></button>
    </div>
  </div>;
}
