'use client';
import { useState } from 'react';
import { SettingsDialog } from '@/ui/settings/Settings';
import { ControlsGuide } from '@/ui/onboarding/QuickStart';
import { NavOverlay } from '@/ui/menu/NavOverlay';
import { useMatch } from '@/state/match';

/** Development gallery for the settings dialog, the controls guide and the navigation overlay. ?v=settings|controls|guide|nav-game|nav-pvp */
export default function MenusLab() {
  const [v, setV] = useState(() => typeof location === 'undefined' ? '' : new URLSearchParams(location.search).get('v') ?? 'settings'), go = useMatch(s => s.go);
  if (v === 'nav-game' || v === 'nav-pvp') go({ ...useMatch.getState(), step: v === 'nav-game' ? 'game' : 'p2', mode: 'pvp' });
  return <main style={{ minHeight: '100vh', background: '#101830' }}>
    {v === 'settings' && <SettingsDialog onClose={() => setV('')} />}{v === 'controls' && <SettingsDialog tab="Controls" onClose={() => setV('')} />}
    {v === 'guide' && <ControlsGuide pvp first onClose={() => setV('')} />}{v.startsWith('nav') && <NavOverlay />}
  </main>;
}
