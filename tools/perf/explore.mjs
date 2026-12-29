// Dev aid: walks the menu and prints the visible buttons at each step, to keep bench.mjs's selectors honest.
import { chromium, CHROME, ARGS } from './pw.mjs';
const b = await chromium.launch({ executablePath: CHROME, headless: false, args: ARGS });
const p = await (await b.newContext({ viewport: { width: 1920, height: 1080 } })).newPage(); p.setDefaultTimeout(8000);
const log = (...a) => process.stderr.write(a.join(' ') + '\n');
const dump = async n => log(n, await p.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => (b.getAttribute('aria-label') || b.textContent).trim().slice(0, 28) + (b.disabled ? '(d)' : '')).join(' | ')));
const tryClick = async (n) => { try { await p.getByRole('button', { name: n }).first().click({ force: true, timeout: 3000 }); log('click', n); return true; } catch { return false; } };
await p.goto('http://localhost:3100/?perf=1'); await p.waitForFunction(() => window.__perf?.engine?.stage); await p.getByRole('button', { name: /^Skip/ }).first().click({ force: true, timeout: 60000 });
await p.waitForSelector('button[aria-label="Huss it out"]'); await p.waitForTimeout(25000);
await tryClick('Huss it out'); await p.waitForTimeout(3000); await tryClick(/^Versus bot/); await p.waitForTimeout(2500); await tryClick(/^Bot: normal/); await p.waitForTimeout(5000); await dump('cafe');
await tryClick(/^Hintayan/); await p.waitForTimeout(6000); await dump('p1'); await p.screenshot({ path: process.env.TEMP + '/p1.png' });
await p.mouse.click(330, 1000); await p.waitForTimeout(2500); await dump('after-tile'); await tryClick(/^Pick|Choose|Fight/i); await p.waitForTimeout(2500); await dump('after-pick'); await p.mouse.click(630, 1000); await p.waitForTimeout(2500); await tryClick(/^Pick|Choose|Fight/i); await p.waitForTimeout(6000); await dump('arena'); await p.screenshot({ path: process.env.TEMP + '/p2.png' });
await b.close();
