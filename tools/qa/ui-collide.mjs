// Bounding-box collision check for the progress tracker. node tools/qa/ui-collide.mjs [W1xH1,W2xH2,...] [outdir]   (PW_DIR needed; dev/prod server at BASE, default :3501)
// Sizes: comma list WxH (default: the eight release sizes). Walks mode -> game -> character -> arena and reports any visible interactive/title element the tracker (.nav-crumbs) overlaps.
// The 3D signs are real DOM buttons (.sign), so their rects stand in for the 3D signage; READ the screenshots for what the canvas shows.
import { chromium, CHROME, ARGS } from '../perf/pw.mjs';
const SIZES = (process.argv[2] || '1280x720,1366x768,1536x864,1600x900,1920x1080,1920x876,2560x1080,1024x640').split(',').map(z => z.split('x').map(Number)), out = process.argv[3]; let W = 0, H = 0;
const base = process.env.BASE ?? 'http://localhost:3501/';
const b = await chromium.launch({ executablePath: CHROME, headless: false, args: ARGS }), p = await (await b.newContext({ viewport: { width: SIZES[0][0], height: SIZES[0][1] } })).newPage(); p.setDefaultTimeout(30000);
const sleep = ms => p.waitForTimeout(ms), btn = (n) => p.getByRole('button', { name: n }).first(), bad = [];
const SEL = '.select .sign,nav[aria-label="Game mode"] .sign,.sign-card[data-on],.select header h2,.select .back,.roster,.rtile,.card,.stagesel .grid,.pick,.hud,.hz-btn,.nav-chip,.nav-pvp';
const check = async step => { for (const [w, h] of SIZES) { W = w; H = h; await p.setViewportSize({ width: w, height: h }); await one(step); } };
const one = async step => {
  await sleep(1300); const r = await p.evaluate(sel => { const t = document.querySelector('.nav-crumbs')?.getBoundingClientRect(); if (!t) return { miss: true }; const hit = [];
    for (const e of document.querySelectorAll(sel)) { const q = e.getBoundingClientRect(); if (q.width < 2 || q.height < 2 || getComputedStyle(e).visibility === 'hidden') continue; if (q.left < t.right && q.right > t.left && q.top < t.bottom && q.bottom > t.top) hit.push(`${e.tagName}.${String(e.className).split(' ')[0]} ${Math.round(q.left)},${Math.round(q.top)},${Math.round(q.right)},${Math.round(q.bottom)}`); }
    return { t: [t.left, t.top, t.right, t.bottom].map(Math.round), hit, off: t.left < 0 || t.right > innerWidth || t.bottom > innerHeight }; }, SEL);
  console.log(`${W}x${H}`, step, JSON.stringify(r)); if (r.hit?.length || r.off) bad.push(step); if (out) await p.screenshot({ path: `${out}col-${W}x${H}-${step}.png` });
};
await p.goto(base + '?perf=1'); await p.waitForSelector('button[aria-label="Huss it out"]', { timeout: 120000 });
await btn(/^Skip/).click({ force: true, timeout: 2000 }).catch(() => {}); await sleep(2500);
await p.waitForFunction(() => window.__perf.engine.loading === false, null, { timeout: 180000, polling: 500 }); await sleep(1000);
await btn('Huss it out').click({ force: true }); await sleep(7000); await check('mode');
await btn(/^Versus bot/).click({ force: true }); await sleep(2000); await btn(/^Bot: normal/).click({ force: true }); await sleep(5000); await check('game');
await btn(/^Hintayan/i).click({ force: true }); await sleep(7000); await check('character');
await p.locator('.rtile').first().click({ force: true }); await sleep(1500); await check('character-card');
await btn(/^(Select|Fight against)/).click({ force: true }); await sleep(3000); await p.locator('.rtile').first().click({ force: true }); await sleep(1500); await btn(/^(Select|Fight against)/).click({ force: true }); await sleep(5000); await check('arena');
await b.close(); console.log(bad.length ? 'COLLISIONS in: ' + bad.join(', ') : 'no collisions'); process.exit(bad.length ? 1 : 0);
