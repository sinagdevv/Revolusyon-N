// UI walk: node tools/perf/walk.mjs W H [hintayan|suntukan] [rematches]  (PW_DIR needed). Screenshots go to evidence/sprint/ui2/
import { chromium, CHROME, ARGS } from './pw.mjs';
const [W, H, game = 'hintayan', RE = '0'] = [+process.argv[2] || 1280, +process.argv[3] || 720, process.argv[4], process.argv[5]];
const base = process.env.BASE ?? 'http://localhost:3101/', dir = 'evidence/sprint/ui2/';
const b = await chromium.launch({ executablePath: CHROME, headless: false, args: ARGS });
const ctx = await b.newContext({ viewport: { width: W, height: H } }), p = await ctx.newPage(); p.setDefaultTimeout(15000);
const errors = []; p.on('console', m => m.type() === 'error' && errors.push(m.text().slice(0, 200))); p.on('pageerror', e => errors.push('PAGE ' + String(e).slice(0, 200)));
await p.addInitScript(() => { const add = EventTarget.prototype.addEventListener, rem = EventTarget.prototype.removeEventListener; window.__ln = 0; EventTarget.prototype.addEventListener = function (t, f, o) { if (this === window) { window.__ln++; (window.__lt ??= {})[t] = (window.__lt[t] ?? 0) + 1; } return add.call(this, t, f, o); }; EventTarget.prototype.removeEventListener = function (t, f, o) { if (this === window) { window.__ln--; (window.__lt ??= {})[t] = (window.__lt[t] ?? 0) - 1; } return rem.call(this, t, f, o); }; });
const sleep = ms => p.waitForTimeout(ms), log = (...a) => process.stderr.write(a.join(' ') + '\n'), tag = `${game}-${W}x${H}`;
const shot = async n => { await p.screenshot({ path: `${dir}${tag}-${n}.png`, timeout: 15000 }).catch(() => log('shot fail', n)); log('shot', n); };
const btn = (n, o) => p.getByRole('button', { name: n, ...o });
const click = async (loc, what, tries = 40) => { for (let i = 0; i < tries; i++) { try { await loc.first().click({ timeout: 1500, force: true }); log('clicked', what); return true; } catch { await sleep(500); } } log('STUCK', what); await shot('stuck-' + what.replace(/\W/g, '')); return false; };
const overflow = () => p.evaluate(() => ({ x: document.documentElement.scrollWidth > innerWidth, off: [...document.querySelectorAll('button,h2,p,li,kbd')].filter(e => e.offsetParent).map(e => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width > 0 && (r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.left < -1 || r.top < -1)).slice(0, 8).map(([e, r]) => (e.getAttribute('aria-label') || e.textContent).trim().slice(0, 30) + ' ' + [r.left, r.top, r.right, r.bottom].map(Math.round)) }));
const check = async n => { const o = await overflow(); if (o.off.length || o.x) log('OVERFLOW', n, JSON.stringify(o)); };
const listeners = () => p.evaluate(() => window.__ln + ' ' + JSON.stringify(Object.fromEntries(Object.entries(window.__lt).filter(e => e[1]))));
await p.goto(base + '?perf=1'); await p.waitForFunction(() => window.__perf?.engine?.stage, null, { timeout: 120000 }); await sleep(1500); await shot('01-landing');
await p.waitForSelector('button[aria-label="Huss it out"]', { timeout: 120000 }); await shot('02-intro-menu');
await btn(/^Skip/).first().click({ force: true, timeout: 2000 }).catch(() => {}); await sleep(2500);
await shot('03-menu-loading'); await p.waitForFunction(() => window.__perf.engine.loading === false, null, { timeout: 180000, polling: 500 }); await sleep(1000); await shot('04-menu'); await check('menu');
const L0 = await listeners(); log('listeners-menu', L0);
await click(btn('Options'), 'options'); await sleep(1800); await shot('05-options'); await check('options');
await click(btn(/^Graphics, audio/), 'settings'); await sleep(800); await shot('06-settings'); await check('settings');
await p.keyboard.press('Escape'); await sleep(500); await p.keyboard.press('Escape'); await sleep(1500); await shot('07-options-closed');
const lap = async (i) => {
  await click(btn('Huss it out'), 'huss'); await sleep(7000); if (i === 0) { await shot('08-mode'); await check('mode'); }
  await click(btn(/^Versus bot/), 'bot'); await sleep(2000); await click(btn(/^Bot: normal/), 'normal'); await sleep(5000); if (i === 0) { await shot('09-game'); await check('game'); }
  await click(btn(new RegExp('^' + game, 'i')), game); await sleep(7000); if (i === 0) { await shot('10-character'); await check('char'); }
  await click(p.locator('.rtile'), 'tile1'); await sleep(1500); if (i === 0) await shot('10b-card'); await click(btn(/^(Select|Fight against)/), 'p1'); await sleep(3000); await click(p.locator('.rtile'), 'tile2'); await sleep(1500); await click(btn(/^(Select|Fight against)/), 'p2'); await sleep(5000); if (i === 0) { await shot('11-arena'); await check('arena'); }
  await click(btn(/^Confirm/), 'arena'); await sleep(2500); if (i === 0) await shot('12-fight-loading'); await p.waitForSelector('.fight', { timeout: 120000 }); await sleep(3000); if (i === 0) await shot('12b-fight-intro');
  if (game === 'suntukan') { await p.keyboard.press('Enter'); await sleep(1500); } else { await btn(/^Skip/).first().click({ timeout: 3000 }).catch(() => {}); }
  await sleep(8000); if (i === 0) { await shot('13-fight'); await check('fight'); }
};
await lap(0);
log('listeners-in-fight', await listeners());
// pause: Esc opens it (Hintayan: when the wheel has nothing to cancel), then Graphics, then back out and resume
const KEY = game === 'suntukan' ? 'Pause' : 'Paused';
await p.keyboard.press('Escape'); await sleep(1200); await shot('14-pause'); await check('pause');
log('pause-open', await p.getByRole('dialog', { name: KEY }).count());
await click(btn(/^(Graphics, audio|Settings)/), 'pause-graphics', 6); await sleep(1000); await shot('15-pause-settings');
await p.keyboard.press('Escape'); await sleep(800); await p.keyboard.press('Escape'); await sleep(800); await shot('16-after-pause');
const live = () => p.evaluate(() => { const s = window.__perf.engine.stage; return !!s && s.constructor.name; });
log('stage', await live());
const over = () => p.evaluate(g => { const s = window.__perf.engine.stage; s.set(g === 'suntukan' ? { phase: 'over', won: 0 } : { phase: 'over' }); }, game);
for (let r = 0; r < +RE; r++) { await over(); await sleep(1500); if (r === 0) await shot('17-result'); await click(btn(/^Rematch/), 'rematch' + r, 10); await sleep(6000); if (r === 0) await shot('18-rematch'); log('listeners-rematch', r, await listeners()); }
await over(); await sleep(1500); await click(btn(/^Main menu|^Back to main menu/), 'to-menu', 10); await sleep(4000); await shot('19-back-menu'); log('listeners-after-menu', await listeners());
if (+RE) { await lap(1); await over(); await sleep(1500); await click(btn(/^Main menu|^Back to main menu/), 'to-menu2', 10); await sleep(4000); log('listeners-after-menu2', await listeners(), 'baseline', L0); }
await b.close(); log('errors', JSON.stringify(errors));
