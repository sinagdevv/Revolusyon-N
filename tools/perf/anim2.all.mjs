// runs anim2.mjs for the given fighters one after another: node tools/perf/anim2.all.mjs kits.txt marites suga-roll ...
import { spawnSync } from 'node:child_process';
const [file, ...ids] = process.argv.slice(2);
for (const id of ids) spawnSync('node', ['tools/perf/anim2.mjs', id, file], { stdio: 'inherit' });
