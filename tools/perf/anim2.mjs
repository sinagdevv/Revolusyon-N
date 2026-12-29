// Round-2 animation evidence (Hintayan): for one fighter, play moves in the dev /lab?fight=... harness, one contact sheet per move.
// usage: PW_DIR=<dir with playwright-core> PORT=3112 node tools/perf/anim2.mjs <fighter> <moves.txt> [foe] [only,ids]
// moves.txt: lines "<fighter> id:kind:clip id:kind:clip ..."
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium, CHROME, ARGS } from './pw.mjs';
const sharp = createRequire(process.cwd() + '/')('sharp');
const [who, file, foe0 = '', only = ''] = process.argv.slice(2), foe = foe0 || (who === 'marites' ? 'hoardencia' : 'marites');
const kit = readFileSync(file, 'utf8').split('\n').find(l => l.startsWith(who + ' ')).split(' ').slice(1).map(s => s.split(':'));
const todo = kit.filter(([id, kind]) => !['mod', 'hold'].includes(kind) && !['guardlo', 'burst', 'hustle', 'step', 'back', 'wait'].includes(id) && (!only || only.split(',').includes(id)));
const out = `evidence/sprint/anim2/hintayan/${who}`; mkdirSync(out, { recursive: true });
const br = await chromium.launch({ executablePath: CHROME, headless: false, args: [...ARGS, '--use-angle=d3d11', '--enable-gpu'] });
const pg = await br.newPage({ viewport: { width: 1280, height: 720 } });
pg.on('pageerror', e => console.log('PAGEERR', String(e).slice(0, 200)));
const url = `http://localhost:${process.env.PORT ?? 3112}/lab?fight=${who},${foe},kanto,bot,easy`;
const phase = () => pg.evaluate(() => window.fight.v.phase).catch(() => 'nav');
async function boot() { await pg.goto(url, { timeout: 240000 }); await pg.waitForFunction(() => window.fight, null, { timeout: 240000 }); for (let i = 0; i < 200 && await phase() !== 'plan'; i++) { await pg.evaluate(() => window.fight.skipIntro()).catch(() => {}); await pg.waitForTimeout(250); } }
await boot();
const W = 427, H = 240, N = 8;
for (const [id, kind, clip] of todo) {
  if (await phase() !== 'plan') await boot();
  const ok = await pg.evaluate(([id, kind]) => {
    const f = window.fight, S = JSON.parse(JSON.stringify(f.v.S)); S.f.forEach(b => { b.hp = 100; b.meter = 999; b.burst = 100; b.locks = {}; b.fc = 2; b.air = 2; b.stack = 0; b.reel = 0; b.fx = {}; });
    const close = ['strike', 'grab'].includes(kind); S.f[0].x = close ? -.55 : -1.95; S.f[1].x = close ? .55 : 1.95; S.over = 0; S.traps = [];
    f.set({ S, hp: [100, 100] }); f.F.forEach((m, i) => m.place(S.f[i].x, 0));
    return f.choose(0, id);
  }, [id, kind]).catch(e => 'ERR ' + e);
  if (ok !== true) { console.log(who, id, 'not legal/err', ok); continue; }
  const frames = [], t0 = Date.now(); let started = false;
  for (let a = 0; a < 3 && !started; a++) { await pg.evaluate(() => window.fight.lock()).catch(() => {}); await pg.waitForTimeout(150); started = await phase() !== 'plan'; }
  if (!started) { console.log(who, id, 'lock refused'); continue; }
  while (Date.now() - t0 < (kind === 'super' ? 24000 : 9000)) { frames.push(await pg.screenshot({ type: 'jpeg', quality: 72 })); if (await phase() === 'plan') break; }
  const n = Math.min(N, frames.length), pick = Array.from({ length: n }, (_, k) => frames[Math.round(k * (frames.length - 1) / Math.max(1, n - 1))]);
  const tiles = await Promise.all(pick.map(b => sharp(b).resize(W, H).toBuffer())), cols = 4, rows = Math.ceil(tiles.length / cols);
  await sharp({ create: { width: W * cols, height: H * rows, channels: 3, background: '#000' } }).composite(tiles.map((input, k) => ({ input, left: (k % cols) * W, top: Math.floor(k / cols) * H }))).jpeg({ quality: 80 }).toFile(`${out}/${id}.jpg`);
  console.log(who, id, clip, frames.length, 'frames', await phase());
  for (let i = 0; i < 40 && await phase() !== 'plan' && await phase() !== 'over'; i++) await pg.waitForTimeout(250);
  if (await phase() === 'over') await boot();
}
await br.close();
