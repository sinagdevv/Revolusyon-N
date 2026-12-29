import type { MoveFx } from './registry';

const R = 'foreR' as const, L = 'foreL' as const;
type Pal = [string, string];
const BOY: Pal = ['#ff8a3c', '#ffd27a'], LOLA: Pal = ['#5fd0ff', '#ff8fd0'], MAYOR: Pal = ['#3ddc84', '#ffd24a'], TOMAS: Pal = ['#ffb84a', '#4fe0d0'];
/** stamp a fighter's colours (and debris) on each entry so nothing falls back to the default gold */
const P = (col: Pal, debris: MoveFx['debris'], e: Record<string, MoveFx>) => Object.fromEntries(Object.entries(e).map(([k, v]) => [k, { col, debris, ...v }]));
/** keyed `${fighter}.${move id}`; anything missing falls back to the category default */
export const FX: Record<string, MoveFx> = {
  // Boy Bakal: heated steel, welding sparks, concrete
  ...P(BOY, 'pixels', {
    'boy-bakal.quick': { impact: 'streak', trail: { joint: R, w: .07 }, slash: { sq: .1, thick: .12, sweep: 1.2, size: 2.2 } },
    'boy-bakal.mid': { impact: 'crescent', startup: 'flash', trail: { joint: R, w: .3 }, slash: { sq: .8, thick: .8, sweep: 3.6 } },
    'boy-bakal.grab': { impact: 'ring', debris: 'dice' },
    'boy-bakal.heavy': { impact: 'shock', startup: 'ring', trail: { joint: R, w: .34 }, debris: 'dice', camera: .5, slash: { thick: .9, sweep: 3.4, size: 1.8 } },
    'boy-bakal.late': { impact: 'crescent', trail: { joint: R, w: .2 } },
    'boy-bakal.bonus': { impact: 'crescent', trail: { joint: R, w: .26 }, camera: .3 },
    'boy-bakal.demo': { impact: 'layers', startup: 'shock', debris: 'dice', camera: .9 },
    'boy-bakal.parry': { impact: 'brackets' }, 'boy-bakal.overtime': { impact: 'flash' },
    'boy-bakal.pipe': { impact: 'streak' }, 'boy-bakal.splash': { impact: 'fan' }, 'boy-bakal.smoke': { impact: 'scatter' },
    'boy-bakal.ground': { impact: 'shock', debris: 'dice', camera: .4 },
  }),
  // Lola Volta: blue/pink electricity, branching discharge
  ...P(LOLA, 'pixels', {
    'lola-volta.quick': { impact: 'flash', trail: { joint: R, w: .08 } },
    'lola-volta.mid': { impact: 'swirl', trail: { joint: L, w: .16 }, slash: { sq: 1, thick: .5, sweep: 4.4 } },
    'lola-volta.grab': { impact: 'ribbon', startup: 'ribbon' },
    'lola-volta.heavy': { impact: 'radial', trail: { joint: R, w: .2 }, camera: .5 },
    'lola-volta.late': { impact: 'fan', trail: { joint: L } },
    'lola-volta.bonus': { impact: 'ribbon', trail: { joint: R } },
    'lola-volta.wheel': { impact: 'layers', startup: 'radial', camera: .9 },
    'lola-volta.parry': { impact: 'ring' }, 'lola-volta.mecha': { impact: 'radial' },
    'lola-volta.market': { impact: 'fan' }, 'lola-volta.beam': { impact: 'streak' }, 'lola-volta.trap': { impact: 'radial' }, 'lola-volta.charge': { impact: 'flash' },
  }),
  // Mayor Bulsa: gold rings, emerald swings, bills and coins
  ...P(MAYOR, 'coins', {
    'mayor-bulsa.quick': { impact: 'ring', trail: { joint: R, w: .08 }, debris: 'coins' },
    'mayor-bulsa.mid': { impact: 'crescent', trail: { joint: R, w: .22 }, debris: 'receipts', slash: { sq: .8, thick: .55, sweep: 3.4 } },
    'mayor-bulsa.grab': { impact: 'ribbon', startup: 'ring', debris: 'coins' },
    'mayor-bulsa.heavy': { impact: 'stamp', trail: { joint: R, w: .24 }, debris: 'receipts', camera: .4 },
    'mayor-bulsa.late': { impact: 'brackets', trail: { joint: L }, debris: 'receipts' },
    'mayor-bulsa.bonus': { impact: 'radial', trail: { joint: R }, camera: .4 },
    'mayor-bulsa.approved': { impact: 'swirl', startup: 'stamp', camera: .9 },
    'mayor-bulsa.parry': { impact: 'brackets' }, 'mayor-bulsa.law': { impact: 'stamp' },
    'mayor-bulsa.tape': { impact: 'ribbon', debris: 'receipts' }, 'mayor-bulsa.ribbon': { impact: 'fan' },
    'mayor-bulsa.bodyguard': { impact: 'ring' }, 'mayor-bulsa.bribe': { impact: 'scatter' },
  }),
  // Tomas Tagay: loose amber trails, foam, bottle caps
  ...P(TOMAS, 'labels', {
    'tomas-tagay.quick': { impact: 'streak', trail: { joint: L, w: .16 }, slash: { sq: .5, thick: .3, sweep: 1.6, size: 1.6 } },
    'tomas-tagay.mid': { impact: 'crescent', trail: { joint: R, w: .3 }, slash: { sq: .9, thick: .9, sweep: 3.6, size: 1.8 } },
    'tomas-tagay.grab': { impact: 'ribbon', startup: 'ribbon' },
    'tomas-tagay.heavy': { impact: 'shock', startup: 'ring', camera: .6, debris: 'dice' },
    'tomas-tagay.late': { impact: 'fan', trail: { joint: L, w: .14 } },
    'tomas-tagay.bonus': { impact: 'swirl', trail: { joint: R }, camera: .3 },
    'tomas-tagay.karaoke': { impact: 'radial', startup: 'ring', camera: .6 },
    'tomas-tagay.lastround': { impact: 'swirl', startup: 'ring', camera: .9 },
    'tomas-tagay.parry': { impact: 'scatter' }, 'tomas-tagay.drink': { impact: 'ring' },
    'tomas-tagay.spray': { impact: 'fan' }, 'tomas-tagay.chair': { impact: 'crescent' }, 'tomas-tagay.buddy': { impact: 'ribbon' },
  }),
};
