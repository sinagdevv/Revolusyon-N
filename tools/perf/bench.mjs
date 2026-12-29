// Production benchmark. Usage: PW_DIR=<dir with playwright-core> node tools/perf/bench.mjs out.json [url] [restarts]
// Needs `pnpm build && pnpm start -p 3100`. Drives real Chrome through menu -> mode -> select -> a Training (free practice) fight.
import { writeFileSync } from 'node:fs';
import { chromium, CHROME, ARGS } from './pw.mjs';

const out = process.argv[2] ?? 'bench.json', base = process.argv[3] ?? 'http://localhost:3100/', RESTARTS = +(process.argv[4] ?? 10);
const b = await chromium.launch({ executablePath: CHROME, headless: false, args: ARGS });
const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 } }), p = await ctx.newPage();
const errors = []; p.on('console', m => m.type() === 'error' && errors.push(m.text().slice(0, 200))); p.on('pageerror', e => errors.push(String(e).slice(0, 200)));
const R = { when: new Date().toISOString(), url: base, screens: {}, restarts: [] };
p.setDefaultTimeout(20000); const log = (...a) => process.stderr.write(a.join(' ') + '\n');
const sleep = ms => p.waitForTimeout(ms);
const snap = () => p.evaluate(() => { const e = window.__perf?.engine, i = e?.gl.info; return { heapMB: +((performance.memory?.usedJSHeapSize ?? 0) / 1048576).toFixed(1), calls: i?.render.calls, tris: i?.render.triangles, geos: i?.memory.geometries, tex: i?.memory.textures, progs: i?.programs?.length, ms: e && +e.ms.toFixed(1) }; });
const frames = (ms) => p.evaluate(ms => new Promise(res => { const d = []; let l = performance.now(), t0 = l; const f = t => { d.push(t - l); l = t; t - t0 < ms ? requestAnimationFrame(f) : done(); }; const done = () => { d.shift(); const s = [...d].sort((a, b) => a - b), q = x => s[Math.min(s.length - 1, Math.floor(x * s.length))], mean = d.reduce((a, b) => a + b, 0) / d.length; res({ n: d.length, avgFps: +(1000 / mean).toFixed(1), meanMs: +mean.toFixed(2), p95Ms: +q(.95).toFixed(2), p99Ms: +q(.99).toFixed(2), low1pctFps: +(1000 / q(.99)).toFixed(1), worstMs: +s[s.length - 1].toFixed(1), over33: d.filter(x => x > 33.4).length, over100: d.filter(x => x > 100).length }); }; requestAnimationFrame(f); }), ms);
const measure = async name => { await sleep(1500); R.screens[name] = { ...(await frames(6000)), ...(await snap()) }; console.log(name, JSON.stringify(R.screens[name])); writeFileSync(out, JSON.stringify(R, null, 1)); };
const click = async (loc, what) => { for (let i = 0; i < 40; i++) { try { await loc.first().click({ timeout: 1500, force: true }); log('clicked', what); return; } catch { await sleep(500); } } await p.screenshot({ path: process.env.TEMP + '/stuck.png', timeout: 5000 }).catch(() => {}); throw new Error('stuck: ' + what); };
const btn = (n, o) => p.getByRole('button', { name: n, ...o });

if (process.env.PRESET) await ctx.addInitScript(v => { try { localStorage.setItem('revolusyon-settings', JSON.stringify({ state: JSON.parse(v), version: 2 })); } catch { /* none */ } }, process.env.PRESET);   // e.g. PRESET='{"preset":"low"}'
const t0 = Date.now(); await p.goto(base + '?perf=1'); await p.waitForFunction(() => window.__perf?.engine?.stage, null, { timeout: 120000 });
R.engineMs = Date.now() - t0; await p.waitForSelector('button[aria-label="Huss it out"]', { timeout: 120000 }); R.menuReadyMs = Date.now() - t0;
R.nav = await p.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; return { dcl: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd) }; });
await measure('menu-during-intro');
const tb = Date.now(); await btn(/^Skip/).first().click({ force: true, timeout: 2000 }).catch(() => {}); await sleep(2500);
await p.waitForFunction(() => window.__perf.engine.loading === false, null, { timeout: 180000, polling: 500 }); R.backgroundLoadMs = Date.now() - tb; console.log('background scenes loaded in', R.backgroundLoadMs);
R.postLoad = await snap(); await measure('menu-street');
await click(btn('Huss it out'), 'huss'); await sleep(3000);
await click(btn(/^Versus bot/), 'bot'); await sleep(2500); await measure('alley-modes');
await click(btn(/^Bot: normal/), 'normal'); await sleep(6000); await measure('cafe-signs');
await click(btn(/^Hintayan/), 'hintayan'); await sleep(8000); await measure('fighter-select');
// ponytail: driving a whole fight through the real UI was not reliable enough to publish numbers for; fight-phase frame stats are NOT in this file
R.fight = 'not measured';
R.net = await p.evaluate(() => { let total = 0, glb = 0, n = 0; const by = {}; for (const e of performance.getEntriesByType('resource')) { const sz = e.encodedBodySize || e.transferSize || 0, t = e.name.split('?')[0].split('.').pop(); total += sz; n++; by[t] = (by[t] ?? 0) + sz; if (/\.glb$/.test(e.name)) glb += sz; } return { totalMB: +(total / 1048576).toFixed(1), glbMB: +(glb / 1048576).toFixed(1), requests: n, byTypeMB: Object.fromEntries(Object.entries(by).map(([k, v]) => [k, +(v / 1048576).toFixed(2)])) }; });
R.errors = errors; R.gpu = await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'), x = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(x.UNMASKED_RENDERER_WEBGL); });
writeFileSync(out, JSON.stringify(R, null, 1)); await b.close();
