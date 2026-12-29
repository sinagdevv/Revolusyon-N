'use client';
import { memo, useId, useMemo, type CSSProperties } from 'react';
import { KITS } from '@/battle/rules/rules';
import { FAMILY, FIGHTER_COLOR, iconFor, rasterSrc } from './registry';
import type { IconState } from './types';
import './icons.css';

export interface SkillIconProps {
  fighter: string;
  skill: string;
  state?: IconState;
  /** turns left, shown on locked icons */
  turns?: number;
  size?: number;
  /** accessible name; defaults to the skill's name */
  title?: string;
  /** Super is affordable: a slow brush-stroke shimmer on the rim (static under reduced motion) */
  superReady?: boolean;
}
const STATE_WORD: Record<IconState, string> = { available: '', hover: '', selected: ', selected', locked: ', locked', unavailable: ', unavailable', confirmed: ', confirmed' };
const hex = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const mix = (a: string, b: string, t: number) => '#' + hex(a).map((v, i) => Math.round((v + (hex(b)[i] - v) * t) * 255).toString(16).padStart(2, '0')).join('');
/** drifting sparks, fixed so every render is identical */
const SPARKS: [number, number, number][] = [[10, 14, 0.9], [52, 9, 0.7], [57, 31, 1], [8, 44, 0.8], [47, 56, 0.7], [20, 58, 0.6], [30, 6, 0.6]];

/**
 * A skill's icon: a luminous painted silhouette on a rounded saturated tile in the fighter's colour family.
 * The artwork is drawn with the five icon vars, then a filter turns it into pale, tinted tones with dark cut lines,
 * scrapes dry-brush gaps into it and adds a soft glow. The parent sets --cat (category accent).
 */
export const SkillIcon = memo(function SkillIcon({ fighter, skill, state = 'available', turns, size = 48, title, superReady }: SkillIconProps) {
  const uid = useId();
  const body = useMemo(() => ({ __html: iconFor(fighter, skill).body }), [fighter, skill]);
  const img = rasterSrc(fighter, skill);
  const [light, mid, dark, accent] = FAMILY[fighter] ?? FAMILY['tomas-tagay'];
  const tone = useMemo(() => {
    const ch = (i: number) => [mix(dark, '#000000', 0.5), mix(dark, mid, 0.55), mid, mix(mid, light, 0.78), light].map(c => hex(c)[i].toFixed(3)).join(' ');
    return { r: ch(0), g: ch(1), b: ch(2), mid, centre: mix(dark, mid, 0.5) };
  }, [light, mid, dark]);
  const name = title ?? KITS[fighter]?.moves.find(m => m.id === skill)?.name ?? skill;
  const label = name + (state === 'locked' ? `, locked${turns ? ` for ${turns} turn${turns === 1 ? '' : 's'}` : ''}` : STATE_WORD[state]);
  const style = { '--c1': FIGHTER_COLOR[fighter] ?? '#c8c8c8', '--rim': accent } as CSSProperties;
  const id = (s: string) => `${uid}${s}`;
  return (
    <svg className="skill-icon" viewBox="0 0 64 64" width={size} height={size} role="img" aria-label={label} data-state={state} data-super-ready={superReady ? '' : undefined} style={style}>
      <defs>
        <radialGradient id={id('b')} cx=".5" cy=".46" r=".75"><stop offset="0" stopColor={tone.centre} /><stop offset=".6" stopColor={mix(dark, mid, 0.18)} /><stop offset="1" stopColor={dark} /></radialGradient>
        <radialGradient id={id('v')} cx=".5" cy=".5" r=".72"><stop offset=".55" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".55" /></radialGradient>
        <linearGradient id={id('s')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={light} stopOpacity="0" /><stop offset=".5" stopColor={light} stopOpacity=".16" /><stop offset="1" stopColor={light} stopOpacity="0" /></linearGradient>
        <clipPath id={id('c')}><rect x="2" y="2" width="60" height="60" rx="14" /></clipPath>
        <pattern id={id('h')} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="#000" fillOpacity=".35" /><rect width="2" height="5" fill="#f7ecd0" fillOpacity=".7" /></pattern>
        <filter id={id('f')} x="-15%" y="-15%" width="130%" height="130%" colorInterpolationFilters="sRGB">
          <feColorMatrix in="SourceGraphic" type="matrix" values=".33 .55 .12 0 0  .33 .55 .12 0 0  .33 .55 .12 0 0  0 0 0 1 0" result="g" />
          <feComponentTransfer in="g" result="t"><feFuncR type="table" tableValues={tone.r} /><feFuncG type="table" tableValues={tone.g} /><feFuncB type="table" tableValues={tone.b} /></feComponentTransfer>
          <feTurbulence type="fractalNoise" baseFrequency=".85 .07" numOctaves="2" seed="4" result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  9 0 0 0 -5.7" result="m" />
          <feComposite in="t" in2="m" operator="out" result="s" />
          <feGaussianBlur in="SourceAlpha" stdDeviation="3.6" result="bl" />
          <feFlood floodColor={tone.mid} floodOpacity="1" result="fl" />
          <feComposite in="fl" in2="bl" operator="in" result="glow" />
          <feGaussianBlur in="SourceAlpha" stdDeviation="1.3" result="bl2" />
          <feFlood floodColor={light} floodOpacity=".55" result="fl2" />
          <feComposite in="fl2" in2="bl2" operator="in" result="halo" />
          <feMerge><feMergeNode in="glow" /><feMergeNode in="halo" /><feMergeNode in="s" /></feMerge>
        </filter>
      </defs>
      <g className="si-tile">
        <rect x="2" y="2" width="60" height="60" rx="14" fill={`url(#${id('b')})`} />
        <g clipPath={`url(#${id('c')})`}>
          {[13, 32, 51].map(x => <rect key={x} x={x - 2} y="0" width="4" height="64" fill={`url(#${id('s')})`} />)}
          {SPARKS.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill={i % 2 ? accent : light} opacity=".7" />)}
          {img ? <image href={img} x="2" y="2" width="60" height="60" /> : <g className="si-art" filter={`url(#${id('f')})`} transform="translate(32 32) scale(.95) translate(-32 -32)" dangerouslySetInnerHTML={body} />}
          <rect x="2" y="2" width="60" height="60" fill={`url(#${id('v')})`} />
        </g>
        <rect x="2" y="2" width="60" height="60" rx="14" fill="none" stroke="#050f12" strokeWidth="2.4" />
        <rect x="3.6" y="3.6" width="56.8" height="56.8" rx="12.6" fill="none" stroke="var(--rim)" strokeOpacity=".55" strokeWidth="1" />
      </g>
      <rect className="si-ring si-hover" x="1" y="1" width="62" height="62" rx="15" />
      <rect className="si-ring si-sel" x="1" y="1" width="62" height="62" rx="15" /><rect className="si-ring si-sel2" x="4" y="4" width="56" height="56" rx="12" />
      <rect className="si-hatch" x="2" y="2" width="60" height="60" rx="14" fill={`url(#${id('h')})`} />
      <rect className="si-super" x="2" y="2" width="60" height="60" rx="14" pathLength="100" />
      <g className="si-lock">
        <path d="M9 55 55 9" stroke="#050f12" strokeWidth="6.5" strokeLinecap="round" /><path d="M9 55 55 9" stroke="#f7ecd0" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="48" cy="48" r="12" fill="#050f12" stroke="#f7ecd0" strokeWidth="2.4" />
        <text x="48" y="48.5" textAnchor="middle" dominantBaseline="central" fontSize="16" fontWeight="900" fill="#f7ecd0" fontFamily="Arial Black,Impact,Arial,sans-serif">{turns ?? ''}</text>
      </g>
      <g className="si-ok">
        <circle cx="52" cy="12" r="10.5" fill="#f7ecd0" stroke="#050f12" strokeWidth="2.6" /><circle cx="52" cy="12" r="7.2" fill="none" stroke="var(--rim)" strokeWidth="1.4" strokeDasharray="2 1.6" />
        <path d="M47.5 12.5 51 16 57 8.5" fill="none" stroke="#050f12" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
});
