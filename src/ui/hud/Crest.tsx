'use client';
import './hud.css';

/** REVOLUSYON's own turn crest: it belongs to the game, never to a fighter. A Philippine-sun medallion on dark painted metal, with brush-stroke wings that reach towards the two health bars. */
export function Crest({ label, value }: { label: string; value: string | number }) {
  return <div className="crest" role="status" aria-label={`${label} ${value}`}>
    <svg className="crest-art" viewBox="0 0 200 110" aria-hidden="true">
      <path d="M2 56C30 40 56 44 74 54L74 62C56 66 30 70 2 60Z" fill="#c8402e" opacity=".9" /><path d="M198 56C170 40 144 44 126 54L126 62C144 66 170 70 198 60Z" fill="#c8402e" opacity=".9" />
      <path d="M12 54C34 46 54 48 70 55" stroke="#f3ead9" strokeWidth="1.6" fill="none" opacity=".7" /><path d="M188 54C166 46 146 48 130 55" stroke="#f3ead9" strokeWidth="1.6" fill="none" opacity=".7" />
      <g transform="translate(100 56)">
        {Array.from({ length: 8 }, (_, i) => <path key={i} d="M-3.5 -37L0 -52L3.5 -37Z" fill="#d9b13a" stroke="#0b0e10" strokeWidth="1.3" transform={`rotate(${i * 45})`} />)}
        {Array.from({ length: 8 }, (_, i) => <path key={i} d="M-2 -38L0 -45L2 -38Z" fill="#f3ead9" opacity=".8" transform={`rotate(${i * 45 + 22.5})`} />)}
        <circle r="40" fill="#1b2026" stroke="#0b0e10" strokeWidth="3" /><circle r="36" fill="none" stroke="#d9b13a" strokeWidth="1.6" /><circle r="31" fill="none" stroke="#f3ead9" strokeWidth=".8" strokeDasharray="1.5 3" opacity=".7" />
        <path d="M-30 -8A31 31 0 0 1 -6 -30" stroke="#c8402e" strokeWidth="3" fill="none" strokeLinecap="round" /><path d="M30 8A31 31 0 0 1 6 30" stroke="#c8402e" strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d="M-28 -14L-18 -22" stroke="#fff" strokeOpacity=".25" strokeWidth="2" strokeLinecap="round" />
      </g>
    </svg>
    <span className="crest-l">{label}</span><b className="crest-n" key={String(value)}>{value}</b>
  </div>;
}
