// Character-select evidence: drives the real UI (training path goes straight to the barangay), then per fighter
// records idle / hover / card / per-skill demo / confirm frames and a motion score for each.
// usage: PW_DIR=.. PORT=3000 node tools/perf/select2.mjs [WxH=1280x720] [fighters,comma] [outdir]
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium, CHROME, ARGS } from './pw.mjs';
const sharp = createRequire(process.cwd() + '/')('sharp');
const [size = '1280x720', ids = 'marites,hoardencia,suga-roll,promptita,boy-bakal,lola-volta,mayor-bulsa,tomas-tagay', dir = 'evidence/sprint/anim2/select', mode = 'skills'] = process.argv.slice(2);
const [VW, VH] = size.split('x').map(Number), out = `${dir}/${size}`; mkdirSync(out, { recursive: true });
const br = await chromium.launch({ executablePath: CHROME, headless: false, args: [...ARGS, '--use-angle=d3d11', '--enable-gpu'] });
const pg = await br.newPage({ viewport: { width: VW, height: VH } });
pg.on('pageerror', e => console.log('PAGEERR', String(e).slice(0, 200)));
const clickSign = async label => { await pg.waitForTimeout(500); await pg.screenshot({ path: `${out}/dbg.png` }); console.log('buttons:', await pg.evaluate(() => [...document.querySelectorAll('button')].map(b => (b.getAttribute('aria-label') || b.textContent) + ':' + b.style.visibility).join(' | '))); await pg.waitForFunction(l => { const b = document.querySelector(`button[aria-label="${l}"]`); return b && b.style.visibility === 'visible'; }, label, { timeout: 120000 }); await pg.evaluate(l => document.querySelector(`button[aria-label="${l}"]`).click(), label); };
await pg.goto(`http://localhost:${process.env.PORT ?? 3000}/`, { timeout: 240000 }); for (let i = 0; i < 40; i++) { await pg.waitForTimeout(1500); if (await pg.evaluate(() => { const b = [...document.querySelectorAll('button')].find(b => /^skip$/i.test((b.textContent ?? '').trim())); if (b) { b.click(); return true; } return false; })) break; }
await pg.waitForTimeout(3000);
await pg.evaluate(() => [...document.querySelectorAll('button')].find(b => /Huss/.test(b.getAttribute('aria-label') ?? '') || /Huss/.test(b.textContent ?? ''))?.click());
await pg.waitForTimeout(500); console.log(await pg.evaluate(() => [...document.querySelectorAll('button')].map(b => b.getAttribute('aria-label') || b.textContent).join(' | ')));
await clickSign('Versus bot, 1 player'); await pg.waitForTimeout(800); await clickSign('Bot: easy'); await pg.waitForTimeout(6000); console.log(await pg.evaluate(() => { const b = [...document.querySelectorAll('button')].find(b => /hintayan/i.test((b.getAttribute('aria-label') ?? '') + (b.textContent ?? ''))); b?.click(); return !!b; }));
await pg.waitForTimeout(8000); await pg.screenshot({ path: `${out}/dbg2.png` }); console.log(await pg.evaluate(() => [...document.querySelectorAll('button')].map(b => b.getAttribute('aria-label') || b.textContent).join(' | '))); await pg.waitForSelector('.roster', { timeout: 240000 }); await pg.waitForTimeout(5000);
const rect = sel => pg.evaluate(s => [...document.querySelectorAll(s)].map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; }), sel);
const hit = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const shot = async name => { const b = await pg.screenshot({ type: 'jpeg', quality: 70 }); await sharp(b).toFile(`${out}/${name}.jpg`); return b; };
const motion = async (a, b) => { const A = await sharp(a).resize(160, 90).greyscale().raw().toBuffer(), B = await sharp(b).resize(160, 90).greyscale().raw().toBuffer(); let s = 0; for (let i = 0; i < A.length; i++) s += Math.abs(A[i] - B[i]); return +(s / A.length).toFixed(2); };
await shot('0-ring');
for (const id of ids.split(',')) {
  const rep = { id, size };
  await pg.evaluate(i => document.querySelector(`.rtile[aria-label="${[...document.querySelectorAll('.rtile')].map(x => x.getAttribute('aria-label')).find(l => l)}"]`), id);
  // hover on the roster tile: the fighter's signature reaction
  const tile = `.roster .rtile:nth-child(${['marites', 'hoardencia', 'suga-roll', 'promptita', 'boy-bakal', 'lola-volta', 'mayor-bulsa', 'tomas-tagay'].indexOf(id) + 1})`;
  const hv = []; await pg.hover(tile); for (let k = 0; k < 4; k++) { await pg.waitForTimeout(450); hv.push(await pg.screenshot({ type: 'jpeg', quality: 60 })); }
  rep.hoverMotion = await motion(hv[0], hv[3]); await sharp(hv[2]).toFile(`${out}/${id}-hover.jpg`);
  await pg.click(tile); await pg.waitForSelector('.card', { timeout: 20000 }); await pg.waitForTimeout(2500);
  const card = (await rect('.card'))[0], port = await rect('.roster .rtile'), head = (await rect('.card .head'))[0];
  rep.card = card; rep.cardHitsRoster = port.filter(r => hit(card, r)).length; rep.vw = [VW, VH];
  const frame = await shot(`${id}-card`); const idle = []; for (let k = 0; k < 3; k++) { await pg.waitForTimeout(700); idle.push(await pg.screenshot({ type: 'jpeg', quality: 60 })); } rep.idleMotion = await motion(idle[0], idle[2]);
  // every skill in every tab
  rep.skills = {};
  if (mode !== 'confirm') for (const tab of (process.env.TABS ?? 'Attack,Special,Super,Defense,Movement').split(',')) {
    await pg.evaluate(t => [...document.querySelectorAll('.moves [role=tab]')].find(b => b.textContent === t)?.click(), tab); await pg.waitForTimeout(250);
    const n = await pg.evaluate(() => document.querySelectorAll('#moves li').length);
    for (let i = 0; i < n; i++) {
      const name = await pg.evaluate(i => document.querySelectorAll('#moves li')[i].querySelector('h4').textContent, i);
      await pg.mouse.move(VW * .5, 4); await pg.waitForTimeout(1600);
      const base = await pg.screenshot({ type: 'jpeg', quality: 60 });
      await pg.hover(`#moves li:nth-child(${i + 1})`).catch(() => {}); const fr = []; for (let k = 0; k < 3; k++) { await pg.waitForTimeout(k ? 600 : 250); fr.push(await pg.screenshot({ type: 'jpeg', quality: 60 })); }
      rep.skills[`${tab}/${name}`] = Math.max(await motion(fr[0], fr[1]), await motion(fr[1], fr[2]));
      const t = await Promise.all(fr.map(b => sharp(b).resize(427, 240).toBuffer())); await sharp({ create: { width: 427 * 3, height: 240, channels: 3, background: '#000' } }).composite(t.map((input, k) => ({ input, left: k * 427, top: 0 }))).jpeg({ quality: 70 }).toFile(`${out}/${id}-skill-${tab}-${i}.jpg`);
    }
  }
  // confirm: grab frames right after clicking Select
  if (mode !== 'confirm') { console.log(JSON.stringify(rep)); await pg.keyboard.press('Escape'); await pg.waitForTimeout(1200); continue; }
  await pg.mouse.move(5, VH / 2); await pg.waitForTimeout(800);
  await pg.click('.card .pick'); const cf = []; for (let k = 0; k < 6; k++) { cf.push(await pg.screenshot({ type: 'jpeg', quality: 60 })); await pg.waitForTimeout(350); }
  const ct = await Promise.all(cf.map(b => sharp(b).resize(427, 240).toBuffer())); await sharp({ create: { width: 427 * 3, height: 480, channels: 3, background: '#000' } }).composite(ct.map((input, k) => ({ input, left: (k % 3) * 427, top: Math.floor(k / 3) * 240 }))).jpeg({ quality: 72 }).toFile(`${out}/${id}-confirm.jpg`);
  rep.confirmMotion = await motion(cf[0], cf[3]);
  console.log(JSON.stringify(rep));
  // the training path has no second pick: back out to the ring for the next fighter
  await pg.waitForTimeout(1500);
  if (!(await pg.$('.roster'))) { console.log('left select after confirm; stopping'); break; }
}
await br.close();
