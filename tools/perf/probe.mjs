import { chromium, CHROME, ARGS } from './pw.mjs';
const br = await chromium.launch({ executablePath: CHROME, headless: false, args: [...ARGS, '--use-angle=d3d11', '--enable-gpu'] });
const pg = await br.newPage({ viewport: { width: 1280, height: 720 } });
await pg.goto('http://localhost:3502/', { timeout: 240000 });
const btns = () => pg.evaluate(() => [...document.querySelectorAll('button')].map(b => (b.getAttribute('aria-label') || b.textContent) + ':' + b.style.visibility).join(' | '));
for (let i = 0; i < 40; i++) { await pg.waitForTimeout(1500); if (await pg.evaluate(() => { const b = [...document.querySelectorAll('button')].find(b => /^skip$/i.test((b.textContent ?? '').trim())); if (b) { b.click(); return true; } return false; })) break; }
await pg.waitForTimeout(3000); console.log(await btns());
await pg.evaluate(() => [...document.querySelectorAll('button')].find(b => /Huss/.test(b.getAttribute('aria-label') ?? ''))?.click()); await pg.waitForTimeout(1500); console.log(await btns());
await pg.evaluate(() => document.querySelector('button[aria-label="Training, tutorial and free practice"]')?.click()); await pg.waitForTimeout(2500); console.log(await btns());
await br.close();
