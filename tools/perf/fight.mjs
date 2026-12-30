// Fight-phase + rematch-memory benchmark (production build, ?perf hook). Usage:
//   PW_DIR=<dir with playwright-core> node tools/perf/fight.mjs out.json [url] [rematches] [turnsPerRound]
// Drives menu -> Versus bot -> Hintayan -> two fighters -> arena -> fight, then reads the Battle off window.__perf.engine.stage.
import { writeFileSync } from 'node:fs';
import { chromium, CHROME, ARGS } from './pw.mjs';
const out = process.argv[2] ?? 'fight.json', base = process.argv[3] ?? 'http://localhost:3101/', N = +(process.argv[4] ?? 10), TURNS = +(process.argv[5] ?? 2);
const b = await chromium.launch({ executablePath: CHROME, headless: false, args: ARGS });
const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 } }), p = await ctx.newPage(); p.setDefaultTimeout(30000);
const errors = []; p.on('pageerror', e => errors.push(String(e).slice(0, 200))); p.on('console', m => m.type() === 'error' && errors.push(m.text().slice(0, 200)));
// NETLOG=1: every /models/fighters* download with its wire bytes and the stage it happened in (mark = last log() label)
const net = []; let mark = 'boot'; if (process.env.NETLOG) p.on('requestfinished', async r => { if (/\/models\/fighters/.test(r.url())) net.push({ mark, url: r.url().split('/models/')[1], wire: (await r.sizes().catch(() => ({ responseBodySize: 0 }))).responseBodySize }); });
const R = { net, when: new Date().toISOString(), url: base, preset: process.env.PRESET ?? 'default', phases: {}, rematches: [], errors };
const sleep = ms => p.waitForTimeout(ms), log = (...a) => { mark = a.join(' '); process.stderr.write(a.join(' ') + '\n'); };
if (process.env.PRESET) await ctx.addInitScript(v => { try { localStorage.setItem('revolusyon-settings', JSON.stringify({ state: JSON.parse(v), version: 2 })); } catch { /* none */ } }, process.env.PRESET);
const click = async (loc, what) => { for (let i = 0; i < 40; i++) { try { await loc.first().click({ timeout: 1500, force: true }); log('clicked', what); return; } catch { await sleep(500); } } throw new Error('stuck: ' + what); };
const btn = (n, o) => p.getByRole('button', { name: n, ...o });
const snap = () => p.evaluate(() => { const e = window.__perf.engine, i = e.gl.info; return { heapMB: +((performance.memory?.usedJSHeapSize ?? 0) / 1048576).toFixed(1), geos: i.memory.geometries, tex: i.memory.textures, progs: i.programs?.length, calls: i.render.calls }; });
await p.goto(base + '?perf=1'); await p.waitForFunction(() => window.__perf?.engine?.stage, null, { timeout: 120000 });
await p.waitForSelector('button[aria-label="Huss it out"]', { timeout: 120000 }); await btn(/^Skip/).first().click({ force: true, timeout: 2000 }).catch(() => {}); await sleep(2000);
await p.waitForFunction(() => window.__perf.engine.loading === false, null, { timeout: 240000, polling: 500 });
const toSelect = async () => {
  await click(btn('Huss it out'), 'huss'); await sleep(3000); await click(btn(/^Versus bot/), 'bot'); await sleep(2500); await click(btn(/^Bot: normal/), 'normal'); await sleep(5000); await click(btn(/^Hintayan/), 'hintayan'); await sleep(5000);
  
};
const pickFight = async (i, j) => {
  const tiles = p.locator('.rtile:not(.rrand)'); log('card1'); await tiles.nth(i).click({ force: true }); await sleep(4000); log('card1-wait'); await click(p.locator('.pick'), 'pick1'); await sleep(2500);
  await tiles.nth(j).click({ force: true }); await sleep(1500); await click(p.locator('.pick'), 'pick2'); await sleep(3000); await click(btn(/^Confirm/), 'arena'); log('waiting for fight');
  
};
await toSelect();
R.beforeFight = await snap();
if (process.env.TEXDIFF) await p.evaluate(() => { const T = Object.getPrototypeOf(window.__perf.engine.spare.texture), live = window.__live = new Map(), add = T.addEventListener; T.addEventListener = function (t, f, ...r) { if (t === 'dispose' && !live.has(this.uuid)) { const im = this.image; live.set(this.uuid, { name: this.name, cls: im?.constructor?.name, w: im?.width ?? im?.data?.width, h: im?.height, rt: !!this.isRenderTargetTexture, src: (im?.src ?? '').split('/').pop().slice(0, 40) }); const d = () => { live.delete(this.uuid); this.removeEventListener('dispose', d); }; add.call(this, 'dispose', d); } return add.call(this, t, f, ...r); }; });
await pickFight(1, 6);
await p.waitForFunction(() => window.__perf.engine.stage?.v?.phase, null, { timeout: 120000 }); R.fightStart = await snap();
// in-page helpers: collect frame stats while the phase stays `name` (or ms elapse)
await p.evaluate(() => {
  const E = () => window.__perf.engine, B = () => E().stage;
  window.__phase = (name, maxMs) => new Promise(res => { const d = [], calls = []; let l = performance.now(), t0 = l, first = true; const f = t => { if (!first) { d.push(t - l); calls.push(E().gl.info.render.calls); if (t - l > 60) { const i = E().gl.info; (window.__slow ??= []).push({ phase: name, at: Math.round(t), dt: Math.round(t - l), progs: i.programs?.length, tex: i.memory.textures, geos: i.memory.geometries, calls: i.render.calls, tris: i.render.triangles }); } } first = false; l = t; if (B().v.phase === name && t - t0 < maxMs) requestAnimationFrame(f); else done(); }; const done = () => { const s = [...d].sort((a, c) => a - c), q = x => s[Math.min(s.length - 1, Math.floor(x * s.length))] ?? 0, mean = d.reduce((a, c) => a + c, 0) / (d.length || 1); res({ n: d.length, seconds: +((performance.now() - t0) / 1000).toFixed(1), avgFps: +(1000 / mean).toFixed(1), low1pctFps: +(1000 / (q(.99) || 1)).toFixed(1), p95Ms: +q(.95).toFixed(2), worstMs: +(s.at(-1) ?? 0).toFixed(1), over33: d.filter(x => x > 33.4).length, over100: d.filter(x => x > 100).length, calls: Math.round(calls.reduce((a, c) => a + c, 0) / (calls.length || 1)) }); }; requestAnimationFrame(f); });
  window.__wait = (name, ms = 20000) => new Promise(res => { const t0 = performance.now(), f = () => B().v.phase === name || performance.now() - t0 > ms ? res(B().v.phase) : setTimeout(f, 30); f(); });
  window.__turn = async () => { const b = B(); await window.__wait('plan'); for (const id of ['mid', 'light', 'guard', 'wait']) { try { if (b.choose(0, id)) break; } catch { /* this fighter has no such move */ } } b.lock(); };
});
if (process.env.LOAF) await p.evaluate(() => { window.__loaf = []; new PerformanceObserver(l => { for (const e of l.getEntries()) window.__loaf.push({ t: Math.round(e.startTime), d: Math.round(e.duration), block: Math.round(e.blockingDuration), rs: Math.round(e.renderStart - e.startTime), sl: Math.round(e.styleAndLayoutStart - e.startTime), fsl: Math.round(e.scripts.reduce((a, x) => a + x.forcedStyleAndLayoutDuration, 0)), pause: Math.round(e.scripts.reduce((a, x) => a + x.pauseDuration, 0)), scripts: e.scripts.map(x => `${x.invoker}|${x.sourceFunctionName}|${x.sourceURL.split('/').pop()}:${x.sourceCharPosition}|${Math.round(x.duration)}`) }); }).observe({ type: 'long-animation-frame', buffered: true }); });
R.phases.intro = await p.evaluate(() => window.__phase('intro', 15000)); log('intro', JSON.stringify(R.phases.intro));
await p.evaluate(() => window.__wait('plan')); await sleep(300);
// first plan: worst frames while the skill wheel opens (the documented first-open hitch)
if (process.env.TRACEPLAN) await b.startTracing(p, { categories: ['devtools.timeline', 'v8', 'v8.execute', 'blink', 'cc', 'gpu', 'disabled-by-default-v8.gc'] });
R.phases.plan = await p.evaluate(() => window.__phase('plan', 4000)); if (process.env.TRACEPLAN) writeFileSync(process.env.TRACEPLAN, await b.stopTracing()); log('plan', JSON.stringify(R.phases.plan));
if (process.env.LOAF) await p.evaluate(() => { window.__loaf.length = 0; }); if (process.env.TRACE) await b.startTracing(p, { categories: ['devtools.timeline', 'v8', 'v8.execute', 'blink', 'cc', 'gpu', 'disabled-by-default-v8.gc'] });
await p.evaluate(() => window.__turn()); R.phases.act = await p.evaluate(() => window.__phase('act', 20000));
if (process.env.TRACE) { const buf = await b.stopTracing(); writeFileSync(process.env.TRACE, buf); } log('act', JSON.stringify(R.phases.act));
await p.evaluate(() => window.__wait('plan')); R.phases.plan2 = await p.evaluate(() => window.__phase('plan', 3000)); await p.evaluate(() => window.__turn()); R.phases.act2 = await p.evaluate(() => window.__phase('act', 20000));
R.afterFirstTurns = await snap(); R.slow = await p.evaluate(() => window.__slow); if (process.env.LOAF) R.loaf = await p.evaluate(() => window.__loaf);
for (let i = 1; i <= N; i++) {
  await p.evaluate(() => window.__perf.engine.stage.rematch()); await p.evaluate(() => window.__wait('plan', 30000));
  for (let t = 0; t < TURNS; t++) { await p.evaluate(() => window.__turn()); await p.evaluate(() => window.__wait('act', 5000)); await p.evaluate(() => window.__wait('plan', 30000)); if (await p.evaluate(() => window.__perf.engine.stage.v.phase === 'over')) break; }
  await sleep(1500); await p.evaluate(() => window.gc?.()); const s = await snap(); R.rematches.push({ n: i, ...s }); log('rematch', i, JSON.stringify(s));
  writeFileSync(out, JSON.stringify(R, null, 1));
}
R.cycles = [];
for (let i = 1; i <= +(process.env.CYCLES ?? 4); i++) {   // leave to the menu and start a whole new fight: Battle.dispose + arena trim
  await p.evaluate(() => window.__wait('plan', 30000)); await sleep(500); await click(p.locator('.rquit button'), 'leave'); await sleep(300); await click(p.locator('.rquit button').first(), 'leave-confirm'); await sleep(4000);
  log("tex@leave", (await snap()).tex); if (process.env.TEXDIFF) { const d = await p.evaluate(() => { const g = {}; for (const v of window.__live.values()) { const k = [v.name || '-', v.cls, v.w + 'x' + v.h, v.rt ? 'RT' : '', v.src].join(' '); g[k] = (g[k] ?? 0) + 1; } return g; }); log('LIVE', i, JSON.stringify(d)); } await toSelect(); log("tex@select", (await snap()).tex); await pickFight(i % 2 ? 1 : 6, i % 2 ? 6 : 1); await p.waitForFunction(() => window.__perf.engine.stage?.v?.phase, null, { timeout: 120000 }); await sleep(3000); await p.evaluate(() => window.gc?.()); await sleep(1000);
  const s = await snap(); R.cycles.push({ n: i, ...s }); log('cycle', i, JSON.stringify(s)); writeFileSync(out, JSON.stringify(R, null, 1));
}
R.gpu = await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'), x = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(x.UNMASKED_RENDERER_WEBGL); });
writeFileSync(out, JSON.stringify(R, null, 1)); await b.close();
