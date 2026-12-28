import * as THREE from 'three';

/** The victory picture's background: the street breaks into flat shards of the winner's colour. It fills the window behind the fighters and in front of the arena. */
export class Poster {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; on = false; private t = 0;
  constructor() {
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { t: { value: 0 }, grow: { value: 0 }, asp: { value: 1 }, col: { value: new THREE.Color() }, col2: { value: new THREE.Color() } },
      vertexShader: 'varying vec2 q;void main(){q=position.xy;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `uniform float t,grow,asp;uniform vec3 col,col2;varying vec2 q;
float h1(float n){return fract(sin(n*127.1+3.3)*43758.5453);}
void main(){
 bool tall=asp<1.;vec2 f=tall?vec2(0.,.42):vec2(.46*asp,-.05),p=q*vec2(asp,1.);
 // cracks run out from behind the winner; each long splinter is snapped across at a slant, two or three times
 vec2 d=p-f;float n=tall?17.:19.,an=(atan(d.y,d.x)/6.28318+.5)*n,r=length(d);
 float k0=floor(an),j0=h1(k0)*.7,j1=h1(mod(k0+1.,n))*.7;float id=an<k0+j0?mod(k0-1.+n,n):k0,lo=an<k0+j0?k0-1.+h1(mod(k0-1.+n,n))*.7:k0+j0,hi=an<k0+j0?k0+j0:k0+1.+j1;
 float da=(an-(lo+hi)*.5)/n*6.28318,side=min(an-lo,hi-an)/n*6.28318*r,v=r*cos(da)+r*sin(da)*(h1(id+31.)-.5)*3.4;
 float c1=.34+.24*h1(id+11.),c2=c1+.38+.4*h1(id+17.),c3=c2+.5+.6*h1(id+23.),ring=v<c1?0.:v<c2?1.:v<c3?2.:3.,snap=min(abs(v-c1),min(abs(v-c2),abs(v-c3)));
 float rnd=h1(id*7.+ring*3.1+2.),edge=min(side,snap),reach=ring<.5?0.:ring<1.5?.35:ring<2.5?.62+rnd*.5:9.;
 float lit=step(reach,grow*(tall?.95:1.04)),dim=ring*.17;
 vec3 dark=vec3(.0035,.005,.0095)*(.8+rnd*1.8);
 vec3 pane=mix(col,col2,clamp(ring*.3+rnd*.35-.1,0.,.8))*max(.05,(.5-dim)*(.55+.75*rnd)+.03*sin(t*.8+rnd*30.));
 vec3 o=mix(dark,pane,lit);
 o=mix(o,mix(dark*.4,vec3(1.,.93,.8)*.9,lit*step(.7,h1(id+ring*5.+41.))),1.-smoothstep(.006,.011,edge));
 gl_FragColor=vec4(o,1.);
}` });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); this.mesh.renderOrder = 8.5; this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  show(color: string, deep: THREE.Color, still: boolean) { this.on = this.mesh.visible = true; this.t = 0; const u = this.mesh.material.uniforms; u.col.value.set(color); u.col2.value.copy(deep).multiplyScalar(1 / Math.max(deep.r, deep.g, deep.b)); u.grow.value = still ? 1 : 0; }
  hide() { this.on = this.mesh.visible = false; }
  tick(dt: number, asp: number, still: boolean) { if (!this.on) return; const u = this.mesh.material.uniforms; u.asp.value = asp; if (still) return; this.t += dt; u.t.value = this.t; u.grow.value = 1 - Math.pow(1 - Math.min(1, this.t / .42), 3); }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
