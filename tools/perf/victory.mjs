// Victory-picture evidence: forces the winner pose in the /lab harness, then one 4-frame sheet per fighter (start, rise, peak, settled).
// usage: PW_DIR=.. PORT=3502 node tools/perf/victory.mjs [fighters,comma] [hintayan|suntukan] [outdir] [WxH]
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium, CHROME, ARGS } from './pw.mjs';
const sharp = createRequire(process.cwd() + '/')('sharp');
const [ids = 'marites,hoardencia,suga-roll,promptita,boy-bakal,lola-volta,mayor-bulsa,tomas-tagay', game = 'hintayan', dir = 'evidence/anim/victory', size = '1280x720'] = process.argv.slice(2);
const [VW, VH] = size.split('x').map(Number); mkdirSync(dir, { recursive: true });
const br = await chromium.launch({ executablePath: CHROME, headless: false, args: [...ARGS, '--use-angle=d3d11', '--enable-gpu'] });
const pg = await br.newPage({ viewport: { width: VW, height: VH } });
pg.on('pageerror', e => console.log('PAGEERR', String(e).slice(0, 300)));
for (const who of ids.split(',')) {
  const foe = who === 'marites' ? 'hoardencia' : 'marites';
  await pg.goto(`http://localhost:${process.env.PORT ?? 3502}/lab?fight=${who},${foe},kanto,bot,easy${game === 'suntukan' ? ',suntukan' : ''}`, { timeout: 240000 });
  await pg.waitForFunction(() => window.fight, null, { timeout: 240000 });
  for (let i = 0; i < 80; i++) { await pg.evaluate(() => window.fight.skipIntro?.()).catch(() => {}); await pg.waitForTimeout(250); if (await pg.evaluate(() => ['plan', 'play', 'fight'].includes(window.fight.v.phase)).catch(() => false)) break; }
  await pg.evaluate(() => { window.fight.crown(0); document.querySelectorAll('main > :not(canvas)').forEach(e => { e.style.display = 'none'; }); }); const t0 = Date.now(), want = [150, 700, 1500, 4000], got = [];
  for (const w of want) { const left = w - (Date.now() - t0); if (left > 0) await pg.waitForTimeout(left); got.push(await pg.screenshot({ type: 'jpeg', quality: 80 })); }
  const W = Math.round(VW / 2), H = Math.round(VH / 2), tiles = await Promise.all(got.map(b => sharp(b).resize(W, H).toBuffer()));
  await sharp({ create: { width: W * 2, height: H * 2, channels: 3, background: '#000' } }).composite(tiles.map((input, k) => ({ input, left: (k % 2) * W, top: Math.floor(k / 2) * H }))).jpeg({ quality: 82 }).toFile(`${dir}/${game}-${who}.jpg`);
  console.log('ok', who);
}
await br.close();
