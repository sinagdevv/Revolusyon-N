/** per-fighter passive icon, inline SVG, painted with currentColor / var(--c) */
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

export const PassiveIcon = ({ id }: { id: string }) => <svg className="picon" viewBox="0 0 32 32" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">{ICON[PASSIVE_OF[id]]}</svg>;
