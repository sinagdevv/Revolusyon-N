import type { MoveFx } from './registry';

const R = 'foreR' as const, L = 'foreL' as const, F = 'footR' as const;
/** keyed `${fighter}.${move id}`; anything missing falls back to the category default */
export const FX: Record<string, MoveFx> = {
  // Marites: lavender fans, ribbons, gossip
  'marites.quick': { impact: 'crescent', trail: { joint: R, w: .14 } },
  'marites.mid': { impact: 'ribbon', startup: 'ring', trail: { joint: L, w: .09 }, slash: { sq: .9, thick: .2, sweep: 4 } },
  'marites.grab': { impact: 'shock' },
  'marites.heavy': { impact: 'crescent', trail: { joint: R, w: .2 }, camera: .3 },
  'marites.late': { impact: 'ribbon', trail: { joint: L, w: .08 } },
  'marites.bonus': { impact: 'fan', trail: { joint: R } },
  'marites.rumor': { impact: 'ribbon' }, 'marites.gust': { impact: 'fan' }, 'marites.trap': { impact: 'shock' },
  'marites.town': { impact: 'layers', startup: 'fan', camera: .6 }, 'marites.laundry': { impact: 'layers', camera: .5 },
  // Hoardencia: paper, receipts, ownership stamp
  'hoardencia.quick': { impact: 'streak', trail: { joint: R, w: .12 }, slash: { sq: .2, thick: .3, sweep: 1.6 } },
  'hoardencia.mid': { impact: 'crescent', trail: { joint: R, w: .24 }, debris: 'receipts', slash: { sq: .8, thick: .7 } },
  'hoardencia.grab': { impact: 'stamp' },
  'hoardencia.heavy': { impact: 'crescent', trail: { joint: R, w: .26 }, debris: 'receipts', camera: .4 },
  'hoardencia.late': { impact: 'streak', trail: { joint: R } },
  'hoardencia.bonus': { impact: 'swirl', debris: 'receipts' },
  'hoardencia.cake': { impact: 'radial', debris: 'labels' }, 'hoardencia.choco': { impact: 'ring', debris: 'labels' }, 'hoardencia.cart': { impact: 'fan', debris: 'labels' },
  'hoardencia.panic': { impact: 'swirl', debris: 'receipts', camera: .6 }, 'hoardencia.avalanche': { impact: 'swirl', startup: 'ring', debris: 'receipts', camera: .7 },
  // Suga-Roll: gold flash, slipper arcs, coins, dice
  'suga-roll.quick': { impact: 'flash', trail: { joint: R, w: .1 } },
  'suga-roll.mid': { impact: 'crescent', trail: { joint: F, w: .18 }, slash: { sq: 1, sweep: 4 } },
  'suga-roll.grab': { impact: 'stamp' },
  'suga-roll.heavy': { impact: 'crescent', trail: { joint: F, w: .22 }, camera: .4 },
  'suga-roll.late': { impact: 'streak', trail: { joint: F } },
  'suga-roll.bonus': { impact: 'crescent', trail: { joint: F }, debris: 'dice' },
  'suga-roll.reel': { impact: 'ring', debris: 'dice' }, 'suga-roll.coins': { impact: 'fan' }, 'suga-roll.trap': { impact: 'scatter', debris: 'dice' },
  'suga-roll.jackpot': { impact: 'radial', startup: 'ring', camera: .8 }, 'suga-roll.allin': { impact: 'layers', debris: 'dice', camera: .6 },
  // Promptita: phone flash, focus brackets, sleeve cuts, pixels
  'promptita.quick': { impact: 'flash', startup: 'flash', trail: { joint: R, w: .08 } },
  'promptita.mid': { impact: 'crescent', trail: { joint: L, w: .12 }, slash: { sq: .7, thick: .3 } },
  'promptita.grab': { impact: 'brackets' },
  'promptita.heavy': { impact: 'brackets', trail: { joint: R }, camera: .3 },
  'promptita.late': { impact: 'streak', trail: { joint: L } },
  'promptita.bonus': { impact: 'crescent', trail: { joint: L } },
  'promptita.cat': { impact: 'fan' }, 'promptita.copy': { impact: 'brackets' }, 'promptita.wall': { impact: 'brackets' },
  'promptita.master': { impact: 'swirl', startup: 'brackets', camera: .7 },
};
