// Context-loss and hidden-tab checks on the production build (?perf hook). Usage:
//   PW_DIR=<dir with playwright-core> node tools/perf/resilience.mjs [url]
// Simulates WEBGL_lose_context twice (the second inside 120 s: the engine must drop to Low), and a hidden tab (the frame loop must stop, then resume).
import { chromium, CHROME, ARGS } from './pw.mjs';
const base = process.argv[2] ?? 'http://localhost:3503/';
const b = await chromium.launch({ executablePath: CHROME, headless: false, args: ARGS }), p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
const sleep = ms => p.waitForTimeout(ms), out = {};
await p.goto(base + '?perf=1'); await p.waitForFunction(() => window.__perf?.engine?.stage, null, { timeout: 120000 });
await p.waitForFunction(() => window.__perf.engine.loading === false, null, { timeout: 240000, polling: 500 }); await sleep(1500);
const probe = () => p.evaluate(async () => { const e = window.__perf.engine, t0 = e.t; await new Promise(r => setTimeout(r, 800)); const c = document.createElement('canvas'); return { advanced: +(e.t - t0).toFixed(2), lost: !!e.lostAt, forceLow: e.forceLow, tier: e.tier.scale, glLost: e.gl.getContext().isContextLost() }; });
out.before = await probe();
const lose = () => p.evaluate(() => { const e = window.__perf.engine, x = e.gl.getContext().getExtension('WEBGL_lose_context'); window.__x = x; x.loseContext(); });
const restore = () => p.evaluate(() => window.__x.restoreContext());
await lose(); await sleep(400); out.afterLoss1 = await probe(); await restore(); await sleep(2500); out.afterRestore1 = await probe();
await lose(); await sleep(400); out.afterLoss2 = await probe(); await restore(); await sleep(2500); out.afterRestore2 = await probe(); await p.screenshot({ path: process.env.SHOT ?? 'restore.png' });
// a hidden tab
await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); }); await sleep(300);
out.hidden = await probe();
await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); }); await sleep(600);
out.visibleAgain = await probe();
out.gpu = await p.evaluate(() => window.__perf.engine.gl.info.render.frame); out.errors = errs;
console.log(JSON.stringify(out, null, 1)); await b.close();
