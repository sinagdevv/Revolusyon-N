// Full-health matches played to KO WITHOUT touching health, plus the rest of the stabilization QA.
//   BASE=http://localhost:3504/ PW_DIR=<playwright dir> node tools/qa/full.mjs <task> [args]
// tasks:
//   match <hintayan|suntukan> <bot|pvp> [tileA] [tileB]  full health -> KO -> result -> Rematch -> KO -> Change fighter -> menu (aggressive play both sides in pvp)
//   practice <hintayan|suntukan>                          enter Training, hit the dummy, leave
//   victory <hintayan|suntukan> [tiles=0-7]               per fighter: win (foe set to 1 HP, controlled outcome), frames at +0.5s / +1.5s / +3.5s; also skill previews on the select card
//   preset <Low|Medium>                                   Options > Graphics, audio, controls > preset, then a few frames of a fight
//   cycles [n=10]                                         enter fight / leave n times, prints heap + renderer.info per cycle
// Screenshots go to $QA_OUT (default %TEMP%/qa/). Logs: PASS/FAIL lines, console + page errors, failed/4xx requests.
import { mkdirSync } from 'node:fs';
import { chromium, CHROME, ARGS } from '../perf/pw.mjs';
const [task = 'match', game = 'suntukan', a1 = 'bot', a2, a3] = process.argv.slice(2);
const out = (process.env.QA_OUT ?? process.env.TEMP + '/qa') + '/'; mkdirSync(out, { recursive: true });
const base = process.env.BASE ?? 'http://localhost:3504/', log = (...a) => process.stderr.write(a.join(' ') + '\n');
const b = await chromium.launch({ executablePath: CHROME, headless: false, args: [...ARGS, '--use-angle=d3d11'] });
const p = await (await b.newContext({ viewport: { width: +(process.env.W ?? 1280), height: +(process.env.H ?? 720) } })).newPage(); p.setDefaultTimeout(15000);
const errors = [], failed = []; p.on('crash', () => log('PAGE CRASH'));
p.on('console', m => m.type() === 'error' && errors.push(m.text().slice(0, 160))); p.on('pageerror', e => errors.push('PAGE ' + String(e).slice(0, 160)));
p.on('requestfailed', r => failed.push('FAIL ' + r.url())); p.on('response', r => r.status() >= 400 && failed.push(r.status() + ' ' + r.url()));
const sleep = ms => p.waitForTimeout(ms), btn = (n, o) => p.getByRole('button', { name: n, ...o });
const shot = n => p.screenshot({ path: `${out}${n}.png` }).then(() => log('shot', n)).catch(() => log('shot fail', n));
const click = async (loc, what, tries = 30) => { for (let i = 0; i < tries; i++) { try { await loc.first().click({ timeout: 1500, force: i > 3 }); return true; } catch { await sleep(500); } } log('NOCLICK', what); return false; };
const ok = (n, c, d = '') => log(c ? 'PASS' : 'FAIL', n, d);
const ev = (f, a) => p.evaluate(f, a), phase = () => ev(() => window.__perf.engine.stage?.view.getState().phase ?? null);
const boot = async () => {
  await p.goto(base + '?perf=1'); await p.waitForFunction(() => window.__perf?.engine?.stage, null, { timeout: 120000 }); await p.waitForSelector('button[aria-label="Huss it out"]', { timeout: 120000 });
  await btn(/^Skip/).first().click({ force: true, timeout: 2000 }).catch(() => {}); await sleep(2500); await p.waitForFunction(() => window.__perf.engine.loading === false, null, { timeout: 180000, polling: 500 }); await sleep(1500);
};
const huss = async () => { await p.locator('button[aria-label="Huss it out"]').focus(); await p.keyboard.press('Enter'); await sleep(7000); };   // mouse click on this sign fails in Playwright, see report
// mode: 'bot' | 'pvp' | 'training'
const toFight = async (g, mode, A = 0, B = 1) => {
  await huss(); await click(btn(mode === 'pvp' ? /^Player versus player/ : mode === 'training' ? /^Training/ : /^Versus bot/), 'mode'); await sleep(2000); if (mode === 'bot') await click(btn(/^Bot: normal/), 'normal'); if (mode === 'training') await click(btn(/^Training: free practice/), 'free'); await sleep(5000);
  await click(btn(new RegExp('^' + g, 'i')), g); await sleep(7000);
  await click(p.locator('.rtile').nth(+A), 'tileA'); await sleep(1500); await click(btn(/^(Select|Fight against)/), 'p1'); await sleep(3000);
  if (mode !== 'training') { await click(p.locator('.rtile').nth(+B), 'tileB'); await sleep(1500); await click(btn(/^(Select|Fight against)/), 'p2'); await sleep(5000); }
  await click(btn(/^Confirm/), 'arena'); await sleep(2500); await p.keyboard.press('Enter'); await p.waitForSelector('.fight', { timeout: 120000 }); await sleep(3000);
  if (g === 'suntukan') { await p.keyboard.press('Enter'); await sleep(1500); } else await btn(/^Skip/).first().click({ timeout: 3000 }).catch(() => {});
};
// ---- aggressive play, health untouched ----
// Hintayan: every plan turn choose the first legal attack (quick/mid/heavy/late/grab, supers when affordable), else close in; the same for both seats in pvp
const ATK = ['bonus', 'quick', 'mid', 'heavy', 'late', 'grab', 'dash', 'hustle', 'step'];
const hintayanTurn = async () => { const seat = await ev(() => window.__perf.engine.stage.v.seat); for (const id of ATK) if (await ev(([s, id]) => window.__perf.engine.stage.choose(s, id), [seat, id])) break; await ev(() => window.__perf.engine.stage.lock()); };
// Suntukan: read the sim, walk toward the foe, mash light/heavy, grab up close, occasionally special/super; `side` 0 = WASD half, 1 = arrow half (couch P2)
const KEYS = [{ l: 'KeyA', r: 'KeyD', light: 'KeyJ', heavy: 'KeyK', sp: 'KeyL', sup: 'KeyO', grab: 'KeyU' }, { l: 'ArrowLeft', r: 'ArrowRight', light: 'Numpad1', heavy: 'Numpad2', sp: 'Numpad3', sup: 'Numpad6', grab: 'Numpad4' }];
let held = [null, null];
const suntukanTick = async (side, n) => {
  const s = await ev(i => { const S = window.__perf.engine.stage.S, f = S.f[i], o = S.f[1 - i]; return { gap: Math.abs(o.x - f.x), dir: o.x > f.x ? 1 : -1, meter: f.meter, st: f.st, over: S.over }; }, side); if (s.over) return;
  const K = KEYS[side], want = s.gap > 1.1 ? (s.dir > 0 ? K.r : K.l) : null;
  if (held[side] && held[side] !== want) { await p.keyboard.up(held[side]); held[side] = null; } if (want && !held[side]) { await p.keyboard.down(want); held[side] = want; }
  if (s.gap <= 1.4) { const k = s.meter >= 300 && n % 7 === 0 ? K.sup : n % 11 === 0 ? K.grab : n % 5 === 0 ? K.sp : n % 2 ? K.light : K.heavy; await p.keyboard.down(k); await sleep(40); await p.keyboard.up(k); }
};
const played = async (g, mode, tag, max = 2500) => {
  for (let t = 0; t < max; t++) {
    const ph = await phase(); if (ph === 'over') break;
    if (g === 'hintayan') { if (ph === 'plan') await hintayanTurn(); else if (ph === 'cover') await p.keyboard.press('Enter'); await sleep(ph === 'plan' ? 1500 : 1000); }
    else { if (ph === 'call') await p.keyboard.press('Enter'); await suntukanTick(0, t); if (mode === 'pvp') await suntukanTick(1, t + 3); await sleep(70); }
    if (t === 20) await shot(tag + '-midfight'); if (t % 10 === 0) log('tick', t, ph, JSON.stringify(await ev(() => { const e = window.__perf.engine, i = (e.renderer ?? e.r)?.info; return { heapMB: +(performance.memory.usedJSHeapSize / 1e6).toFixed(0), tex: i?.memory.textures, geos: i?.memory.geometries, calls: i?.render.calls }; }).catch(() => 'dead')));
  }
  for (const s of [0, 1]) if (held[s]) { await p.keyboard.up(held[s]); held[s] = null; }
  const ph = await phase(); ok(tag + ' reached the result by play (no health edits)', ph === 'over', 'phase ' + ph); await sleep(3500); await shot(tag + '-result');
};
const done = async () => { log('errors', JSON.stringify(errors)); log('failed', JSON.stringify(failed)); await b.close(); };

await boot();
if (task === 'match') {
  await toFight(game, a1, a2 ?? 0, a3 ?? 1); const t = `${game}-${a1}`; await shot(t + '-start');
  await played(game, a1, t + '-ko1'); await click(btn(/^Rematch/), 'rematch'); await sleep(6000); if (game === 'hintayan') await btn(/^Skip/).first().click({ timeout: 2000 }).catch(() => {}); await sleep(3000);
  await played(game, a1, t + '-ko2'); await click(btn(/^Change fighter/), 'change fighter'); await sleep(5000); ok('change fighter shows select', await p.locator('.rtile').count() > 0);
  for (let i = 0; i < 4 && !(await p.locator('button[aria-label="Huss it out"]').count()); i++) { await p.keyboard.press('Escape'); await sleep(1500); } ok('back at main menu', await p.locator('button[aria-label="Huss it out"]').count() > 0);
} else if (task === 'practice') {
  if (game === 'hintayan') { await huss(); await click(btn(/^Training/), 'training'); await sleep(2500); await click(btn(/^Training: free practice/), 'free'); await p.waitForSelector('.fight', { timeout: 120000 }); await sleep(6000); await btn(/^Skip tutorial/i).first().click({ timeout: 2000 }).catch(() => {}); await sleep(2000); await shot('hintayan-practice'); }
  else { await toFight('suntukan', 'bot', 0, 1); await p.keyboard.press('Escape'); await sleep(900); await click(btn(/^Practice$/), 'practice'); await sleep(1500); await shot('suntukan-practice'); for (let t = 0; t < 60; t++) { await suntukanTick(0, t); await sleep(100); } await shot('suntukan-practice-after'); const hp = await ev(() => window.__perf.engine.stage.S.f[1].hp); ok('dummy healthy and round not over', hp > 0 && (await phase()) === 'fight', 'hp ' + hp); }
  ok('practice never ends', (await phase()) !== 'over'); await p.keyboard.press('Escape'); await sleep(800); await click(btn(/Back to main menu|^Leave/i), 'leave'); await btn(/confirm|yes|leave/i).first().click({ timeout: 1500 }).catch(() => {}); await sleep(2500);
} else if (task === 'victory') {
  const tiles = (a1 === 'bot' || !a1 ? '0-7' : a1).split('-').map(Number), lo = tiles[0], hi = tiles[1] ?? lo;
  for (let i = lo; i <= hi; i++) {
    // skill previews: open the card for tile i, then each category tab
    await huss(); await click(btn(/^Versus bot/), 'mode'); await sleep(2000); await click(btn(/^Bot: normal/), 'normal'); await sleep(5000); await click(btn(new RegExp('^' + game, 'i')), game); await sleep(7000);
    await click(p.locator('.rtile').nth(i), 'tile' + i); await sleep(1500); for (const tab of ['Attack', 'Special', 'Super', 'Defense', 'Movement']) { await p.getByRole('tab', { name: tab }).first().click({ timeout: 1500 }).catch(() => p.getByText(new RegExp('^' + tab + '$', 'i')).first().click({ timeout: 1500 }).catch(() => {})); await sleep(500); await shot(`preview-${game}-${i}-${tab}`); }
    await click(btn(/^(Select|Fight against)/), 'p1'); await sleep(3000); await click(p.locator('.rtile').nth((i + 1) % 8), 'foe'); await sleep(1500); await click(btn(/^(Select|Fight against)/), 'p2'); await sleep(5000);
    await click(btn(/^Confirm/), 'arena'); await sleep(2500); await p.keyboard.press('Enter'); await p.waitForSelector('.fight', { timeout: 120000 }); await sleep(3000); if (game === 'suntukan') { await p.keyboard.press('Enter'); await sleep(1500); } else await btn(/^Skip/).first().click({ timeout: 3000 }).catch(() => {});
    // controlled outcome: the foe is one hit from KO, then the winning blow is played for real
    for (let t = 0; t < 40 && (await phase()) !== 'over'; t++) { await ev(g => { const s = window.__perf.engine.stage; if (g === 'hintayan') { s.v.S.f[1].hp = 1; s.view.setState({ hp: [s.v.hp[0], 1] }); } else s.S.f[1].hp = 1; }, game); if (game === 'hintayan') { if ((await phase()) === 'plan') await hintayanTurn(); await sleep(2500); } else { await suntukanTick(0, t); await sleep(120); } }
    ok(`victory ${game} fighter ${i}`, (await phase()) === 'over'); for (const [ms, n] of [[500, 'start'], [1000, 'peak'], [2000, 'end']]) { await sleep(ms); await shot(`victory-${game}-${i}-${n}`); }
    await click(btn(/^Main menu/), 'menu'); await sleep(3000);
  }
} else if (task === 'preset') {
  const want = game; await click(btn('Options'), 'options'); await sleep(1800); await click(btn(/^Graphics, audio/), 'settings'); await sleep(900); await click(p.getByRole('tab', { name: /Graphics/ }), 'tab');
  await click(p.getByRole('radio', { name: new RegExp('^' + want, 'i') }).or(btn(new RegExp('^' + want, 'i'))), 'preset ' + want); await sleep(1500); await shot('preset-' + want); await p.keyboard.press('Escape'); await sleep(800); await p.keyboard.press('Escape'); await sleep(1500);
  await toFight('hintayan', 'bot', 0, 1); await sleep(5000); await shot('preset-' + want + '-fight'); ok('no errors on ' + want, errors.length === 0, JSON.stringify(errors));
} else if (task === 'cycles') {
  const n = +(game === 'suntukan' || game === 'hintayan' ? a1 : game) || 10; for (let c = 0; c < n; c++) {
    await toFight('hintayan', 'bot', 0, 1); await sleep(3000);
    log('cycle', c, JSON.stringify(await ev(() => { const e = window.__perf.engine, i = e.renderer?.info ?? e.r?.info; return { heapMB: +(performance.memory.usedJSHeapSize / 1e6).toFixed(1), tex: i?.memory.textures, geos: i?.memory.geometries, progs: i?.programs?.length }; })));
    await p.keyboard.press('Escape'); await sleep(800); await click(btn(/Back to main menu|Leave/i), 'leave'); await btn(/confirm|yes|leave/i).first().click({ timeout: 1500 }).catch(() => {}); await sleep(4000);
  }
}
await done();
