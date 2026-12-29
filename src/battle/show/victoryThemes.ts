/** Per-fighter victory identity: one place for colours, the winner's line and the visual motifs. Pure data (no three.js), so the results UI and the 3D victory scene read the same thing. */
export interface VictoryTheme {
  /** main colour, second colour, bright accent (CSS hex) */
  palette: [primary: string, secondary: string, accent: string];
  accent: string;
  /** the winner's own line, Filipino then English (same text as the voice script's `win` pool) */
  quote: { fil: string; en: string };
  /** what the victory scene shows, in words: particles, props, gesture */
  motif: string[];
}
export const VICTORY: Record<string, VictoryTheme> = {
  'marites': { palette: ['#9b6bff', '#d9b8ff', '#ff9ad8'], accent: '#ff9ad8', quote: { fil: 'Sabi ko na nga ba eh.', en: 'I knew it.' }, motif: ['fan', 'gossip bubbles', 'petals', 'smirk'] },
  'hoardencia': { palette: ['#7a1230', '#e8b84a', '#fff0c8'], accent: '#e8b84a', quote: { fil: "Akin 'yung lahat 'to.", en: 'All of this is mine.' }, motif: ['receipts', 'shopping bags', 'collected goods', 'proud display'] },
  'suga-roll': { palette: ['#c4122f', '#14110f', '#ffd23a'], accent: '#ffd23a', quote: { fil: 'Paldo!', en: 'Jackpot!' }, motif: ['coins', '777 symbols', 'phone', 'coin shower'] },
  'promptita': { palette: ['#19d4d0', '#0e6a73', '#ff3fd0'], accent: '#ff3fd0', quote: { fil: "Ipo-post ko 'to.", en: "I'm going to post this." }, motif: ['hologram', 'pixels', 'glitch', 'phone showcase'] },
  'boy-bakal': { palette: ['#ff7a1a', '#6c7786', '#ffd21f'], accent: '#ffd21f', quote: { fil: 'Pwede na mag-out?', en: 'Can I clock out now?' }, motif: ['grinding sparks', 'hot metal', 'smoke', 'heavy pipe'] },
  'lola-volta': { palette: ['#26d8ff', '#ff4fb8', '#e8fbff'], accent: '#ff4fb8', quote: { fil: 'Uwi na kayo, mga apo.', en: 'Go home now, grandchildren.' }, motif: ['branching electricity', 'mechanical parts', 'energized wheels', 'mecha'] },
  'mayor-bulsa': { palette: ['#0f8a52', '#e6b93c', '#f4ecd0'], accent: '#e6b93c', quote: { fil: 'Ito po ay tagumpay ng bayan.', en: "This is the people's victory." }, motif: ['barong pattern', 'peso bills', 'campaign poster', 'politician wave'] },
  'tomas-tagay': { palette: ['#c8202e', '#ffb02e', '#ffe08a'], accent: '#ffb02e', quote: { fil: 'Ayos! Laban ulit bukas.', en: 'Nice! Fight again tomorrow.' }, motif: ['liquid splashes', 'bubbles', 'bottle', 'toast'] },
};
export const victoryTheme = (id: string): VictoryTheme => VICTORY[id] ?? VICTORY['suga-roll'];
