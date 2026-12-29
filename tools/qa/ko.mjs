// Real match to KO: BASE=... PW_DIR=... node tools/qa/ko.mjs <hintayan|suntukan> <bot|pvp> <tileA> <tileB> [shotdir]
// The foe is set to 1 HP through the ?perf hook, then the match is played with real input/choices until the sim itself ends it.
import { chromium, CHROME, ARGS } from '../perf/pw.mjs';
const [game = 'suntukan', mode = 'bot', A = '0', B = '1', dir = process.env.TEMP + '/ko/'] = process.argv.slice(2);
import { mkdirSync } from 'node:fs'; mkdirSync(dir, { recursive: true });
const base = process.env.BASE ?? 'http://localhost:3504/', log = (...a) => process.stderr.write(a.join(' ') + '\n');
const b = await chromium.launch({ executablePath: CHROME, headless: false, args: [...ARGS, '--use-angle=d3d11'] });
const p = await (await b.newContext({ viewport: { width: +(process.env.W ?? 1280), height: +(process.env.H ?? 720) } })).newPage(); p.setDefaultTimeout(15000);
const errors = [], failed = [], glb = new Set(); let afterPick = false;
p.on('console', m => m.type() === 'error' && errors.push(m.text().slice(0, 160))); p.on('pageerror', e => errors.push('PAGE ' + String(e).slice(0, 160)));
p.on('requestfailed', r => failed.push('FAIL ' + r.url())); p.on('response', r => { if (r.status() >= 400) failed.push(r.status() + ' ' + r.url()); if (/\.glb/.test(r.url())) glb.add((afterPick ? 'AFTER ' : 'SELECT ') + r.url().replace(/.*\/models\//, '')); });
const sleep = ms => p.waitForTimeout(ms), btn = (n, o) => p.getByRole('button', { name: n, ...o });
const shot = n => p.screenshot({ path: `${dir}${game}-${mode}-${n}.png` }).then(() => log('shot', n));
const click = async (loc, what, tries = 30) => { for (let i = 0; i < tries; i++) { try { await loc.first().click({ timeout: 1500 }); return true; } catch { await sleep(500); } } log('NOCLICK', what); return false; };
const st = () => p.evaluate(() => { const s = window.__perf.engine.stage; return s ? s.view.getState().phase : null; });
const toFight = async () => {
  await p.locator('button[aria-label="Huss it out"]').click({ timeout: 5000 }).catch(async () => { log('mouse HUSS failed, keyboard'); await p.locator('button[aria-label="Huss it out"]').focus(); await p.keyboard.press('Enter'); }); await sleep(7000);
  await click(btn(mode === 'pvp' ? /^Player versus player/ : /^Versus bot/), 'mode'); await sleep(2000); if (mode === 'bot') { await click(btn(/^Bot: normal/), 'normal'); } await sleep(5000);
  await click(btn(new RegExp('^' + game, 'i')), game); await sleep(7000);
  await click(p.locator('.rtile').nth(+A), 'tileA'); await sleep(1500); await click(btn(/^(Select|Fight against)/), 'p1'); await sleep(3000); afterPick = true;
  await click(p.locator('.rtile').nth(+B), 'tileB'); await sleep(1500); await click(btn(/^(Select|Fight against)/), 'p2'); await sleep(5000);
  await click(btn(/^Confirm/), 'arena'); await sleep(2500); await p.keyboard.press('Enter'); await p.waitForSelector('.fight', { timeout: 120000 }); await sleep(3000);
  if (game === 'suntukan') { await p.keyboard.press('Enter'); await sleep(1500); } else await btn(/^Skip/).first().click({ timeout: 3000 }).catch(() => {});
};
// finish: wait for 'plan' (hintayan) or 'fight' (suntukan), drop the foe to 1 HP, then play for real until the sim ends it
const finish = async tag => {
  for (let t = 0; t < 40; t++) {
    const ph = await st(); if (ph === 'over') break;
    if (game === 'hintayan') {
      await p.evaluate(() => { const s = window.__perf.engine.stage; s.v.S.f[1].hp = 1; s.view.setState({ hp: [s.v.hp[0], 1] }); });
      if (ph === 'plan') { const seat = await p.evaluate(() => window.__perf.engine.stage.v.seat); if (mode === 'pvp') log('seat', seat); for (const id of (mode === 'pvp' && seat === 1 ? ['wait', 'hold', 'guard'] : ['quick', 'mid', 'heavy', 'late', 'grab', 'bonus', 'hustle', 'step'])) { if (await p.evaluate(([s, id]) => window.__perf.engine.stage.choose(s, id), [seat, id])) break; } await p.evaluate(() => window.__perf.engine.stage.lock()); }
      if (ph === 'cover') await p.keyboard.press('Enter');
      await sleep(2500);
    } else {
      await p.evaluate(() => { const S = window.__perf.engine.stage.S; S.f[1].hp = 1; S.f[0].hp = Math.max(S.f[0].hp, 80); S.f[1].x = S.f[0].x + 1.0; S.f[1].face = -1; S.f[0].face = 1; });
      await p.keyboard.down('KeyD'); await sleep(60); await p.keyboard.up('KeyD'); await p.keyboard.down('KeyJ'); await sleep(70); await p.keyboard.up('KeyJ'); await sleep(500);
      if (await p.evaluate(() => window.__perf.engine.stage.view.getState().phase) === 'call') await p.keyboard.press('Enter');
    }
    if (t === 3) await shot(tag + '-fighting');
  }
  log('phase', await st()); await sleep(mode === 'bot' && game === 'hintayan' ? 4000 : 3500);
};
await p.goto(base + '?perf=1'); await p.waitForFunction(() => window.__perf?.engine?.stage, null, { timeout: 120000 });
await p.waitForSelector('button[aria-label="Huss it out"]', { timeout: 120000 }); await btn(/^Skip/).first().click({ force: true, timeout: 2000 }).catch(() => {}); await sleep(2500);
await p.waitForFunction(() => window.__perf.engine.loading === false, null, { timeout: 180000, polling: 500 }); await sleep(1500); await shot('00-menu');
log('toast', await p.getByText(/Graphics could not be restored/i).count());
await toFight(); await shot('01-fight'); log('GLB', [...glb].join(' | '));
await finish('ko1'); await sleep(2500); await shot('02-victory'); await sleep(2500); await shot('03-result'); log('result', await p.getByRole('dialog').count(), 'rematch btn', await btn(/^Rematch/).count());
await click(btn(/^Rematch/), 'rematch'); await sleep(6000); if (game === 'hintayan') await btn(/^Skip/).first().click({ timeout: 2000 }).catch(() => {}); await sleep(3000); log('after rematch phase', await st());
await finish('ko2'); await shot('04-result2');
await click(btn(/^Change fighter/), 'change fighter'); await sleep(5000); await shot('05-select-again'); log('select visible', await p.locator('.rtile').count()); await p.keyboard.press('Escape'); await sleep(1500);
for (let i = 0; i < 4 && !(await p.locator('button[aria-label="Huss it out"]').count()); i++) { await p.keyboard.press('Escape'); await sleep(1500); } await shot('06-menu'); log('back at menu', await p.locator('button[aria-label="Huss it out"]').count());
log('errors', JSON.stringify(errors)); log('failed', JSON.stringify(failed)); await b.close();
