/* Effects (slash arcs, shard bursts, afterimages, trails) and Show, which turns a resolved turn into choreography. */
self.ShowKit=(stage,FK)=>{
const{scene,cam,still,tex}=stage,V=THREE.Vector3,post=stage.post;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),rnd=(a,b)=>a+Math.random()*(b-a),C=c=>new THREE.Color(c);
const HOT={gold:C('#ffb52e').multiplyScalar(2.2),fire:C('#ff6a2a').multiplyScalar(2),cyan:C('#5fe4ff').multiplyScalar(1.9),blue:C('#2a7dff').multiplyScalar(1.8),white:C('#ffffff').multiplyScalar(2),pink:C('#ff7ac8').multiplyScalar(1.7),violet:C('#a98aff').multiplyScalar(1.9),red:C('#ff5038').multiplyScalar(1.9),soap:C('#8fd4ff').multiplyScalar(1.1),dust:C('#9aa3b8').multiplyScalar(.75)};
const fxMat=(vs,fs,u,o={})=>new THREE.ShaderMaterial({uniforms:u,vertexShader:vs,fragmentShader:fs,transparent:true,depthWrite:false,side:THREE.DoubleSide,...o});

/* ---------- pooled billboards ---------- */
class Pool{
  constructor(n,make){this.a=Array.from({length:n},()=>{const m=make();m.visible=false;m.frustumCulled=false;m.renderOrder=20;m.userData.life=0;scene.add(m);return m});this.i=0}
  get(){const m=this.a[this.i=(this.i+1)%this.a.length];m.visible=true;return m}
  tick(dt){for(const m of this.a)if(m.visible){m.userData.t+=dt;const p=m.userData.t/m.userData.life;if(p>=1)m.visible=false;else m.material.uniforms.p.value=Math.max(0,p)}}
  clear(){for(const m of this.a)m.visible=false}
}
const BB=`uniform float p,size,ang,flat_,flip,dz;varying vec2 q;
vec4 bb(vec2 v){float c=cos(ang),s=sin(ang);v.x*=flip;v=vec2(v.x*c-v.y*s,v.x*s+v.y*c)*size;
 if(flat_>.5)return projectionMatrix*modelViewMatrix*vec4(v.x,0.,v.y,1.);
 vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.);m.xy+=v;m.z+=dz;return projectionMatrix*m;}`;
const U=()=>({p:{value:0},size:{value:1},ang:{value:0},flat_:{value:0},flip:{value:1},dz:{value:.35},col:{value:new THREE.Color()},col2:{value:new THREE.Color()},a0:{value:0},sweep:{value:4},thick:{value:.35},sq:{value:1}});
// tapered crescent that sweeps along its arc
const arcG=(()=>{const n=40,p=[],ix=[];for(let i=0;i<=n;i++){p.push(i/n,0,0,i/n,1,0);if(i<n){const a=i*2;ix.push(a,a+1,a+2,a+1,a+3,a+2)}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);return g})();
const slashes=new Pool(18,()=>new THREE.Mesh(arcG,fxMat(BB+`uniform float a0,sweep,thick,sq;void main(){
 float h=min(1.,1.-pow(1.-min(1.,p*3.2),3.)),t=clamp((p-.3)/.7,0.,1.);t*=t;float u=mix(t,h,position.x);q=vec2(position.x,position.y);
 float a=a0+sweep*u,w=thick*pow(max(0.,sin(3.1416*pow(position.x,.62))),.8)*(1.-p*.55);float r=1.-w*position.y;
 gl_Position=bb(vec2(cos(a)*r,sin(a)*r*sq));}`,`uniform vec3 col,col2;uniform float p;varying vec2 q;void main(){
 float e=smoothstep(.0,.35,q.y);vec3 c=mix(vec3(1.5),mix(col,col2,smoothstep(.4,1.,q.y))*.8,e);gl_FragColor=vec4(c,(1.-smoothstep(.6,1.,p))*(.25+.65*q.x));}`,U())));
// wedge burst: big triangles thrown outward, the parry flash from the reference fight
const wedgeG=(()=>{const p=[],n=15;for(let i=0;i<n;i++){const a=(i+Math.random()*.55)/n*6.283,l=i%3?.5+Math.random()*.3:.95+Math.random()*.2,w=i%3?.055:.13;p.push(a,0,l,a,-w,l,a,w,l)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));return g})();
const wedges=new Pool(10,()=>new THREE.Mesh(wedgeG,fxMat(BB+`void main(){float o=1.-pow(1.-min(1.,p*2.4),4.),k=smoothstep(.25,1.,p);
 bool tip=abs(position.y)<.001;float r=tip?mix(.05,position.z*1.02,k)*o:position.z*o*(1.+k*.25);float a=position.x+(tip?0.:position.y*(1.-k*.7));q=vec2(tip?0.:1.,position.z);gl_Position=bb(vec2(cos(a),sin(a))*r);}`,
 `uniform vec3 col,col2;uniform float p;varying vec2 q;void main(){gl_FragColor=vec4(mix(col2*.7,(q.y>.85?col:col2)*.85,q.x),(1.-smoothstep(.75,1.,p))*.95);}`,U())));
const ringG=(()=>{const n=56,p=[],ix=[];for(let i=0;i<=n;i++){const a=i/n*6.2832;p.push(a,0,0,a,1,0);if(i<n){const k=i*2;ix.push(k,k+1,k+2,k+1,k+3,k+2)}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);return g})();
const rings=new Pool(12,()=>new THREE.Mesh(ringG,fxMat(BB+`uniform float thick,sq;void main(){float o=1.-pow(1.-p,3.);float r=o-thick*(1.-p)*(1.-p)*position.y*(1.+.35*sin(position.x*9.));q=position.xy;gl_Position=bb(vec2(cos(position.x)*r,sin(position.x)*r*sq));}`,
 `uniform vec3 col;uniform float p;varying vec2 q;void main(){gl_FragColor=vec4(mix(vec3(1.3),col*.8,q.y),(1.-p)*(1.-q.y*.7)*.85);}`,U())));
const put=(pool,pos,o)=>{const m=pool.get(),u=m.material.uniforms;m.position.copy(pos);m.userData.t=-(o.wait||0);m.userData.life=o.life||.35;u.p.value=0;u.size.value=o.size||1;u.ang.value=o.ang||0;u.flat_.value=o.flat?1:0;u.flip.value=o.flip||1;u.dz.value=pool===slashes?.3:-.55;u.col.value.copy(o.col||HOT.gold);u.col2.value.copy(o.col2||o.col||HOT.fire);u.a0.value=o.a0??-1;u.sweep.value=o.sweep??3.6;u.thick.value=o.thick??.42;u.sq.value=o.sq??1;return m};

/* ---------- shards ---------- */
const N=stage.phone?260:460;
const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.Float32BufferAttribute([1,0,0,0,.5,0,-1,0,0,1,0,0,-1,0,0,0,-.5,0],3));
const shards=new THREE.InstancedMesh(sg,new THREE.MeshBasicMaterial({fog:false,transparent:true,depthWrite:false,side:THREE.DoubleSide}),N);shards.frustumCulled=false;shards.renderOrder=21;scene.add(shards);
const S=Array.from({length:N},()=>({p:new V,v:new V,l:0,m:1,s:0,g:0,d:0,st:0,sp:0}));let si=0;const zero=new THREE.Matrix4().makeScale(0,0,0);for(let i=0;i<N;i++){shards.setMatrixAt(i,zero);shards.setColorAt(i,HOT.gold)}
function shard(p,v,o){const i=si=(si+1)%N,s=S[i];s.p.copy(p);s.v.copy(v);s.l=s.m=o.life||.5;s.s=o.size||.06;s.g=o.g??6;s.d=o.drag??3;s.st=o.st??.05;s.a=rnd(0,6);s.sp=o.sp||0;shards.setColorAt(i,o.col||HOT.gold);shards.instanceColor.needsUpdate=true}
const vA=new V,vB=new V,vC=new V,vD=new V,mA=new THREE.Matrix4;
function shardTick(dt){for(let i=0;i<N;i++){const s=S[i];if(s.l<=0)continue;s.l-=dt;if(s.l<=0){shards.setMatrixAt(i,zero);continue}
  s.v.y-=s.g*dt;s.v.multiplyScalar(Math.exp(-s.d*dt));s.p.addScaledVector(s.v,dt);if(s.p.y<.03&&s.g>0){s.p.y=.03;s.v.y*=-.45;s.v.x*=.7}
  const v=s.v.length();s.a+=s.sp*dt;if(s.sp)vA.set(Math.cos(s.a),Math.sin(s.a),.3).normalize();else vA.copy(s.v).normalize();vC.copy(cam.position).sub(s.p).normalize();vB.crossVectors(vC,vA).normalize();vC.crossVectors(vA,vB);
  const k=Math.min(1,s.l/s.m*1.6);mA.makeBasis(vA.multiplyScalar(s.s*k*(1+(s.sp?0:v*s.st/.06*.05))),vB.multiplyScalar(s.s*k*.8),vC).setPosition(s.p);shards.setMatrixAt(i,mA)}shards.instanceMatrix.needsUpdate=true}
function burst(p,n,o={}){const d=o.dir||0,w=o.wide??6.283;if(still)n=Math.ceil(n/3);for(let i=0;i<n;i++){const a=d+rnd(-.5,.5)*w,v=rnd(.35,1)*(o.v||7);shard(p,vD.set(Math.cos(a)*v,Math.sin(a)*v+(o.up||0),rnd(-.4,.4)*v),{...o,size:(o.size||.07)*rnd(.5,1.5),life:(o.life||.5)*rnd(.6,1.2),col:Array.isArray(o.col)?o.col[i%o.col.length]:o.col})}}

/* ---------- limb trails ---------- */
const TL=14;class Trail{constructor(){const g=new THREE.BufferGeometry();this.pos=new Float32Array(TL*6);this.al=new Float32Array(TL*2);g.setAttribute('position',new THREE.BufferAttribute(this.pos,3));g.setAttribute('al',new THREE.BufferAttribute(this.al,1));const ix=[];for(let i=0;i<TL-1;i++){const a=i*2;ix.push(a,a+1,a+2,a+1,a+3,a+2)}g.setIndex(ix);
  this.m=new THREE.Mesh(g,fxMat('attribute float al;varying float a;void main(){a=al;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}','uniform vec3 col;varying float a;void main(){gl_FragColor=vec4(mix(col,vec3(2.2),a*a*a),a*.85);}',{col:{value:new THREE.Color()}},{blending:THREE.AdditiveBlending}));this.m.frustumCulled=false;this.m.visible=false;this.m.renderOrder=19;scene.add(this.m);this.t=0;this.h=[]}
  go(f,j,col,t,w=.14){this.f=f;this.jn=j;this.t=t;this.w=w;this.h=[];this.m.material.uniforms.col.value.copy(col)}
  tick(dt){if(this.t<=0&&!this.h.length){this.m.visible=false;return}this.t-=dt;if(dt>0){if(this.t>0)this.h.unshift({p:this.f.tip(this.jn),a:1});for(const q of this.h)q.a-=dt*6.5;while(this.h.length>TL||this.h.length&&this.h[this.h.length-1].a<=0)this.h.pop()}
    const n=this.h.length;if(n<2){this.m.visible=false;return}this.m.visible=true;for(let i=0;i<TL;i++){const q=this.h[Math.min(i,n-1)],r=this.h[Math.min(i+1,n-1)],o=this.h[Math.max(0,Math.min(i,n-1)-1)];vA.copy(r.p).sub(o.p);vB.copy(cam.position).sub(q.p);vC.crossVectors(vA,vB).normalize().multiplyScalar(this.w*Math.max(0,q.a)*(i>=n?0:1));if(!isFinite(vC.x))vC.set(0,0,0);
      this.pos.set([q.p.x+vC.x,q.p.y+vC.y,q.p.z+vC.z,q.p.x-vC.x,q.p.y-vC.y,q.p.z-vC.z],i*6);this.al[i*2]=this.al[i*2+1]=Math.max(0,q.a)}this.m.geometry.attributes.position.needsUpdate=this.m.geometry.attributes.al.needsUpdate=true}}
const trails=Array.from({length:6},()=>new Trail);let ti=0;const trail=(...a)=>{(trails[ti=(ti+1)%6]).go(...a)};

/* ---------- afterimages ---------- */
const echo={};function echoPool(f){return echo[f.who]||(echo[f.who]={i:0,a:Array.from({length:stage.phone?5:9},()=>{const mat=new THREE.MeshBasicMaterial({color:C(self.FilPit.F[f.who].color).multiplyScalar(1.5),transparent:true,opacity:0,depthWrite:false,fog:false});return{mat,t:0,l:1,m:f.mesh.map(q=>{const m=new THREE.Mesh(q.geometry,mat);m.matrixAutoUpdate=false;m.visible=false;m.renderOrder=9;m.frustumCulled=false;scene.add(m);return m})}})})}
const opt={after:true};
function after(f,life=.28,op=.55,white){if(!opt.after)return;const P=echoPool(f),e=P.a[P.i=(P.i+1)%P.a.length];e.t=e.l=life;e.op=op;e.mat.color.copy(white?C('#dff6ff'):C(self.FilPit.F[f.who].color).multiplyScalar(1.5));f.mesh.forEach((q,i)=>{e.m[i].matrix.copy(q.matrixWorld);e.m[i].matrixWorldNeedsUpdate=true;e.m[i].visible=true})}
function echoTick(dt){for(const k in echo)for(const e of echo[k].a)if(e.t>0){e.t-=dt;e.mat.opacity=Math.max(0,e.t/e.l)*e.op;if(e.t<=0)e.m.forEach(m=>m.visible=false)}}

/* ---------- darkening sheet behind the fighters ---------- */
const sheet=new THREE.Mesh(new THREE.PlaneGeometry(40,24),new THREE.MeshBasicMaterial({color:'#04050d',transparent:true,opacity:0,depthTest:false,depthWrite:false,fog:false}));sheet.renderOrder=6;sheet.position.z=-1;sheet.frustumCulled=false;cam.add(sheet);
/* ---------- floor cracks ---------- */
const crackT=tex(512,512,(g,w)=>{g.clearRect(0,0,w,w);g.translate(256,256);g.strokeStyle='#0a0c18';g.lineCap='round';for(let i=0;i<17;i++){let a=i/17*6.28+rnd(-.15,.15),r=12,x=Math.cos(a)*r,y=Math.sin(a)*r;const L=rnd(120,240);while(r<L){r+=rnd(14,34);a+=rnd(-.22,.22);const u=Math.cos(a)*r,v=Math.sin(a)*r;g.lineWidth=11*(1-r/260)+1;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);if(Math.random()<.35)g.lineTo(u+rnd(-26,26),v+rnd(-26,26));g.stroke();x=u;y=v}}});
const cracks=Array.from({length:4},()=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:crackT,transparent:true,depthWrite:false,opacity:0,polygonOffset:true,polygonOffsetFactor:-2}));m.rotation.x=-Math.PI/2;m.position.y=.012;m.renderOrder=4;m.visible=false;scene.add(m);return m});let ci=0;
function crack(x,s){const m=cracks[ci=(ci+1)%4];m.position.x=x;m.rotation.z=rnd(0,6);m.scale.setScalar(s);m.visible=true;m.material.opacity=.95;m.userData.t=5}

/* ---------- props ---------- */
const props=[];
const reelT=tex(512,128,(g,w,h)=>{g.fillStyle='#fff1cf';g.fillRect(0,0,w,h);for(let i=0;i<4;i++){g.fillStyle='#d8362a';g.font='800 112px "Arial Narrow",Arial';g.textAlign='center';g.save();g.translate(64+i*128,64);g.rotate(-Math.PI/2);g.fillText('7',0,40);g.restore();g.fillStyle='#c98a2a';g.fillRect(i*128,0,6,h)}});
const reelG=new THREE.CylinderGeometry(1,1,1.05,28,1);reelG.rotateX(Math.PI/2);
const capT=tex(256,256,(g,w)=>{g.fillStyle='#ffb52e';g.fillRect(0,0,w,w);g.fillStyle='#8e1c16';g.beginPath();g.arc(128,128,116,0,7);g.fill();g.fillStyle='#fff1cf';g.beginPath();g.arc(128,128,96,0,7);g.fill();g.fillStyle='#d8362a';g.font='italic 800 170px "Barlow Condensed","Arial Narrow",Arial';g.textAlign='center';g.fillText('7',122,188);g.fillStyle='#ffd76a';for(let i=0;i<14;i++){g.beginPath();g.arc(128+Math.cos(i*.4488)*106,128+Math.sin(i*.4488)*106,6,0,7);g.fill()}});capT.center.set(.5,.5);capT.rotation=Math.PI/2;
const capM=new THREE.MeshBasicMaterial({map:capT,color:C('#ffffff').multiplyScalar(1.25),fog:false,transparent:true});
const reelM=[new THREE.MeshBasicMaterial({map:reelT,color:C('#ffffff').multiplyScalar(1.15),fog:false,transparent:true}),capM,capM];
const reel=s=>{const m=new THREE.Mesh(reelG,reelM);m.scale.set(s,s,s*.8);m.renderOrder=12;return m};
const words={};function bubble(text,s,col='#fff6e2'){const key=text+col;if(!words[key])words[key]=tex(512,300,(g,w,h)=>{g.clearRect(0,0,w,h);g.fillStyle=col;g.strokeStyle='#1a1226';g.lineWidth=14;g.lineJoin='round';g.beginPath();g.ellipse(256,130,236,112,0,.75,6.9);g.lineTo(150,288);g.closePath();g.fill();g.stroke();g.fillStyle='#1a1226';let f=92;g.textAlign='center';do g.font=`italic 800 ${f-=4}px "Barlow Condensed","Arial Narrow",Arial`;while(g.measureText(text).width>390);g.fillText(text,256,130+f*.34)});
  const m=new THREE.Sprite(new THREE.SpriteMaterial({map:words[key],transparent:true,depthWrite:false,fog:false,color:C('#fff').multiplyScalar(1.15)}));m.scale.set(s,s*.586,1);m.renderOrder=22;return m}
const coinG=new THREE.CylinderGeometry(.24,.24,.05,22);const coinM=new THREE.MeshBasicMaterial({color:C('#ffc13a').multiplyScalar(1.7),fog:false,transparent:true});
const soapM=new THREE.MeshBasicMaterial({color:C('#bfeaff').multiplyScalar(.95),fog:false,transparent:true,opacity:.6});
function trapMesh(style){const g=new THREE.Group();if(style==='coin'){const m=new THREE.Mesh(coinG,coinM);m.rotation.x=Math.PI/2;m.position.y=.3;g.add(m);g.userData.spin=1}else for(let i=0;i<9;i++){const m=new THREE.Mesh(new THREE.SphereGeometry(rnd(.08,.2),10,7),soapM);m.scale.y=.55;m.position.set(rnd(-.45,.45),.04,rnd(-.3,.35));g.add(m)}g.traverse(o=>{o.renderOrder=11});return g}
const add=(m,fn,life)=>{scene.add(m);const q={m,fn,l:life,t:0};props.push(q);return q};
function propTick(dt){for(let i=props.length-1;i>=0;i--){const q=props[i];q.t+=dt;if(q.t>=q.l||q.fn(q.t,dt,q.m)===false){scene.remove(q.m);props.splice(i,1)}}}

/* ---------- sound ---------- */
let ac=null,mute=false,nb=null;
const audio={on(){try{ac=ac||new(self.AudioContext||self.webkitAudioContext)();ac.resume();if(!nb){nb=ac.createBuffer(1,ac.sampleRate*.6,ac.sampleRate);const d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}}catch(e){}},set(v){mute=!v}};
function noise(f0,f1,d,g,type='bandpass',Q=1){if(!ac||mute||!nb)return;const t=ac.currentTime,s=ac.createBufferSource(),f=ac.createBiquadFilter(),a=ac.createGain();s.buffer=nb;f.type=type;f.Q.value=Q;f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(f1,t+d);a.gain.setValueAtTime(g,t);a.gain.exponentialRampToValueAtTime(.001,t+d);s.connect(f).connect(a).connect(ac.destination);s.start(t,Math.random()*.1,d)}
function tone(f0,f1,d,g,type='sine'){if(!ac||mute)return;const t=ac.currentTime,o=ac.createOscillator(),a=ac.createGain();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+d);a.gain.setValueAtTime(g,t);a.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(a).connect(ac.destination);o.start(t);o.stop(t+d)}
const snd={swish:()=>noise(700,3800,.13,.14),dash:()=>noise(300,5200,.2,.2),hit:p=>{noise(2600,220,.09+p*.09,.24+p*.16,'lowpass');tone(190,45,.1+p*.16,.28+p*.25)},boom:()=>{noise(900,60,.6,.5,'lowpass');tone(110,28,.55,.6)},parry:()=>{tone(1850,1500,.5,.15,'triangle');tone(2790,2500,.4,.09,'triangle');noise(6000,3000,.12,.18)},charge:()=>{tone(90,620,.45,.13,'sawtooth')},coin:()=>{tone(1320,1320,.06,.09,'square');setTimeout(()=>tone(1760,1760,.18,.08,'square'),60)},guard:()=>{noise(1400,500,.08,.25);tone(320,180,.09,.18,'square')}};

/* ================= choreography ================= */
const E={lin:p=>p,out:p=>1-Math.pow(1-p,4),in:p=>p*p*p,io:p=>p<.5?4*p*p*p:1-Math.pow(-2*p+2,3)/2,hang:p=>1-Math.pow(1-p,2)};
const colorOf=f=>f.who==='suga'?[HOT.gold,HOT.fire]:[HOT.violet,HOT.pink];
class Show{
  constructor(F,ghost,cb={}){this.F=F;this.ghost=ghost;this.cb=cb;this.t=0;this.c=0;this.q=[];this.tw=[];this.stop=0;this.slow=1;this.slowT=0;this.combo=0;this.done=true;this.end=0;this.P=[{x:0,y:0},{x:0,y:0}]}
  /* scheduling: everything is placed at the cursor, wait() moves it */
  at(d,fn){this.q.push([this.c+d,fn]);return this}
  wait(d){this.c+=d;return this}
  go(i,to,dur,ease='out',arc=0,d=0){const f=this.F[i];if(to.x!==undefined)this.P[i].x=to.x;if(to.y!==undefined)this.P[i].y=to.y;
    this.at(d,()=>{this.tw=this.tw.filter(q=>q.f!==f||!('x'in q.b||'y'in q.b)||!('x'in to||'y'in to));const a={};for(const k in to)a[k]=f[k];this.tw.push({f,a,b:to,t:0,d:dur,e:E[ease],arc})});return this}
  num(i,k,v,dur,ease='lin',d=0){this.at(d,()=>{const f=this.F[i];this.tw.push({f,a:{[k]:f[k]},b:{[k]:v},t:0,d:dur,e:E[ease],arc:0})});return this}
  pose(i,n,k=34,d=0){return this.at(d,()=>{this.F[i].idle=0;this.F[i].set(n,k)})}
  face(i,s,d=0){return this.at(d,()=>{this.F[i].face=s})}
  dir(i){return Math.sign(this.P[1-i].x-this.P[i].x)||1}
  fx(d,fn){if(!this.ghost)this.at(d,fn);return this}
  /* director */
  hold(t){if(!still)this.stop=Math.max(this.stop,t)}
  slowmo(k,t){if(!still){this.slow=k;this.slowT=t}}
  shot(o){if(!still)this.view={t:.5,...o}}
  punch(z,shake,x,y){if(this.ghost)return;this.zoom=Math.max(this.zoom||0,z);stage.shake=Math.max(stage.shake,shake);stage.fov=Math.max(-13,stage.fov-z*34);if(x!==undefined){vA.set(x,y,0).project(cam);post.foc.value.set(clamp(vA.x*.5+.5,.1,.9),clamp(vA.y*.5+.5,.1,.9))}}
  dim(v,t){this.dimV=v;this.dimT=t}
  lines(v,t,dx=1,dy=0,radial=0){if(still)return;this.lineV=v;this.lineT=t;post.ldir.value.set(dx,dy).normalize();post.radial.value=radial}
  impact(t){if(still||this.t-(this.lastImp??-9)<1.1)return;this.lastImp=this.t;this.impT=t;this.dimV=.93;this.dimT=Math.max(this.dimT||0,t+.03)}

  /* ---------- building blocks ---------- */
  // burst dash: crescent and shards where you left, afterimages on the way
  dash(i,x,y,dur=.12,o={}){const f=this.F[i],a={...this.P[i]},s=o.face||Math.sign(x-a.x)||this.dir(i);
    this.face(i,s);this.pose(i,o.pose||(y>a.y+.5?'fly':'dash'),60);
    this.fx(0,()=>{const c=colorOf(f);f.mid(vA);snd.dash();const g=Math.atan2(y-a.y,(x-a.x)||.001);
      put(slashes,vA.clone(),{size:.95,ang:g+Math.PI,a0:-1.5,sweep:3,thick:.5,col:HOT.cyan,col2:HOT.blue,life:.3,sq:1});put(rings,vA.clone(),{size:.8,col:HOT.cyan,life:.25,thick:.3,sq:.8});
      burst(vA.clone(),9,{dir:g+Math.PI,wide:1.3,v:8,col:[HOT.white,HOT.cyan],size:.06,life:.35,g:1});if(a.y<.2)this.dust(f.x,8,-s);after(f,.32,.7);this.lines(.55,dur+.08,Math.cos(g),Math.sin(g))});
    this.go(i,{x,y,z:o.z||0},dur,o.ease||'out');if(!this.ghost)for(let k=1;k<4;k++)this.at(dur*k/4.5,()=>after(f,.24,.5));return this}
  // blink: vanish and reappear, for aerial crossups
  blink(i,x,y,o={}){const f=this.F[i];this.fx(0,()=>{after(f,o.fast?.12:.2,o.fast?.35:.7,!o.fast);f.mid(vA);burst(vA.clone(),6,{v:5,col:HOT.cyan,size:.05,life:.25,g:0});snd.dash()});
    this.at(0,()=>{f.show(false)});this.go(i,{x,y},.001);this.at(o.gone??.045,()=>{f.show(true);if(!this.ghost&&!o.fast){after(f,.16,.7,1)}});return this}
  dust(x,n,s=0){for(let k=0;k<n;k++)shard(vD.set(x+rnd(-.2,.2),.06,rnd(-.2,.3)),vC.set((s||rnd(-1,1))*rnd(1,4),rnd(.6,2.6),rnd(-1,1)).clone(),{col:HOT.dust,size:rnd(.05,.12),life:.5,g:5,drag:3,sp:9})}
  swing(i,o={}){const f=this.F[i];this.fx(o.d||0,()=>{const c=colorOf(f);f.mid(vA);vA.x+=f.face*(o.x??.45);vA.y+=o.y??.2;snd.swish();put(slashes,vA.clone(),{size:o.size||1.15,ang:o.ang||0,a0:o.a0??-1.3,sweep:o.sweep??3.1,flip:f.face*(o.rev?1:1),thick:o.thick??.5,sq:o.sq??.6,col:o.col||c[0],col2:o.col2||c[1],life:o.life||.3});if(o.trail)trail(f,o.trail,c[0],.2,.16)});return this}
  // the contact itself. pw 0..1 sets how hard everything reacts
  smack(a,b,pw,o={}){const A=this.F[a],B=this.F[b];
    this.at(o.d||0,()=>{const s=Math.sign(B.x-A.x)||A.face;B.face=-s;B.idle=0;B.set(o.pose||(pw>.6?'hurt':Math.random()<.5?'hurt':'hurt2'),70);B.squash=.18+pw*.25;B.jit=pw>.3?.035:.02;
      if(this.ghost)return;B.flash=.6+pw*.4;B.mid(vA);const p=vA.clone();p.x-=s*.18;p.y+=o.h??.25;const g=o.ang??(s>0?.35:Math.PI-.35);
      this.hold(.035+pw*.12);snd.hit(pw);
      burst(p,Math.round(7+pw*20),{dir:g,wide:pw>.7?5:2.4,v:6+pw*8,col:[HOT.gold,HOT.white,HOT.fire,HOT.gold],size:.055+pw*.05,life:.4+pw*.3});
      if(pw>.3){put(wedges,p,{size:.55+pw*1.15,ang:rnd(0,6),col:HOT.gold,col2:HOT.fire,life:.2+pw*.16});put(rings,p,{size:.7+pw*1.6,col:HOT.gold,life:.3,thick:.35})}
      else put(wedges,p,{size:.42,ang:rnd(0,6),col:HOT.white,col2:HOT.gold,life:.14});
      this.punch(.03+pw*.13,.015+pw*.1,p.x,p.y);this.combo++;this.cb.hit?.(a,b,o.part||0,this.combo,p,pw);if(pw>.85){this.impact(.07);stage.fire('hit')}});
    this.at((o.d||0)+.1,()=>{B.jit=0});return this}
  spark(p,col=HOT.white,n=14){burst(p,n,{v:9,col:[col,HOT.white],size:.06,life:.32,g:3})}
  ground(x,pw=1){this.fx(0,()=>{crack(x,1.6+pw*2);vA.set(x,.05,0);put(rings,vA.clone(),{size:2+pw*2,flat:1,col:HOT.gold,life:.5,thick:.35});put(rings,vA.clone(),{size:1.3+pw,flat:1,col:HOT.white,life:.3,thick:.5});this.dust(x,20);burst(vA.clone(),16,{dir:1.57,wide:1.9,v:9,col:[HOT.dust,HOT.gold],size:.1,life:.7,g:14,sp:8});snd.boom();this.punch(.1,.13,x,.4)});return this}
  flashOut(i,t,d=0){this.fx(d,()=>{const f=this.F[i];f.white=1;this.dim(.9,t);f.mid(vA);burst(vA.clone(),20,{v:3.4,col:[HOT.cyan,HOT.white],size:.045,life:.7,g:-1,drag:1.5});snd.charge();post.foc.value.set(.5,.5)});this.fx(d+t*.72,()=>{this.F[i].white=0});return this}
  shout(i,text,t=.9,d=0){this.fx(d,()=>this.cb.shout?.(i,text,t));return this}
  // victim flies in an arc, body curled backwards
  fly(i,x,y,dur,o={}){this.pose(i,o.pose||'curl',40);if(o.spin)this.num(i,'spin',o.spin,dur);this.go(i,{x,y},dur,o.ease||'hang',o.arc||0);if(!this.ghost)for(let k=0;k<5;k++)this.at(dur*k/5,()=>{const f=this.F[i];after(f,.16,.3);f.mid(vA);shard(vA.clone(),vB.set(0,0,0).clone(),{col:HOT.white,size:.05,life:.35,g:0,sp:5})});return this}
  unspin(i,d=0){return this.at(d,()=>{const f=this.F[i];f.spin=0;f.whirl=0})}
  shareOf(b,arr){ // damage split so the bar drains with the combo
    const t=arr.reduce((s,q)=>s+q,0);let left=b.dmg;return arr.map((q,i)=>{const v=i===arr.length-1?left:Math.min(left,Math.floor(b.dmg*q/t));left-=v;return v})}

  /* ---------- a whole turn ---------- */
  play(R,face=[1,-1]){
    this.q=[];this.tw=[];this.t=this.c=0;this.stop=0;this.slow=1;this.slowT=0;this.combo=0;this.done=false;this.R=R;this.view={t:0};this.lastImp=-9;
    R.start.forEach((s,i)=>{this.P[i]={x:s.x,y:s.y};const f=this.F[i];f.place(s.x,s.y);f.face=Math.sign(R.start[1-i].x-s.x)||face[i];f.white=0;f.show(true)});
    R.mods.forEach((m,i)=>{if(m.ic||m.wc)this.cancel(i,m.ic?'Instant Cancel':'Whiff Cancel',m.ic?HOT.cyan:HOT.violet)});
    this.opening(R);
    for(const b of R.beats)if(b.k!=='open')this['do_'+b.k](b,R);
    R.mods.forEach((m,i)=>{if(m.fc)this.cancel(i,'Free Cancel',HOT.gold)});
    // settle into the state the rules ended on
    this.wait(.1);[0,1].forEach(i=>{const e=R.end[i],s=Math.sign(R.end[1-i].x-e.x)||1,re=R.S.f[i].reel,dead=R.S.f[i].hp<=0,m=R.mv[i];
      if(dead){this.pose(i,'down',18);this.go(i,{x:e.x,y:0,z:0},.4,'in');this.unspin(i);this.fx(.4,()=>{this.dust(e.x,16);snd.boom();stage.shake=Math.max(stage.shake,.06)});return}
      this.go(i,{x:e.x,y:e.y,z:0},.24,'out');this.unspin(i,.02);this.face(i,s,.02);
      this.pose(i,e.y>.05?(re?'curl':'air'):re?'dizzy':m.kind==='block'&&R.beats.some(b=>b.k==='block')?(m.h==='low'?'guardlo':'guard'):'idle',16,.03);this.at(.25,()=>{const f=this.F[i];f.idle=e.y<.05?1:0;f.jit=0;f.white=0})});
    const over=R.S.over;if(over&&over<3&&!this.ghost){const w=over-1;this.wait(.55);this.at(0,()=>{this.F[w].idle=1;this.F[w].set('win',12);this.shot({a:w?-.5:.5,r:3.3,x:R.end[w].x,y:1.35,t:9})})}
    this.wait(over?1.5:.36);this.end=this.c;this.q.sort((a,b)=>a[0]-b[0]);return this;
  }
  // a cancel: the body flashes, a ring snaps shut around it and recovery is gone
  cancel(i,text,col){const f=this.F[i];this.fx(0,()=>{f.flash=1;f.mid(vA);put(rings,vA.clone(),{size:1.7,col,life:.32,thick:.5});put(wedges,vA.clone(),{size:1.2,ang:rnd(0,6),col,col2:HOT.white,life:.26});burst(vA.clone(),18,{v:7,col:[col,HOT.white],size:.06,life:.4,g:0});after(f,.4,.8,1);snd.parry();this.hold(.07);this.punch(.05,.03,f.x,f.y+1);this.cb.note?.(i,text)});this.wait(.12);return this}
  opening(R){ // both commit: anticipation poses, movement skills
    const offK=['strike','grab','proj','cone','super'],sup=R.mv.some(m=>m.kind==='super'),atk=R.beats.find(b=>['hit','block','parry','dodge','side','jump','short'].includes(b.k));
    let T=.12;
    [0,1].forEach(i=>{const m=R.mv[i],s=this.dir(i),me={...this.P[i]},to=R.moved[i],atkM=offK.includes(m.kind),dx=to.x-me.x;
      if(m.kind==='jump'||m.kind==='air'||m.held&&m.kind==='move'){
        if(m.kind==='air'){this.dash(i,to.x,to.y,.17,{pose:Math.abs(to.y-me.y)>.5?'fly':'dash'});this.pose(i,to.y>.05?'air':'land',26,.18);T=Math.max(T,.22)}
        else if(m.kind==='jump'){const turn=dx*s>=0?-s:s;this.pose(i,'low',70);this.fx(.04,()=>{this.dust(me.x,9);snd.swish();if(me.y>.1){vA.set(me.x,me.y,0);put(rings,vA.clone(),{size:1.2,flat:1,col:HOT.cyan,life:.3,thick:.5})}});this.pose(i,'ball',44,.05);this.go(i,{x:to.x,y:to.y},.3,'hang',.25,.05);this.num(i,'spin',turn*6.283,.27,'lin',.05);this.unspin(i,.33);this.pose(i,'air',30,.32);if(!this.ghost)for(let k=1;k<4;k++)this.at(.05+k*.07,()=>after(this.F[i],.2,.4));T=Math.max(T,.36)}
        else{this.pose(i,me.y>.1?'air':'slide',30);this.go(i,{x:to.x,y:to.y},.24,'io');this.pose(i,'land',40,.22);this.fx(.24,()=>this.dust(to.x,8,Math.sign(dx)));T=Math.max(T,.28)}
        return}
      if(me.y>.1&&!atkM){this.go(i,{y:0},.16,'in');this.pose(i,'air',30);this.fx(.16,()=>this.dust(me.x,5))}
      if(atkM)this.pose(i,me.y>.1?'over':m.late?'sheath':m.kind==='grab'||m.style==='slam'?'low':'wind',26,.03);
      else if(m.kind==='move'){const away=dx*s<0;T=.24;
        if(away&&(m.neg||Math.abs(dx)>1.4)){this.pose(i,'back',40);this.go(i,{x:to.x,y:0},.26,'hang',m.neg?.7:.3);this.num(i,'spin',s*6.283,.26);this.unspin(i,.27);this.pose(i,'land',50,.24);this.fx(0,()=>{this.dust(me.x,6,s);if(m.id==='dash')after(this.F[i],.3,.7)});this.fx(.26,()=>this.dust(to.x,6))}
        else if(m.id==='dash')this.dash(i,to.x,0,.17,{});else{this.pose(i,away?'back':'low',40);this.go(i,{x:to.x},.18);this.fx(0,()=>this.dust(me.x,4,-Math.sign(dx)))}}
      else if(m.kind==='side'&&!atk){this.pose(i,'back',40);this.go(i,{z:i?-.9:.9},.16);this.go(i,{z:0},.2,'io',0,.22);this.fx(.03,()=>after(this.F[i],.3,.6))}
      else if(m.kind==='dodge'&&!atk){this.pose(i,'lean',44);this.fx(.05,()=>{after(this.F[i],.35,.6)});this.pose(i,'low',30,.25)}
      else if(m.kind==='block')this.pose(i,m.h==='low'?'guardlo':'guard',40);else if(m.kind==='parry')this.pose(i,atk?'low':'parry',36,.05);
    });
    this.wait(T);
  }

  do_neutral(b,R){const busy=R.mv.every(m=>['hold','block','parry'].includes(m.kind));if(busy){this.pose(0,'low',12);this.pose(1,'low',12)}this.wait(.34)}
  do_burst(b){const{a,b:v}=b,s=this.dir(a),off_=['strike','grab','super'].includes(b.vs.kind),e=b.end;
    if(off_&&!b.both){this.dash(v,this.P[a].x+s*.95,this.P[a].y,.1);this.wait(.09);this.pose(v,'jabR',80);this.wait(.02)}
    this.pose(a,'star',90);this.fx(0,()=>{const f=this.F[a];f.white=1;this.dim(.88,.45);f.mid(vA);const p=vA.clone(),c=colorOf(f);snd.boom();snd.parry();this.hold(.22);for(let k=0;k<3;k++){put(rings,p,{size:2+k*1.2,col:k%2?HOT.white:HOT.cyan,life:.45,wait:k*.06,thick:.5});put(wedges,p,{size:1.8+k*.7,ang:k,col:HOT.cyan,col2:c[0],life:.4,wait:k*.05})}burst(p,60,{v:14,col:[HOT.cyan,HOT.white,c[0]],size:.1,life:.7,g:0,drag:2.4});this.lines(1,.35,0,1,1);this.shot({r:5.4,a:s*.3,y:1.2,t:.9});this.punch(.16,.14,p.x,p.y);this.impact(.07);this.cb.note?.(a,'Burst!');if(b.both)this.F[v].white=1});
    this.wait(.08);this.fx(.03,()=>{this.F[a].white=this.F[v].white=0});this.fly(v,e[v].x,0,.42,{arc:1.3});this.num(v,'spin',s*12.566,.4);this.unspin(v,.41);this.pose(v,'land',46,.4);this.fx(.42,()=>this.dust(e[v].x,12,s));if(b.both)this.fly(a,e[a].x,0,.4,{arc:.9});else{this.go(a,{x:e[a].x,y:0},.3,'in');this.pose(a,'idle',16,.2)}this.wait(.5)}
  do_hustle(b){const f=this.F[b.a],c=colorOf(f);this.pose(b.a,'win',30);this.fx(0,()=>{this.cb.shout?.(b.a,'HUSTLE',.75);snd.coin();this.shot({a:-f.face*.55,r:3.6,x:f.x,y:1.2,t:.75});this.lines(.35,.5,0,1,1)});for(let k=0;k<4;k++)this.fx(.06+k*.11,()=>{f.squash=.16;f.mid(vA);const p=vA.clone();put(rings,p.clone().setY(.05),{size:1.5,flat:1,col:c[k%2],life:.4,thick:.4});burst(p,8,{dir:1.57,wide:2.4,v:6,col:[c[0],HOT.gold],size:.08,life:.6,g:8,sp:12})});this.pose(b.a,'call',34,.3);this.wait(.68)}

  do_whiffs(b,R){ // both swing through each other at speed
    [0,1].forEach(i=>{const x=b.end[i].x;this.dash(i,x,0,.12);this.pose(i,'cut',60,.1);this.swing(i,{d:.1,trail:'foreR'})});this.wait(.42)}
  do_set(b){const f=this.F[b.a],s=this.dir(b.a);this.pose(b.a,'throw',50);this.at(.06,()=>{this.cb.trap?.(b.a,b.x,b.m.style)});this.fx(.06,()=>{vA.set(b.x,.2,0);put(rings,vA.clone(),{size:1.1,flat:1,col:b.m.style==='coin'?HOT.gold:HOT.soap,life:.4,thick:.5});burst(vA.clone(),12,{dir:1.57,wide:2.4,v:4,col:b.m.style==='coin'?HOT.gold:HOT.soap,size:.06});snd.coin()});this.wait(.3)}
  do_boost(b){const f=this.F[b.a],c=colorOf(f);this.pose(b.a,'call',30);this.fx(.05,()=>{f.white=.35;snd.charge();for(let k=0;k<26;k++){const a=k*2.4;f.mid(vA);shard(vA.clone().add(vB.set(Math.cos(a)*1.3,-.9+k*.05,Math.sin(a)*1.3)),vC.set(-Math.cos(a)*2,3,-Math.sin(a)*2).clone(),{col:c[k%2],size:.07,life:.6,g:-3,drag:1})}put(rings,f.mid(new V).setY(.05),{size:1.8,flat:1,col:c[0],life:.6,thick:.4});this.shot({a:-f.face*.5,r:3.8,x:f.x,t:.5})});this.fx(.42,()=>{f.white=0;f.mid(vA);put(wedges,vA.clone(),{size:1.3,col:c[0],col2:c[1],life:.3})});this.wait(.6)}
  do_trap(b){const s=Math.sign(this.P[b.b].x-this.P[b.a].x)||1,x=b.x;this.go(b.b,{x},.05);this.at(.05,()=>{this.cb.trap?.(b.a,null)});
    this.fx(.05,()=>{vA.set(x,.2,0);const c=b.m.style==='coin'?HOT.gold:HOT.soap;put(wedges,vA.clone(),{size:1.7,col:c,col2:HOT.white,life:.35});burst(vA.clone(),30,{dir:1.57,wide:2,v:10,col:[c,HOT.white],size:.08,life:.7,g:9})});
    this.smack(b.a,b.b,.45,{d:.05,part:b.dmg,pose:'curl',h:-.4});this.wait(.06);this.num(b.b,'spin',s*6.283,.36);this.go(b.b,{x,y:0},.38,'lin',1.3);this.unspin(b.b,.38);this.pose(b.b,'land',50,.36);this.wait(.42)}
  do_armor(b){this.wait(.02);const a=b.b,s=this.dir(a),v=this.P[b.a].x;this.dash(a,v-s*.95,0,.1);this.wait(.09);this.pose(a,'jabR',80);this.fx(.02,()=>{const T=this.F[b.a];T.flash=1;T.mid(vA);burst(vA.clone(),16,{v:8,col:[HOT.red,HOT.gold]});put(rings,vA.clone(),{size:1.5,col:HOT.red,life:.3});snd.guard();this.cb.hit?.(a,b.a,b.dmg,0,vA.clone(),.2);this.punch(.05,.04,T.x,1)});this.wait(.14);this.go(a,{x:v-s*2.2},.12);this.pose(a,'slide',40);this.wait(.08)}

  /* both strike at once: they trade across the room, then blow apart */
  do_clash(b,R){
    const pts=[[0,.1],[-1.5,1.3],[1.4,2.1],[0,1.5]],c=(R.end[0].x+R.end[1].x)/2;let s=this.dir(0);
    this.fx(0,()=>this.shot({r:5.6,t:2.2,a:.28}));
    pts.forEach(([x,y],n)=>{const X=c+x,last=n===pts.length-1,poses=['cut','kick','jabR','round'];
      [0,1].forEach(i=>{const d=i?-s:s;this.dash(i,X-d*.5,y,last?.16:.095,{pose:y>this.P[i].y+.4?'fly':'dash',face:d});this.pose(i,poses[(n+i)%4],90,(last?.16:.095)-.025)});
      this.wait(last?.16:.095);
      this.fx(0,()=>{const p=new V(X,y+.95,.1);this.hold(last?.16:.05);snd.parry();put(wedges,p,{size:last?2.4:1.2,ang:rnd(0,6),col:last?HOT.gold:HOT.cyan,col2:last?HOT.fire:HOT.blue,life:last?.42:.24});put(rings,p,{size:last?3.4:1.8,col:HOT.white,life:.35});this.spark(p,HOT.gold,last?40:16);put(slashes,p,{size:1.2,ang:rnd(0,6),sweep:3,col:HOT.cyan,col2:HOT.blue,life:.25});this.punch(last?.16:.07,last?.12:.05,X,y+.9);if(last)this.impact(.08);this.F.forEach(f=>f.flash=.7);this.combo++;this.cb.clash?.(p,last)});
      this.wait(.05);s=-s;
      if(!last){[0,1].forEach(i=>{const d=i?s:-s;this.pose(i,i?'ball':'curl2',50);this.num(i,'spin',(i?-1:1)*d*6.283,.13);this.go(i,{x:X+(i?1:-1)*(s>0?-1:1)*-1.3,y:clamp(y+(i?.5:-.2),0,2.4)},.12);this.unspin(i,.13)});this.wait(.13)}});
    [0,1].forEach(i=>{const e=R.end[i],d=Math.sign(e.x-c)||(i?1:-1);this.pose(i,'curl2',50);this.go(i,{x:e.x,y:0},.42,'hang',.5);this.num(i,'spin',(d>0?-1:1)*6.283,.34);this.unspin(i,.35);this.face(i,-d,.3);this.pose(i,'land',44,.34);this.fx(.4,()=>this.dust(e.x,9,d));this.cbDmg(i)});this.wait(.56)}
  cbDmg(i){this.fx(0,()=>{const f=this.F[i];f.mid(vA);this.cb.hit?.(1-i,i,4,0,vA.clone(),.3)})}

  /* attacker's approach, shared by hits and every way of stopping them */
  strike(b,opt={}){const a=b.a,v=b.b,s=this.dir(a),T=this.P[v],st=b.m.style;
    if(st==='slam'){const top=Math.max(2.3,T.y+1.4);this.dash(a,(this.P[a].x+T.x)/2-s*.3,top,.2,{pose:'over'});this.num(a,'spin',-6.283*s,.26,'io',.02);this.fx(.1,()=>{this.shot({y:.7,r:5,a:-s*.35,t:.6})});this.wait(.27);this.unspin(a);this.fx(0,()=>{const f=this.F[a];f.mid(vA);vA.y+=.7;put(wedges,vA.clone(),{size:.7,col:HOT.white,col2:HOT.gold,life:.2});this.hold(.05)});this.wait(.03);this.pose(a,'smash',70);this.go(a,{x:T.x-s*.62,y:T.y+.05},.075,'in');this.swing(a,{d:.02,size:1.7,a0:2.2,sweep:-3.3,sq:1,thick:.55,trail:'foreR'});this.wait(.075)}
    else if(st==='late'){this.pose(a,'sheath',24);this.flashOut(a,.5);this.fx(0,()=>this.shot({a:-s*.55,r:3.7,y:1.15,x:this.F[a].x,t:.5}));this.shout(a,b.m.name.replace(/[“”]/g,''),.6);this.wait(.5)}
    else if(st==='grab'){this.dash(a,T.x-s*.8,T.y,.12);this.wait(.1);this.pose(a,'grab',80);this.wait(.04)}
    else if(st==='spin'){this.dash(a,T.x-s*1.05,T.y,.13);this.wait(.08);this.pose(a,'round',60);this.num(a,'whirl',-s*6.283,.17);this.swing(a,{d:.05,size:1.35,sq:.28,a0:-2.4,sweep:5,trail:'footR'});this.wait(.14);this.unspin(a,.04)}
    else{this.dash(a,T.x-s*.95,T.y,.09);this.wait(.075);this.pose(a,'jabR',90);this.swing(a,{size:.8,sq:.35,thick:.6,life:.2,trail:'foreR'});this.wait(.025)}}
  // projectile or wave leaves the hand; resolves after `fly` seconds
  shoot(b,far){const a=b.a,s=far===undefined?this.dir(a):b.sd||this.dir(a),x0=this.P[a].x+s*.6,y0=this.P[a].y+1.05,X=far??this.P[b.b].x-s*.2,y1=far===undefined?this.P[b.b].y+1:Math.max(.25,y0+(b.ay||0)*Math.abs(far-x0)),st=b.m.style,d=Math.max(.12,Math.abs(X-x0)/17);
    this.pose(a,'wind',30);this.fx(.02,()=>{const f=this.F[a];f.tip('foreR',vA);burst(vA.clone(),8,{v:3,col:colorOf(f)[0],size:.05,life:.3,g:0});snd.charge()});this.wait(.2);this.pose(a,st==='coins'||st==='gust'?'wave':'throw',80);
    this.at(.03,()=>{this.go_(a,{x:this.F[a].x-s*.18},.1)});
    this.fx(.03,()=>{snd.dash();const g=(t)=>vC.set(x0+(X-x0)*t,y0+(y1-y0)*t,.05);const f=this.F[a];f.tip('foreR',vA);put(wedges,vA.clone(),{size:.9,col:colorOf(f)[0],col2:colorOf(f)[1],life:.2});this.lines(.4,d+.1,s,0);this.punch(.03,.03);
      if(st==='reel'){const m=reel(.34);add(m,(t,dt,m)=>{m.position.copy(g(Math.min(1,t/d)));m.rotation.z-=s*dt*40;if(dt>0)burst(m.position.clone(),2,{dir:s>0?Math.PI:0,wide:1,v:4,col:[HOT.gold,HOT.fire],size:.07,life:.35,g:2})},d)}
      else if(st==='bubble'){const m=bubble('Alam mo ba…',.95);add(m,(t,dt,m)=>{const p=Math.min(1,t/d);m.position.copy(g(p));m.position.y+=.15*Math.sin(t*26);m.scale.set(.95+p*.5,(.95+p*.5)*.586,1);if(dt>0)burst(m.position.clone(),1,{v:2,col:HOT.pink,size:.07,life:.3,g:0})},d)}
      else if(st==='coins')for(let k=0;k<46;k++)shard(vA.set(x0,y0+rnd(-.2,.2),rnd(-.1,.2)),vB.set(s*rnd(9,20),rnd(-3,4.5),rnd(-2.4,2.4)).clone(),{col:k%4?HOT.gold:HOT.white,size:rnd(.07,.13),life:rnd(.35,.8),g:7,drag:1.3,sp:22});
      else for(let k=0;k<5;k++)add(new THREE.Object3D,((k)=>{let shot=0;return(t)=>{if(t>k*.035&&!shot){shot=1;const p=g(Math.min(1,(k+1)/5)).clone();put(slashes,p,{size:.9+k*.22,ang:s>0?0:Math.PI,a0:-1.35,sweep:2.7,thick:.4,col:HOT.soap,col2:HOT.violet,life:.3});burst(p,7,{dir:s>0?0:Math.PI,wide:.8,v:12,col:HOT.soap,size:.05,life:.4,g:0})}}})(k),.3)});
    this.wait(.03+(st==='coins'||st==='gust'?.13:d))}
  go_(i,to,dur){const f=this.F[i],a={};for(const k in to)a[k]=f[k];this.tw.push({f,a,b:to,t:0,d:dur,e:E.out,arc:0})}

  do_hit(b,R){const st=b.m.style;if(b.counter)this.fx(0,()=>this.cb.note?.(b.a,'Counter!'));
    if(st==='rush'||st==='jackpot'||st==='town')this.superIntro(b);
    else if(['reel','bubble','coins','gust'].includes(st))this.shoot(b);else this.strike(b);
    if(b.m.cat==='Super'&&b.m.kind==='strike')this.fx(0,()=>{const f=this.F[b.a];f.mid(vA);put(rings,vA.clone(),{size:2.6,col:HOT.cyan,life:.35,thick:.45});this.dim(.6,.35);this.cb.shout?.(b.a,b.m.name,.7)});
    this['hit_'+st](b,R);
    if(b.wall)this.wall(b)}
  wall(b){const v=b.b,w=b.wall;this.fx(0,()=>{const f=this.F[v];f.mid(vA);vA.x+=w*.3;put(wedges,vA.clone(),{size:2.1,col:HOT.white,col2:HOT.gold,life:.4});put(rings,vA.clone(),{size:2.8,col:HOT.gold,life:.4});burst(vA.clone(),30,{dir:w>0?Math.PI:0,wide:2.4,v:9,col:[HOT.white,HOT.dust,HOT.gold],size:.09,life:.7,g:9,sp:9});this.hold(.12);this.punch(.14,.16,f.x,1.2);snd.boom();f.flash=1;f.squash=.5;this.cb.note?.(b.a,'Wall splat!')});this.pose(v,'star',60);this.wait(.2)}
  hit_quick(b){const{a,b:v}=b,s=this.dir(a),d=this.shareOf(b,[1,1,1,2]),y=this.P[v].y;let x=this.P[v].x;
    ['jabR','jabL','elbow'].forEach((p,n)=>{this.pose(a,p,110);if(n)this.swing(a,{size:.75,sq:.35,thick:.6,life:.16,a0:n%2?1.2:-1.2,sweep:n%2?-2.8:2.8});this.smack(a,v,.18,{part:d[n],d:.02});x+=s*.16;this.go(v,{x},.06,'out',0,.02);this.go(a,{x:x-s*.92},.06,'out',0,.02);this.wait(.095)});
    this.num(a,'whirl',-s*6.283,.12);this.pose(a,'kick',90);this.swing(a,{size:1.25,sq:.3,a0:-2,sweep:4.2,trail:'footR'});this.wait(.09);this.unspin(a);this.smack(a,v,.6,{part:d[3],pose:'curl'});this.wait(.04);this.fly(v,b.end[v].x,0,.34,{arc:.45});this.pose(v,'land',44,.3);this.fx(.32,()=>this.dust(this.F[v].x,10,s));this.wait(.3)}
  hit_spin(b){const{a,b:v}=b,s=this.dir(a),d=this.shareOf(b,[2,2,3]),x=this.P[v].x,e=b.end;
    this.smack(a,v,.35,{part:d[0]});this.wait(.08);this.num(a,'whirl',-s*6.283,.14);this.pose(a,'kick',70);this.swing(a,{size:1.4,sq:.3,a0:-2.4,sweep:5,trail:'footR'});this.wait(.12);this.unspin(a);this.smack(a,v,.35,{part:d[1]});this.go(v,{x:x+s*.2},.06);this.wait(.07);
    this.pose(a,'kickhi',90);this.num(a,'spin',s*.35,.07);this.swing(a,{size:1.6,sq:1.1,a0:-1.4,sweep:3.2,trail:'footR',y:.4});this.wait(.05);this.smack(a,v,.8,{part:d[2],ang:1.35,pose:'curl'});this.fx(0,()=>this.shot({y:1,r:5,a:s*.3,t:.7}));this.wait(.04);this.unspin(a,.05);
    this.fly(v,x+s*.5,2.3,.26);this.num(v,'spin',s*-6.283,.42,'out');this.wait(.24);this.pose(a,'land',30);this.fly(v,e[v].x,e[v].y,.3,{ease:'in'});this.unspin(v,.3);this.wait(.24)}
  hit_slam(b){const{a,b:v}=b,s=this.dir(a),d=this.shareOf(b,[5,2,2,2,4]),x=this.P[v].x,e=b.end,M=(e[0].x+e[1].x)/2;
    this.smack(a,v,.9,{part:d[0],pose:'hurt2',ang:-1.2,h:.5});this.go(v,{x,y:0},.05);this.go(a,{y:0},.05);this.wait(.04);this.ground(x+s*.1,1);this.wait(.12);
    // bounce, then chase into the air
    this.fly(v,x+s*.35,2.2,.24);this.num(v,'spin',-s*6.283,.4,'out');this.pose(a,'land',60);this.wait(.17);let side=-s;
    [.2,.16,.16].forEach((w,n)=>{const vx=x+s*.35+side*-.12*n,vy=2.1+n*.12;if(n===0)this.dash(a,vx+side*.8,vy,.1,{face:-side});else{this.blink(a,vx+side*.8,vy);this.face(a,-side)}this.wait(n?.055:.09);this.pose(a,['kick','round','upper'][n],110);this.swing(a,{size:1.2,sq:.5,ang:rnd(-.6,.6),trail:n?'foreR':'footR'});this.wait(.025);this.smack(a,v,.35,{part:d[1+n]});this.go(v,{x:vx-side*.15,y:vy+.1},.06);this.unspin(v);this.wait(.085);side=-side});
    const ds=Math.sign(e[v].x-e[a].x)||s;this.blink(a,e[a].x,e[a].y+.15);this.face(a,ds);this.wait(.06);this.pose(a,'elbow',90);this.go(v,{x:e[a].x+ds*.85,y:e[v].y},.03);this.swing(a,{size:1.6,sq:.8,thick:.6,trail:'foreR'});this.wait(.04);this.smack(a,v,.85,{part:d[4],pose:'curl'});this.fx(0,()=>this.slowmo(.35,.3));this.wait(.05);this.fly(v,e[v].x,e[v].y,.22);this.pose(a,'air',16,.08);this.wait(.22)}
  hit_late(b){ // step through them, a beat of silence, then every cut lands at once
    const{a,b:v}=b,s=this.dir(a),d=this.shareOf(b,[1,1,1,1,1,5]),x=this.P[v].x,y=this.P[v].y,e=b.end;
    this.at(0,()=>{this.F[a].set('cut',120)});this.dash(a,x+s*2.1,y>.6?.0:0,.06,{pose:'cut'});this.pose(v,'hurt2',50,.03);
    this.fx(.02,()=>{put(slashes,new V(x,y+1,.2),{size:2.6,ang:s>0?0:Math.PI,a0:-2.7,sweep:5.2,sq:.1,thick:.8,col:HOT.white,col2:HOT.cyan,life:.4});this.lines(1,.2,s,0);this.shot({a:s*.3,r:5.6,y:1.2,x:x+s*.7,t:1.2})});
    this.pose(a,'cut',80,.05);this.wait(.1);this.fx(0,()=>{this.dim(.82,.42);const V_=this.F[v];V_.white=1});this.pose(v,'star',60);this.wait(.3);this.pose(a,'sheath',14);this.fx(0,()=>{this.F[v].white=0});
    for(let n=0;n<5;n++){this.fx(0,()=>{put(slashes,new V(x+rnd(-.2,.2),y+1+rnd(-.3,.3),.25),{size:1.7,ang:n*1.25+rnd(0,.5),a0:-2.6,sweep:5,sq:.12,thick:.75,col:HOT.white,col2:colorOf(this.F[a])[0],life:.26})});this.smack(a,v,.22,{part:d[n],pose:n%2?'hurt':'hurt2'});this.wait(.048)}
    this.smack(a,v,1,{part:d[5],pose:'curl'});this.wait(.05);this.fly(v,(x+e[v].x)/2,2.1,.24);this.num(v,'spin',s*6.283,.46);this.wait(.24);this.fly(v,e[v].x,e[v].y,.26,{ease:'in'});this.unspin(v,.26);this.go(a,{x:e[a].x},.3,'io');this.wait(.24)}
  hit_grab(b){const{a,b:v}=b,s=this.dir(a),d=this.shareOf(b,[1,1,1,3]),x=this.P[a].x+s*.1,y=this.P[a].y,e=b.end;
    this.smack(a,v,.2,{part:d[0],pose:'curl2'});this.fx(0,()=>this.shot({r:4,a:s*.4,t:.8}));this.wait(.08);
    // giant swing: both turn about the thrower
    const T=.42,W=2.25;this.pose(a,'grab',40);this.num(a,'whirl',-s*6.283*W,T,'in');this.pose(v,'curl2',40);this.P[v]={x:x-s*.9,y:y+.35};
    this.at(0,()=>{const A=this.F[a],B=this.F[v];this.tw=this.tw.filter(q=>q.f!==B);this.tw.push({f:B,a:{},b:{},t:0,d:T,e:E.in,arc:0,fn:p=>{const g=(s>0?0:Math.PI)-s*6.283*W*p*-1;B.x=A.x+Math.cos(g)*1.0;B.z=Math.sin(g)*1.0*-s;B.y=y+.25+p*.35;if(!this.ghost&&Math.random()<.5)after(B,.18,.35)}})});
    this.fx(.1,()=>{this.lines(.5,.35,0,1,1);put(rings,new V(x,.06,0),{size:2.2,flat:1,col:HOT.white,life:.4})});this.wait(T);this.unspin(a);this.at(0,()=>{this.F[v].z=0});
    this.face(a,-s);this.pose(a,'toss',80);this.fx(0,()=>{snd.dash();this.lines(.8,.25,-s,.5)});this.fly(v,x-s*1.7,2.2,.16,{ease:'out'});this.num(v,'spin',s*6.283,.2);this.wait(.16);this.unspin(v,.05);
    this.blink(a,x-s*1.0,2.35);this.face(a,-s);this.wait(.07);this.pose(a,'axe',90);this.num(a,'spin',s*6.283,.12);this.swing(a,{size:1.6,a0:2.3,sweep:-3.6,sq:1,trail:'footR'});this.wait(.08);this.unspin(a);this.smack(a,v,.35,{part:d[1]});this.wait(.05);
    this.smack(a,v,.8,{part:d[2]+d[3],pose:'curl',ang:-1.2});this.wait(.05);this.fly(v,e[v].x,0,.13,{ease:'in'});this.wait(.13);this.ground(e[v].x,.55);this.pose(v,'down',50);this.wait(.06);this.go(v,{x:e[v].x,y:0},.3,'lin',.6);this.pose(v,'land',30,.22);this.go(a,{x:e[a].x,y:0},.28,'in');this.pose(a,'land',40,.2);this.fx(.28,()=>this.dust(e[a].x,8));this.wait(.3)}
  hit_reel(b){const{a,b:v}=b,s=this.dir(a),d=this.shareOf(b,[1,1,1,1,3]),y=this.P[v].y,e=b.end;let x=this.P[v].x;
    this.fx(0,()=>{const m=reel(.42);add(m,(t,dt,m)=>{const f=this.F[v];m.position.set(f.x-s*.35,f.y+1.05,.15);m.rotation.z-=s*dt*46;m.scale.setScalar(.42+t*.5)},.36)});
    for(let n=0;n<4;n++){this.smack(a,v,.2,{part:d[n]});x+=s*.1;this.go(v,{x},.05);this.wait(.085)}
    this.fx(0,()=>{const f=this.F[v];f.mid(vA);snd.coin();burst(vA.clone(),34,{v:11,col:[HOT.gold,HOT.gold,HOT.white],size:.11,life:.9,g:12,sp:20,up:3});this.cb.note?.(a,b.sym||'')});this.smack(a,v,.75,{part:d[4],pose:'curl'});this.wait(.05);
    this.fly(v,e[v].x,e[v].y,.4,{arc:.9});this.num(v,'spin',s*-6.283,.36);this.unspin(v,.37);if(!e[v].y)this.pose(v,'land',44,.36);this.pose(a,'idle',12,.15);this.wait(.38)}
  hit_bubble(b){const{a,b:v}=b,s=this.dir(a),d=this.shareOf(b,[1,1,2]),e=b.end,W=['Hala!','Totoo ba?','Grabe!'];
    W.forEach((w,n)=>{this.fx(0,()=>{const m=bubble(w,1.1+n*.3,n===2?'#ffd9ec':'#fff6e2'),f=this.F[v];const X=f.x+[-.7,.75,0][n],Y=f.y+[1.5,1.75,2.2][n];add(m,(t,dt,m)=>{const k=Math.min(1,t*11),u=1.1+n*.3;m.position.set(X,Y+t*.3,.5);m.scale.set(u*k*(1+.12*Math.sin(t*50)*Math.exp(-t*9)),u*.586*k,1);m.material.opacity=clamp((.75-t)*5,0,1)},.75)});this.smack(a,v,n<2?.3:.65,{part:d[n],pose:n%2?'hurt2':'hurt'});this.wait(.13)});
    this.fly(v,e[v].x,e[v].y,.34,{arc:.5});this.pose(v,'land',40,.28);this.pose(a,'idle',12,.1);this.wait(.34)}
  hit_coins(b){const{a,b:v}=b,s=this.dir(a),d=this.shareOf(b,[1,1,1,1,1,2]),e=b.end;let x=this.P[v].x;for(let n=0;n<5;n++){this.smack(a,v,.16,{part:d[n],h:rnd(-.3,.5)});this.fx(0,()=>snd.coin());x+=s*.08;this.go(v,{x},.05);this.wait(.055)}this.smack(a,v,.6,{part:d[5],pose:'curl'});this.wait(.04);this.fly(v,e[v].x,e[v].y,.36,{arc:.7});this.num(v,'spin',s*6.283,.33);this.unspin(v,.34);this.pose(v,'land',44,.32);this.pose(a,'idle',12,.15);this.wait(.36)}
  hit_gust(b){const{a,b:v}=b,s=this.dir(a),d=this.shareOf(b,[1,1,2]),e=b.end;this.smack(a,v,.3,{part:d[0]});this.fx(0,()=>this.lines(1,.5,s,.12));this.wait(.05);this.fly(v,this.P[v].x+s*.8,1.3,.16);this.num(v,'spin',s*12.566,.62);this.wait(.15);this.smack(a,v,.2,{part:d[1],pose:'curl2'});this.wait(.06);this.smack(a,v,.5,{part:d[2],pose:'curl'});this.wait(.04);this.fly(v,e[v].x,e[v].y,.42,{arc:.5});this.unspin(v,.43);this.pose(v,'land',44,.38);this.pose(a,'idle',12,.15);this.wait(.42)}

  superIntro(b){const a=b.a,s=this.dir(a);this.fx(0,()=>{stage.fire('super');this.shot({a:-s*.75,r:2.5,y:1.0,x:this.P0(a),t:.85,ty:1.3+this.F[a].y});this.lines(.8,.8,0,1,1)});this.pose(a,'call',30);this.flashOut(a,.8);this.shout(a,b.m.name,1.1);
    this.fx(.05,()=>{const f=this.F[a],c=colorOf(f);for(let k=0;k<3;k++)put(rings,f.mid(new V),{size:2.2,col:c[k%2],life:.5,wait:k*.13,thick:.25});});
    this.fx(.56,()=>{const f=this.F[a],c=colorOf(f);f.mid(vA);put(wedges,vA.clone(),{size:2.6,col:c[0],col2:c[1],life:.45});burst(vA.clone(),40,{v:12,col:c,size:.09,life:.7,g:2});snd.boom();this.punch(.12,.08,f.x,1.2)});this.wait(.84)}
  P0(i){return this.F[i].x}
  hit_rush(b){ // vanish, then strike from every side while they never touch the ground
    const{a,b:v}=b,s=this.dir(a),soap=b.m.id==='laundry',H=10,w=Array(H).fill(1).concat(6),d=this.shareOf(b,w),e=b.end;let x=clamp(this.P[v].x,-3,3);
    this.dash(a,this.P[v].x-s*.85,this.P[v].y,.09);this.wait(.08);this.pose(a,'upper',100);this.smack(a,v,.5,{part:d[0],ang:1.4,d:.02,pose:'curl'});this.swing(a,{size:1.6,sq:1.2,a0:-1.5,sweep:3.2,trail:'foreR'});this.wait(.07);this.fly(v,x,1.7,.14);this.wait(.11);
    this.fx(0,()=>{this.dim(.7,1.6);this.shot({r:4.7,a:.15,t:2,y:1.9});this.lines(.55,1.3,0,1,1)});const ps=['kick','jabR','axe','elbow','round','jabL','kickhi','cut','over'];
    for(let n=1;n<H;n++){const g=n*2.4+.4,ox=Math.cos(g)*1.05,oy=Math.sin(g)*.75,T=n<5?.105:.07;this.blink(a,x+ox,Math.max(.1,1.75+oy),{gone:.025,fast:1});this.face(a,ox>0?-1:1);this.pose(a,ps[n%9],140,.01);this.wait(.034);
      this.fx(0,()=>put(slashes,new V(x+ox*.35,2.65+oy*.3,.3),{size:1.35,ang:g+Math.PI,a0:-1.5,sweep:3.2,sq:.55,thick:.6,col:soap?HOT.soap:HOT.gold,col2:soap?HOT.violet:HOT.fire,life:.26}));if(soap)this.fx(0,()=>burst(new V(x,2.6,.2),5,{v:4,col:HOT.soap,size:.1,life:.8,g:-1,drag:2,sp:3}));
      this.smack(a,v,.22,{part:d[n],pose:n%2?'curl2':'star'});this.go(v,{x:x-ox*.12,y:1.7+n*.05-oy*.05},.05);this.wait(T-.034)}
    // finisher from above
    this.blink(a,x-s*.25,3.0);this.face(a,s);this.pose(a,'over',80);this.pose(v,'star',50);this.fx(0,()=>{this.slowmo(.25,.32);this.shot({r:5.2,y:.6,a:-s*.3,t:.9});this.F[a].white=1});this.wait(.13);this.fx(0,()=>{this.F[a].white=0});this.pose(a,'smash',110);this.go(a,{y:2.35},.05,'in');this.swing(a,{size:2.2,a0:2.4,sweep:-3.8,sq:1.1,thick:.6,trail:'foreR'});this.wait(.045);this.smack(a,v,1,{part:d[H],pose:'curl',ang:-1.57});this.wait(.04);
    this.fly(v,x+s*.3,0,.09,{ease:'in'});this.wait(.09);this.ground(x+s*.3,1.3);this.pose(v,'down',60);this.wait(.16);this.go(v,{x:e[v].x,y:0},.5,'lin',.9);this.num(v,'spin',-s*6.283,.45);this.pose(v,'curl2',30);this.unspin(v,.46);this.pose(v,'land',40,.44);this.go(a,{x:e[a].x,y:0},.36,'in');this.pose(a,'land',50,.3);this.fx(.36,()=>this.dust(e[a].x,12));this.wait(.52)}
  hit_jackpot(b){const{a,b:v}=b,s=this.dir(a),d=this.shareOf(b,[2,2,2,1,1,1,1,5]),x=clamp(this.P[v].x,-3,3),e=b.end;
    this.pose(a,'call',30);this.fx(0,()=>{this.shot({r:6.4,y:1.1,a:.1,x,ty:1.9,t:1.9});this.dim(.62,1.7)});this.go(v,{x,y:0},.1);this.pose(v,'guard',40);
    [-1.15,1.15,0].forEach((o,n)=>{this.fx(0,()=>{const m=reel(n===2?1.0:.85);const at=.2;add(m,(t,dt,m)=>{const p=Math.min(1,t/at);m.position.set(x+o*1.35,(n===2?1.0:.85)+(1-p*p*p)*6+(n===2&&t>at?2.05+Math.sin(t*9)*.05:0)*clamp((t-at)*5,0,1),n===2?-.6:-.5);const lock=.62+n*.13;if(t<lock)m.rotation.z-=dt*30;else m.rotation.z+=(Math.round(m.rotation.z/6.2832)*6.2832-m.rotation.z)*Math.min(1,dt*30)},1.55-n*.2)});this.wait(.2);this.smack(a,v,n===2?.6:.45,{part:d[n],pose:n%2?'hurt':'hurt2'});this.ground(x+o*1.1,.4);this.wait(.06)});
    this.pose(v,'star',50);this.go(v,{y:1.2},.3);this.wait(.26);[0,1,2].forEach(n=>{this.fx(0,()=>{snd.coin();this.punch(.05,.03)});this.shout(a,['7','7 7','7 7 7'][n],.35);this.wait(.13)});
    this.fx(0,()=>{for(let k=0;k<4;k++)setTimeout(()=>{for(let j=0;j<45;j++)shard(vA.set(x+rnd(-1.6,1.6),rnd(.4,1.4),rnd(-.6,.8)),vB.set(rnd(-4,4),rnd(5,13),rnd(-2,3)).clone(),{col:j%5?HOT.gold:HOT.white,size:rnd(.09,.17),life:rnd(.8,1.5),g:15,drag:.6,sp:rnd(10,26)})},k*60)});
    for(let n=0;n<4;n++){this.smack(a,v,.25,{part:d[3+n],pose:n%2?'curl':'star',h:rnd(-.4,.5)});this.go(v,{y:1.4+n*.25},.07);this.wait(.08)}
    this.smack(a,v,1,{part:d[7],pose:'curl',ang:1.57});this.fx(0,()=>{for(let k=0;k<3;k++)put(wedges,new V(x,2,.2),{size:2.4+k*.7,ang:k,col:HOT.gold,col2:HOT.fire,life:.5,wait:k*.06})});this.wait(.05);this.fly(v,e[v].x,0,.5,{arc:1.5,ease:'lin'});this.num(v,'spin',-s*12.566,.48);this.unspin(v,.49);this.pose(v,'down',50,.48);this.pose(a,'win',12,.1);this.wait(.5);this.ground(e[v].x,.4);this.wait(.14)}
  hit_town(b){const{a,b:v}=b,s=this.dir(a),W=['Uy!','Balita ko…','Weh?','Siya pala!','Grabe siya!'],d=this.shareOf(b,[1,1,1,1,1,4]),x=clamp(this.P[v].x,-3,3),e=b.end;
    this.pose(a,'elbow',20);this.go(v,{x,y:.5},.2);this.pose(v,'dizzy',30);this.fx(0,()=>{this.shot({r:6,y:1.5,a:-.1,x,ty:1.8,t:2});this.dim(.68,1.9)});
    W.forEach((w,n)=>{const g=n*1.257+.6,ox=Math.cos(g)*1.9,oy=1.75+Math.sin(g)*1.15;this.fx(0,()=>{const m=bubble(w,1.7,n%2?'#ffd9ec':'#fff6e2');add(m,(t,dt,m)=>{const k=Math.min(1,t*9),pull=clamp((t-(.95-n*.11))*7,0,1);m.position.set(x+ox*(1-pull),oy+(1.5-oy)*pull,.4);const u=1.7*k*(1-pull*.55);m.scale.set(u,u*.586,1);return pull<1},3);snd.swish()});this.pose(v,n%2?'hurt':'dizzy',30);this.face(v,n%2?1:-1);this.wait(.11)});
    this.wait(.42);for(let n=0;n<5;n++){this.fx(0,()=>{put(wedges,new V(x+rnd(-.3,.3),1.7+rnd(-.3,.3),.4),{size:1.3,ang:n,col:HOT.pink,col2:HOT.violet,life:.25})});this.smack(a,v,.28,{part:d[n],pose:n%2?'star':'curl'});this.go(v,{y:.7+n*.16},.06);this.wait(.1)}
    this.smack(a,v,1,{part:d[5],pose:'curl'});this.fx(0,()=>{const m=bubble('CONFIRMED!',3.3,'#ffe27a');add(m,(t,dt,m)=>{const k=Math.min(1,t*14),u=3.3*(1+Math.exp(-t*14)*.7);m.position.set(x,2.5,.9);m.scale.set(u*k,u*k*.586,1);m.material.rotation=.09;m.material.opacity=clamp((.85-t)*5,0,1)},.85);put(wedges,new V(x,1.8,.2),{size:3,col:HOT.pink,col2:HOT.violet,life:.5})});this.wait(.05);this.fly(v,e[v].x,0,.46,{arc:1.3,ease:'lin'});this.num(v,'spin',-s*6.283,.44);this.unspin(v,.45);this.pose(v,'down',50,.44);this.pose(a,'win',12,.1);this.wait(.46);this.ground(e[v].x,.4);this.wait(.14)}

  /* ---------- attacks that get stopped ---------- */
  incoming(b){const st=b.m.style;if(b.m.kind==='super')this.superIntro(b);if(['reel','bubble','coins','gust'].includes(st))this.shoot(b);else if(st==='jackpot'||st==='town'){this.shootBig(b)}else if(st==='late'){this.strike(b);const s=this.dir(b.a);this.dash(b.a,this.P[b.b].x-s*.8,this.P[b.b].y,.07,{pose:'cut'});this.swing(b.a,{size:1.8,sq:.2,a0:-2.5,sweep:5,col:HOT.white});this.wait(.05)}else if(st==='rush'){this.dash(b.a,this.P[b.b].x-this.dir(b.a)*.85,this.P[b.b].y,.09);this.wait(.08)}else this.strike(b)}
  shootBig(b){const x=this.P[b.b].x,j=b.m.style==='jackpot';this.fx(0,()=>{for(let n=0;n<3;n++){const m=j?reel(.7):bubble(['Uy!','Weh?','Grabe!'][n],1.6);const ox=(n-1)*1.1;add(m,(t,dt,m)=>{const p=Math.min(1,t/.26);m.position.set(x+ox,1.4+(1-p*p)*5,.1);if(j)m.rotation.z-=dt*30;if(t>.26&&!m.userData.b){m.userData.b=1;burst(m.position.clone(),22,{v:9,col:j?[HOT.gold]:[HOT.pink,HOT.violet],size:.1,life:.6,g:9,sp:12})}},.3)}});this.wait(.26)}
  do_block(b){this.incoming(b);const{a,b:v}=b,s=this.dir(a),phys=b.m.kind==='strike'||b.m.style==='rush',n=b.m.kind==='super'?6:b.m.heavy?1:3,ps=['jabL','kick','elbow','round','axe','jabR'],T=this.P[v];
    this.pose(v,b.vs.h==='low'?'guardlo':'guard',90);for(let k=0;k<n;k++){const big=k===n-1;if(k&&phys){this.pose(a,ps[k%6],120);this.swing(a,{size:.95,sq:.4,life:.18})}this.wait(.03);
      this.fx(0,()=>{const f=this.F[v];f.mid(vA);vA.x-=s*.42;vA.y+=.3;const p=vA.clone();put(slashes,p,{size:big?1.15:.75,ang:s>0?Math.PI:0,a0:-1.3,sweep:2.6,thick:.35,col:HOT.cyan,col2:HOT.blue,life:.24});burst(p,big?20:9,{dir:s>0?Math.PI:0,wide:2.2,v:8,col:[HOT.cyan,HOT.white],size:.06,life:.35});snd.guard();f.squash=.12;f.flash=.35;this.hold(big?.09:.04);this.punch(big?.07:.03,big?.06:.02,p.x,p.y);if(big){put(rings,p,{size:1.7,col:HOT.cyan,life:.3});this.cb.hit?.(a,v,b.dmg,0,p,.1);this.cb.note?.(v,'Blocked')}});
      T.x+=s*.12;this.go(v,{x:T.x},.05);if(phys)this.go(a,{x:T.x-s*.9},.05);this.wait(.07)}
    this.go(v,{x:b.end[v].x},.3);this.fx(0,()=>this.dust(this.F[v].x,10,s));this.go(a,{x:b.end[a].x,y:0},.26,'hang',phys?.5:0);if(phys){this.pose(a,'back',36);this.num(a,'spin',s*6.283,.25);this.unspin(a,.26);this.pose(a,'land',44,.24)}this.wait(.32)}
  do_parry(b){this.incoming(b);const{a,b:v}=b,s=this.dir(a),phys=b.m.kind==='strike'||b.m.style==='rush';
    this.pose(v,'parry',160);this.wait(.02);
    this.fx(0,()=>{const f=this.F[v];f.mid(vA);vA.x-=s*.4;vA.y+=.35;const p=vA.clone();f.white=1;snd.parry();this.dim(.86,.42);this.hold(.26);put(wedges,p,{size:2.7,ang:rnd(0,6),col:HOT.cyan,col2:HOT.blue,life:.55});put(rings,p,{size:2.6,col:HOT.white,life:.4});burst(p,46,{v:11,col:[HOT.cyan,HOT.blue,HOT.white],size:.09,life:.7,g:0,drag:2.6});this.shot({r:3.9,a:s*.45,y:1.3,t:.7});this.punch(.13,.07,p.x,p.y);this.cb.note?.(v,'Parry!');this.impact(.06)});
    this.wait(.07);this.fx(.03,()=>{this.F[v].white=0});
    if(phys){ // the counter: one clean push that sends them tumbling
      this.pose(a,'star',70);this.wait(.1);this.pose(v,'kick',90);this.swing(v,{size:1.3,sq:.4,col:HOT.cyan,col2:HOT.blue,trail:'footR'});this.wait(.05);this.fx(0,()=>{const f=this.F[a];f.flash=.6;f.mid(vA);burst(vA.clone(),14,{v:8,col:HOT.cyan});snd.hit(.3);this.punch(.06,.05,f.x,1)});this.fly(a,b.end[a].x-s*.2,0,.36,{arc:.9});this.num(a,'spin',s*6.283,.34);this.unspin(a,.35);this.pose(a,'dizzy',30,.36);this.wait(.4)}
    else this.wait(.24)}
  do_dodge(b){const{a,b:v}=b,s=this.dir(a),x=this.P[v].x,phys=['strike','grab'].includes(b.m.kind)||b.m.style==='rush';this.incoming(b);
    this.fx(0,()=>{after(this.F[v],.6,.85);after(this.F[v],.45,.6,1);this.slowmo(.22,.26);this.dim(.45,.3);snd.swish();this.cb.note?.(v,'Dodged!')});
    if(phys){this.pose(v,'lean',90);this.go(v,{z:.75},.05);this.go(a,{x:x+s*.35},.12);this.pose(a,'cut',60);this.swing(a,{size:1.4,sq:.3});this.wait(.1);this.blink(v,b.end[v].x,0);this.go(v,{z:0},.02);this.go(a,{x:b.end[a].x,y:0},.16);this.face(v,Math.sign(b.end[a].x-b.end[v].x));this.pose(v,'land',60,.05);this.wait(.24)}
    else{this.pose(v,'ball',70);this.blink(v,x-s*.4,1.4,{gone:.06});this.num(v,'spin',-s*6.283,.3);this.go(v,{x:b.end[v].x,y:0},.32,'in',0,.07);this.unspin(v,.38);this.pose(v,'land',60,.36);this.wait(.42)}}
  do_side(b){const{a,b:v}=b,s=this.dir(a);this.go(v,{z:1.15},.16,'out',.1,Math.max(0,b.m.style==='slam'?.24:.02));this.pose(v,'slide',50,.02);this.incoming(b);this.fx(0,()=>{after(this.F[v],.4,.7);this.cb.note?.(v,'Sidestep!')});if(b.m.style==='slam')this.ground(this.P[v].x-s*.4,.7);this.wait(.16);this.go(v,{x:b.end[v].x,z:0},.22,'io');this.go(a,{x:b.end[a].x,y:0},.2);this.wait(.24)}
  do_jump(b){const{a,b:v}=b,s=this.dir(a),up={...this.P[v]},phys=['strike','grab'].includes(b.m.kind);this.P[v]={x:up.x,y:0};
    this.fx(.05,()=>{this.cb.note?.(v,'Over it!');this.slowmo(.4,.2);this.shot({y:.7,a:.2,r:5.4,t:.7})});this.pose(v,'ball',60);this.num(v,'spin',-s*12.566,.42);this.unspin(v,.43);this.pose(v,'air',40,.42);if(!this.ghost)for(let k=1;k<6;k++)this.at(k*.07,()=>after(this.F[v],.2,.4));
    if(phys){this.dash(a,b.end[a].x,0,.13);this.wait(.1);this.pose(a,'cut',60);this.swing(a,{size:1.4,sq:.3,trail:'footR'});this.wait(.34)}else{this.shoot(b);this.wait(.2)}
    this.P[v]=up;this.go(v,{x:b.end[v].x,y:b.end[v].y},.1);this.wait(.06)}
  do_short(b){const{a}=b,s=b.sd||this.dir(a);if(s!==this.dir(a))this.face(a,s);if(['strike','grab'].includes(b.m.kind)||b.m.style==='rush'){if(b.m.kind==='super')this.superIntro(b);const x=b.end[a].x;if(b.m.style==='slam'){this.go(a,{x,y:0},.4,'lin',2.2);this.pose(a,'over',50);this.num(a,'spin',-s*6.283,.32);this.unspin(a,.33);this.pose(a,'smash',70,.33);this.swing(a,{d:.34,size:1.6,a0:2.2,sweep:-3.3,sq:1});this.wait(.4);this.ground(x+s*.4,.5)}else{this.dash(a,x,0,.13);this.wait(.11);this.pose(a,'cut',70);this.swing(a,{size:1.4,sq:.35,trail:'foreR'})}this.wait(.26)}
    else{this.shoot(b,this.P[a].x+s*Math.min(b.m.range,6)*.9);this.wait(.2)}}

  /* ---------- clock ---------- */
  tick(dt){if(this.done)return 0;let k=1;
    if(this.stop>0){this.stop-=dt;k=.02}else if(this.slowT>0){this.slowT-=dt;k=this.slow}
    if(still)k=1;const d=dt*k*(this.rate||1);this.t+=d;
    while(this.q.length&&this.q[0][0]<=this.t)this.q.shift()[1]();
    for(let i=this.tw.length-1;i>=0;i--){const q=this.tw[i];q.t+=d;const p=q.d>0?Math.min(1,q.t/q.d):1,e=q.e(p);if(q.fn)q.fn(e);for(const n in q.b)q.f[n]=q.a[n]+(q.b[n]-q.a[n])*e;if(q.arc)q.f.y=(q.a.y!==undefined?q.a.y+(q.b.y-q.a.y)*e:0)+q.arc*4*p*(1-p);if(p>=1)this.tw.splice(this.tw.indexOf(q),1)}
    for(const f of this.F){f.update(d);f.flash=Math.max(0,f.flash-dt*9)}
    if(this.t>=this.end&&!this.q.length){this.done=true;this.cb.done?.()}
    return d}
}
/* Screen effects and pools run once per frame, on the slowed clock where it matters. */
function tickFx(show,dt,d){
  slashes.tick(d);wedges.tick(d);rings.tick(d);shardTick(d);trails.forEach(t=>t.tick(d));echoTick(d);propTick(d);
  for(const m of cracks)if(m.visible){m.userData.t-=dt;m.material.opacity=Math.min(.95,m.userData.t*.6);if(m.userData.t<=0)m.visible=false}
  const s=show;s.dimT=(s.dimT||0)-dt;const dv=s.dimT>0?s.dimV:0,o=sheet.material;o.opacity+=((still?dv*.5:dv)-o.opacity)*(1-Math.exp(-dt*(s.impT>0?200:dv?30:11)));sheet.visible=o.opacity>.01;
  s.zoom=(s.zoom||0)*Math.exp(-dt*9);post.zoom.value=still?0:s.zoom;s.lineT=(s.lineT||0)-dt;post.lines.value+=((s.lineT>0?s.lineV:0)-post.lines.value)*(1-Math.exp(-dt*22));
  s.impT=(s.impT||0)-dt;post.imp.value=s.impT>0?1:0;stage.shake*=Math.exp(-dt*9);if(stage.shake<.002)stage.shake=0;stage.fov*=Math.exp(-dt*7);
}
function clearFx(){slashes.clear();wedges.clear();rings.clear();S.forEach((s,i)=>{s.l=0;shards.setMatrixAt(i,zero)});shards.instanceMatrix.needsUpdate=true;trails.forEach(t=>{t.t=0;t.h=[];t.m.visible=false});for(const k in echo)echo[k].a.forEach(e=>{e.t=0;e.m.forEach(m=>m.visible=false)});props.splice(0).forEach(q=>scene.remove(q.m));cracks.forEach(m=>m.visible=false);sheet.material.opacity=0;sheet.visible=false;Object.assign(stage,{shake:0,fov:0,roll:0});post.zoom.value=post.lines.value=post.imp.value=0}
return{Show,opt,tickFx,clearFx,trapMesh,audio,snd};
};
