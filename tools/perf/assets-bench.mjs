// Round 2 asset bench against `pnpm build && pnpm start -p 3100`. PW_DIR=<dir with playwright-core> node tools/perf/assets-bench.mjs out.json [url]
// For each fighter tier (original / 1k / select): fetch all 8 GLBs in parallel in a real Chrome, cold (cache disabled) and warm (HTTP cache),
// recording wire bytes and wall time; also checks Cache-Control headers and, for a full app load, any URL fetched more than once.
import { writeFileSync } from 'node:fs';
import { chromium, CHROME, ARGS } from './pw.mjs';
const out = process.argv[2] ?? 'assets.json', base = process.argv[3] ?? 'http://localhost:3100';
const IDS = ['marites', 'hoardencia', 'suga-roll', 'lola-volta', 'boy-bakal', 'promptita', 'mayor-bulsa', 'tomas-tagay'];
const b = await chromium.launch({ executablePath: CHROME, headless: true, args: ARGS });
const R = { when: new Date().toISOString(), tiers: {}, headers: {}, dupes: null };
for (const dir of ['fighters', 'fighters-1k', 'fighters-select']) {
  const ctx = await b.newContext(), p = await ctx.newPage(); await p.goto(base + '/lab');
  const run = (mode) => p.evaluate(async ({ dir, IDS, mode }) => {
    performance.clearResourceTimings(); const t0 = performance.now(); let n = 0;
    await Promise.all(IDS.map(async id => { const res = await fetch(`/models/${dir}/${id}.glb`, { cache: mode === 'cold' ? 'reload' : 'default' }); n += (await res.arrayBuffer()).byteLength; }));
    const e = performance.getEntriesByType('resource').filter(x => x.name.includes(`/models/${dir}/`));
    return { ms: Math.round(performance.now() - t0), wireMB: +(e.reduce((s, x) => s + x.transferSize, 0) / 1048576).toFixed(2), requests: e.length };
  }, { dir, IDS, mode });
  const cold = await run('cold'), warm = await run('warm'); R.tiers[dir] = { cold, warm }; console.log(dir, JSON.stringify(R.tiers[dir])); await ctx.close();
}
for (const u of ['/models/fighters/marites.glb', '/models/fighters-select/marites.glb', '/audio/sfx/amb.barangay.ogg']) { const r = await fetch(base + u, { method: 'HEAD' }); R.headers[u] = { status: r.status, cache: r.headers.get('cache-control'), etag: r.headers.get('etag') }; }
// duplicate downloads during a normal app load
{ const ctx = await b.newContext(), p = await ctx.newPage(), seen = {}; p.on('requestfinished', rq => { const u = rq.url().split('?')[0]; if (/\.(glb|webp|png|jpg|mp3|ogg|wav|m4a|mp4|webm)$/.test(u)) seen[u] = (seen[u] ?? 0) + 1; });
  await p.goto(base + '/?perf=1'); await p.waitForTimeout(25000); R.dupes = { assets: Object.keys(seen).length, fetchedMoreThanOnce: Object.entries(seen).filter(([, n]) => n > 1) }; await ctx.close(); }
writeFileSync(out, JSON.stringify(R, null, 1)); await b.close(); console.log(JSON.stringify(R.headers), JSON.stringify(R.dupes));



