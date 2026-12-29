// node tools/perf/summarize.mjs docs/perf/before.json docs/perf/after.json ...  prints one compact table per file
import { readFileSync } from 'node:fs';
for (const f of process.argv.slice(2)) {
  const d = JSON.parse(readFileSync(f, 'utf8'));
  console.log(`\n${f}  gpu=${d.gpu}  engineMs=${d.engineMs} menuReadyMs=${d.menuReadyMs} bgLoadMs=${d.backgroundLoadMs} net=${d.net?.totalMB}MB glb=${d.net?.glbMB}MB errors=${d.errors?.length ?? '?'}`);
  for (const [n, s] of Object.entries(d.screens)) console.log(`  ${n.padEnd(20)} fps ${s.avgFps}  1%low ${s.low1pctFps}  p95 ${s.p95Ms}ms  worst ${s.worstMs}ms  >100ms:${s.over100}  heap ${s.heapMB}MB  calls ${s.calls}  tris ${s.tris}  tex ${s.tex}`);
}
