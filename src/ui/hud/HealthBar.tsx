'use client';
import { useEffect, useRef, useState } from 'react';
import { useSettings } from '@/state/settings';
import { CRITICAL_SHARE, fillShare, themeOf } from './themes';
import './hud.css';

export interface HealthBarProps {
  /** fighter id: picks the artwork */ who: string; /** 0 left, 1 right: the bar is mirrored, fills from the centre and drains towards the screen edge */ side: 0 | 1;
  /** the displayed HP, straight from the battle view; nothing here calculates health */ hp: number; max?: number;
  /** P1 / P2 / You / Bot: shown as text and as a trim pattern, so mirror matches never depend on colour */ tag: string; name: string;
  /** current passive stacks (0-3) and its name */ stack: number; passive: string; stackMax?: number;
}
/** One health bar for all eight fighters: the same measurable region and behaviour, a different illustration. */
export function HealthBar({ who, side, hp, max = 100, tag, name, stack, passive, stackMax = 3 }: HealthBarProps) {
  const theme = themeOf(who), share = fillShare(hp, max), prev = useRef(hp), still = useSettings(s => s.reducedMotion), calm = useSettings(s => s.reducedFlash);
  const [hit, setHit] = useState({ n: 0, heavy: false, on: false }), [heal, setHeal] = useState({ n: 0, by: 0 });
  useEffect(() => {
    const d = hp - prev.current; prev.current = hp; if (!d) return;
    if (d < 0) { setHit(h => ({ n: h.n + 1, heavy: -d >= 15, on: true })); const t = setTimeout(() => setHit(h => ({ ...h, heavy: false, on: false })), 560); return () => clearTimeout(t); }
    setHeal(h => ({ n: h.n + 1, by: d })); const t = setTimeout(() => setHeal(h => ({ ...h, by: 0 })), 1100); return () => clearTimeout(t);
  }, [hp]);
  const critical = hp > 0 && share <= CRITICAL_SHARE, empty = hp <= 0, active = hit.on;
  return <div className={`hb hb--${theme.id}`} data-side={side} data-critical={critical || undefined} data-empty={empty || undefined} data-hit={active ? (hit.heavy ? 'heavy' : 'light') : undefined} data-heal={heal.by > 0 || undefined} data-max={stack >= stackMax || undefined} data-still={still || undefined} data-calm={calm || undefined} data-react={theme.reaction} style={{ '--v': share } as React.CSSProperties}>
    <p className="hb-id"><img className="hb-face" src={`/portraits/${who}.webp`} alt="" draggable={false} /><b>{name}</b><span className="hb-tag" data-tag={tag}>{tag}</span></p>
    <div className="hb-board" aria-hidden="true">
      <svg className="hb-art" viewBox="0 0 600 60" preserveAspectRatio="none">{theme.Back({ hp: share * 100 })}</svg>
      <div className="hb-region"><div className="hb-bg" /><div className="hb-trail" /><div className="hb-fill"><i className="hb-tex" /></div><i className="hb-edge" />
        <b className="hb-n">{Math.round(hp)}</b>
        {active && <div className="hb-fx" key={hit.n}>{Array.from({ length: hit.heavy ? 9 : 5 }, (_, k) => <i key={k} style={{ '--k': k } as React.CSSProperties} />)}</div>}
      </div>
      <svg className="hb-art" viewBox="0 0 600 60" preserveAspectRatio="none">{theme.Front({ hp: share * 100 })}</svg>
      {critical && <svg className="hb-warn" viewBox="0 0 20 20"><path d="M10 2l9 16H1Z" fill="#ff4b3a" stroke="#0b0e10" strokeWidth="1.6" strokeLinejoin="round" /><path d="M10 8v5M10 15v.5" stroke="#fff" strokeWidth="2" strokeLinecap="round" /></svg>}
    </div>
    {heal.by > 0 && <span className="hb-heal" key={heal.n}>+{Math.round(heal.by)}</span>}
    <div className="hb-pips" role="img" aria-label={`${passive} ${stack} of ${stackMax}`}>{Array.from({ length: stackMax }, (_, i) => <span key={i} className="hb-pip" data-on={i < stack || undefined}>{theme.Pip({ on: i < stack, max: stack >= stackMax })}</span>)}<span className="hb-pn">{passive} {stack}/{stackMax}</span></div>
  </div>;
}
