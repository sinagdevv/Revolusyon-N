/** per-fighter emblem illustration and passive icon, inline SVG, painted with currentColor / var(--c) */
const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 3, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

const EMBLEM: Record<string, React.ReactNode> = {
  marites: <g {...S}><path d="M50 92 L10 30 M50 92 L30 22 M50 92 L50 16 M50 92 L70 22 M50 92 L90 30" /><path className="fan" d="M10 30 Q50 -6 90 30 Q50 18 10 30Z" fill="currentColor" fillOpacity=".25" /><circle cx="50" cy="92" r="4" fill="currentColor" /></g>,
  hoardencia: <g {...S}><path d="M18 36 H72 L68 92 H22Z" fill="currentColor" fillOpacity=".2" /><path d="M32 36 Q32 14 45 14 Q58 14 58 36" /><path className="rc" d="M74 30 H96 V86 L90 82 L85 86 L80 82 L74 86Z M80 42 H90 M80 52 H90 M80 62 H88" /></g>,
  'suga-roll': <g {...S}><rect className="d1" x="8" y="40" width="46" height="46" rx="8" fill="currentColor" fillOpacity=".2" /><circle cx="22" cy="54" r="3" fill="currentColor" /><circle cx="31" cy="63" r="3" fill="currentColor" /><circle cx="40" cy="72" r="3" fill="currentColor" /><rect className="d2" x="58" y="12" width="32" height="32" rx="6" transform="rotate(18 74 28)" /><circle cx="68" cy="22" r="2.5" fill="currentColor" /><circle cx="80" cy="34" r="2.5" fill="currentColor" /></g>,
  promptita: <g {...S}><rect x="26" y="8" width="42" height="84" rx="8" fill="currentColor" fillOpacity=".15" /><path d="M42 14 H52" /><path className="bub" d="M6 30 H40 V52 H24 L16 60 V52 H6Z" /><path className="bub2" d="M54 60 H90 V80 H80 V88 L72 80 H54Z" /><path d="M32 40 H40 M32 66 H48" /></g>,
  'boy-bakal': <g {...S}><path d="M10 80 L72 18" strokeWidth="10" /><path d="M10 80 L72 18" stroke="#0008" strokeWidth="3" /><path d="M52 34 Q50 4 74 8 Q96 14 92 40 H60Z" fill="currentColor" fillOpacity=".25" /><path d="M54 40 H98" /></g>,
  'lola-volta': <g {...S}><circle cx="34" cy="62" r="26" /><circle cx="34" cy="62" r="4" /><path d="M34 62 L34 36 M34 62 L60 62 M34 62 L16 44 M34 62 L16 80 M34 62 L52 80 M34 62 L52 44" strokeWidth="1.8" /><path className="bolt" d="M82 6 L62 40 H78 L68 66 L96 28 H80Z" fill="currentColor" fillOpacity=".4" /></g>,
  'mayor-bulsa': <g {...S}><rect x="8" y="34" width="62" height="48" rx="6" fill="currentColor" fillOpacity=".2" /><path d="M28 34 V24 H50 V34 M8 56 H70" /><rect x="35" y="52" width="8" height="10" /><g className="peso"><circle cx="78" cy="30" r="16" /><path d="M72 40 V20 H80 Q86 20 86 26 T80 32 H72 M69 25 H88 M69 29 H88" strokeWidth="2.2" /></g></g>,
  'tomas-tagay': <g {...S}><path d="M42 10 H58 V30 Q70 40 70 56 V90 Q70 94 66 94 H34 Q30 94 30 90 V56 Q30 40 42 30Z" fill="currentColor" fillOpacity=".2" /><path d="M42 10 H58 M30 62 H70 M30 78 H70" /><circle className="cap" cx="86" cy="80" r="9" /><path d="M80 76 L92 84" strokeWidth="2" /></g>,
};

const ICON: Record<string, React.ReactNode> = {
  scatter: <><rect x="4" y="12" width="15" height="15" rx="3" /><rect x="17" y="3" width="11" height="11" rx="2" transform="rotate(15 22 8)" /><circle cx="9" cy="17" r="1.5" fill="currentColor" /><circle cx="14" cy="22" r="1.5" fill="currentColor" /></>,
  rumor: <><path d="M3 5 H21 V17 H12 L7 22 V17 H3Z" /><path d="M20 15 H29 V25 H25 V29 L21 25 H20" /><path d="M8 10 H16 M8 13 H13" /></>,
  temper: <><path d="M4 26 L22 8" strokeWidth="6" /><path d="M24 4 Q30 8 25 14 Q27 9 22 8Z" fill="currentColor" /><path d="M6 24 L18 12" stroke="#ff4a1a" strokeWidth="2.5" /></>,
  charge: <path d="M19 2 L6 18 H15 L12 30 L27 12 H18Z" fill="currentColor" fillOpacity=".35" />,
  token: <path d="M16 3 L18 14 L29 16 L18 18 L16 29 L14 18 L3 16 L14 14Z" fill="currentColor" fillOpacity=".35" />,
  tipsy: <><path d="M12 3 H20 V10 Q25 13 25 18 V28 H7 V18 Q7 13 12 10Z" /><path d="M7 20 H25" /><path d="M13 3 H19" /></>,
  stock: <><path d="M5 12 H27 L25 29 H7Z" fill="currentColor" fillOpacity=".25" /><path d="M11 12 Q11 4 16 4 Q21 4 21 12" /></>,
  fund: <><circle cx="16" cy="16" r="12" /><path d="M12 24 V8 H17 Q23 8 23 13 T17 18 H12 M9 12 H24 M9 15 H24" strokeWidth="1.8" /></>,
};
export const PASSIVE_OF: Record<string, string> = { marites: 'rumor', hoardencia: 'stock', 'suga-roll': 'scatter', promptita: 'token', 'boy-bakal': 'temper', 'lola-volta': 'charge', 'mayor-bulsa': 'fund', 'tomas-tagay': 'tipsy' };

export const Emblem = ({ id }: { id: string }) => <svg className="emblem" viewBox="0 0 100 100" aria-hidden="true" focusable="false">{EMBLEM[id]}</svg>;
export const PassiveIcon = ({ id }: { id: string }) => <svg className="picon" viewBox="0 0 32 32" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">{ICON[PASSIVE_OF[id]]}</svg>;
