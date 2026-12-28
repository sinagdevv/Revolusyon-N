import * as THREE from 'three';
import { paint } from './paint';

/** Layer for things that glow. The wet ground reflects only this layer, which keeps the second render cheap. */
export const GLOW = 1;

/** Painted ground with puddles that mirror every glowing thing in the scene. */
export class WetGround {
  readonly mesh: THREE.Mesh; private rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }); private cam = new THREE.PerspectiveCamera(); private mirror = new THREE.Matrix4().makeScale(1, -1, 1);
  private u = { uRef: { value: this.rt.texture }, uRes: { value: new THREE.Vector2() }, uWet: { value: 1 } }; private size = new THREE.Vector2(); private bg = new THREE.Color(0, 0, 0); on = true;
  constructor(geo: THREE.BufferGeometry, map: THREE.Texture | null, wet = 1, o: THREE.MeshStandardMaterialParameters = {}) {
    this.u.uWet.value = wet; const m = paint({ map, roughness: .85, ...o }), base = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => {
      base.call(m, s, r); Object.assign(s.uniforms, this.u);
      s.fragmentShader = s.fragmentShader.replace('uniform sampler2D uB;', 'uniform sampler2D uB,uRef;uniform vec2 uRes;uniform float uWet;')
        .replace('#include <opaque_fragment>', `
float pud=smoothstep(.42,.6,texture2D(uB,vWp.xz*.035+.17).r);
vec2 ruv=gl_FragCoord.xy/uRes,rj=(texture2D(uB,vWp.xz*.21).rg-.5)*.03;
vec3 rf=vec3(0.);for(int i=0;i<6;i++){float k=float(i)/5.-.5;rf+=min(texture2D(uRef,ruv+rj+vec2(rj.y*k*.6,k*.075)).rgb,vec3(4.));}
float fr=pow(1.-clamp(normalize(cameraPosition-vWp).y,0.,1.),1.5);
outgoingLight*=mix(1.,.72,pud*uWet);outgoingLight+=rf/6.*uWet*(.16+.84*pud)*(.25+.75*fr);
#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'wet'; this.mesh = new THREE.Mesh(geo, m); this.mesh.receiveShadow = true;
  }
  /** call once a frame, before the main render */
  reflect(gl: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera) {
    gl.getDrawingBufferSize(this.size); this.u.uRes.value.copy(this.size); const w = Math.max(2, this.size.x >> 2), h = Math.max(2, this.size.y >> 2); if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
    cam.updateMatrixWorld(); const c = this.cam; c.matrixAutoUpdate = c.matrixWorldAutoUpdate = false; c.matrixWorld.copy(this.mirror).multiply(cam.matrixWorld); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.projectionMatrix.copy(cam.projectionMatrix); c.projectionMatrixInverse.copy(cam.projectionMatrixInverse); c.layers.set(GLOW);
    const bg = scene.background, sh = gl.shadowMap.needsUpdate; scene.background = this.bg; gl.shadowMap.needsUpdate = false; gl.setRenderTarget(this.rt); gl.clear(); if (this.on) gl.render(scene, c); gl.setRenderTarget(null); scene.background = bg; gl.shadowMap.needsUpdate = sh;
  }
  dispose() { this.rt.dispose(); this.mesh.geometry.dispose(); const m = this.mesh.material as THREE.MeshStandardMaterial; m.map?.dispose(); m.dispose(); }
}
