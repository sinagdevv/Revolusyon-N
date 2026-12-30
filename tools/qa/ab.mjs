// Before/after harness, identical conditions, one server at a time on :3504.
//   PW_DIR=<playwright dir> node tools/qa/ab.mjs <label=dir> [<label=dir> ...]  [--runs 3] [--cycles 10]
// Setup for the old build, once:  git worktree add ../ab-old 93a50c7 ; junction node_modules ; (cd ../ab-old && npx next build --webpack)
// Per run and per build it spawns `next start -p 3504` from <dir>, runs tools/qa/net.mjs (select-screen bytes) and tools/perf/fight.mjs
// (first-plan / first-act frame stats, heap + renderer.info per rematch cycle), then stops ONLY the server it started.
// Prints median and worst over the runs. First-plan/act windows stand in for "one fight": fight.mjs has no whole-fight sampler.
import { spawn, spawnSync } from 'node:child_process';
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : +args.splice(i, 2)[1]; }, runs = opt('--runs', 3), cycles = opt('--cycles', 10);
const builds = args.map(a => a.split('=')), here = new URL('.', import.meta.url).pathname.replace(/^\//, ''), perf = here + '../perf/';
const med = a => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; }, sleep = ms => new Promise(r => setTimeout(r, ms));
const J = (s, re) => { const m = s.match(re); return m ? JSON.parse(m[1]) : null; };
const results = {};
for (const [label, dir] of builds) {
  results[label] = [];
  for (let r = 0; r < runs; r++) {
    const srv = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', '3504'], { cwd: dir, stdio: 'ignore' }); await sleep(6000);
    try {
      const net = spawnSync(process.execPath, [here + 'net.mjs'], { encoding: 'utf8', env: process.env, timeout: 300000 }).stdout + '';
      const fo = spawnSync(process.execPath, [perf + 'fight.mjs', process.env.TEMP + `/ab-${label}-${r}.json`, 'http://localhost:3504/', String(cycles), '2'], { encoding: 'utf8', env: process.env, timeout: 1500000 });
      const log = (fo.stderr ?? '') + (fo.stdout ?? ''), cyc = [...log.matchAll(/cycle \d+ (\{.*\})/g)].map(m => JSON.parse(m[1]));
      results[label].push({ net: J(net, /select screen delta MB (\{.*?\})/), plan: J(log, /plan (\{.*\})/), act: J(log, /act (\{.*\})/), heap: cyc.map(c => c.heapMB), tex: cyc.map(c => c.tex), geos: cyc.map(c => c.geos) });
    } finally { srv.kill(); }
    await sleep(3000);
  }
}
for (const [label, rs] of Object.entries(results)) {
  const g = f => rs.map(f).filter(x => x != null);
  console.log(label, JSON.stringify({ runs: rs.length, planWorstMs: { median: med(g(r => r.plan?.worstMs)), worst: Math.max(...g(r => r.plan?.worstMs)) }, actWorstMs: { median: med(g(r => r.act?.worstMs)), worst: Math.max(...g(r => r.act?.worstMs)) }, avgFps: med(g(r => r.plan?.avgFps)), low1pct: med(g(r => r.plan?.low1pctFps)), heapEnd: med(g(r => r.heap.at(-1))), texEnd: med(g(r => r.tex.at(-1))), texGrowthPerCycle: med(g(r => (r.tex.at(-1) - r.tex[0]) / Math.max(1, r.tex.length - 1))) }));
}
console.log('raw', JSON.stringify(results));
