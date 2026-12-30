import { chromium, CHROME, ARGS } from '../perf/pw.mjs';
const b = await chromium.launch({ executablePath: CHROME, headless: false, args: [...ARGS, '--use-angle=d3d11'] }), c = await b.newContext({ viewport: { width: 1280, height: 720 } }), p = await c.newPage();
const cdp = await c.newCDPSession(p); await cdp.send('Network.enable'); const urls = {}, sz = {};
cdp.on('Network.requestWillBeSent', e => urls[e.requestId] = e.request.url); cdp.on('Network.loadingFinished', e => sz[e.requestId] = e.encodedDataLength);
const sum = () => Object.entries(sz).reduce((a, [id, n]) => { const u = urls[id] ?? ''; const k = /fighters-select/.test(u) ? 'select' : /models\/fighters\//.test(u) ? 'full' : /scenes|arenas/.test(u) ? 'scenes' : /audio|\.(mp3|ogg|wav)/.test(u) ? 'audio' : 'other'; a[k] = (a[k] ?? 0) + n; a.total += n; return a; }, { total: 0 });
await p.goto('http://localhost:3504/?perf=1'); await p.waitForSelector('button[aria-label="Huss it out"]', { timeout: 120000 }); await p.waitForFunction(() => window.__perf.engine.loading === false, null, { timeout: 180000 }); await p.waitForTimeout(2000);
const mb = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, +(v / 1e6).toFixed(1)])); console.log('menu', JSON.stringify(mb(sum())));
const m0 = sum(); await p.locator('button[aria-label="Huss it out"]').focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(6000);
for (const r of [/^Versus bot/, /^Bot: normal/, /^hintayan/i]) { await p.getByRole('button', { name: r }).first().click({ force: true }).catch(() => {}); await p.waitForTimeout(r.source.includes('hint') ? 9000 : 3000); }
const m1 = sum(); console.log('select screen delta MB', JSON.stringify(mb(Object.fromEntries(Object.keys(m1).map(k => [k, m1[k] - (m0[k] ?? 0)])))), 'full models fetched:', Object.values(urls).filter(u => /models\/fighters\//.test(u)).map(u => u.split('/').pop()).join(','));
await b.close();
