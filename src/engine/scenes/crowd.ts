import * as THREE from 'three';
import { paint, rng } from '../paint';
import { People } from './people';

/** Bends a standing body into a walk: hips, knees, ankles, shoulders, elbows. uv.x says which limb a vertex is on. */
const POSE = `attribute vec4 aWalk;
void bend(inout vec3 p,inout vec3 n,float y,float z,float a){float c=cos(a),s=sin(a);vec2 q=vec2(p.y-y,p.z-z);p.y=y+q.x*c+q.y*s;p.z=z-q.x*s+q.y*c;n.yz=vec2(n.y*c+n.z*s,-n.y*s+n.z*c);}
void spin(inout vec3 p,inout vec3 n,float a){float c=cos(a),s=sin(a);p.xz=vec2(p.x*c+p.z*s,-p.x*s+p.z*c);n.xz=vec2(n.x*c+n.z*s,-n.x*s+n.z*c);}
void pose(inout vec3 p,inout vec3 n){
  float limb=floor(uv.x*8.+.5),f=aWalk.x,k=aWalk.y,y=p.y,right=(limb==2.||limb==4.)?1.:0.,g=f+right*3.14159;
  if(limb==1.||limb==2.){
    float swing=max(0.,cos(g+.35)),kn=k*(.12+1.05*swing*sqrt(swing));
    bend(p,n,.09,-.01,(1.-smoothstep(.09,.15,y))*k*(-.45*max(0.,-sin(g-.35))+.25*max(0.,sin(g))));
    bend(p,n,.49,.01,-kn*(1.-smoothstep(.42,.56,y)));
    bend(p,n,.9,0.,k*(.44*sin(g)+.06)*(1.-smoothstep(.82,.95,y)));
  }else if(limb>2.){
    float up=right*clamp(aWalk.w,0.,1.);
    bend(p,n,1.14,-.01,mix(.18+k*(.3-.22*sin(g)),1.72,up)*(1.-smoothstep(1.06,1.2,y)));
    bend(p,n,1.405,-.008,mix(-.36*k*sin(g),.5,up));
  }else{
    if(y<.84&&abs(p.x)>.001)p.z*=1.+k*.75*clamp((.84-y)/.38,0.,1.);
    if(y>1.5)spin(p,n,aWalk.z*smoothstep(1.5,1.56,y));
  }
  float hi=smoothstep(.85,1.4,y)*(limb==1.||limb==2.?0.:1.);spin(p,n,-.11*k*sin(f)*hi);
  if(limb==0.||limb>2.)p.z+=(p.y-.9)*.05*k;
  p.y-=.034*k*(1.-abs(cos(f)));p.x+=(1.-k)*.012*sin(f*.7+aWalk.z)*step(.3,y);
}`;
const REGIONS = `attribute vec3 aSkin,aTop,aLow;
vec3 region(vec3 c){float r=floor(c.r*8.+.5);vec3 h=vec3(.018,.014,.014)+aSkin*.02;return (r<1.5?aTop:r<2.5?aLow:r<3.5?aSkin:r<4.5?h:r<5.5?mix(aLow.brg,vec3(.09,.05,.03),.6):vec3(.03,.028,.03))*(.45+.55*c.g);}`;
const SKIN = ['#c68d64', '#b0764f', '#9a6242', '#d5a37c', '#855236'], TOPS = ['#e9e4d8', '#b8b4aa', '#35506e', '#8e2f2a', '#c98d3a', '#4f6b52', '#23262e', '#a9bccb', '#7c5a70', '#d9c7a0', '#5b6470', '#c46a55', '#2f6f78'], LOWS = ['#26344c', '#1d2027', '#3f4650', '#6d5d48', '#34455f', '#8a7c66', '#4a3a3a'];

/** Draws the pedestrians that `People` moves around. */
export class Crowd {
  readonly group = new THREE.Group(); readonly people: People; private sets: { m: THREE.InstancedMesh; walk: THREE.InstancedBufferAttribute }[] = []; private um: THREE.InstancedMesh; private umN: number; private o = new THREE.Object3D(); private size: [number, number][];
  constructor(folk: THREE.Group, n: number) {
    const R = rng(415), pick = (a: string[]) => new THREE.Color(a[Math.floor(R() * a.length)]); this.people = new People(n); this.size = Array.from({ length: n }, (_, i) => { const h = (i % 4 > 1 ? .945 : 1) * (.95 + R() * .1); return [h, h * (.93 + R() * .16)]; });
    const mesh = (k: string) => { let g: THREE.Mesh | undefined; folk.traverse(o => { if (o.name === k) g = o as THREE.Mesh; }); return g!.geometry; };
    const inject = (s: { vertexShader: string }, colour: boolean) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${POSE}\n${colour ? REGIONS : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n{vec3 nn=vec3(0.,1.,0.);pose(transformed,nn);}`);
      if (colour) s.vertexShader = s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nvColor=vec4(region(color.rgb),1.);').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n{vec3 pp=position;pose(pp,objectNormal);}');
    };
    for (let v = 0; v < 4; v++) {
      const c = Math.ceil((n - v) / 4), g = mesh(`walker_${v}`).clone(), walk = new THREE.InstancedBufferAttribute(new Float32Array(c * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aWalk', walk);
      for (const [name, list] of [['aSkin', SKIN], ['aTop', TOPS], ['aLow', LOWS]] as const) { const a = new Float32Array(c * 3); for (let i = 0; i < c; i++) pick(list).multiplyScalar(.85 + R() * .3).toArray(a, i * 3); g.setAttribute(name, new THREE.InstancedBufferAttribute(a, 3)); }
      const mat = paint({ vertexColors: true, roughness: .85 }, { strength: .3, steps: .5 }), base = mat.onBeforeCompile; mat.onBeforeCompile = (s, r) => { base.call(mat, s, r); inject(s, true); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight+=diffuseColor.rgb*.16+vec3(.42,.3,.24)*pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.)*(.3+.7*saturate(vWn.y+.4));\n#include <opaque_fragment>'); /* a lit edge keeps people readable against the wet road */ }; mat.customProgramCacheKey = () => 'person';
      const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); dm.onBeforeCompile = s => inject(s, false); dm.customProgramCacheKey = () => 'person-shadow';
      const m = new THREE.InstancedMesh(g, mat, c); m.customDepthMaterial = dm; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.group.add(m); this.sets.push({ m, walk });
    }
    this.umN = Math.max(1, Math.round(n * .05)); this.um = new THREE.InstancedMesh(mesh('umbrella'), paint({ vertexColors: true, side: THREE.DoubleSide }, { strength: .4 }), this.umN); this.um.frustumCulled = false; this.um.castShadow = true; for (let i = 0; i < this.umN; i++) this.um.setColorAt(i, pick(['#2a2f3a', '#7a2f35', '#2f4f6f', '#c9b68a', '#4a5a4a', '#8a5a70'])); this.group.add(this.um);
    this.draw();
  }
  /** how many of the people are drawn (the setting `crowd` 0..1 keeps 30%..100%); the rest are culled, not removed, so the sim is unchanged */
  private lim = Infinity;
  update(dt: number, walk: boolean, density = 1) { this.lim = Math.ceil(this.people.n * (.3 + .7 * Math.min(1, Math.max(0, density)))); this.people.update(dt, walk); this.draw(); }
  private draw() {
    const { o } = this;
    this.people.all.forEach((p, i) => {
      const { m, walk } = this.sets[i % 4], k = i >> 2, um = i % 19 === 3 && (i / 19 | 0) < this.umN, on = p.state !== 'off' && i < this.lim, a = walk.array as Float32Array, [h, w] = this.size[i];
      o.position.set(p.x, p.y, p.z); o.rotation.y = p.ry; o.scale.set(w, h, w); if (!on) o.scale.setScalar(0); o.updateMatrix(); m.setMatrixAt(k, o.matrix); if (um) this.um.setMatrixAt(i / 19 | 0, o.matrix);
      a[k * 4] = p.phase + i; a[k * 4 + 1] = p.amt; a[k * 4 + 2] = p.look; a[k * 4 + 3] = um ? 1 : p.phone;
    });
    for (const { m, walk } of this.sets) { m.instanceMatrix.needsUpdate = true; walk.needsUpdate = true; } this.um.instanceMatrix.needsUpdate = true;
  }
  dispose() { for (const { m } of this.sets) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); m.customDepthMaterial!.dispose(); m.dispose(); } (this.um.material as THREE.Material).dispose(); this.um.dispose(); }
}
