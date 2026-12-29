// node tools/stages/thumbnails.mjs [id ...]   (dev server running) -> public/stages/<id>.webp + .jpg, rendered from each StageDef.thumb inside the real scene
import { writeFileSync } from 'node:fs';
import { open, toStages, gpu } from './lib.mjs';
const IDS = ['malacanan', 'datacenter', 'kanto', 'manila-bay', 'monumento', 'cubao-expo'], want = process.argv.slice(2).length ? process.argv.slice(2) : IDS;
const { b, p, logs } = await open(1700, 1000); console.log('GPU', await gpu(p));
await toStages(p); await p.evaluate(() => window.arenas.leave()); await p.addStyleTag({ content: '.stagesel,.select{visibility:hidden!important}' });
for (const id of want) {
  // pose = the def's own thumb camera (fetched through the page so the dev bundle stays the single source)
  const ok = await p.evaluate(async id => { const a = window.arenas; a.freeze(null); const r = await a.show(id); if (!r) return false; a.freeze('thumb'); return true; }, id);
  if (!ok) { console.log('could not show', id); continue; }
  await p.waitForTimeout(1800);
  const png = await p.locator('canvas.stage').screenshot({ type: 'png' });
  const out = await p.evaluate(async b64 => {
    const bm = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob()), W = 640, H = 400, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = W; c.height = H;
    const s = Math.max(W / bm.width, H / bm.height), dw = bm.width * s, dh = bm.height * s; g.imageSmoothingQuality = 'high'; g.drawImage(bm, (W - dw) / 2, (H - dh) / 2, dw, dh);
    const small = document.createElement('canvas'); small.width = 320; small.height = 200; small.getContext('2d').drawImage(c, 0, 0, 320, 200);
    return { webp: c.toDataURL('image/webp', .84).split(',')[1], jpg: small.toDataURL('image/jpeg', .78).split(',')[1] };
  }, png.toString('base64'));
  writeFileSync(`public/stages/${id}.webp`, Buffer.from(out.webp, 'base64')); writeFileSync(`public/stages/${id}.jpg`, Buffer.from(out.jpg, 'base64')); console.log('wrote', id);
}
await p.evaluate(() => window.arenas.freeze(null)); console.log(logs.filter(l => !l.includes('404')).slice(0, 5)); await b.close();
