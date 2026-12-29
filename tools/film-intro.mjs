// node tools/film-intro.mjs [preview]
// Shoots the opening film (public/video/intro.mp4) inside the running game: needs `pnpm dev` on :3000, Chrome and ffmpeg.
// `preview` shoots few frames and writes only a contact sheet, .cache/intro-sheet.jpg. CHROME, FFMPEG and GAME (the address) override the defaults.
import { spawn, spawnSync } from 'node:child_process'; import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'; import { tmpdir } from 'node:os'; import path from 'node:path';
const preview = process.argv[2] === 'preview', FPS = preview ? 12 : 60, W = preview ? 960 : 1600, H = W * 9 / 16, PORT = 9477;
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', FF = process.env.FFMPEG ?? 'ffmpeg', URL_ = process.env.GAME ?? 'http://localhost:3000/';
const wait = ms => new Promise(r => setTimeout(r, ms)), dir = mkdtempSync(path.join(tmpdir(), 'film-'));
const ch = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, '--force_high_performance_gpu', '--no-first-run', '--mute-audio', `--window-size=${W},${H}`, 'about:blank'], { stdio: 'ignore' });
let t; for (let i = 0; i < 60 && !t; i++) { await wait(250); try { t = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find(x => x.type === 'page'); } catch { /* not up yet */ } }
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; }); let id = 0; const open = new Map(); ws.onmessage = m => { const d = JSON.parse(m.data); open.get(d.id)?.(d); open.delete(d.id); };
const send = (method, params = {}) => new Promise(r => { open.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const ev = async code => { const r = await send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? 'page error'); return r.result?.result?.value; };

/** runs in the page: sets up `film.frame(seconds)`, which draws one moment of the film and returns it as a JPEG */
function setup() {
  const e = rev.e, cam = e.cam, V = cam.position.constructor, mix = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k), out = k => 1 - (1 - k) ** 3, into = k => k ** 2.4 * (1 + 1.2 * (1 - k));
  e.gl.setAnimationLoop(null); e.auto = 1; e.size(); e.wipe = 1; let now = 100, on = null;
  const look = new V(), put = (x, y, z, lx, ly, lz, fov, roll = 0) => { cam.position.set(x, y, z); look.set(lx, ly, lz); cam.fov = fov; cam.up.set(Math.sin(roll), Math.cos(roll), 0); cam.lookAt(look); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); };
  const stage = s => { if (on !== s) { on = s; e.stage = s; s.enter(false); } };
  // fighter, clip, part of the clip shown, camera distance, side it circles from, height, how far round it starts, light
  const CAST = [
    ['suga-roll', 'CoinScatter', .3, .62, 1.75, -1, 1.5, .75, 13], ['marites', 'FanGust', .25, .62, 1.7, 1, 1.35, .75, 15], ['boy-bakal', 'PipeJab', .22, .6, 1.95, -1, 1.4, .75, 13], ['promptita', 'PhoneFlash', .25, .65, 1.6, 1, 1.4, .75, 13],
    ['mayor-bulsa', 'RubberStamp', .25, .62, 2.1, -1, 1.45, .6, 3], ['lola-volta', 'HornBlast', .2, .6, 2.2, 1, 1.25, .2, 13], ['hoardencia', 'BagSwing', .25, .62, 1.9, -1, 1.35, .75, 15], ['tomas-tagay', 'BottomsUp', .25, .62, 1.9, -1, 1.4, 1.0, 15]];
  const A = 1.7, B = .42, C = A + B * CAST.length, D = 1.7, HOLD = 4, LOOP = C + D; let shot = -1;
  const fighter = (i, k, dt) => {
    const [name, clip, a, b, dist, side, h, from, light] = CAST[i], w = town.who.find(x => x.id === name);
    if (shot !== i) { shot = i; town.enter(false); town.chosen = name; for (const x of town.who) { x.sit.set(x === w ? 0 : 1); x.lit.set(x === w ? 1 : -.2); } w.m.play(clip, { fade: 0 }); }
    const act = w.m.mixer.clipAction(w.m.clips.get(clip)), s = w.seat, face = Math.atan2(-s.x, .35 - s.z) * .6, ang = face + side * mix(from, Math.min(.3, from), out(k)), d = dist * mix(1.3, .92, out(k)), head = Math.min(w.tall - .3, 1.75);
    w.turn.set(Math.atan2(Math.sin(face - w.home), Math.cos(face - w.home)));
    put(s.x + Math.sin(ang) * d, h * .62, s.z + Math.cos(ang) * d, s.x, head * .84, s.z, 46, side * .1);
    town.update(dt, now); act.time = act.getClip().duration * mix(a, b, k); w.m.mixer.update(0); w.rest?.apply(0, now); for (const x of town.who) x.m.root.visible = x === w || x.seat.z < s.z - .8; for (const x of town.who) x.shade.visible = x.m.root.visible;
    put(s.x + Math.sin(ang) * d, h * .62, s.z + Math.cos(ang) * d, s.x, head * .84, s.z, 46, side * .1); town.spot.intensity = light; w.m.light(light < 5 ? 0 : 1); e.post.u.zoom.value = .06 * (1 - k) ** 3; e.post.u.lines.value = 0;
  };
  const fire = (k, dt) => {   // over the ring of fighters and down into the flames
    if (shot !== 99) { shot = 99; town.enter(false); } town.update(dt, now); const p = into(k); for (const x of town.who) { x.m.root.visible = x.shade.visible = true; x.m.light(1); }
    put(mix(1.2, 0, p), mix(2.6, 1.05, p), mix(8.6, 2.75, p), 0, mix(1.0, 1.02, p), .35, mix(52, 40, p), mix(-.07, 0, p)); e.post.u.zoom.value = .05 * p * (k < 1 ? 1 : 0);
  };
  window.film = { length: LOOP + HOLD, loop: LOOP, frame(at, dt, q) {
    now += dt; e.t = now; e.gl.info.reset(); e.gl.shadowMap.autoUpdate = false; e.gl.shadowMap.needsUpdate = true;
    if (at < A) { if (on !== cafe) town.before(); stage(cafe); cafe.update(dt, now); const k = at / A, x = mix(-10, 14.7, k * k * .6 + k * .4); put(x, mix(.32, 1.2, ease(k)), mix(7.6, 6.4, ease(k)), x + 7, mix(1.9, 1.4, k), 6.4 + Math.sin(k * 5) * .4 * (1 - k), mix(62, 74, k), Math.sin(k * 4.4) * .07 * (1 - k)); cafe.arch.show(e, town, cam, dt, now); cafe.ground.reflect(e.gl, cafe.scene, cam); e.post.u.zoom.value = .02 + .05 * k * k; e.post.u.fade.value = Math.max(0, 1 - at / .35); }
    else { if (on !== town) stage(town); if (at < C - 1e-6) { const f = (at - A) / B, i = Math.min(CAST.length - 1, Math.floor(f + 1e-6)); fighter(i, Math.max(0, f - i), dt); } else fire(Math.min(1, (at - C) / D), dt); town.ground.reflect(e.gl, town.scene, cam); }
    e.post.u.wipe.value = 1; e.post.u.tm.value = now % 60; e.post.render(on.scene, cam); return e.canvas.toDataURL('image/jpeg', q).slice(23);
  } }; return [film.length, film.loop];
}
try {
  await send('Page.enable'); await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false }); await send('Page.navigate', { url: URL_ });
  await ev('new Promise((ok,no)=>{let n=0;const i=setInterval(()=>{if(window.arenas&&window.town&&window.cafe){clearInterval(i);setTimeout(ok,800)}else if(++n>600){clearInterval(i);no(Error("the game did not load"))}},100)})');
  const [length, loop] = await ev(`(${setup})()`); mkdirSync('.cache', { recursive: true }); mkdirSync('public/video', { recursive: true });
  const sheet = ['-vf', 'scale=320:-1,tile=8x11', '-frames:v', '1', '.cache/intro-sheet.jpg'], N = Math.round((preview ? loop + .3 : length) * FPS), master = path.join(dir, 'master.mkv');
  const ff = spawn(FF, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', ...(preview ? sheet : ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '12', master])], { stdio: ['pipe', 'inherit', 'inherit'] }), ended = new Promise(r => ff.on('close', r));
  for (let i = 0; i < N; i++) { const b = Buffer.from(await ev(`film.frame(${i / FPS},${1 / FPS},${preview ? .8 : .95})`), 'base64'); if (!ff.stdin.write(b)) await new Promise(r => ff.stdin.once('drain', r)); } ff.stdin.end(); await ended;
  if (!preview) {
    const enc = ['-an', '-c:v', 'libx264', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'], run = a => { const r = spawnSync(FF, ['-y', '-loglevel', 'error', ...a], { stdio: 'inherit' }); if (r.status) throw new Error('ffmpeg failed'); };
    run(['-i', master, '-t', String(loop), ...enc, '-crf', '26', 'public/video/intro.mp4']);
    // the fire goes round without a seam: its last second fades into its first
    run(['-ss', String(loop), '-i', master, '-filter_complex', '[0:v]split[a][b];[a]trim=0:3,setpts=PTS-STARTPTS[h];[b]trim=3:4,setpts=PTS-STARTPTS[t];[h]split[h1][h2];[h1]trim=0:1,setpts=PTS-STARTPTS[s];[h2]trim=1:3,setpts=PTS-STARTPTS[m];[t][s]blend=all_expr=\'A*(1-T)+B*T\'[x];[x][m]concat=n=2,scale=1280:-2', ...enc, '-crf', '28', 'public/video/intro-fire.mp4']);
    run(['-i', 'public/video/intro-fire.mp4', '-frames:v', '1', '-q:v', '4', 'public/video/intro-fire.jpg']);
  }
  console.log({ length, loop, frames: N });
} finally { await Promise.race([send('Browser.close'), wait(1500)]); ch.kill(); await wait(400); try { rmSync(dir, { recursive: true, force: true }); } catch { /* Chrome still letting go of it */ } }
