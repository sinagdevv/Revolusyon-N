import type { Cat } from '@/battle/rules/types';

const COL: Record<Cat, string> = { Defense: '#f4f1ea', Super: '#7fdcff', Special: '#ff4038', Attack: '#ffd21f', Movement: '#f4f1ea', Control: '#f4f1ea' };
const o = (x: number, y: number, r: number) => `M${x-r} ${y}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0`;
/** s = stroked path, f = filled path, on a 16 by 16 grid; drawn once, then hardened into pixels */
const I: Record<string, { s?: string; f?: string; eo?: number; c?: string }> = {
guard:{s:'M3 3H13V8Q13 12 8 14Q3 12 3 8Z',f:'M3 3H13V7H3Z'},guardlo:{s:'M3 3H13V8Q13 12 8 14Q3 12 3 8Z',f:'M3 8H13Q13 12 8 14Q3 12 3 8Z'},
dodge:{s:'M12.5 11A5.5 5.5 0 1 1 12 4.5',f:'M9.5 6H15V.5Z'},burst:{s:'M8 1V4M8 12V15M1 8H4M12 8H15M3 3L5 5M11 11L13 13M13 3L11 5M5 11L3 13',f:o(8,8,2.4)},
hustle:{s:'M8 6V10M8 7L3 3M8 7L13 5M8 10L4 14.5M8 10L12 14',f:o(8,3.4,2.1)},parry:{s:'M2 13L9 6M7 13L2 8M11 1V4M15 5H12M14 2L12 4',f:'M7 4L12 9L9 9L7 7Z'},
bonus:{s:'M8 14V6M3 14V11M13 14V11',f:'M8 1L13 7H3Z'},jackpot:{s:'M2 3.5H13L7 14',f:'M2 2H14V5H2Z'},allin:{s:'M3 14H13M8 1V3M2 3L3.5 4.5M14 3L12.5 4.5',f:'M4 5H12V7H4ZM4 8.5H12V10.5H4ZM4 12H12V14H4Z'},
town:{f:'M1 1H10V7H6L3 10V7H1ZM7 9H15V14H14V16L11.5 14H7Z'},laundry:{s:'M4 2H12V14H4ZM5 6H11M5 8.5H11M5 11H11',f:o(14,3,1.2)+o(2,12,1.2)},
ic:{s:'M8 1V15M1 8H15M3 3L13 13M13 3L3 13',f:o(8,8,1.8)},
reel:{s:o(8,8,6.4),f:'M5 4H11V6.5L8.7 12H6L8.4 6.6H5Z'},coins:{f:o(3.5,12.5,2.6)+o(9,8,2.6)+o(13.4,3.2,2.2)+'M1 5H5V6.5H1ZM6 1.5H9V3H6Z'},rumor:{f:'M1 2H15V11H8L4 15V11H1ZM4 5.5V7.5H6V5.5ZM7 5.5V7.5H9V5.5ZM10 5.5V7.5H12V5.5Z',eo:1},gust:{s:'M1 5H10Q13 5 13 3Q12 1 10 2M1 8H14M1 11H9Q12 11 11 13.5Q9 15 8 13'},
trap:{s:o(8,6,3.6)+'M2 13H14M5 15H11'},boost:{f:'M9 0L3 9H7L6 16L13 6H9Z'},
quick:{s:'M1 5H4M0 8H3M1 11H4',f:'M5 4H13L15 6V11L13 13H5Z'},mid:{s:'M3 2V7L8 11H15',f:'M11 9H15V13H9Z'},grab:{s:'M4 2V9Q4 14 8 14Q12 14 12 9V2M4 2L2 4M12 2L14 4'},heavy:{s:'M8 1V9M3 14H13',f:'M3 7H13L8 13Z'},late:{s:'M2 14L12 4M3 9L7 13',f:'M10 2H15V7Z'},
wait:{f:'M1 7H4V10H1ZM6.5 7H9.5V10H6.5ZM12 7H15V10H12Z'},step:{s:'M2 8H12',f:'M9 3L15 8L9 13Z'},dash:{s:'M1 5H9M1 11H9',f:'M8 1.5L14 5L8 8.5ZM8 7.5L14 11L8 14.5Z'},back:{s:'M14 12Q12 4 5 8',f:'M8 3V12L1 9Z'},side:{s:'M8 4V12',f:'M8 0L12 5H4ZM8 16L12 11H4Z'},jump:{s:'M5 14V7M11 14V7',f:'M5 2L8.5 7H1.5ZM11 2L14.5 7H7.5Z'},air:{s:'M4 3H14M1 6H10M5 9H15M2 12H11',c:'#d25ce6'}
};
const memo = new Map<string, string>();
/** a skill's 16 by 16 pixel icon in its category's colour, as an image address */
export function icon(id: string, cat: Cat) {
  const key = id + cat, had = memo.get(key); if (had) return had; const d = I[id] ?? I.wait, c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d', { willReadFrequently: true })!; g.lineWidth = 1.8; g.strokeStyle = g.fillStyle = '#fff';
  if (d.s) g.stroke(new Path2D(d.s)); if (d.f) g.fill(new Path2D(d.f), d.eo ? 'evenodd' : 'nonzero');
  const q = g.getImageData(0, 0, 16, 16), n = parseInt((d.c ?? COL[cat]).slice(1), 16); for (let i = 0; i < q.data.length; i += 4) { const on = q.data[i + 3] > 105; q.data[i] = n >> 16; q.data[i + 1] = n >> 8 & 255; q.data[i + 2] = n & 255; q.data[i + 3] = on ? 255 : 0; } g.putImageData(q, 0, 0); const url = c.toDataURL(); memo.set(key, url); return url;
}
