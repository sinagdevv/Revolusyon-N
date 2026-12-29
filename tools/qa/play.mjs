// Suntukan real-play controls QA: BASE=http://localhost:3504/ PW_DIR=<dir with playwright-core> node tools/qa/play.mjs
// Drives the production build with real keyboard events and a mocked gamepad; reads the sim through the ?perf=1 hook.
import { chromium, CHROME, ARGS } from '../perf/pw.mjs';
const base = process.env.BASE ?? 'http://localhost:3504/', log = (...a) => process.stderr.write(a.join(' ') + '\n');
const b = await chromium.launch({ executablePath: CHROME, headless: false, args: [...ARGS, '--use-angle=d3d11'] });
const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage(); p.setDefaultTimeout(15000);
const errors = [], failed = [];
p.on('console', m => m.type() === 'error' && errors.push(m.text().slice(0, 200))); p.on('pageerror', e => errors.push('PAGE ' + String(e).slice(0, 200)));
p.on('requestfailed', r => failed.push('FAIL ' + r.url())); p.on('response', r => r.status() >= 400 && failed.push(r.status() + ' ' + r.url()));
await p.addInitScript(() => { window.__pad = null; navigator.getGamepads = () => [window.__pad]; });
const sleep = ms => p.waitForTimeout(ms), btn = (n, o) => p.getByRole('button', { name: n, ...o });
const click = async (loc, what, tries = 40) => { for (let i = 0; i < tries; i++) { try { await loc.first().click({ timeout: 1500, force: true }); return true; } catch { await sleep(500); } } log('NOCLICK', what); return false; };
const res = []; const ok = (n, c, d = '') => { res.push([n, !!c]); log(c ? 'PASS' : 'FAIL', n, d); };
const S = f => p.evaluate(() => { const s = window.__perf.engine.stage.S, f = s.f[0]; return { x: +f.x.toFixed(2), y: +f.y.toFixed(2), st: f.st, mv: f.mv, face: f.face, ox: +s.f[1].x.toFixed(2), hp1: s.f[1].hp, meter: f.meter }; });
const rec = () => p.evaluate(() => { window.__rec = new Set(); const s = window.__perf.engine.stage.S; const t = () => { window.__rec.add(s.f[0].st + ':' + (s.f[0].mv ?? '')); window.__raf = requestAnimationFrame(t); }; cancelAnimationFrame(window.__raf); t(); });
const seen = () => p.evaluate(() => [...window.__rec]);
const reset = (x = -1, ox = 1) => p.evaluate(([x, ox]) => { const s = window.__perf.engine.stage.S; s.f[0].x = x; s.f[1].x = ox; s.f[0].face = 1; s.f[1].face = -1; }, [x, ox]);
const tap = async (k, ms = 90) => { await p.keyboard.down(k); await sleep(ms); await p.keyboard.up(k); };
await p.goto(base + '?perf=1'); await p.waitForFunction(() => window.__perf?.engine?.stage, null, { timeout: 120000 });
await p.waitForSelector('button[aria-label="Huss it out"]', { timeout: 120000 });
await btn(/^Skip/).first().click({ force: true, timeout: 2000 }).catch(() => {}); await sleep(2500);
await p.waitForFunction(() => window.__perf.engine.loading === false, null, { timeout: 180000, polling: 500 }); await sleep(1000);
await p.screenshot({ path: process.env.TEMP + '/qa-menu.png' }); await p.locator('button[aria-label="Huss it out"]').focus(); await p.keyboard.press('Enter'); await sleep(7000); await click(btn(/^Versus bot/), 'bot'); await sleep(2000); await click(btn(/^Bot: normal/), 'normal'); await sleep(5000);
await click(btn(/^suntukan/i), 'suntukan'); await sleep(7000);
await click(p.locator('.rtile'), 't1'); await sleep(1500); await click(btn(/^(Select|Fight against)/), 'p1'); await sleep(3000); await click(p.locator('.rtile'), 't2'); await sleep(1500); await click(btn(/^(Select|Fight against)/), 'p2'); await sleep(5000);
await click(btn(/^Confirm/), 'arena'); await sleep(2500); await p.screenshot({ path: process.env.TEMP + '/qa-arena.png' }); await p.keyboard.press('Enter'); await p.waitForSelector('.fight', { timeout: 120000 }); await sleep(3000); await p.keyboard.press('Enter'); await sleep(8000);
// practice: a standing dummy makes every test deterministic
await p.evaluate(() => window.__perf.engine.stage.drill(true)); await sleep(500);
await reset(); await rec();
// movement, both halves of the keyboard (versus a bot P2 keys also drive P1)
for (const [k, dir, name] of [['KeyD', 1, 'P1 D right'], ['KeyA', -1, 'P1 A left'], ['ArrowRight', 1, 'P2 arrow right'], ['ArrowLeft', -1, 'P2 arrow left']]) { await reset(-1.5, 3); const a = await S(); await p.keyboard.down(k); await sleep(500); await p.keyboard.up(k); const c = await S(); ok('move ' + name, (c.x - a.x) * dir > .2, `${a.x}->${c.x}`); await sleep(300); }
await reset(); await tap('KeyW', 80); await sleep(400); ok('jump W', (await seen()).some(s => s.startsWith('air') || s.startsWith('spring')), (await seen()).join());
// attacks
for (const [k, name] of [['KeyJ', 'light'], ['KeyK', 'heavy'], ['KeyL', 'special'], ['Numpad1', 'P2 light'], ['Semicolon', 'P2 light alt'], ['Numpad2', 'P2 heavy'], ['Numpad3', 'P2 special']]) { await sleep(900); await reset(-.6, .6); await rec(); await tap(k, 70); await sleep(500); const s = await seen(); ok('attack ' + name + ' (' + k + ')', s.some(x => x.startsWith('atk')), s.join()); }
// grab: chord + the Grab key
await sleep(1500); await reset(-.6, .6); await rec(); await p.keyboard.down('KeyJ'); await p.keyboard.down('KeyK'); await sleep(70); await p.keyboard.up('KeyJ'); await p.keyboard.up('KeyK'); await sleep(900); let s = await seen(); ok('grab chord J+K', s.some(x => /grab/i.test(x) || x.startsWith('cine')), s.join());
await sleep(2500); await reset(-.6, .6); await rec(); await tap('KeyU', 70); await sleep(900); s = await seen(); ok('grab key U', s.some(x => /grab/i.test(x) || x.startsWith('cine')), s.join());
// super
await sleep(2500); await reset(-.6, .6); await rec(); await tap('KeyO', 70); await sleep(1500); s = await seen(); ok('super O', s.some(x => x.startsWith('cine') || /super|bonus/i.test(x)), s.join());
// block: holding the block key walks "away" (back) and the dummy blow is blocked by the sim
await sleep(2500); await reset(-.6, .6); await rec(); await p.keyboard.down('KeyI'); await sleep(300); s = await seen(); await p.keyboard.up('KeyI'); ok('block I holds away', s.some(x => x.startsWith('back') || x.startsWith('guard')), s.join());
// gamepad: X light, dpad right, Start pauses
const pad = (btns, axes = [0, 0]) => p.evaluate(([bt, ax]) => { const buttons = Array.from({ length: 17 }, (_, i) => ({ pressed: bt.includes(i), value: bt.includes(i) ? 1 : 0 })); window.__pad = { connected: true, id: 'mock', index: 0, buttons, axes: ax, mapping: 'standard' }; }, [btns, axes]);
await sleep(2000); await reset(-1.5, 3); let a = await S(); await pad([15]); await sleep(500); await pad([]); ok('pad dpad right', (await S()).x - a.x > .2);
await reset(-.6, .6); await rec(); await pad([2]); await sleep(120); await pad([]); await sleep(500); s = await seen(); ok('pad X light', s.some(x => x.startsWith('atk')), s.join());
await sleep(1000); await pad([9]); await sleep(300); await pad([]); ok('pad Start pauses', await p.evaluate(() => window.__perf.engine.stage.view.getState().paused)); await click(btn('Resume'), 'resume'); await sleep(500);
// focus loss: hold D, blur, nothing keeps running and nothing stays stuck
await reset(-1.5, 3); await p.keyboard.down('KeyD'); await sleep(200); await p.evaluate(() => window.dispatchEvent(new Event('blur'))); await sleep(300);
const paused = await p.evaluate(() => window.__perf.engine.stage.view.getState().paused); ok('blur pauses', paused);
await p.keyboard.up('KeyD'); if (paused) { await click(btn('Resume'), 'resume2'); await sleep(500); } a = await S(); await sleep(500); ok('no stuck key after blur', Math.abs((await S()).x - a.x) < .02, `${a.x}->${(await S()).x}`);
// remap through the Settings UI: Light J -> H, then H attacks and J no longer does
await p.keyboard.press('Escape'); await sleep(800); await click(btn(/^(Graphics, audio|Settings)/), 'settings'); await sleep(1500); await click(btn(/^Graphics, audio, controls/i), 'full settings'); await sleep(800); await click(p.getByRole('tab', { name: /controls|keys/i }), 'controls tab');
await click(p.getByRole('button', { name: /^Light attack: J\. Press to rebind/ }), 'rebind light'); await sleep(300); await p.keyboard.press('KeyH'); await sleep(300);
ok('settings shows Light = H', await p.getByRole('button', { name: /^Light attack: H\./ }).count() > 0);
await p.keyboard.press('Escape'); await sleep(600); await p.keyboard.press('Escape'); await sleep(600); if (await p.getByRole('button', { name: 'Resume' }).count()) await click(btn('Resume'), 'resume3'); await sleep(600);
await sleep(1000); await reset(-.6, .6); await rec(); await tap('KeyH', 70); await sleep(500); s = await seen(); ok('remapped H attacks', s.some(x => x.startsWith('atk')), s.join());
await sleep(1500); await reset(-.6, .6); await rec(); await tap('KeyJ', 70); await sleep(500); s = await seen(); ok('old J does nothing', !s.some(x => x.startsWith('atk')), s.join());
await p.evaluate(() => localStorage.removeItem('revolusyon-bindings'));
await b.close(); log('errors', JSON.stringify(errors)); log('failed', JSON.stringify(failed)); log('SUMMARY', res.filter(r => r[1]).length + '/' + res.length);
