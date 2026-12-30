// Layout collision + screenshot + real-mouse sign test.
//   BASE=... PW_DIR=... node tools/qa/layout.mjs [sizes="1280x720,1366x768,1536x864,1600x900,1920x1080,1920x876,2560x1080,1024x640"] [zoom=100,90,110,125]
// For each size and zoom, walks menu -> opponent -> mode(game) -> character -> arena -> fight (Hintayan and Suntukan), screenshots every screen to $QA_OUT/layout/,
// and fails when the progress tracker / overlays overlap an interactive sign or control, or when any critical box leaves the viewport.
// Also: page.mouse clicks at element centres on TRAINING, HUSS IT OUT, OPTIONS and the cafe signs, confirming navigation.
import { mkdirSync } from 'node:fs';
import { chromium, CHROME, ARGS } from '../perf/pw.mjs';
const sizes = (process.argv[2] ?? '1280x720,1366x768,1536x864,1600x900,1920x1080,1920x876,2560x1080,1024x640').split(',').map(s => s.split('x').map(Number)), zooms = (process.argv[3] ?? '100,90,110,125').split(',').map(Number);
const out = (process.env.QA_OUT ?? process.env.TEMP + '/qa') + '/layout/'; mkdirSync(out, { recursive: true });
const base = process.env.BASE ?? 'http://localhost:3504/', log = (...a) => process.stderr.write(a.join(' ') + '\n');
const b = await chromium.launch({ executablePath: CHROME, headless: false, args: [...ARGS, '--use-angle=d3d11'] });
const errors = [], failed = []; let bad = 0;
// overlays that must never sit on top of something clickable / readable
const OVERLAY = '.nav-ov, .nav-crumbs, .nav-games, .nav-hints, .nav-pvp, [aria-label="Progress"]';
const CRIT = ['.sign', 'nav[aria-label="Main menu"] button', '.back', '[aria-label="Random"]', '.rtile', '.card', 'button[class*="select" i]', '.skt-pause', '.hud', '.skt-foot', '.wheel', '[aria-label*="Help" i]', '[aria-label*="Pause" i]', 'button:has(kbd)', '.hints', '.tune'];
const probe = (p, ov, crit) => p.evaluate(([ov, crit]) => {
  const vis = e => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none' && e.closest('[hidden]') === null; };
  const box = e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }, name = e => (e.getAttribute('aria-label') || e.className?.toString?.() || e.tagName).slice(0, 40) + (e.textContent ? ':' + e.textContent.trim().slice(0, 18) : '');
  const O = [...document.querySelectorAll(ov)].filter(vis), C = [...new Set(crit.flatMap(s => [...document.querySelectorAll(s)]))].filter(vis).filter(e => !O.some(o => o === e || o.contains(e)) );
  const hit = (a, c) => { const A = box(a), B = box(c), w = Math.min(A.x + A.w, B.x + B.w) - Math.max(A.x, B.x), h = Math.min(A.y + A.h, B.y + B.h) - Math.max(A.y, B.y); return w > 3 && h > 3 ? Math.round(w * h) : 0; };
  const overlaps = [], off = [];
  for (const o of O) for (const c of C) if (!o.contains(c) && !c.contains(o)) { const a = hit(o, c); if (a) overlaps.push(`${name(o)} x ${name(c)} (${a}px2)`); }
  for (const e of [...O, ...C]) { const r = box(e); if (r.x < -2 || r.y < -2 || r.x + r.w > innerWidth + 2 || r.y + r.h > innerHeight + 2) off.push(`${name(e)} ${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.w)}x${Math.round(r.h)}`); }
  return { overlaps: [...new Set(overlaps)], off: [...new Set(off)].slice(0, 12), overlays: O.length };
}, [ov, crit]);
for (const [W, H] of sizes) for (const z of zooms) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }), p = await ctx.newPage(); p.setDefaultTimeout(15000);
  p.on('console', m => m.type() === 'error' && errors.push(`${W}x${H}: ` + m.text().slice(0, 140))); p.on('pageerror', e => errors.push('PAGE ' + String(e).slice(0, 140))); p.on('requestfailed', r => failed.push(r.url())); p.on('response', r => r.status() >= 400 && failed.push(r.status() + ' ' + r.url()));
  const sleep = ms => p.waitForTimeout(ms), btn = (n, o) => p.getByRole('button', { name: n, ...o }), tag = `${W}x${H}-z${z}`;
  const zoom = () => p.evaluate(z => { document.documentElement.style.zoom = z / 100; }, z);   // CSS zoom approximates browser zoom for layout; real Ctrl+/- is not scriptable
  const check = async (screen, game = '') => { if (z !== 100) await zoom(); await sleep(500); await p.screenshot({ path: `${out}${tag}-${game}${screen}.png` }).catch(() => {}); const r = await probe(p, OVERLAY, CRIT); const msg = [...r.overlaps.map(o => 'OVERLAP ' + o), ...r.off.map(o => 'OFFSCREEN ' + o)]; if (msg.length) { bad += msg.length; log(`FAIL ${tag} ${game}${screen}`, msg.join(' | ')); } else log('ok  ', tag, game + screen, `(${r.overlays} overlays)`); };
  // real mouse at the element centre (3D signs: locator.click is unreliable)
  const mouse = async (loc, what) => { const bx = await loc.first().boundingBox().catch(() => null); if (!bx) { log('FAIL no box', what); bad++; return false; } await p.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2, { steps: 4 }); await sleep(250); await p.mouse.click(bx.x + bx.width / 2, bx.y + bx.height / 2); return true; };
  await p.goto(base + '?perf=1'); await p.waitForSelector('button[aria-label="Huss it out"]', { timeout: 120000 }); await btn(/^Skip/).first().click({ force: true, timeout: 2000 }).catch(() => {}); await sleep(2500);
  await p.waitForFunction(() => window.__perf.engine.loading === false, null, { timeout: 180000, polling: 500 }); await sleep(1500); await check('01-menu'); log('toast Graphics-could-not-be-restored count', await p.getByText(/Graphics could not be restored/i).count());
  // OPTIONS by mouse, then close
  await mouse(p.locator('button[aria-label="Options"]'), 'OPTIONS'); await sleep(1800); const opt = await btn(/^Graphics, audio/).count(); log(opt ? 'PASS' : 'FAIL', tag, 'mouse OPTIONS opens options'); if (!opt) bad++; await check('02-options'); await p.keyboard.press('Escape'); await sleep(1800);
  for (const game of ['hintayan', 'suntukan']) {
    if (!(await p.locator('button[aria-label="Huss it out"]').count())) { await p.keyboard.press('Escape'); await sleep(2000); }
    await mouse(p.locator('button[aria-label="Huss it out"]'), 'HUSS IT OUT'); await sleep(7000); const opp = await btn(/^Versus bot/).count(); log(opp ? 'PASS' : 'FAIL', tag, 'mouse HUSS IT OUT reaches opponent screen'); if (!opp) { bad++; break; } await check('03-opponent', game);
    await mouse(btn(/^Training/), 'TRAINING'); await sleep(3000); const tr = !(await btn(/^Versus bot/).count()) || (await btn(new RegExp('^' + game, 'i')).count()); log(tr ? 'PASS' : 'FAIL', tag, 'mouse TRAINING navigates'); if (!tr) bad++; else { await check('03b-training-next', game); await p.keyboard.press('Escape'); await sleep(2500); }
    await mouse(btn(/^Versus bot/), 'VS BOT'); await sleep(2000); await btn(/^Bot: normal/).first().click({ force: true }).catch(() => {}); await sleep(5000); await check('04-mode', game);
    await mouse(btn(new RegExp('^' + game, 'i')), game + ' sign'); await sleep(7000); await check('05-character', game);
    await p.locator('.rtile').first().click({ force: true }).catch(() => {}); await sleep(1500); await check('06-card', game); await btn(/^(Select|Fight against)/).first().click({ force: true }).catch(() => {}); await sleep(3000);
    await p.locator('.rtile').nth(1).click({ force: true }).catch(() => {}); await sleep(1500); await btn(/^(Select|Fight against)/).first().click({ force: true }).catch(() => {}); await sleep(5000); await check('07-arena', game);
    await btn(/^Confirm/).first().click({ force: true }).catch(() => {}); await sleep(2500); await p.keyboard.press('Enter'); await p.waitForSelector('.fight', { timeout: 120000 }).catch(() => log('FAIL no fight', tag, game)); await sleep(3000);
    if (game === 'suntukan') { await check('08-guide', game); await p.keyboard.press('Enter'); await sleep(1500); } else await btn(/^Skip/).first().click({ timeout: 3000 }).catch(() => {});
    await sleep(6000); await check('09-fight', game); await p.keyboard.press('Escape'); await sleep(1200); await check('10-pause', game);
    await btn(/Back to main menu/i).first().click({ force: true }).catch(() => {}); await btn(/confirm|yes|leave/i).first().click({ timeout: 1500 }).catch(() => {}); await sleep(4000);
  }
  await ctx.close();
}
log('errors', JSON.stringify(errors)); log('failed', JSON.stringify(failed)); log('SUMMARY layout defects:', bad); await b.close();
