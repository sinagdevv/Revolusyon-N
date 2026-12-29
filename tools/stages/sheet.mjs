// node tools/stages/sheet.mjs <outdir> [id ...] -> one contact sheet per stage: 6 frames along its preview loop (for authoring camera keys)
import { writeFileSync } from 'node:fs';
import { open, toStages } from './lib.mjs';
const out = process.argv[2], IDS = ['malacanan', 'datacenter', 'kanto', 'manila-bay', 'monumento', 'cubao-expo'], want = process.argv.slice(3).length ? process.argv.slice(3) : IDS;
const { b, p } = await open(1280, 720); await toStages(p); await p.evaluate(() => window.arenas.leave()); await p.addStyleTag({ content: '.stagesel,.select{visibility:hidden!important}' });
for (const id of want) {
  if (!await p.evaluate(id => window.arenas.show(id), id)) continue; const D = await p.evaluate(id => window.arenas.duration(id), id), frames = [];
  for (let k = 0; k < 6; k++) { await p.evaluate(t => window.arenas.seek(t), D * k / 6); await p.waitForTimeout(500); frames.push((await p.locator('canvas.stage').screenshot({ type: 'jpeg', quality: 80 })).toString('base64')); }
  await p.evaluate(() => window.arenas.seek(null));
  const png = await p.evaluate(async fr => { const c = document.createElement('canvas'); c.width = 1920; c.height = 720; const g = c.getContext('2d'); for (let i = 0; i < 6; i++) { const bm = await createImageBitmap(await (await fetch('data:image/jpeg;base64,' + fr[i])).blob()); g.drawImage(bm, (i % 3) * 640, Math.floor(i / 3) * 360, 640, 360); g.fillStyle = '#fff'; g.font = '20px sans-serif'; g.fillText('#' + i, (i % 3) * 640 + 8, Math.floor(i / 3) * 360 + 24); } return c.toDataURL('image/png').split(',')[1]; }, frames);
  writeFileSync(`${out}/sheet-${id}.png`, Buffer.from(png, 'base64')); console.log('sheet', id);
}
await b.close();
