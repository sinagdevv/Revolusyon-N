// node tools/stages/verify.mjs   (dev server running, Chrome on the discrete GPU)
// -> docs/baseline/stages/{select-<w>x<h>.png, stage-select.webm, metrics.json}
import { mkdirSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { open, toStages, gpu } from './lib.mjs';
const OUT = 'docs/baseline/stages/'; mkdirSync(OUT, { recursive: true }); const tmp = OUT + '_rec'; mkdirSync(tmp, { recursive: true });
const { b, ctx, p, logs } = await open(1280, 720, { recordVideo: { dir: tmp, size: { width: 1280, height: 720 } } });
const M = { gpu: await gpu(p), when: new Date().toISOString() }; console.log('GPU', M.gpu); if (!/RTX 4060/.test(M.gpu)) { console.log('NOT THE RTX 4060, stop'); await b.close(); process.exit(1); }
await toStages(p); await p.mouse.move(640, 60);
const key = (k, ms = 0) => p.keyboard.press(k).then(() => ms && p.waitForTimeout(ms));
const sel = () => p.evaluate(() => document.querySelector('.tile[data-on]')?.getAttribute('aria-label'));
const stats = a => { const s = [...a].sort((x, y) => x - y), q = f => s[Math.min(s.length - 1, Math.floor(f * s.length))]; return { n: s.length, mean: +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2), p50: +q(.5).toFixed(2), p95: +q(.95).toFixed(2), p99: +q(.99).toFixed(2), worst: +s.at(-1).toFixed(2), over33: a.filter(x => x > 33.4).length }; };
const meter = async (ms, act) => { await p.evaluate(() => { window.__ft = []; window.__dc = []; let l = performance.now(); const f = n => { window.__ft.push(n - l); l = n; window.__dc.push(window.rev.e.gl.info.render.calls); window.__raf = requestAnimationFrame(f); }; window.__raf = requestAnimationFrame(f); }); await act(); await p.waitForTimeout(ms); const r = await p.evaluate(() => { cancelAnimationFrame(window.__raf); return { ft: window.__ft.slice(2), dc: window.__dc.slice(2) }; }); return { ...stats(r.ft), drawCalls: { mean: +(r.dc.reduce((x, y) => x + y, 0) / r.dc.length).toFixed(0), max: Math.max(...r.dc) } }; };

// 1. screenshots at the five sizes, kanto highlighted
await key('Home', 300); await key('ArrowRight', 300); await key('ArrowRight', 0); await p.waitForTimeout(500);
for (const [w, h] of [[1280, 720], [1366, 768], [1536, 864], [1920, 1080], [2560, 1440]]) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(3000); await p.screenshot({ path: `${OUT}select-${w}x${h}.png` }); console.log('shot', w, h, await sel()); }
await p.setViewportSize({ width: 1920, height: 1080 }); await p.waitForTimeout(2500);

// 2. transition timings as built: keydown -> highlight / title / live scene
await key('Home', 0); await p.waitForTimeout(3000);
M.timing = await p.evaluate(async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms)), res = {}, a = window.arenas;
  const once = async (label, id) => { const t0 = performance.now(); let hi = 0, ti = 0, lv = 0; const before = document.querySelector('.stagesel .title h2')?.textContent; dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' })); const wasLive = a.live;
    await new Promise(done => { const f = () => { const now = performance.now() - t0, on = document.querySelector('.tile[data-on]')?.getAttribute('aria-label'), h = document.querySelector('.stagesel .title h2')?.textContent; if (!hi && on) hi = now; if (!ti && h && h !== before) ti = now; if (!lv && a.live === id && a.live !== wasLive) lv = now; if (lv && ti || now > 6000) done(); else requestAnimationFrame(f); }; f(); }); res[label] = { titleMs: Math.round(ti), liveMs: Math.round(lv) }; await wait(500); };
  await once('malacanan->datacenter (first visit, cold)', 'datacenter'); await once('datacenter->kanto (cold)', 'kanto'); for (let i = 0; i < 3; i++) { dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' })); await wait(1500); }
  return res;
});
console.log('timing', M.timing);

// 3. fps while sitting on a stage, then while hammering the arrows
await key('Home', 0); await p.waitForTimeout(2500);
M.idle = await meter(10000, async () => {}); console.log('idle', M.idle);
M.rapid = await meter(10000, async () => { (async () => { for (let i = 0; i < 80; i++) { await key(i % 17 < 9 ? 'ArrowRight' : 'ArrowLeft'); await p.waitForTimeout(110); } })(); }); console.log('rapid', M.rapid);
await p.waitForTimeout(3000);

// 4. 60 switches: instances, GPU resources, JS heap (gc before each sample)
const snap = () => p.evaluate(async () => { gc(); await new Promise(r => setTimeout(r, 120)); gc(); const i = window.rev.e.gl.info, a = window.arenas; return { arenas: a.count, held: a.held, geometries: i.memory.geometries, textures: i.memory.textures, programs: i.programs?.length, heapMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) }; });
M.stress = [await snap()];
for (let r = 0; r < 6; r++) { for (let i = 0; i < 10; i++) { await key(i % 3 === 2 ? 'ArrowLeft' : 'ArrowRight', i < 5 ? 90 : 700); } await p.waitForTimeout(2500); M.stress.push(await snap()); console.log('stress', r, M.stress.at(-1)); }
M.switches = 60;

// 5. confirm: the same arena goes straight into the fight
await key('Home', 0); await p.waitForTimeout(2500); const t0 = Date.now(); await key('Enter', 0);
try { await p.waitForSelector('.fight', { timeout: 90000 }); M.confirmToFightMs = Date.now() - t0; M.fightArenasAlive = (await snap()).arenas; } catch { M.confirmToFight = 'did not reach .fight'; }
console.log('confirm', M.confirmToFightMs, M.fightArenasAlive); M.console = logs.filter(l => !l.includes('404')).slice(0, 10); console.log(M.console);
writeFileSync(OUT + 'metrics.json', JSON.stringify(M, null, 1));
await p.waitForTimeout(1500); await ctx.close(); await b.close();
for (const f of readdirSync(tmp)) if (f.endsWith('.webm')) renameSync(`${tmp}/${f}`, OUT + 'stage-select.webm');
