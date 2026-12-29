import * as THREE from 'three';
import { brushSheet } from './paint';

type U = Record<string, THREE.IUniform>;
const pass = (f: string, uniforms: U) => new THREE.ShaderMaterial({
  uniforms, depthTest: false, depthWrite: false,
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 vUv;\n' + f,
});
const target = (o: THREE.RenderTargetOptions = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, ...o });

/** Paints the finished frame: strokes that follow edges, bloom, ink lines, colour grade and the fight's screen effects. */
export class Post {
  private a: THREE.WebGLRenderTarget; private b = target({ depthBuffer: false });
  private blur = [0, 1, 2, 3].map(() => target({ depthBuffer: false }));
  private scene = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private pPaint: THREE.ShaderMaterial; private pCopy: THREE.ShaderMaterial; private pBlur: THREE.ShaderMaterial; private pOut: THREE.ShaderMaterial;
  /** stroke size, 0 turns the paint filter off */
  brush = .3; private h = 4;
  /** cheaper screen effects: the glow blurs are redrawn every other frame (they change slowly) */ lite = false; private skip = false;
  readonly u: Record<'px' | 'foc' | 'ldir' | 'near' | 'far' | 'flash' | 'zoom' | 'lines' | 'radial' | 'imp' | 'impRed' | 'tm' | 'fade' | 'tint' | 'bloom' | 'inkFar' | 'burst' | 'bc' | 'old' | 'wipe' | 'plain', THREE.IUniform>; private keep = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });

  constructor(private gl: THREE.WebGLRenderer, samples: number) {
    this.a = target({ samples }); this.a.depthTexture = new THREE.DepthTexture(4, 4); this.a.depthTexture.type = THREE.UnsignedIntType;
    this.quad.frustumCulled = false; this.scene.add(this.quad);
    this.pPaint = pass(`uniform sampler2D t;uniform vec2 px;uniform float rad;
vec3 S(vec2 u){vec3 c=min(texture2DLodEXT(t,u,0.).rgb,vec3(40.));return c/(1.+max(c.r,max(c.g,c.b)));}
float Y(vec2 o){return dot(S(vUv+o*px*1.5),vec3(.3,.59,.11));}
void main(){
  float a=Y(vec2(-1,-1)),b=Y(vec2(0,-1)),c=Y(vec2(1,-1)),d=Y(vec2(-1,0)),e=Y(vec2(1,0)),f=Y(vec2(-1,1)),g=Y(vec2(0,1)),h=Y(vec2(1,1));
  vec2 G=vec2(c+2.*e+h-a-2.*d-f,f+2.*g+h-a-2.*b-c);float l=length(G);
  vec2 n=l>.015?G/l:vec2(.35,.94);vec2 tn=vec2(-n.y,n.x);float an=smoothstep(.01,.25,l);
  vec2 U=tn*mix(1.,1.7,an)*rad/3.*px,V=n*mix(1.,.6,an)*rad/3.*px;
  vec3 sum=vec3(0.);float ws=0.;
  for(int k=0;k<4;k++){
    vec2 sg=vec2(k==0||k==3?1.:-1.,k<2?1.:-1.);vec3 m=vec3(0.),q=vec3(0.);
    for(int i=0;i<4;i++)for(int j=0;j<4;j++){vec3 s=S(vUv+U*float(i)*sg.x+V*float(j)*sg.y);m+=s;q+=s*s;}
    m/=16.;q=abs(q/16.-m*m);float w=1./(1.+pow(255.*(q.r+q.g+q.b)*3.,4.));w=max(w,1e-9);sum+=m*w;ws+=w;
  }
  vec3 o=sum/ws;o=o/max(1.-max(o.r,max(o.g,o.b)),.02);gl_FragColor=vec4(o,1.);
}`, { t: { value: null }, px: { value: new THREE.Vector2() }, rad: { value: 4 } });
    this.pCopy = pass('uniform sampler2D t;void main(){gl_FragColor=texture2D(t,vUv);}', { t: { value: null } });
    this.pBlur = pass(`uniform sampler2D t;uniform vec2 d;uniform float cut;void main(){vec3 s=vec3(0.);float w=0.;for(int i=-5;i<=5;i++){float k=exp(-float(i*i)/9.);vec3 c=min(texture2DLodEXT(t,vUv+d*float(i),0.).rgb,vec3(6.));float y=max(c.r,max(c.g,c.b));c*=cut>0.?smoothstep(cut,cut*2.2,y):1.;s+=c*k;w+=k;}gl_FragColor=vec4(s/w,1.);}`,
      { t: { value: null }, d: { value: new THREE.Vector2() }, cut: { value: 0 } });
    this.u = {
      px: { value: new THREE.Vector2() }, foc: { value: new THREE.Vector2(.5, .5) }, ldir: { value: new THREE.Vector2(1, 0) }, near: { value: .1 }, far: { value: 200 },
      flash: { value: 0 }, zoom: { value: 0 }, lines: { value: 0 }, radial: { value: 0 }, imp: { value: 0 }, impRed: { value: 0 }, tm: { value: 0 }, fade: { value: 0 }, tint: { value: new THREE.Vector3(1, 1, 1) }, bloom: { value: 1 }, inkFar: { value: 60 }, burst: { value: -1 }, bc: { value: new THREE.Vector2(.5, .5) }, old: { value: this.keep.texture }, wipe: { value: 1 }, plain: { value: 0 },
    };
    this.pOut = pass(`uniform sampler2D t,g1,g2,dp,br,old;uniform float wipe,plain;uniform vec2 px,foc,ldir;uniform vec3 tint;uniform float near,far,flash,zoom,lines,radial,imp,impRed,tm,fade,bloom,inkFar,burst;uniform vec2 bc;
float ce=1.,cr=0.,ch=0.;vec2 U;
// cracked glass: straight-edged pieces, small near the hit and large at the rim. ce = distance to the crack, cr = piece's distance from the hit, ch = its random number
vec2 gp(int i){float k=float(i),j=floor(k/12.),h=fract(k*.7549+.13),a=(k-j*12.+.8*h+j*.37)*.523599;return vec2(cos(a),sin(a))*.045*pow(2.7,j)*(.7+.75*fract(k*.5698));}
void crack(vec2 p){float m=1e3;vec2 n=vec2(0.);int id=0;for(int i=0;i<48;i++){vec2 q=gp(i)-p;float d=dot(q,q);if(d<m){m=d;n=q;id=i;}}
  for(int i=0;i<48;i++){if(i==id)continue;vec2 q=gp(i)-p;ce=min(ce,dot(.5*(n+q),normalize(q-n)));}cr=length(n+p);ch=fract(float(id)*.618+.2);}
float D(vec2 o){float z=texture2D(dp,U+o*px).x;return near*far/(far-z*(far-near));}
void main(){
  vec3 s=texture2D(br,gl_FragCoord.xy/900.).rgb;
  U=vUv;if(burst>=0.){float asp=px.y/px.x;crack(vec2((vUv.x-bc.x)*asp,vUv.y-bc.y));
    float k=smoothstep(.03,.1,burst)*(1.-smoothstep(.0,.1,burst-(.3+.3*cr+.12*ch)));U+=(vec2(ch,fract(ch*7.3))-.5)*vec2(1./asp,1.)*.07*k;}   // each piece shows a slightly shifted view
  vec2 q=vUv-foc;vec3 c=texture2D(t,U).rgb;
  // crisp the painted edges, without halos
  vec3 n1=texture2D(t,U+vec2(px.x,0.)).rgb,n2=texture2D(t,U-vec2(px.x,0.)).rgb,n3=texture2D(t,U+vec2(0.,px.y)).rgb,n4=texture2D(t,U-vec2(0.,px.y)).rgb;
  vec3 lo=min(c,min(min(n1,n2),min(n3,n4))),hi=max(c,max(max(n1,n2),max(n3,n4)));c=clamp(c+(c-(n1+n2+n3+n4)*.25)*1.5,lo*.8,hi*1.15);
  if(zoom>.002){vec3 z=c;for(int i=1;i<9;i++){float k=1.-zoom*float(i)/8.*smoothstep(.02,.55,length(q));z+=vec3(texture2DLodEXT(t,foc+q*k,0.).r,texture2DLodEXT(t,foc+q*(k-zoom*.012),0.).g,texture2DLodEXT(t,foc+q*(k-zoom*.03),0.).b);}c=z/9.;}
  // edges: what stands in front catches the light, the gap behind it goes dark. Working in 1/depth keeps flat walls and roads clean
  float d=D(vec2(0)),w=1.05,e=4.-d*(1./D(vec2(w,0))+1./D(vec2(-w,0))+1./D(vec2(0,w))+1./D(vec2(0,-w)));
  float far1=smoothstep(inkFar,inkFar*.23,d),rim=smoothstep(.03,.1,e)*far1*smoothstep(.34,.5,s.r),ln=smoothstep(.03,.09,-e)*far1;
  float ly=dot(c,vec3(.3,.59,.11));
  c=mix(c,c*vec3(.1,.15,.16),ln*.85);c+=(c*vec3(1.5,1.15,.8)+vec3(.035,.05,.045))*rim*smoothstep(.015,.2,ly)*(1.-smoothstep(.7,1.4,ly));
  c+=(texture2D(g1,U).rgb*.26+texture2D(g2,U).rgb*vec3(.36,.24,.17))*bloom;
  c+=vec3(.5,.1,.05)*flash;
  if(lines>.002){float asp=px.y/px.x;vec2 p=vec2(q.x*asp,q.y);
    float u=mix(dot(p,vec2(-ldir.y,ldir.x))*1.7,atan(p.y,p.x)*1.4,radial),v=mix(dot(p,ldir)*.12,length(p)*.09,radial)-tm*1.9;
    float n=smoothstep(.62,.74,texture2D(br,vec2(v*.35,u)).r);
    c+=vec3(1.5,1.6,1.8)*n*lines*smoothstep(.12,.6,mix(abs(dot(p,vec2(-ldir.y,ldir.x)))*1.5,length(p),radial));}
  c*=1.12*tint;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=clamp(c,0.,1.);
  // deep darks: pull the bottom of the range down, leave the lights alone
  float y0=dot(c,vec3(.3,.59,.11)),y1=max(y0-.008,0.);y1=mix(y1*y1*(3.-2.*y1),y1,.5+.35*smoothstep(.25,.8,y1));c*=y1/max(y0,1e-4);
  float y=dot(c,vec3(.3,.59,.11));
  // teal-green shadows, cream and ember lights
  c=mix(vec3(y),c,.98);c*=mix(vec3(.88,1.03,1.),vec3(1.12,.965,.9),smoothstep(.02,.42,y));c+=vec3(-.002,.006,.006)*(1.-smoothstep(0.,.2,y));
  c*=.97+.06*s.r;
  vec2 v=vUv-.5;c*=1.-dot(v,v)*.85;
  if(imp>.01){float k=smoothstep(.2,.25,y+(s.r-.5)*.12);c=mix(c,mix(vec3(.02,.015,.05),mix(vec3(1.,.93,.8),vec3(.9,.06,.03),impRed),k),imp);}
  // black and white glass on top; every piece shrinks away in its turn, nearest the hit first
  if(burst>=0.){
    float T=burst,g=dot(c,vec3(.3,.59,.11)),go=T-(.3+.3*cr+.12*ch),piece=step(max(0.,go)*max(0.,go)*1.6+.0001,ce)*step(go,.45);
    float bw=step(.13+(s.r-.5)*.12,g);if(ch>.66)bw=1.-bw;
    float reach=smoothstep(0.,.09,T)*2.2,w=(.0016+.0055*ch*exp(-cr*2.))*step(cr,reach),line=step(ce,w);
    vec3 glass=vec3(mix(bw,1.,step(T,.045)));
    glass=mix(glass,vec3(step(T,.045)>.5?0.:1.-bw),line);
    c=mix(c,glass,piece);
  }
  c=clamp(c,0.,1.);c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
  c*=1.-fade;
  // one scene gives way to the next: the last picture keeps flying forward while brush strokes open it up from the middle
  if(wipe<1.){float asp=px.y/px.x;vec2 p=vUv-.5;vec3 o=texture2D(old,.5+p*(1.-.16*wipe*(1.-plain))).rgb;float n=texture2D(br,vec2(vUv.x*asp,vUv.y)*.55).r*.6+texture2D(br,vec2(vUv.x*asp,vUv.y)*1.7+.4).g*.4;
    float k=wipe*1.75-.32-length(p*vec2(asp,1.))*.75-(n-.5)*1.15;c=mix(o,c,mix(smoothstep(-.035,.035,k),smoothstep(0.,1.,wipe),plain));}
  gl_FragColor=vec4(c,1.);
}`, { t: { value: this.b.texture }, g1: { value: this.blur[1].texture }, g2: { value: this.blur[3].texture }, dp: { value: this.a.depthTexture }, br: { value: brushSheet() }, ...this.u });
  }

  /** edge smoothing, 0 to 4 */
  set samples(n: number) { if (this.a.samples !== n) { this.a.samples = n; this.a.dispose(); } }
  size(w: number, h: number) {
    this.h = h; this.a.setSize(w, h); this.b.setSize(w, h);
    this.blur.forEach((r, i) => { const n = i < 2 ? 4 : 12; r.setSize(Math.max(2, w / n | 0), Math.max(2, h / n | 0)); });
    this.pPaint.uniforms.px.value.set(1 / w, 1 / h); this.u.px.value.set(1 / w, 1 / h);
  }
  private run(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) { this.quad.material = m; this.gl.setRenderTarget(to); this.gl.render(this.scene, this.cam); }
  private soften(src: THREE.WebGLRenderTarget, to: THREE.WebGLRenderTarget, x: number, y: number, cut: number) {
    const u = this.pBlur.uniforms; u.t.value = src.texture; u.d.value.set(x, y); u.cut.value = cut; this.run(this.pBlur, to);
  }
  /** keeps the picture on screen now, so the next scene can be painted over it with `wipe` 0 to 1 */
  hold(plain: boolean) {
    for (const r of [this.a, this.b, ...this.blur]) this.gl.initRenderTarget(r);   // just resized and not drawn to yet: reading its depth first would leave it blank for good
    const { x, y } = this.u.px.value; this.keep.setSize(Math.round(1 / x), Math.round(1 / y)); this.u.wipe.value = 1; this.u.old.value = null; this.run(this.pOut, this.keep); this.gl.setRenderTarget(null); this.u.old.value = this.keep.texture; this.u.plain.value = plain ? 1 : 0; this.u.wipe.value = 0;
  }
  /** points the renderer at the picture buffer */
  aim() { this.gl.setRenderTarget(this.a); }
  /** clears every screen effect, for when one screen hands over to the next */
  reset(near: number, far: number, ink: number, cam: THREE.PerspectiveCamera) { const u = this.u; for (const k of ['flash', 'zoom', 'lines', 'radial', 'imp', 'impRed', 'fade'] as const) u[k].value = 0; u.burst.value = -1; u.bloom.value = 1; u.inkFar.value = ink; cam.near = near; cam.far = far; cam.updateProjectionMatrix(); }
  render(scene: THREE.Scene, cam: THREE.PerspectiveCamera) {
    this.u.near.value = cam.near; this.u.far.value = cam.far;
    this.gl.setRenderTarget(this.a); this.gl.render(scene, cam);
    if (this.brush > .01) {
      this.pPaint.uniforms.t.value = this.a.texture; this.pPaint.uniforms.rad.value = this.brush * 9 * Math.max(.6, this.h / 900); this.run(this.pPaint, this.b);
    } else { this.pCopy.uniforms.t.value = this.a.texture; this.run(this.pCopy, this.b); }
    const [p, q, r, s] = this.blur; this.skip = this.lite && !this.skip;
    if (!this.skip) { this.soften(this.b, p, 1 / p.width, 0, 1.05); this.soften(p, q, 0, 1 / p.height, 0); this.soften(q, r, 1.2 / r.width, 0, 0); this.soften(r, s, 0, 1.2 / r.height, 0); }
    this.run(this.pOut, null);
  }
  dispose() { this.a.dispose(); this.b.dispose(); this.keep.dispose(); this.blur.forEach(r => r.dispose()); [this.pPaint, this.pCopy, this.pBlur, this.pOut].forEach(m => m.dispose()); this.quad.geometry.dispose(); }
}
