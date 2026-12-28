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
wait:{f:'M1 7H4V10H1ZM6.5 7H9.5V10H6.5ZM12 7H15V10H12Z'},step:{s:'M2 8H12',f:'M9 3L15 8L9 13Z'},dash:{s:'M1 5H9M1 11H9',f:'M8 1.5L14 5L8 8.5ZM8 7.5L14 11L8 14.5Z'},back:{s:'M14 12Q12 4 5 8',f:'M8 3V12L1 9Z'},side:{s:'M8 4V12',f:'M8 0L12 5H4ZM8 16L12 11H4Z'},jump:{s:'M5 14V7M11 14V7',f:'M5 2L8.5 7H1.5ZM11 2L14.5 7H7.5Z'},air:{s:'M4 3H14M1 6H10M5 9H15M2 12H11',c:'#d25ce6'},
overtime:{f:'M9 0L3 9H7L6 16L13 6H9Z',s:'M1 3H4M12 13H15'},demo:{f:'M2 3H14V6H9.5V10H14V13H2V10H6.5V6H2Z'},pipe:{s:'M2 14L12 4',f:'M9 1L15 7L13 9L7 3Z'},splash:{f:'M4 6H9V15H4ZM5 3H8V5H5ZM11 2H13V4H11ZM13 6H15V8H13ZM10 9H12V11H10Z'},smoke:{f:o(5,10,3.6)+o(10,8,4.2)+o(13,12,2.4)+o(5,4,1.8)},ground:{s:'M1 13H15M8 13L6 9L9 7L7 2',f:'M1 11L4 6L5 11ZM11 11L12 6L15 11Z'},
wheel:{s:o(8,8,6.2)+'M8 2V14M2 8H14',f:o(8,8,2.2)},mecha:{f:'M4 2H12V8H4ZM2 9H14V12H11V15H9V12H7V15H5V12H2ZM6 4V6H7.5V4ZM8.5 4V6H10V4Z',eo:1},market:{f:'M1 8H15L13 15H3ZM3 6L5 1L7 6ZM8 6L10 2L13 6Z'},beam:{f:'M1 5H6V11H1Z',s:'M8 8H15M8 5L14 2M8 11L14 14'},charge:{s:'M5 1V5M11 1V5M8 11V15',f:'M3 5H13V8L10 11H6L3 8Z'},
twin:{s:o(5.5,4,2.4)+'M1 14Q1 8 5.5 8Q10 8 10 14',f:o(11.5,5,2)+'M11 8Q15 8.5 15 14H12Q12 10 10.4 8.4Z'},master:{s:'M2 2H14V11H2ZM5 15L8 11L11 15',f:'M4 9L7 5L9 8L10.5 6.5L12 9Z'},cat:{f:'M5 6L5 2L8 4L11 2V6L11 10L8 12L5 10ZM4 7L0 3V9L4 11ZM12 7L16 3V9L12 11Z'},wall:{f:'M1 2H7V5H1ZM9 2H15V5H9ZM1 6.5H4V9.5H1ZM5.5 6.5H10.5V9.5H5.5ZM12 6.5H15V9.5H12ZM1 11H7V14H1ZM9 11H15V14H9Z'},copy:{s:'M2 2H10V10H2Z',f:'M6 6H14V14H6Z'},undo:{s:'M5 6H10Q14 6 14 10Q14 14 9 14H5',f:'M6 1V11L0 6Z'},
karaoke:{f:o(5,4.5,3.4)+'M7 7.5L9 5.5L15 13L13.5 14.5Z',s:'M12 2V6M14.5 1V4'},lastround:{f:'M4 1H12V6H4ZM3 7H13V9H3ZM3 9H5V15H3ZM11 9H13V15H11ZM6 10.5H10V12H6Z'},drink:{f:'M6 1H10V4L12 7V15H4V7L6 4ZM6 9V12H10V9Z',eo:1},spray:{f:'M1 7H6V15H1ZM2.5 3.5H4.5V6H2.5Z'+o(9,6,1.6)+o(12.5,3,1.6)+o(13,8.5,1.6)+o(9.5,11,1.3)},chair:{f:'M3 1H6V8H12V10.5H11V15H9V10.5H5V15H3Z',s:'M12 2L15 4M12 5L15 6'},buddy:{f:o(5,4,2.5)+o(11,4,2.5)+'M1 8H15V11H12V15H4V11H1Z'},
panic:{f:'M4 4H15L13 10H5Z'+o(6,13,1.7)+o(12,13,1.7),s:'M0 2H3L5 10'},avalanche:{f:'M1 10H6V15H1ZM8 10H13V15H8ZM4 4H9V9H4ZM10 1L15 3L13 8L9 6Z'},cake:{f:'M2 7Q8 2 14 7V13H2ZM6.5 7.5Q8 6.5 9.5 7.5V9H6.5Z',eo:1,s:'M8 1V4'},choco:{s:o(9,8,5.6)+o(9,8,2)+'M0 14H15'},cart:{f:'M3 4H14L12 9H5Z'+o(6,13,1.6)+o(11.5,13,1.6),s:'M0 3H3L5 11H13'},taste:{s:'M4 1V6M2 1V5Q4 8 6 5V1M4 7V15',f:'M9 8L15 5V13H9Z'},
law:{f:'M3 1H13V15H3ZM5 4V5.5H11V4ZM5 7V8.5H11V7ZM5 10V11.5H9V10Z',eo:1},approved:{f:'M6 1H10V6H13V10H3V6H6ZM2 12H14V15H2Z'},tape:{s:o(6,7,4.6)+'M6 12H15',f:o(6,7,1.8)},ribbon:{s:o(4,13,2)+o(12,13,2)+'M5 11L12 1M11 11L4 1'},bodyguard:{f:o(8,4,3)+'M2 15V10L6 8H10L14 10V15ZM7.2 9L8 14L8.8 9Z',eo:1},bribe:{f:'M1 4H15V13H1ZM8 9L2.5 5H13.5Z',eo:1},
scatter:{f:'M3 2H13V5L9 14H5L9 5.5H3Z'},rumor3:{f:'M1 2H15V11H8L4 15V11H1Z'},temper:{f:'M8 0Q13 5 13 10Q13 15 8 15Q3 15 3 10Q3 7 5 5Q6 8 7 8Q9 5 8 0Z'},token:{f:'M5 1H11V3H13V5H15V11H13V13H11V15H5V13H3V11H1V5H3V3H5ZM7 5V11H9V5Z',eo:1},tipsy:{f:'M2 4H11V15H2ZM11 6H15V12H11V10.5H13V7.5H11ZM2 1H11V3H2Z'},stock:{f:'M2 6Q8 1 14 6V14H2ZM6.5 7Q8 6 9.5 7V9H6.5Z',eo:1},fund:{f:'M1 3H15V13H1ZM6 8A2 2 0 1 0 10 8A2 2 0 1 0 6 8Z',eo:1},
};
/** whether this skill has an icon of its own */
export const drawn = (id: string) => !!I[id];
/** any icon in any colour, as a small canvas */
export function pixels(id: string, color: string) {
  const d = I[id] ?? I.wait, c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d', { willReadFrequently: true })!; g.lineWidth = 1.8; g.strokeStyle = g.fillStyle = '#fff'; if (d.s) g.stroke(new Path2D(d.s)); if (d.f) g.fill(new Path2D(d.f), d.eo ? 'evenodd' : 'nonzero');
  const q = g.getImageData(0, 0, 16, 16), n = parseInt(color.slice(1), 16); for (let i = 0; i < q.data.length; i += 4) { const on = q.data[i + 3] > 105; q.data[i] = n >> 16; q.data[i + 1] = n >> 8 & 255; q.data[i + 2] = n & 255; q.data[i + 3] = on ? 255 : 0; } g.putImageData(q, 0, 0); return c;
}
const memo = new Map<string, string>();
/** a skill's 16 by 16 pixel icon in its category's colour, as an image address */
export function icon(id: string, cat: Cat) { const key = id + cat; let url = memo.get(key); if (!url) memo.set(key, url = pixels(id, I[id]?.c ?? COL[cat]).toDataURL()); return url; }
