import type { ReactNode } from 'react';

/** Every health bar is drawn on the same 600 x 60 board. The measurable region is the same for all eight fighters; only the art around it changes. */
export const BOARD = { w: 600, h: 60 };
export const REGION = { x: 84, y: 14, w: 442, h: 32 };
/** the share of the board the region occupies, for the CSS that lays the fill over the art */
export const REGION_PCT = { left: REGION.x / BOARD.w * 100, width: REGION.w / BOARD.w * 100, top: REGION.y / BOARD.h * 100, height: REGION.h / BOARD.h * 100 };

export type Reaction = 'slosh' | 'pixel' | 'crumb' | 'coin' | 'paper' | 'spark' | 'arc' | 'reel';
export interface HudTheme {
  id: string; /** what this passive's pips are called */ pip: string; reaction: Reaction;
  /** drawn behind the fill: the container, in board units */ Back: (p: { hp: number }) => ReactNode;
  /** drawn over the fill: glass, highlights, panel lines, bulbs; may react to hp */ Front: (p: { hp: number }) => ReactNode;
  /** one passive indicator (22 x 28) */ Pip: (p: { on: boolean; max: boolean }) => ReactNode;
}
const ink = '#0b0e10';

/* ---------- Tomas Tagay: a horizontal Red Horse bottle ---------- */
const Tomas: HudTheme = {
  id: 'tomas-tagay', pip: 'Tipsy', reaction: 'slosh',
  Back: () => <>
    <defs><linearGradient id="tm-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6a3410" /><stop offset=".5" stopColor="#2e1405" /><stop offset="1" stopColor="#1a0a02" /></linearGradient></defs>
    <path d="M17 24H60C70 24 74 13 88 11H546C578 11 597 19 597 30S578 49 546 49H88C74 47 70 36 60 36H17Z" fill="url(#tm-g)" stroke="#24110a" strokeWidth="3.2" strokeLinejoin="round" />
    <rect x="0" y="18" width="19" height="24" rx="3" fill="#c9a24a" stroke="#3a2608" strokeWidth="2.6" /><path d="M5 19v22M10 19v22M15 19v22" stroke="#7a5a18" strokeWidth="1.4" /><path d="M2 22h15" stroke="#f3dc8f" strokeWidth="2" strokeLinecap="round" />
    <rect x="536" y="16" width="50" height="28" rx="3" fill="#b3261e" stroke="#2b0a06" strokeWidth="2" /><rect x="536" y="27" width="50" height="6" fill="#e8b94a" /><path d="M561 18l2.5 6 6.5.4-5 4 1.7 6.3-5.7-3.5-5.7 3.5 1.7-6.3-5-4 6.5-.4z" fill="#f3dc8f" stroke="#2b0a06" strokeWidth=".8" transform="translate(0 -1) scale(1 .85) translate(0 8)" />
    <path d="M26 24c0-4 2-8 4-9M40 24c0-3 2-6 4-7" stroke="#e6b24a" strokeWidth="1.2" fill="none" opacity=".5" />
  </>,
  Front: () => <>
    <path d="M96 18H504" stroke="#fff" strokeOpacity=".6" strokeWidth="3.4" strokeLinecap="round" /><path d="M96 18H180" stroke="#fff" strokeOpacity=".9" strokeWidth="3.4" strokeLinecap="round" />
    <path d="M110 43H340" stroke="#ffe9b0" strokeOpacity=".32" strokeWidth="2" strokeLinecap="round" /><path d="M62 27H17" stroke="#fff" strokeOpacity=".4" strokeWidth="2" strokeLinecap="round" />
    {[[150, 44, 2.4], [262, 45, 1.8], [318, 42, 2.2], [455, 45, 2], [498, 43, 1.6], [186, 16, 1.5]].map(([x, y, r], i) => <g key={i}><circle cx={x} cy={y} r={r} fill="#ffeeba" fillOpacity=".55" stroke="#fff" strokeOpacity=".7" strokeWidth=".6" /><circle cx={x - r * .3} cy={y - r * .3} r={r * .35} fill="#fff" /></g>)}
    <path d="M88 11C74 13 70 24 60 24M88 49C74 47 70 36 60 36" stroke="#fff" strokeOpacity=".22" strokeWidth="1.6" fill="none" />
  </>,
  Pip: ({ on, max }) => <svg viewBox="0 0 22 28" width="100%" height="100%"><path d="M8 2h6v3l-1 3v2c3 1 5 3 5 6v8c0 2-1 3-3 3H7c-2 0-3-1-3-3v-8c0-3 2-5 5-6V8L8 5Z" fill={on ? '#e8961c' : '#1d1208'} stroke={ink} strokeWidth="1.6" strokeLinejoin="round" /><path d="M6 14h10" stroke={on ? '#fff3c4' : '#4a3520'} strokeWidth="1.6" opacity={on ? 1 : .6} /><rect x="8" y="1" width="6" height="3" rx="1" fill={max ? '#ffd26a' : '#a8873a'} stroke={ink} strokeWidth="1" /><path d="M7 17v6" stroke="#fff" strokeOpacity={on ? .6 : .15} strokeWidth="1.4" strokeLinecap="round" /></svg>,
};

/* ---------- Promptita: a phone display ---------- */
const Promptita: HudTheme = {
  id: 'promptita', pip: 'Tokens', reaction: 'pixel',
  Back: () => <>
    <rect x="68" y="5" width="522" height="50" rx="10" fill="#0a2329" stroke="#46d2d8" strokeWidth="2.4" /><rect x="76" y="9" width="506" height="42" rx="6" fill="none" stroke="#071418" strokeWidth="2" />
    <circle cx="34" cy="30" r="22" fill="#0d1f26" stroke="#46d2d8" strokeWidth="2.4" /><circle cx="34" cy="30" r="14" fill="#06121a" stroke="#1f7e86" strokeWidth="2" /><circle cx="34" cy="30" r="7" fill="#1a3f66" stroke="#8fe7ff" strokeWidth="1.4" /><circle cx="31" cy="27" r="2" fill="#fff" opacity=".8" />
    <path d="M56 22h12M56 30h12M56 38h12" stroke="#46d2d8" strokeWidth="2" opacity=".6" />
    {[[592, 8], [596, 16], [588, 46], [594, 52], [598, 30]].map(([x, y], i) => <rect key={i} x={x - 3} y={y - 3} width={i % 2 ? 4 : 6} height={i % 2 ? 4 : 6} fill={i % 2 ? '#ff4fd0' : '#46d2d8'} opacity=".8" />)}
  </>,
  Front: () => <>
    <path d="M90 12L170 12L130 48L90 48Z" fill="#fff" opacity=".07" /><path d="M330 12L360 12L330 48L300 48Z" fill="#fff" opacity=".05" />
    <path d="M86 14H524" stroke="#ff4fd0" strokeOpacity=".55" strokeWidth="1.6" strokeDasharray="14 6 3 6" />
    {Array.from({ length: 55 }).map((_, i) => <path key={i} d={`M${REGION.x + i * 8} 14v32`} stroke="#8fe7ff" strokeOpacity=".07" strokeWidth="1" />)}
    <rect x="86" y="21" width="9" height="3" fill="#ffd45a" opacity=".85" /><rect x="97" y="21" width="4" height="3" fill="#ff4fd0" opacity=".8" />
  </>,
  Pip: ({ on, max }) => <svg viewBox="0 0 22 28" width="100%" height="100%"><path d="M11 2l8 4.5v9L11 20l-8-4.5v-9Z" fill={on ? '#d9a62e' : '#14272c'} stroke={on ? '#fff0a8' : '#2a5560'} strokeWidth="1.6" /><path d="M7 8h3v3H7zM12 11h3v3h-3zM9 14h3v3H9z" fill={on ? '#fff6c9' : '#26454d'} /><path d="M3 24h5v2H3zM10 24h3v2h-3zM15 24h4v2h-4z" fill={max ? '#ff4fd0' : on ? '#46d2d8' : '#1c3a40'} /></svg>,
};

/* ---------- Hoardencia: a bundt cake in a bakery tray ---------- */
const Hoardencia: HudTheme = {
  id: 'hoardencia', pip: 'Stock', reaction: 'crumb',
  Back: () => <>
    <rect x="62" y="42" width="536" height="14" rx="3" fill="#15110f" stroke="#050403" strokeWidth="2" /><path d="M70 46h520" stroke="#4a3a2e" strokeWidth="1.2" />
    <path d="M70 42V20C70 10 82 8 96 8H560C582 8 596 14 596 24V42Z" fill="#241713" stroke="#7a1e2e" strokeWidth="2.4" />
    <circle cx="32" cy="30" r="25" fill="#5a2c12" stroke="#2a1306" strokeWidth="2.6" /><circle cx="32" cy="30" r="22" fill="none" stroke="#d99a3a" strokeWidth="3.4" strokeDasharray="7 4" /><circle cx="32" cy="30" r="9" fill="#120a06" stroke="#2a1306" strokeWidth="2" /><path d="M14 22c6-8 22-9 32-2" stroke="#ffe3a0" strokeWidth="2.4" fill="none" strokeLinecap="round" opacity=".7" />
    <path d="M540 10v32" stroke="#7a1e2e" strokeWidth="9" opacity=".9" /><path d="M540 10v32" stroke="#f2e2c0" strokeWidth="2" opacity=".6" />
  </>,
  Front: () => <>
    <path d="M78 40V22C78 14 88 11 100 11H520" stroke="#fff" strokeOpacity=".55" strokeWidth="3" fill="none" strokeLinecap="round" /><path d="M100 11H180" stroke="#fff" strokeOpacity=".9" strokeWidth="3" strokeLinecap="round" />
    <path d="M70 42V20C70 10 82 8 96 8H560C582 8 596 14 596 24V42" stroke="#fff" strokeOpacity=".22" strokeWidth="1.6" fill="none" />
    {[[310, 42, 1.4], [352, 43, 1.1], [468, 42, 1.4]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#6a3a1c" />)}
    <path d="M96 46h40M300 46h60" stroke="#fff" strokeOpacity=".15" strokeWidth="1.6" />
  </>,
  Pip: ({ on }) => <svg viewBox="0 0 22 28" width="100%" height="100%"><rect x="2" y="17" width="18" height="8" rx="1.5" fill="#15110f" stroke={ink} strokeWidth="1.4" /><path d="M3 17V13c0-4 3-7 8-7s8 3 8 7v4Z" fill={on ? '#e8b45c' : '#33281f'} stroke={ink} strokeWidth="1.6" /><path d="M5 12c1-3 4-5 7-5" stroke="#fff" strokeOpacity={on ? .7 : .15} strokeWidth="1.6" fill="none" strokeLinecap="round" /><circle cx="9" cy="13" r="1.2" fill={on ? '#4a2410' : '#1a120d'} /><circle cx="14" cy="11" r="1.1" fill={on ? '#4a2410' : '#1a120d'} /><path d="M3 17h16" stroke={on ? '#7a1e2e' : '#2a1c1c'} strokeWidth="2" /></svg>,
};

/* ---------- Mayor Cashiano Bulsa: public funds in a brass frame ---------- */
const Mayor: HudTheme = {
  id: 'mayor-bulsa', pip: 'Funds', reaction: 'paper',
  Back: () => <>
    <rect x="58" y="4" width="540" height="52" rx="5" fill="#2a120c" stroke="#c9a23a" strokeWidth="3.4" /><rect x="64" y="9" width="528" height="42" rx="3" fill="none" stroke="#7a5a14" strokeWidth="1.6" />
    <path d="M58 14q10 0 10-10M58 46q10 0 10 10M598 14q-10 0-10-10M598 46q-10 0-10 10" stroke="#f3dc8f" strokeWidth="2" fill="none" />
    <rect x="150" y="0" width="14" height="9" rx="2" fill="#c9a23a" stroke="#4a3608" strokeWidth="1.6" /><rect x="400" y="0" width="14" height="9" rx="2" fill="#c9a23a" stroke="#4a3608" strokeWidth="1.6" />
    <rect x="4" y="16" width="50" height="34" rx="6" fill="#4a2012" stroke="#1d0a05" strokeWidth="2.6" /><path d="M18 16v-5c0-2 1-3 3-3h12c2 0 3 1 3 3v5" fill="none" stroke="#c9a23a" strokeWidth="3" /><rect x="22" y="28" width="14" height="9" rx="2" fill="#c9a23a" stroke="#4a3608" strokeWidth="1.4" /><path d="M8 24h42" stroke="#7a3a22" strokeWidth="1.4" />
    <circle cx="563" cy="30" r="14" fill="none" stroke="#c63a30" strokeWidth="3.2" opacity=".85" /><path d="M556 31l5 5 9-11" stroke="#c63a30" strokeWidth="3.4" fill="none" strokeLinecap="round" opacity=".85" />
  </>,
  Front: () => <>
    <path d="M90 17H520" stroke="#f3dc8f" strokeOpacity=".5" strokeWidth="1.6" strokeDasharray="2 4" /><path d="M90 43H520" stroke="#f3dc8f" strokeOpacity=".35" strokeWidth="1.4" strokeDasharray="2 4" />
    {[0, 1, 2, 3, 4, 5, 6].map(i => <path key={i} d={`M${REGION.x + 24 + i * 62} 22v6m-3-3h6`} stroke="#f3dc8f" strokeOpacity=".4" strokeWidth="1.4" />)}
    <path d="M60 8H590" stroke="#fff" strokeOpacity=".28" strokeWidth="1.6" />
  </>,
  Pip: ({ on, max }) => <svg viewBox="0 0 22 28" width="100%" height="100%"><circle cx="11" cy="14" r="9.5" fill={on ? '#d9b13a' : '#2a2210'} stroke={ink} strokeWidth="1.8" /><circle cx="11" cy="14" r="6.4" fill="none" stroke={on ? '#fff0a8' : '#4a3d1a'} strokeWidth="1.2" /><path d="M9 10h3.4c1.6 0 2.4 1 2.4 2.2S14 14.4 12.4 14.4H9m0 0h3.6M9 8.5v10" stroke={on ? '#6a4a08' : '#4a3d1a'} strokeWidth="1.4" fill="none" strokeLinecap="round" /><rect x="3" y="24" width="16" height="2.6" rx="1" fill={max ? '#c63a30' : on ? '#2f8a4f' : '#1d2a22'} /></svg>,
};

/* ---------- Marites: a painted folding fan ---------- */
const Marites: HudTheme = {
  id: 'marites', pip: 'Rumor', reaction: 'paper',
  Back: () => <>
    <path d="M60 30C60 14 78 6 100 6H560C584 6 598 16 598 30S584 54 560 54H100C78 54 60 46 60 30Z" fill="#2a1830" stroke="#6a3b22" strokeWidth="3" />
    <path d="M70 12H590M70 48H590" stroke="#a8743a" strokeWidth="2.4" strokeLinecap="round" />
    <circle cx="36" cy="30" r="16" fill="#8a5a2c" stroke="#2f1a0a" strokeWidth="2.6" /><circle cx="36" cy="30" r="6" fill="#e6c27a" stroke="#2f1a0a" strokeWidth="1.8" /><path d="M20 30h-16M36 14v-12M36 46v12" stroke="#6a3b22" strokeWidth="3" strokeLinecap="round" /><path d="M4 30l-3 8M4 30l-4 3" stroke="#c9578a" strokeWidth="2" strokeLinecap="round" />
    {[0, 1, 2, 3, 4, 5].map(i => <path key={i} d={`M${72 + i * 85} 8v44`} stroke="#4a2c18" strokeWidth="1.2" opacity=".5" />)}
  </>,
  Front: () => <>
    {[1, 2, 3, 4, 5, 6].map(i => <path key={i} d={`M${REGION.x + i * 63.14} 14v32`} stroke="#2a1530" strokeOpacity=".45" strokeWidth="1.8" />)}
    {[[130, 22], [200, 36], [262, 20], [350, 38], [420, 22], [490, 36]].map(([x, y], i) => <g key={i} transform={`translate(${x} ${y})`} opacity=".4"><circle r="3" fill="#fff" /><circle cx="0" cy="-4" r="2" fill="#ffd1e6" /><circle cx="4" cy="2" r="2" fill="#ffd1e6" /><circle cx="-4" cy="2" r="2" fill="#ffd1e6" /></g>)}
    <path d="M96 9H520" stroke="#fff" strokeOpacity=".35" strokeWidth="1.6" strokeLinecap="round" />
  </>,
  Pip: ({ on, max }) => <svg viewBox="0 0 22 28" width="100%" height="100%"><path d="M3 4h16c1 0 2 1 2 2v10c0 1-1 2-2 2h-7l-5 6v-6H3c-1 0-2-1-2-2V6c0-1 1-2 2-2Z" fill={on ? '#c978d8' : '#21142a'} stroke={ink} strokeWidth="1.7" strokeLinejoin="round" /><path d="M5 8h12M5 12h8" stroke={on ? '#fff0fa' : '#44305a'} strokeWidth="1.6" strokeLinecap="round" />{max && <path d="M18 3l1 2M20 6l2 0" stroke="#ffd1e6" strokeWidth="1.4" strokeLinecap="round" />}</svg>,
};

/* ---------- Suga-Roll: a slot-machine display ---------- */
const Suga: HudTheme = {
  id: 'suga-roll', pip: 'Scatter', reaction: 'coin',
  Back: () => <>
    <rect x="60" y="3" width="538" height="54" rx="8" fill="#5a0d12" stroke="#d9b13a" strokeWidth="3.4" /><rect x="68" y="14" width="522" height="32" rx="3" fill="#120406" stroke="#c9ccd0" strokeWidth="2" />
    <rect x="60" y="3" width="538" height="5" rx="3" fill="#8a1a20" /><path d="M64 52H594" stroke="#3a0709" strokeWidth="3" />
    <circle cx="32" cy="30" r="26" fill="#7a0f16" stroke="#d9b13a" strokeWidth="3" /><circle cx="32" cy="30" r="19" fill="#f4eadd" stroke="#2b0a06" strokeWidth="2" /><path d="M20 19h24L30 44" stroke="#c4301f" strokeWidth="5.4" fill="none" strokeLinejoin="round" strokeLinecap="round" /><path d="M20 19h24" stroke="#7a0f16" strokeWidth="1" />
    <rect x="560" y="18" width="28" height="24" rx="3" fill="#2a090c" stroke="#d9b13a" strokeWidth="1.6" /><path d="M566 24h16M566 30h16M566 36h16" stroke="#d9b13a" strokeWidth="1.2" opacity=".6" />
  </>,
  Front: ({ hp }) => <>
    {Array.from({ length: 14 }).map((_, i) => { const on = hp > 0 && i / 14 < hp / 100 + .02; return <circle key={i} cx={96 + i * 31.5} cy="8.5" r="2.7" fill={on ? '#ffe9a0' : '#3a0709'} stroke="#2b0a06" strokeWidth=".8" opacity={on ? 1 : .8} />; })}
    <path d="M70 16H588" stroke="#fff" strokeOpacity=".25" strokeWidth="1.6" /><path d="M100 18H210" stroke="#fff" strokeOpacity=".5" strokeWidth="2.2" strokeLinecap="round" />
    {[1, 2, 3, 4].map(i => <path key={i} d={`M${REGION.x + i * 88.4} 14v32`} stroke="#d9b13a" strokeOpacity=".28" strokeWidth="1.4" />)}
  </>,
  Pip: ({ on, max }) => <svg viewBox="0 0 22 28" width="100%" height="100%"><rect x="2" y="2" width="18" height="24" rx="3" fill={on ? '#f4eadd' : '#241012'} stroke={max ? '#ffe36a' : '#d9b13a'} strokeWidth="2" /><path d="M6 8h10L10 20" stroke={on ? '#c4301f' : '#4a2326'} strokeWidth="3.2" fill="none" strokeLinecap="round" strokeLinejoin="round" /><path d="M4 14h14" stroke="#2b0a06" strokeWidth=".8" opacity=".4" /></svg>,
};

/* ---------- Boy Bakal: a steel beam with a heated core ---------- */
const Boy: HudTheme = {
  id: 'boy-bakal', pip: 'Heat', reaction: 'spark',
  Back: () => <>
    <defs><linearGradient id="bk-s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c9ced3" /><stop offset=".45" stopColor="#7e868e" /><stop offset="1" stopColor="#4a5057" /></linearGradient><pattern id="bk-h" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="14" fill="#f2c21c" /><rect x="7" width="7" height="14" fill="#1a1a1a" /></pattern></defs>
    <rect x="62" y="4" width="536" height="52" fill="#1e2226" stroke="#0c0e10" strokeWidth="2.4" /><rect x="62" y="4" width="536" height="9" fill="url(#bk-s)" stroke="#0c0e10" strokeWidth="1.6" /><rect x="62" y="47" width="536" height="9" fill="url(#bk-s)" stroke="#0c0e10" strokeWidth="1.6" /><rect x="62" y="52" width="536" height="4" fill="url(#bk-h)" />
    <rect x="2" y="10" width="58" height="40" rx="3" fill="url(#bk-s)" stroke="#0c0e10" strokeWidth="2.6" /><rect x="8" y="16" width="46" height="28" fill="#3a4047" stroke="#0c0e10" strokeWidth="1.6" />
    {[[10, 14], [52, 14], [10, 46], [52, 46], [72, 9], [588, 9], [72, 50], [588, 50]].map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r="3.4" fill="#aab1b8" stroke="#0c0e10" strokeWidth="1.2" /><path d={`M${x - 2} ${y}h4`} stroke="#0c0e10" strokeWidth="1" /></g>)}
    <path d="M120 49l8-3 4 4M330 47l6 4M470 48l9-2" stroke="#8a4a1c" strokeWidth="2" opacity=".7" fill="none" />
  </>,
  Front: () => <>
    <path d="M70 9H590" stroke="#fff" strokeOpacity=".4" strokeWidth="1.6" /><path d="M96 16H170M300 44H400" stroke="#fff" strokeOpacity=".16" strokeWidth="1.4" />
    <path d="M150 20l5 4-3 3 6 5M392 18l-4 5 5 3-3 6" stroke="#0c0e10" strokeOpacity=".5" strokeWidth="1.4" fill="none" />
  </>,
  Pip: ({ on, max }) => <svg viewBox="0 0 22 28" width="100%" height="100%"><path d="M4 10h14l3 12H1Z" fill={on ? (max ? '#ffb347' : '#e8631a') : '#2a2d31'} stroke={ink} strokeWidth="1.7" strokeLinejoin="round" /><path d="M5 12h12" stroke={on ? '#fff0a8' : '#4a5057'} strokeWidth="1.6" strokeLinecap="round" />{on && <path d="M7 6c0-2 2-2 2-4M13 7c0-2 2-2 2-4" stroke="#ffb347" strokeWidth="1.4" fill="none" strokeLinecap="round" />}</svg>,
};

/* ---------- Lola Volta: an e-bike battery pack ---------- */
const Lola: HudTheme = {
  id: 'lola-volta', pip: 'Charge', reaction: 'arc',
  Back: () => <>
    <rect x="54" y="5" width="544" height="50" rx="7" fill="#10161e" stroke="#2f6fe0" strokeWidth="2.8" /><rect x="62" y="10" width="528" height="40" rx="3" fill="#06090d" stroke="#1d3566" strokeWidth="1.6" />
    <rect x="22" y="14" width="34" height="9" fill="#c9ced3" stroke="#0c0e10" strokeWidth="2" /><rect x="22" y="37" width="34" height="9" fill="#c9ced3" stroke="#0c0e10" strokeWidth="2" /><rect x="2" y="12" width="22" height="13" rx="2" fill="#2f6fe0" stroke="#0c0e10" strokeWidth="2" /><rect x="2" y="35" width="22" height="13" rx="2" fill="#7bd13a" stroke="#0c0e10" strokeWidth="2" /><path d="M9 14l-2 5h5l-2 5M9 38l-2 4h5l-2 4" stroke="#fff" strokeWidth="1.6" fill="none" strokeLinejoin="round" />
    <path d="M566 18l-8 12h9l-6 13 14-17h-9l5-8Z" fill="#cfe7ff" stroke="#2f6fe0" strokeWidth="1.6" strokeLinejoin="round" opacity=".9" />
    <path d="M70 52H300M330 52H520" stroke="#2f6fe0" strokeWidth="1.2" opacity=".7" /><circle cx="316" cy="52" r="2" fill="#7bd13a" />
  </>,
  Front: () => <>
    {[1, 2, 3, 4, 5, 6, 7].map(i => <path key={i} d={`M${REGION.x + i * 55.25} 14v32`} stroke="#06090d" strokeOpacity=".7" strokeWidth="3" />)}
    <path d="M70 12H586" stroke="#fff" strokeOpacity=".22" strokeWidth="1.6" /><path d="M96 18h70" stroke="#cfe7ff" strokeOpacity=".5" strokeWidth="2.2" strokeLinecap="round" />
    <text x="480" y="9.5" fontSize="6" fill="#7bd13a" opacity=".8" fontFamily="monospace">48V</text>
  </>,
  Pip: ({ on, max }) => <svg viewBox="0 0 22 28" width="100%" height="100%"><rect x="2" y="5" width="18" height="21" rx="2.5" fill={on ? '#1d58c8' : '#10161e'} stroke={ink} strokeWidth="1.7" /><rect x="7" y="1.5" width="8" height="4" fill="#c9ced3" stroke={ink} strokeWidth="1.2" /><path d="M12 9l-4 7h4l-2 6 6-8h-4l2-5Z" fill={on ? (max ? '#b7f24a' : '#cfe7ff') : '#2a3a5a'} stroke={ink} strokeWidth=".8" strokeLinejoin="round" /></svg>,
};

export const THEMES: Record<string, HudTheme> = { 'tomas-tagay': Tomas, promptita: Promptita, hoardencia: Hoardencia, 'mayor-bulsa': Mayor, marites: Marites, 'suga-roll': Suga, 'boy-bakal': Boy, 'lola-volta': Lola };
export const themeOf = (id: string) => THEMES[id] ?? Tomas;
/** the fraction of the region that is full: the only place the visual meets the number. Clamped; never past the maximum. */
export const fillShare = (hp: number, max = 100) => Math.min(1, Math.max(0, hp / max));
export const CRITICAL_SHARE = .25;
