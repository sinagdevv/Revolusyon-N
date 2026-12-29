// Shared by the stage scripts. playwright-core is not a project dependency: point PW at its folder (or `npm i playwright-core` somewhere and set PW).
import { createRequire } from 'node:module';
const PW = process.env.PW || 'C:/Users/JOHNRA~1/AppData/Local/Temp/claude/C--Users-John-Ray-Desktop-Revolusyon-N/b9c380a6-d85e-4e10-8b50-74b6549e4b4c/scratchpad';
const { chromium } = createRequire(PW + '/').call ? createRequire(PW + '/package.json')('playwright-core') : null;
export const URL = process.env.URL || 'http://localhost:3000';
export async function open(w = 1600, h = 900, extra = {}) {
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: false, args: ['--use-angle=d3d11', '--force_high_performance_gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
  const ctx = await b.newContext({ viewport: { width: w, height: h }, ...extra }), p = await ctx.newPage(), logs = [];
  p.on('console', m => { if (['error', 'warning'].includes(m.type())) logs.push(m.type() + ': ' + m.text().slice(0, 200)); }); p.on('pageerror', e => logs.push('PAGEERR ' + e.message.slice(0, 200)));
  return { b, ctx, p, logs };
}
export const gpu = p => p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'), x = g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'unknown'; });
/** main menu -> mode -> two fighters -> the stage screen */
export async function toStages(p, { a = 'Suga-Roll', c = 'Marites' } = {}) {
  await p.goto(URL); await p.waitForSelector('button.sign', { state: 'attached', timeout: 60000 }); await p.waitForTimeout(8000);
  await p.click('button[aria-label="Huss it out"]', { force: true });
  await p.waitForSelector('button.sign[aria-label^="Versus bot"]', { timeout: 60000 }); await p.waitForTimeout(2500);
  await p.click('button.sign[aria-label^="Versus bot"]'); await p.waitForTimeout(1200); await p.click('button.sign[aria-label="Bot: normal"]');
  await p.waitForSelector('nav.ring', { state: 'attached', timeout: 60000 }); await p.waitForTimeout(3500);
  await p.$eval(`nav.ring button[aria-label^="${a}"]`, e => e.click()); await p.waitForTimeout(1500); await p.click('.card .pick'); await p.waitForTimeout(3500);
  await p.$eval(`nav.ring button[aria-label^="${c}"]`, e => e.click()); await p.waitForTimeout(1200); await p.click('.card .pick');
  await p.waitForSelector('.stagesel', { timeout: 60000 }); await p.waitForTimeout(2500);
}
