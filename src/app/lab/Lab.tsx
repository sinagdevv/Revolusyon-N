'use client';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Engine } from '@/engine/engine';
import { paint } from '@/engine/paint';
import { FighterModel } from '@/battle/show/model';
import { CAST } from '@/battle/rules/cast';
import { Fighter } from '@/battle/show/fighter';
import { POSE } from '@/battle/show/poses';
import { LOOKS } from '@/engine/look';

const IDS = CAST.map(f => f.id);
export default function Lab() {
  const cv = useRef<HTMLCanvasElement>(null), [models, setModels] = useState<FighterModel[]>([]), [err, setErr] = useState(''), [look, setLook] = useState('studio'), [boxes, setBoxes] = useState(false), [stats, setStats] = useState('');
  const apply = useRef<(n: string) => void>(() => {}), showBoxes = useRef<(on: boolean) => void>(() => {});
  useEffect(() => apply.current(look), [look]); useEffect(() => showBoxes.current(boxes), [boxes]);
  useEffect(() => {
    const e = new Engine(cv.current!), scene = new THREE.Scene(); let live = true; const all: FighterModel[] = [];
    scene.background = new THREE.Color('#0f1b2c'); scene.fog = new THREE.FogExp2('#16283c', .03);
    const hemi = new THREE.HemisphereLight('#86a4bd', '#4a3648', 1.1); scene.add(hemi);
    const key = new THREE.DirectionalLight('#ffe6c4', 2.2); key.position.set(3, 6, 5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -8, right: 8, top: 5, bottom: -3 }); key.shadow.normalBias = .03; scene.add(key);
    const rim = new THREE.DirectionalLight('#ff7a4a', 1.6); rim.position.set(-4, 3, -5); scene.add(rim);
    apply.current = n => { const l = LOOKS[n]; if (!l) return; hemi.color.set(l.sky); hemi.groundColor.set(l.ground); hemi.intensity = l.fill; key.color.set(l.key); key.intensity = l.keyI; key.position.set(...l.keyAt); rim.color.set(l.rim); rim.intensity = l.rimI; (scene.background as THREE.Color).set(l.bg); };
    const helpers: THREE.Box3Helper[] = []; showBoxes.current = on => { helpers.splice(0).forEach(h => { scene.remove(h); h.dispose(); }); if (on) for (const m of all) { const h = new THREE.Box3Helper(new THREE.Box3().setFromObject(m.root), '#f2b21c'); helpers.push(h); scene.add(h); } };
    const tick = setInterval(() => { const i = e.gl.info; setStats(`${i.render.triangles} tris · ${i.render.calls} calls · ${i.memory.geometries} geo · ${i.memory.textures} tex`); }, 1000);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), paint({ color: '#3a4a60' })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    e.cam.position.set(0, 1.7, 9.4); e.cam.lookAt(0, 1, 0);
    e.stage = { scene, update: dt => all.forEach(m => m.update(dt)), dispose() { all.forEach(m => m.dispose()); } };
    const who = new URLSearchParams(location.search).get('pose');   // ?pose=marites: one fighter driven by the pose library instead
    if (who) { e.cam.position.set(0, 1.3, 5.4); e.cam.lookAt(0, 1.05, 0); let f: Fighter | null = null; e.stage = { scene, update: dt => f?.update(dt), dispose() { f?.dispose(); } }; Fighter.load(who).then(x => { if (!live) return x.dispose(); f = x; scene.add(x.root); x.snap('idle'); Object.assign(window, { lab: { e, f, scene, POSE, THREE } }); }, x => setErr(String(x))); return () => { live = false; e.dispose(); }; }
    Promise.all(IDS.map(FighterModel.load)).then(ms => {
      if (!live) return ms.forEach(m => m.dispose());
      ms.forEach((m, i) => { m.root.position.x = (i - 3.5) * 1.75; m.root.rotation.y = .35; m.play('Idle', { loop: true, fade: 0 }); scene.add(m.root); all.push(m); });
      setModels(ms); Object.assign(window, { lab: { e, ms, THREE, authored: (on: boolean) => ms.forEach(m => m.authored(on)) } });
    }, x => setErr(String(x)));
    return () => { live = false; clearInterval(tick); e.dispose(); };
  }, []);
  return <main>
    <canvas ref={cv} className="stage" />
    <div style={{ position: 'fixed', inset: 'auto 0 0', display: 'flex', gap: 12, padding: 12, justifyContent: 'center' }}>
      {err && <p role="alert">{err}</p>}
      <label>lighting <select value={look} onChange={x => setLook(x.target.value)}>{Object.keys(LOOKS).map(k => <option key={k}>{k}</option>)}</select></label>
      <label><input type="checkbox" checked={boxes} onChange={x => setBoxes(x.target.checked)} /> bounds</label><span>{stats}</span>
      {models.map(m => <label key={m.id}>{m.id} <select onChange={x => m.play(x.target.value, { loop: true })} defaultValue="Idle">{[...m.clips.keys()].sort().map(c => <option key={c}>{c}</option>)}</select></label>)}
    </div>
  </main>;
}
