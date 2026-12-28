/* The Graveyard Shift stage: painted BPO floor, lights, post-processing and camera. */
{
const $=id=>document.getElementById(id);
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const phone=matchMedia('(pointer:coarse)').matches;

/* ---------- helpers ---------- */
let seed=4242;
const R=()=>{seed=seed*16807%2147483647;return (seed-1)/2147483646};
const rr=(a,b)=>a+R()*(b-a), pick=a=>a[Math.floor(R()*a.length)], clamp=(v,a,b)=>Math.min(b,Math.max(a,v)), mix=(a,b,t)=>a+(b-a)*t;
function canvas(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);return c}
function tex(w,h,draw){const t=new THREE.CanvasTexture(canvas(w,h,draw));t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}

/* A tiling sheet of bristly strokes. Each colour channel is an independent stroke pattern:
   red drives value, green drives warm/cool, blue breaks up the edges of light. */
function brushSheet(){
  const S=1024,c=canvas(S,S,g=>{
    g.fillStyle='rgb(128,128,128)';g.fillRect(0,0,S,S);g.lineCap='round';
    for(let i=0;i<2600;i++){
      const big=i<900,x=R()*S,y=R()*S,a=rr(-.5,.5)+(R()<.25?1.3:0),L=big?rr(90,230):rr(30,110),W=big?rr(18,42):rr(5,16);
      const col=[0,0,0].map(()=>Math.floor(clamp(128+(R()+R()-1)*150,0,255)));
      const n=Math.ceil(W/2.6),dx=Math.cos(a),dy=Math.sin(a),bend=rr(-18,18);
      for(let k=0;k<n;k++){
        const o=(k/n-.5)*W,s=rr(0,.16),e=rr(.8,1),j=rr(-14,14);
        g.strokeStyle=`rgba(${col[0]+j|0},${col[1]+j|0},${col[2]+j|0},${rr(.25,.7)})`;g.lineWidth=rr(1.4,3.6);
        const x0=x-dy*o+dx*L*s,y0=y+dx*o+dy*L*s,x1=x-dy*o+dx*L*e,y1=y+dx*o+dy*L*e,mx=(x0+x1)/2-dy*bend,my=(y0+y1)/2+dx*bend;
        for(const ox of[-S,0,S])for(const oy of[-S,0,S]){
          if(Math.max(x0,x1)+ox<-30||Math.min(x0,x1)+ox>S+30||Math.max(y0,y1)+oy<-30||Math.min(y0,y1)+oy>S+30)continue;
          g.beginPath();g.moveTo(x0+ox,y0+oy);g.quadraticCurveTo(mx+ox,my+oy,x1+ox,y1+oy);g.stroke();
        }
      }
    }
  });
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t;
}

/* Collects coloured shapes into one mesh. Boxes have chamfered edges painted lighter, like hand-picked highlights. */
class Kit{
  constructor(){this.p=[];this.n=[];this.c=[];this.m=new THREE.Matrix4();this.v=new THREE.Vector3()}
  at(x,y,z,ry,fn,rx=0,rz=0,s=1){const old=this.m.clone();this.m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')),new THREE.Vector3(s,s,s)));fn();this.m=old}
  tri(a,b,c,col,ka=1,kb=ka,kc=ka){
    const w=[a,b,c].map(q=>new THREE.Vector3(...q).applyMatrix4(this.m));
    const nn=w[1].clone().sub(w[0]).cross(w[2].clone().sub(w[0])).normalize(),k=[ka,kb,kc];
    w.forEach((q,i)=>{this.p.push(q.x,q.y,q.z);this.n.push(nn.x,nn.y,nn.z);this.c.push(col.r*k[i],col.g*k[i],col.b*k[i])});
  }
  poly(vs,col,k,C=[0,0,0]){
    const a=new THREE.Vector3(...vs[0]),n=new THREE.Vector3(...vs[1]).sub(a).cross(new THREE.Vector3(...vs[2]).sub(a));
    const mid=vs.reduce((s,q)=>[s[0]+q[0]/vs.length,s[1]+q[1]/vs.length,s[2]+q[2]/vs.length],[0,0,0]);
    if(n.x*(mid[0]-C[0])+n.y*(mid[1]-C[1])+n.z*(mid[2]-C[2])<0)vs=vs.slice().reverse();
    for(let i=1;i<vs.length-1;i++)this.tri(vs[0],vs[i],vs[i+1],col,k(vs[0]),k(vs[i]),k(vs[i+1]));
  }
  box(x,y,z,w,h,d,color,o={}){
    const col=new THREE.Color(color).multiplyScalar(o.k||1),hx=w/2,hy=h/2,hz=d/2,c=Math.min(o.c??.018,hx*.45,hy*.45,hz*.45),j=rr(.93,1.07);
    const g=q=>j*mix(.7,1.08,clamp(q[1]/h+.5,0,1)),e=q=>g(q)*1.5+.03,top=()=>j*1.14;
    this.at(x,y,z,o.ry||0,()=>{
      const X=(a,b,s)=>[a*hx,b*(hy-c),s*(hz-c)],Y=(a,b,s)=>[a*(hx-c),b*hy,s*(hz-c)],Z=(a,b,s)=>[a*(hx-c),b*(hy-c),s*hz],s=[-1,1];
      for(const a of s){
        this.poly([X(a,-1,-1),X(a,1,-1),X(a,1,1),X(a,-1,1)],col,g);
        this.poly([Y(-1,a,-1),Y(1,a,-1),Y(1,a,1),Y(-1,a,1)],col,a>0?top:g);
        this.poly([Z(-1,-1,a),Z(1,-1,a),Z(1,1,a),Z(-1,1,a)],col,g);
        for(const b of s){
          this.poly([X(a,b,-1),X(a,b,1),Y(a,b,1),Y(a,b,-1)],col,b>0?e:g);
          this.poly([X(a,-1,b),X(a,1,b),Z(a,1,b),Z(a,-1,b)],col,e);
          this.poly([Y(-1,a,b),Y(1,a,b),Z(1,a,b),Z(-1,a,b)],col,a>0?e:g);
          for(const f of s)this.poly([X(a,b,f),Y(a,b,f),Z(a,b,f)],col,e);
        }
      }
    },o.rx||0,o.rz||0);
  }
  geo(g,color,x=0,y=0,z=0,o={}){
    const col=new THREE.Color(color).multiplyScalar(o.k||1),q=g.index?g.toNonIndexed():g;q.computeBoundingBox();
    const P=q.attributes.position,N=q.attributes.normal,b=q.boundingBox,H=Math.max(.001,b.max.y-b.min.y),j=rr(.93,1.07);
    this.at(x,y,z,o.ry||0,()=>{
      const m=this.m.clone(),sc=o.s||[1,1,1];m.scale(new THREE.Vector3(...sc));const nm=new THREE.Matrix3().getNormalMatrix(m),v=this.v;
      for(let i=0;i<P.count;i++){
        const k=o.flat?1:j*mix(.7,1.12,(P.getY(i)-b.min.y)/H);
        v.fromBufferAttribute(P,i).applyMatrix4(m);this.p.push(v.x,v.y,v.z);
        v.fromBufferAttribute(N,i).applyMatrix3(nm).normalize();this.n.push(v.x,v.y,v.z);this.c.push(col.r*k,col.g*k,col.b*k);
      }
    },o.rx||0,o.rz||0);
  }
  cyl(x,y,z,r1,r2,h,color,o={}){this.geo(new THREE.CylinderGeometry(r1,r2,h,o.seg||12),color,x,y,z,o)}
  ball(x,y,z,r,color,o={}){this.geo(new THREE.SphereGeometry(r,o.seg||12,o.seg2||9),color,x,y,z,o)}
  tube(pts,r,color,o={}){this.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p))),o.n||18,r,5),color,0,0,0,{flat:1,...o})}
  geometry(){const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));return g}
  mesh(mat,shadow=true){const m=new THREE.Mesh(this.geometry(),mat);m.castShadow=m.receiveShadow=shadow;return m}
}

function start(){
const cv=$('c');
let gl;
try{gl=new THREE.WebGLRenderer({canvas:cv,antialias:false,powerPreference:'high-performance'})}
catch(e){$('msg').textContent='This stage needs WebGL, and this browser has it turned off. Try another browser or device.';return}
gl.shadowMap.enabled=true;gl.shadowMap.type=THREE.PCFSoftShadowMap;gl.autoClear=true;
const scene=new THREE.Scene();scene.background=new THREE.Color('#0a1426');scene.fog=new THREE.FogExp2('#1c3148',.016);
const cam=new THREE.PerspectiveCamera(42,1,.1,200);scene.add(cam);
const brush=brushSheet();

/* ---------- painted material ---------- */
function paint(o={},local=false){
  const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.78,metalness:0,...o});
  m.onBeforeCompile=s=>{
    s.uniforms.uB={value:brush};
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWp;varying vec3 vWn;')
      .replace('#include <begin_vertex>',`#include <begin_vertex>
vWp=${local?'position*1.7':'(modelMatrix*vec4(position,1.)).xyz'};vWn=normalize(mat3(modelMatrix)*normal);`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uB;varying vec3 vWp;varying vec3 vWn;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 bw=pow(abs(vWn),vec3(4.));bw/=bw.x+bw.y+bw.z;
        vec3 bt=texture2D(uB,vWp.zy*.5).rgb*bw.x+texture2D(uB,vWp.xz*.3).rgb*bw.y+texture2D(uB,vWp.xy*.5).rgb*bw.z;
        vec3 bs=texture2D(uB,vWp.zy*1.6+.3).rgb*bw.x+texture2D(uB,vWp.xz*1.1+.3).rgb*bw.y+texture2D(uB,vWp.xy*1.6+.3).rgb*bw.z;
        bt=mix(bt,bs,.4);
        diffuseColor.rgb*=.55+.9*bt.r;
        diffuseColor.rgb*=mix(vec3(.8,.95,1.2),vec3(1.2,1.03,.8),smoothstep(.3,.7,bt.g));`)
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(normal+(viewMatrix*vec4(bt-.5,0.)).xyz*.6);')
      .replace('#include <opaque_fragment>',`
        float pl=dot(outgoingLight,vec3(.3,.59,.11))+1e-4;
        float pq=log2(pl)*1.5+(bt.b-.5)*1.3,pf=floor(pq);
        outgoingLight*=mix(1.,exp2((pf+smoothstep(.2,.8,pq-pf))/1.5)/pl,.85);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey=()=>'paint'+local;
  return m;
}
const M=paint(),Mm=paint({roughness:.38,metalness:.35});
const glowMat=new THREE.MeshBasicMaterial({vertexColors:true,fog:false});

/* ---------- room ---------- (ceiling raised so fights can leave the ground) */
const W=12.6,ZB=-10.6,ZF=13.4,H=5.7;
const room=new Kit(),metal=new Kit(),glow=new Kit(),fix=new Kit();
const C={panel:'#48707c',panel2:'#6a5577',trim:'#8d9bb0',desk:'#c79a6c',desk2:'#8c7568',dark:'#232c40',plastic:'#39445c',wall:'#6b7a8c',col:'#8a8f98',cream:'#e6d8bd'};

const floorT=tex(2048,2048,(g,w,h)=>{
  const px=w/(2*W),py=h/(ZF-ZB);g.fillStyle='#2c3a5c';g.fillRect(0,0,w,h);
  for(let i=0;i<26;i++)for(let j=0;j<25;j++){
    const z=ZB+j+.5,lane=Math.abs(z)<3.1,k=rr(-7,7);
    g.fillStyle=lane?`hsl(${206+k*2},13%,${32+rr(-3.5,3.5)}%)`:`hsl(${222+k},24%,${((i+j)%2?20:25)+rr(-2,2)}%)`;
    g.fillRect(i*px,j*py,px+1,py+1);g.strokeStyle='rgba(12,18,38,.35)';g.lineWidth=2;g.strokeRect(i*px,j*py,px,py);
  }
  g.fillStyle='#e0a040';for(const z of[-3.15,3.05]){g.globalAlpha=.9;g.fillRect(0,(z-ZB)*py,w,.1*py)}
  g.globalAlpha=1;
  for(let i=0;i<60;i++){const x=R()*w,y=(rr(-3,3)-ZB)*py,r=rr(20,120);const q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,R()<.6?'rgba(190,205,225,.10)':'rgba(10,14,34,.16)');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(x-r,y-r,2*r,2*r)}
  const sx=(3.4+W)*px,sy=(2.1-ZB)*py;g.fillStyle='rgba(60,36,26,.55)';g.beginPath();g.ellipse(sx,sy,34,24,.4,0,7);g.fill();g.beginPath();g.ellipse(sx+44,sy+14,9,7,0,0,7);g.fill();
});
const floor=new THREE.Mesh(new THREE.PlaneGeometry(2*W,ZF-ZB),paint({map:floorT,vertexColors:false,roughness:.9}));
floor.rotation.x=-Math.PI/2;floor.position.z=(ZF+ZB)/2;floor.receiveShadow=true;scene.add(floor);

const ceilT=tex(1024,1024,(g,w,h)=>{
  g.fillStyle='#4a5873';g.fillRect(0,0,w,h);const s=w/20;
  for(let i=0;i<20;i++)for(let j=0;j<20;j++){g.fillStyle=`hsl(${212+rr(-9,9)},14%,${44+rr(-4,4)}%)`;g.fillRect(i*s+2,j*s+2,s-4,s-4)}
  for(let i=0;i<14;i++){const x=R()*w,y=R()*h,r=rr(14,50),q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(.4,'rgba(120,92,60,.25)');q.addColorStop(1,'rgba(120,92,60,0)');g.fillStyle=q;g.fillRect(x-r,y-r,2*r,2*r)}
  g.fillStyle='#080c18';g.fillRect(13*s,8*s,s,s);
});
const ceil=new THREE.Mesh(new THREE.PlaneGeometry(2*W,ZF-ZB),paint({map:ceilT,vertexColors:false,roughness:1}));
ceil.rotation.x=Math.PI/2;ceil.position.set(0,H,(ZF+ZB)/2);scene.add(ceil);

for(const s of[-1,1]){room.box(s*(W+.1),H/2,(ZF+ZB)/2,.2,H,ZF-ZB,C.wall,{c:.01});room.box(s*(W-.02),.09,(ZF+ZB)/2,.06,.18,ZF-ZB,C.dark);room.box(s*(W-.01),1.15,(ZF+ZB)/2,.05,.09,ZF-ZB,'#c98a4a')}
room.box(0,H/2,ZF+.1,2*W,H,.2,'#6a6f8e',{c:.01});room.box(0,.09,ZF-.02,2*W,.18,.06,C.dark);

/* window wall */
room.box(0,.24,ZB,2*W,.48,.3,'#46536e');room.box(0,.5,ZB+.1,2*W,.06,.5,C.trim);room.box(0,H-.2,ZB,2*W,.42,.3,'#3c4964');
for(let i=0;i<=12;i++)room.box(-W+i*2.1,H/2,ZB,i%3?.09:.16,H,.2,'#2b364e');
for(const y of[2.72,4.2])room.box(0,y,ZB,2*W,.07,.12,'#2b364e');
[[1,9],[2,5],[7,12],[10,7],[11,15]].forEach(([b,n])=>{const x=-W+b*2.1+1.05;for(let i=0;i<n;i++)room.box(x,H-.48-i*.1,ZB+.2,1.94,.018,.085,'#a9b3c2',{rx:.45,c:.004});metal.cyl(x+.8,H-1.4,ZB+.27,.008,.008,1.6,'#ddd')});

for(const x of[-7.35,7.35]){room.box(x,H/2,-9.5,.85,H,.85,C.col,{c:.05});room.box(x,.2,-9.5,.95,.4,.95,C.dark)}

/* ceiling lights */
const tubes=[];
for(const z of[-8.2,-4.4,0,4.4,8.8])for(const x of[-9,-4.5,0,4.5,9]){
  const k=new Kit();k.box(0,0,0,1.7,.05,.42,'#dff1ff',{k:z===0?3:2.1,c:.004});
  const m=k.mesh(glowMat.clone(),false);m.position.set(x,H-.035,z);scene.add(m);tubes.push(m);
  fix.box(x,H-.02,z,1.84,.06,.56,'#8894a8');
}
const badTube=tubes[6];
for(const x of[-6.7,2.2,6.8])for(const z of[-2.2,6])fix.box(x,H-.02,z,.62,.05,.62,'#6f7c92');
metal.tube([[4.4,H,-1.1],[4.3,H-.65,-1],[4.6,H-.85,-1.15],[4.75,H-.55,-1.05]],.014,'#15181f');metal.tube([[4.6,H,-1],[4.55,H-.4,-1.1],[4.4,H-.5,-1.05]],.011,'#8e2f2a');

/* ---------- screens ---------- */
const uis=[0,1,2,3,4].map(v=>tex(256,160,(g,w,h)=>{
  const bg=['#0e4d63','#12365e','#0d5a5c','#1b2f63','#0f4a70'][v];g.fillStyle=bg;g.fillRect(0,0,w,h);
  g.fillStyle='rgba(170,240,255,.85)';g.fillRect(0,0,w,14);
  g.fillStyle='rgba(140,225,245,.35)';g.fillRect(6,22,62,h-30);
  for(let i=0;i<8;i++){g.fillStyle=`rgba(205,250,255,${rr(.35,.95)})`;g.fillRect(78,26+i*15,rr(50,165),7)}
  for(let i=0;i<6;i++){g.fillStyle=pick(['#ffb45e','#ff6a5a','#9ff3c8','#d9fbff']);g.fillRect(12,30+i*18,rr(20,48),8)}
  if(v===2){g.fillStyle='#d9fbff';g.fillRect(90,50,130,60);g.fillStyle='#ff6a5a';g.fillRect(98,58,60,10);g.fillStyle='#7796a8';g.fillRect(98,76,110,6);g.fillRect(98,88,90,6)}
  if(v===4){g.fillStyle='#10233f';g.fillRect(0,0,w,h);const cs=['#f0b33c','#35a77b','#e0604f'];for(let i=0;i<12;i++){g.fillStyle=cs[i%3];g.fillRect(24+(i%6)*36,42+(i/6|0)*44,28,34)}}
}));
const scrMats=uis.map(t=>new THREE.MeshBasicMaterial({map:t,blending:THREE.NoBlending,opacity:.35,color:new THREE.Color(1.35,1.35,1.35)}));
const scrGeo=new THREE.PlaneGeometry(1,1);
function screen(k,x,y,z,w,h,ry,mat,rx=0){
  const m=new THREE.Mesh(scrGeo,mat);m.matrixAutoUpdate=false;
  m.matrix.copy(k.m).multiply(new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,0,'YXZ')),new THREE.Vector3(w,h,1)));
  scene.add(m);return m;
}

/* ---------- office props ---------- */
const K=room;
const fun=['#e4694f','#f0b33c','#46a892','#c9507a','#7a6fc0','#e9dcc0','#5fa8cf'];
function monitor(x,z,ry){
  K.at(x,.77,z,ry,()=>{
    K.box(0,.01,0,.24,.02,.17,C.dark);K.box(0,.13,-.03,.05,.24,.04,C.dark);K.box(0,.37,0,.6,.38,.045,'#1c2333');
    screen(K,0,.375,.026,.55,.325,0,pick(scrMats));
    if(R()<.55)for(let i=0;i<3;i++)if(R()<.7)K.box(-.27+i*.09,.19+rr(-.01,.01),.03,.07,.07,.006,pick(['#f3dc6a','#f59ab0','#9fe0c4']),{rz:rr(-.2,.2),c:.001});
    if(R()<.25){K.ball(.2,.6,0,.045,pick(fun));K.ball(.2,.665,.005,.034,pick(fun))}
  });
}
function chair(x,z,ry,jacket){
  const f=pick(['#33405e','#3d3557','#2d4a55']);
  K.at(x,0,z,ry,()=>{
    for(let i=0;i<5;i++){const a=i*1.2566;metal.m.copy(K.m);metal.box(Math.cos(a)*.16,.09,Math.sin(a)*.16,.32,.035,.05,'#566078',{ry:-a});K.ball(Math.cos(a)*.31,.04,Math.sin(a)*.31,.04,'#151a26',{seg:7,seg2:5})}
    metal.cyl(0,.27,0,.03,.03,.36,'#7c879c',{seg:8});metal.m.identity();
    K.box(0,.48,0,.5,.09,.48,f,{c:.035});K.box(0,.85,.25,.46,.56,.07,f,{rx:.13,c:.03});
    for(const s of[-1,1]){K.box(s*.28,.66,.02,.05,.035,.3,C.dark);K.box(s*.28,.57,.1,.035,.18,.04,C.dark)}
    if(jacket){const j=pick(['#b5473f','#d08b3a','#3f7f78','#8a4a72','#c9bfa8']);
      K.box(0,.91,.29,.54,.5,.13,j,{rx:.13,c:.05});K.box(0,1.15,.24,.36,.1,.2,j,{c:.04});
      for(const s of[-1,1])K.box(s*.27,.72,.3,.11,.52,.11,j,{rz:s*.1,rx:.1,c:.04})}
  });
}
function noodle(x,z){K.cyl(x,.83,z,.055,.04,.12,pick(['#e0563f','#f0b33c','#e9dcc0']));K.cyl(x,.893,z,.057,.057,.008,'#f4efe2');K.cyl(x+.02,.93,z,.004,.004,.14,'#d8c39a',{rz:-.6,seg:5})}
function tumbler(x,z){const c=pick(fun);K.cyl(x,.87,z,.042,.034,.2,c);K.cyl(x,.98,z,.045,.045,.025,C.dark);K.cyl(x+.012,1.04,z,.005,.005,.13,'#f1ede2',{rz:-.15,seg:5})}
function mug(x,z){const c=pick(fun);K.cyl(x,.82,z,.042,.038,.09,c);K.cyl(x,.866,z,.036,.036,.004,'#3a2218');K.geo(new THREE.TorusGeometry(.027,.008,5,9),c,x+.048,.82,z)}
function fan(x,z,ry){K.at(x,.77,z,ry,()=>{const c=pick(['#7fd0c8','#f3a0b2','#f4efe2']);K.cyl(0,.015,0,.06,.07,.03,c);K.cyl(0,.09,0,.012,.014,.14,c);K.geo(new THREE.TorusGeometry(.095,.01,6,18),c,0,.22,.02);K.geo(new THREE.TorusGeometry(.055,.004,4,14),c,0,.22,.035);for(let i=0;i<3;i++)K.box(Math.cos(i*2.1)*.04,.22+Math.sin(i*2.1)*.04,.015,.075,.035,.006,'#dfe9ee',{rz:i*2.1,c:.001});K.cyl(0,.22,0,.025,.025,.05,c,{rx:1.57})})}
function plush(x,z,ry){K.at(x,.77,z,ry,()=>{const c=pick(['#c98d5a','#f0a9b4','#a9c5dc','#e3cf9f']);K.ball(0,.07,0,.07,c);K.ball(0,.175,.01,.06,c);for(const s of[-1,1]){K.ball(s*.045,.225,0,.022,c,{seg:7,seg2:5});K.ball(s*.055,.09,.045,.024,c,{seg:7,seg2:5});K.ball(s*.045,.02,.06,.028,c,{seg:7,seg2:5});K.ball(s*.022,.185,.063,.007,'#14161c',{seg:5,seg2:4})}K.ball(0,.165,.066,.014,'#f3e6d0',{seg:6,seg2:5})})}
function headset(x,y,z,ry){K.at(x,y,z,ry,()=>{K.geo(new THREE.TorusGeometry(.085,.009,5,14,Math.PI),'#12161f',0,0,0);for(const s of[-1,1])K.cyl(s*.085,-.01,0,.034,.034,.025,'#1a2130',{rz:1.57,seg:10});K.tube([[-.085,-.02,0],[-.08,-.08,.05],[-.03,-.1,.09]],.005,'#12161f',{n:8})},-.5)}
const faces=['#a9714d','#8f5b3c','#c08a62'];
function photo(x,y,z){const a=rr(-.07,.07);K.box(x,y,z,.17,.13,.012,'#efe3c9',{rz:a,c:.002});K.box(x,y+.005,z+.008,.14,.095,.006,pick(['#6fa8b8','#d49a5f','#7f9b62']),{rz:a,c:.001});for(let i=-1;i<2;i++){K.ball(x+i*.037,y+.006+rr(-.006,.006),z+.012,.014,pick(faces),{seg:7,seg2:5});K.box(x+i*.037,y-.026,z+.012,.032,.035,.006,pick(fun),{c:.001})}}

function cubicle(x,z,ry,o={}){
  const pc=R()<.7?C.panel:C.panel2;
  K.at(x,0,z,ry,()=>{
    K.box(0,.66,-.76,1.7,1.22,.07,pc);K.box(0,1.29,-.76,1.72,.05,.1,C.trim);
    for(const s of[-1,1]){K.box(s*.86,.6,-.2,.06,1.1,1.12,pc);K.box(s*.86,1.17,-.2,.085,.045,1.14,C.trim);K.box(s*.86,.03,-.2,.09,.06,1.14,C.dark)}
    K.box(0,.745,-.34,1.64,.05,.78,C.desk);K.box(0,.71,.03,1.64,.04,.04,C.desk2);
    K.box(.56,.36,-.36,.42,.68,.6,'#5d6880');for(let i=0;i<3;i++){K.box(.56,.17+i*.21,-.05,.38,.18,.02,'#74809a');K.box(.56,.2+i*.21,-.035,.13,.02,.02,'#c5cede')}
    K.box(-.6,.24,-.4,.19,.44,.44,'#1b2130');glow.m.copy(K.m);glow.box(-.6,.38,-.175,.02,.02,.01,'#5ff0ff',{k:3,c:.001});
    K.tube([[-.6,.4,-.6],[-.3,.2,-.66],[.1,.5,-.68],[.15,.74,-.68]],.011,'#11151d');K.tube([[-.5,.3,-.62],[-.1,.06,-.5],[.2,.1,-.62],[.4,.7,-.68]],.009,'#8b8f9a');
    const two=R()<.4;
    if(two){monitor(-.36,-.5,.22);monitor(.3,-.5,-.22)}else monitor(rr(-.15,.1),-.5,rr(-.12,.12));
    K.box(0,.782,-.17,.42,.022,.14,'#dcd6c8');for(let i=0;i<3;i++)K.box(0,.797,-.21+i*.038,.39,.008,.026,'#8e95a3',{c:.001});
    K.ball(.3,.785,-.16,.032,'#dcd6c8',{s:[1,.6,1.5],seg:8,seg2:6});
    const L=[noodle,tumbler,mug,(a,b)=>fan(a,b,rr(-.4,.4)),(a,b)=>plush(a,b,rr(-.4,.4)),(a,b)=>K.box(a,.8,b,.22,.05,.28,'#e8e2d2',{ry:rr(-.3,.3)}),(a,b)=>headset(a,.86,b,rr(-.8,.8))];
    for(const p of[[-.7,-.2],[-.66,-.52],[.52,-.14],[.68,-.32],[.7,-.58]])if(R()<.86)pick(L)(...p);
    for(let i=0;i<4;i++)if(R()<.7){const px=-.6+i*.4+rr(-.06,.06);if(R()<.5)photo(px,1.17+rr(-.01,.02),-.715);else K.box(px,1.17,-.72,.08,.08,.006,pick(['#f3dc6a','#f59ab0','#9fe0c4','#ffb27a']),{rz:rr(-.15,.15),c:.001})}
    if(o.chair!==false)chair(rr(-.18,.18),.62,(R()<.5?rr(-.5,.5):rr(-1.3,1.3)),R()<.5);
    if(R()<.3)K.cyl(-.72,.13,.5,.1,.08,.26,'#39445c');
  });
  glow.m.identity();
}
for(let i=-6;i<=6;i++)if(i!==-2&&i!==4)cubicle(i*1.76,-4.75,0);
for(let i=-6;i<=6;i++)if(i!==1)cubicle(i*1.76,-7.85,Math.PI,{chair:Math.abs(i)%2===1});
for(let i=-6;i<=6;i++)if(i!==0&&i!==1)cubicle(i*1.76,9.7,Math.PI);

/* left: water dispenser, sleeping quarters door ajar */
function dispenser(x,z,ry){K.at(x,0,z,ry,()=>{K.box(0,.52,0,.36,1.04,.36,'#dfe4ea',{c:.03});K.box(0,.76,.17,.28,.2,.05,'#56627a');for(const s of[-1,1])K.box(s*.06,.76,.21,.035,.06,.05,s<0?'#d9493d':'#3e8fd0');K.box(0,.6,.2,.26,.03,.1,'#9aa5b5');K.cyl(0,1.08,0,.07,.1,.08,'#5fa9d8');K.cyl(0,1.3,0,.15,.15,.36,'#6fbbe6');K.cyl(0,1.24,0,.156,.156,.02,'#a8dcf5');K.cyl(0,1.4,0,.156,.156,.02,'#a8dcf5');K.cyl(0,1.5,0,.1,.15,.06,'#8fd0f0');for(let i=0;i<4;i++)K.cyl(.26,.66+i*.045,.02,.04,.03,.06,'#f4efe2',{seg:9})})}
dispenser(-11.9,-3.3,Math.PI/2);
K.at(-W+.02,0,-.6,Math.PI/2,()=>{
  K.box(0,1.08,-.02,1.15,2.16,.05,'#070a14');for(const s of[-1,1])K.box(s*.6,1.1,.03,.1,2.24,.12,'#8d7763');K.box(0,2.2,.03,1.3,.1,.12,'#8d7763');
  K.at(-.55,1.07,.06,-1.05,()=>{K.box(.52,0,0,1.04,2.1,.05,'#a5714b');K.box(.52,.45,.03,.6,.7,.02,'#8b5b3b');metal.m.copy(K.m);metal.ball(.95,-.05,.06,.035,'#e0c27a');metal.m.identity()});
  glow.m.copy(K.m);glow.box(.1,1.4,.012,.75,.9,.004,'#6b2f14',{k:.9});glow.box(.14,.95,.016,.8,.05,.004,'#e98a3c',{k:.9});glow.m.identity();
  K.box(.14,.7,.02,.8,.12,.02,'#3f5f8c');K.box(.14,1.15,.02,.8,.12,.02,'#8a4a5c');K.ball(-.12,.79,.03,.06,'#2b1a14');
});
for(let i=0;i<5;i++){K.box(-W+.3,.95,2+i*.47,.5,1.9,.44,i%2?'#4d7f86':'#437079');K.box(-W+.57,1.55,2+i*.47,.02,.16,.26,'#2d4d55');metal.box(-W+.58,1,2.12+i*.47,.03,.1,.03,'#d5dbe4')}

/* right: party table, balloons, whiteboard */
K.at(11.2,0,-2.6,-.12,()=>{
  K.box(0,.72,0,1.5,.05,.75,'#e8dcc4');for(const a of[-1,1])for(const b of[-1,1])K.box(a*.68,.35,b*.3,.05,.7,.05,'#77839a');
  K.box(0,.6,.38,1.5,.24,.012,'#c9507a');for(let i=0;i<8;i++)K.tri([-.75+i*.1875,.48,.385],[-.56+i*.1875,.48,.385],[-.656+i*.1875,.34,.385],new THREE.Color('#c9507a'));
  K.box(-.3,.77,.02,.52,.05,.4,'#f1a7b7');K.box(-.3,.94,-.2,.52,.36,.02,'#f1a7b7',{rx:-.3});
  for(const[a,b,c]of[[-.44,-.06,'#7a452c'],[-.3,.1,'#f08aa6'],[-.16,-.05,'#e6b45c']])K.geo(new THREE.TorusGeometry(.055,.026,7,14),c,a,.815,b,{rx:1.57});
  K.box(.4,.77,.05,.42,.06,.3,'#c5cede');for(let i=0;i<14;i++)K.tube([[rr(.24,.56),.8,rr(-.06,.16)],[rr(.24,.56),.835,rr(-.06,.16)],[rr(.24,.56),.8,rr(-.06,.16)]],.008,'#dba24b',{n:6});
  for(let i=0;i<3;i++)K.cyl(.05+i*.07,.8,-.24,.032,.025,.1,'#e4694f',{seg:9});
});
const boardT=tex(512,300,(g,w,h)=>{g.fillStyle='#e9ecec';g.fillRect(0,0,w,h);g.fillStyle='#2c4a7c';g.font='700 40px "Arial Narrow",Arial';g.fillText('TEAM PUYAT',24,52);g.lineWidth=5;g.lineCap='round';[['#c33f35',5],['#2c4a7c',8],['#2f7d57',3]].forEach(([c,n],r)=>{g.strokeStyle=c;for(let i=0;i<n;i++){const x=150+i*26+(i/5|0)*20,y=95+r*62;g.beginPath();if(i%5===4){g.moveTo(x-104,y+34);g.lineTo(x-20,y+6)}else{g.moveTo(x,y);g.lineTo(x+3,y+40)}g.stroke()}g.beginPath();g.moveTo(28,115+r*62);g.bezierCurveTo(55,95+r*62,70,140+r*62,112,114+r*62);g.stroke()});g.strokeStyle='#e0862f';g.beginPath();g.arc(430,210,44,0,7);g.moveTo(410,222);g.quadraticCurveTo(430,204,450,222);g.moveTo(414,200);g.lineTo(415,200);g.moveTo(446,200);g.lineTo(447,200);g.stroke()});
K.at(W-.06,0,1.6,-Math.PI/2,()=>{K.box(0,1.95,0,2.5,1.5,.05,'#9aa5b5');screen(K,0,1.95,.03,2.36,1.36,0,new THREE.MeshBasicMaterial({map:boardT,blending:THREE.NoBlending,opacity:.2,color:new THREE.Color(.42,.47,.56)}));K.box(0,1.18,.06,2.3,.04,.1,'#77839a')});
const boost=tex(300,420,(g,w,h)=>{g.fillStyle='#d8623c';g.fillRect(0,0,w,h);g.fillStyle='#f6d27a';g.beginPath();g.arc(150,250,95,0,7);g.fill();g.fillStyle='#d8623c';for(let i=0;i<9;i++)g.fillRect(0,262+i*17,w,3+i);g.fillStyle='#fff3da';g.font='700 62px "Arial Narrow",Arial';g.textAlign='center';g.fillText('KAPIT',150,78);g.font='700 40px "Arial Narrow",Arial';g.fillText('uwian na',150,124)});
const posterMat=new THREE.MeshBasicMaterial({map:boost,blending:THREE.NoBlending,opacity:.2,color:new THREE.Color(.5,.5,.55)});
K.at(7.35,0,-9.06,0,()=>{K.box(0,1.95,0,.64,.88,.02,'#efe3c9');screen(K,0,1.95,.013,.58,.81,0,posterMat)});
K.at(-7.35,0,-9.06,0,()=>{K.cyl(0,2.5,.02,.27,.27,.06,C.dark,{rx:1.57,seg:24});K.cyl(0,2.5,.05,.235,.235,.02,'#efe8d6',{rx:1.57,seg:24});K.box(.05,2.505,.07,.12,.028,.01,'#14161c',{rz:-.02});K.box(.03,2.57,.075,.018,.17,.01,'#14161c',{rz:-.42});for(let i=0;i<12;i++)K.box(Math.sin(i*.5236)*.2,2.5+Math.cos(i*.5236)*.2,.065,.014,.03,.006,'#14161c',{rz:-i*.5236,c:.001});for(const[a,b,c]of[[-.2,1.75,'#f3dc6a'],[.12,1.82,'#e8e2d2'],[-.05,1.42,'#9fe0c4'],[.2,1.45,'#f59ab0']])K.box(a,b,0,.24,.3,.01,c,{rz:rr(-.08,.08),c:.002})});

/* lobby side: elevators, pantry, vending machine */
for(const x of[-7.2,-4.4]){metal.box(x,1.15,ZF-.03,1.7,2.3,.08,'#58637a');for(const s of[-1,1])metal.box(x+s*.36,1.1,ZF-.08,.7,2.16,.04,'#a7b2c4');metal.box(x,1.1,ZF-.105,.015,2.16,.01,'#1a2130');glow.box(x,2.5,ZF-.06,.5,.16,.04,'#ff6a3c',{k:1.7});metal.box(x+1.12,1.2,ZF-.03,.14,.3,.04,'#c5cede');glow.box(x+1.12,1.25,ZF-.06,.045,.045,.02,'#ffd28a',{k:2})}
K.box(5.2,.45,ZF-.4,5.2,.9,.7,'#7a5a52');K.box(5.2,.93,ZF-.42,5.3,.07,.8,'#cfc4b2');K.box(5.2,2.35,ZF-.25,5.2,.75,.42,'#8a675c');
for(let i=0;i<6;i++){K.box(3.05+i*.86,.47,ZF-.755,.8,.74,.03,'#8f6b60');K.box(3.05+i*.86,2.35,ZF-.47,.8,.68,.03,'#a17a6c')}
K.box(4,1.13,ZF-.42,.56,.33,.4,'#2a3246');glow.box(3.93,1.13,ZF-.63,.33,.22,.01,'#ffb45e',{k:1.1});K.cyl(5.1,1.13,ZF-.4,.12,.14,.34,'#d5dbe4');K.box(6,1,ZF-.4,.4,.08,.3,'#e4694f');for(let i=0;i<5;i++)K.cyl(6.6+i*.13,1.03,ZF-.42,.045,.04,.12,pick(fun));
K.box(9.7,1,ZF-.45,1.15,2,.8,'#b5473f',{c:.04});glow.box(9.55,1.2,ZF-.86,.74,1.35,.02,'#a9dcf0',{k:.95});for(let r=0;r<5;r++)for(let i=0;i<6;i++)K.box(9.25+i*.12,.68+r*.26,ZF-.9,.085,.17,.04,pick(fun));
dispenser(1.7,ZF-.35,Math.PI);
for(const x of[-9.3,-2.6,11.6]){K.cyl(x,.22,ZF-.6,.24,.17,.44,'#c46c44');for(let i=0;i<13;i++){const a=i*2.4,l=rr(.5,1);K.geo(new THREE.ConeGeometry(.07,l,4),pick(['#3f8a5f','#2f6f57','#5aa06a']),x+Math.cos(a)*.17,.44+l*.42,ZF-.6+Math.sin(a)*.17,{rx:Math.sin(a)*.55,rz:-Math.cos(a)*.55,s:[1,1,.3]})}}

/* wall dressing */
K.at(W-.05,0,5.6,-Math.PI/2,()=>{K.box(0,1.05,0,1.05,2.1,.06,'#7d5a4c');for(const s of[-1,1])K.box(s*.57,1.08,.02,.09,2.18,.1,'#c9b79a');K.box(0,2.17,.02,1.23,.09,.1,'#c9b79a');metal.m.copy(K.m);metal.box(.3,1,.07,.3,.05,.05,'#d5dbe4');metal.m.identity();glow.m.copy(K.m);glow.box(0,2.45,.05,.7,.24,.07,'#2fd08a',{k:1.5});glow.m.identity();K.cyl(-1,.75,.1,.09,.09,.5,'#d0392f');K.cyl(-1,1.04,.1,.03,.06,.1,'#232c40')});
const poster=(bg,fg,a,b,art)=>new THREE.MeshBasicMaterial({map:tex(300,420,(g,w,h)=>{g.fillStyle=bg;g.fillRect(0,0,w,h);g.fillStyle=fg;g.textAlign='center';g.font='700 50px "Arial Narrow",Arial';g.fillText(a,150,72);g.font='700 32px "Arial Narrow",Arial';g.fillText(b,150,392);art(g)}),blending:THREE.NoBlending,opacity:.25,color:new THREE.Color(.42,.42,.46)});
const pA=poster('#2f8f86','#fdf1d8','SMILE!','They can hear it',g=>{g.fillStyle='#f0b33c';g.beginPath();g.arc(150,215,92,0,7);g.fill();g.fillStyle='#2a2030';g.fillRect(112,176,14,30);g.fillRect(176,176,14,30);g.lineWidth=11;g.strokeStyle='#2a2030';g.beginPath();g.arc(150,222,48,.25,2.9);g.stroke();g.lineWidth=14;g.beginPath();g.arc(150,205,100,3.3,6.1);g.stroke()});
const pB=poster('#7a3f6b','#ffe3b0','OT PA MORE','Free pizza ulit',g=>{g.fillStyle='#e6a64a';g.beginPath();g.moveTo(60,130);g.lineTo(240,130);g.lineTo(150,335);g.fill();g.fillStyle='#b5562f';g.fillRect(52,112,196,26);g.fillStyle='#c93a35';for(const[x,y]of[[110,170],[180,175],[145,220],[150,278]]){g.beginPath();g.arc(x,y,17,0,7);g.fill()}});
const hang=(x,y,z,ry,m,w=.8,h=1.12)=>K.at(x,y,z,ry,()=>{K.box(0,0,0,w+.08,h+.08,.03,'#efe3c9',{c:.004});screen(K,0,0,.022,w,h,0,m)});
hang(W-.05,1.95,-5,-Math.PI/2,pA);hang(W-.05,1.95,-6.3,-Math.PI/2,pB);hang(W-.05,1.95,3.9,-Math.PI/2,pB,.7,.98);hang(-W+.05,1.95,-5.2,Math.PI/2,pB);hang(-W+.05,1.95,-6.5,Math.PI/2,pA);hang(-9.3,1.95,ZF-.05,Math.PI,pA);hang(-1.6,1.85,ZF-.05,Math.PI,pB);hang(.1,1.85,ZF-.05,Math.PI,pA);
for(const[x,z,ry]of[[W-.17,-.6,-Math.PI/2],[-W+.17,-2,Math.PI/2],[-10.6,ZF-.17,Math.PI]])K.at(x,3.1,z,ry,()=>{K.box(0,0,0,1.5,.4,.3,'#dfe1dc',{c:.05});K.box(0,-.14,.14,1.36,.05,.04,'#59657a');for(let i=0;i<4;i++)K.tri([-.4+i*.24,-.2,.16],[-.37+i*.24,-.2,.16],[-.42+i*.24+rr(-.05,.05),-.6,.24],new THREE.Color('#e4694f'),1.2)});
const word='MALIGAYANG PASKO';[...word].forEach((ch,i)=>{if(ch===' ')return;const x=2.3-i*.62,y=3.02-Math.sin(i/(word.length-1)*Math.PI)*.2,c=['#c93a35','#2f8a5c','#e0a040'][i%3];
  const m=new THREE.MeshBasicMaterial({map:tex(96,128,(g,w,h)=>{g.fillStyle=c;g.fillRect(0,0,w,h);g.fillStyle='#fff3da';g.font='700 96px "Arial Narrow",Arial';g.textAlign='center';g.fillText(ch,48,98)}),blending:THREE.NoBlending,opacity:.2,color:new THREE.Color(.62,.58,.58)});
  K.at(x,y,ZF-.12,Math.PI,()=>screen(K,0,0,0,.5,.62,0,m),0,rr(-.05,.05))});

/* balloons, half deflated */
const balloon=(x,y,z,c,s=1,str=true)=>{K.ball(x,y,z,.17*s,c,{s:[1,1.12,1],seg:16,seg2:12});K.geo(new THREE.ConeGeometry(.025,.05,6),c,x,y-.2*s,z);if(str)K.tube([[x,y-.2*s,z],[x+.06,y*.55,z+.05],[x-.05,.1,z+.02]],.004,'#e9dcc0')};
balloon(11.9,1.9,-2.9,'#e4694f');balloon(11.55,2.15,-3.1,'#f0b33c');balloon(12.1,1.55,-2.5,'#5fa8cf',.85);balloon(9.6,.17,-3.35,'#c9507a',.9,false);balloon(9.15,.14,-3.05,'#f0b33c',.75,false);balloon(-10.1,.15,-3.2,'#e4694f',.8,false);balloon(-3.5,1.55,-3.75,'#f0b33c',.8);

/* tinsel and fairy lights */
const fairy=[new Kit(),new Kit(),new Kit()];
function garland(a,b,sag,cols,lights){
  const n=Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])*20);
  for(let i=0;i<=n;i++){
    const t=i/n,x=mix(a[0],b[0],t),y=mix(a[1],b[1],t)-sag*4*t*(1-t),z=mix(a[2],b[2],t),c=new THREE.Color(pick(cols));
    for(let k=0;k<4;k++){const u=rr(0,6.28),l=rr(.05,.1);K.tri([x-.02,y,z],[x+.03,y+.01,z+.01],[x+rr(-.04,.04),y+Math.cos(u)*l,z+Math.sin(u)*l],c,rr(.7,1.5))}
    if(lights&&i%7===3)fairy[(i/7|0)%3].ball(x,y-.05,z+.04,.021,['#ffcf70','#ff6a55','#7df0c0'][(i/7|0)%3],{k:3,flat:1,seg:6,seg2:5});
  }
}
const G=['#2f8a5c','#3fa56c','#d9a637'],Rd=['#c23a35','#e0604f','#e3b04a'];
for(let i=0;i<5;i++)garland([-11.4+i*4.6,H-.08,-3.5],[-6.8+i*4.6,H-.08,-3.5],.8,i%2?Rd:G,true);
for(let i=0;i<4;i++)garland([-10.5+i*5.3,1.34,-7.06],[-5.6+i*5.3,1.34,-7.06],.12,i%2?G:Rd,true);
for(let i=0;i<4;i++)garland([-11+i*5.5,H-.08,8.4],[-5.5+i*5.5,H-.08,8.4],.6,i%2?G:Rd,true);
for(const x of[-7.35,7.35])for(let i=0;i<7;i++)garland([x-.46,4.8-i*.62,-9.04],[x+.46,4.57-i*.62,-9.04],.02,i%2?Rd:G,true);

/* parol lanterns */
const parols=[];
function parol(x,y,z,s,a,b){
  const k=new Kit(),o=[],q=[];
  for(let i=0;i<5;i++){const t=i*1.2566;o.push([Math.sin(t)*.42,Math.cos(t)*.42,0]);q.push([Math.sin(t+.6283)*.17,Math.cos(t+.6283)*.17,0])}
  const ca=new THREE.Color(a),cb=new THREE.Color(b),cc=new THREE.Color('#ffe2a0');
  for(let i=0;i<5;i++)for(const d of[-.13,.13]){const m=[0,0,d];k.poly([m,o[i],q[i]],ca,p=>p[0]||p[1]?1.15:2.7);k.poly([m,o[i],q[(i+4)%5]],cb,p=>p[0]||p[1]?.95:2.4)}
  k.geo(new THREE.TorusGeometry(.43,.017,6,40),cc,0,0,0,{flat:1,k:1.6});
  for(let i=0;i<30;i++){const t=i*.2094;k.ball(Math.sin(t)*.43,Math.cos(t)*.43,.02,.017,i%2?'#fff0c0':a,{flat:1,k:3,seg:5,seg2:4})}
  for(const sx of[-1,1]){k.ball(sx*.26,-.42,0,.035,cb,{flat:1,k:1.6,seg:8,seg2:6});for(let i=0;i<9;i++){const x0=sx*.26+(i-4)*.008;k.tri([x0-.008,-.44,0],[x0+.008,-.44,.01],[x0+(i-4)*.016,-.44-rr(.24,.34),rr(-.03,.03)],i%2?ca:cb,1.3,1.3,.55)}}
  k.tube([[0,.42,0],[0,(H-y)/s,0]],.006,'#4a4030',{n:2});
  const m=k.mesh(new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,fog:false}),false);m.position.set(x,y,z);m.scale.setScalar(s);scene.add(m);parols.push(m);
}
parol(-8.6,3.1,-3.9,1.1,'#ff7a3a','#ffcf4a');parol(1.75,3.3,-4.3,1.45,'#ff5b45','#ffd257');parol(7.6,3.1,-3.9,1.1,'#ffb03a','#5fe0a8');parol(-9.2,2.95,8,1,'#ff5b45','#ffd257');parol(5.6,2.95,8.2,.95,'#ffb03a','#5fe0a8');

/* wall dashboard */
const dashC=canvas(768,320,()=>{}),dashT=new THREE.CanvasTexture(dashC);dashT.colorSpace=THREE.SRGBColorSpace;
function dash(n){
  const g=dashC.getContext('2d'),big=n>99;g.fillStyle=big?'#8f1310':'#3a0d14';g.fillRect(0,0,768,320);
  g.fillStyle='#ff4a3a';g.fillRect(0,0,768,56);g.fillStyle='#fff0dc';g.font='700 40px "Arial Narrow",Arial';g.textAlign='left';g.fillText('CALLS WAITING',24,42);g.textAlign='right';g.fillText('3:07 AM',744,42);
  g.textAlign='center';g.font='700 220px "Arial Narrow",Arial';g.fillStyle=big?'#fff0dc':'#ff7a5c';g.fillText(String(n),215,262);
  for(let i=0;i<9;i++){const h=big?190:[60,92,70,120,150,110,165,140,185][i];g.fillStyle=i>5?'#ff5a47':'#ffb45e';g.fillRect(420+i*36,296-h,26,h)}
  dashT.needsUpdate=true;
}
dash(37);
const dashM=new THREE.MeshBasicMaterial({map:dashT,blending:THREE.NoBlending,opacity:.1,color:new THREE.Color(1.5,1.4,1.4)});
K.at(-4.55,2.72,-6.4,.1,()=>{K.box(0,0,-.05,3.5,1.52,.1,'#141a28');screen(K,0,0,.006,3.36,1.4,0,dashM);for(const s of[-1,1])K.box(s*1.2,(H-2.72+.7)/2,-.06,.05,H-2.72-.7,.05,'#2b364e')});

/* ---------- agents ---------- */
const agents=[];
function agent(x,z,ry,o={}){
  const k=new Kit(),sk=pick(['#b57a53','#9c6644','#c68e66']),sh=o.sh,hair='#1d1a22';
  k.box(0,.78,0,.42,.52,.25,sh,{c:.08});k.ball(0,1.02,0,.17,sh,{s:[1.25,.6,.8]});
  k.at(0,1.1,0,0,()=>{
    k.cyl(0,0,0,.05,.06,.12,sk);k.ball(0,.17,.01,.125,sk,{s:[.92,1.12,1],seg:16,seg2:12});
    k.ball(0,.215,-.025,.138,hair,{s:[1,1.02,1],seg:14,seg2:10});k.ball(0,.27,.05,.1,hair,{s:[1.15,.55,.9]});
    if(o.long)k.box(0,.06,-.1,.24,.34,.1,hair,{c:.05});if(o.bun)k.ball(0,.36,-.04,.065,hair);
    for(const s of[-1,1]){k.box(s*.045,.165,.125,.035,.012,.012,'#20151a',{c:.002});k.box(s*.045,.145,.124,.042,.014,.008,'#7a4a44',{c:.002});k.box(s*.045,.195,.127,.045,.01,.01,hair,{rz:-s*.18,c:.002});k.cyl(s*.125,.17,0,.04,.04,.03,'#12161f',{rz:1.57,seg:10})}
    k.ball(0,.13,.135,.018,sk,{seg:7,seg2:5});k.box(0,.085,.118,.045,.009,.01,'#6e3a36',{c:.002});
    k.geo(new THREE.TorusGeometry(.142,.011,5,16,Math.PI),'#12161f',0,.17,0);k.tube([[.125,.15,.02],[.11,.08,.1],[.03,.07,.15]],.005,'#12161f',{n:8});
  },o.nod||0,o.tilt||0);
  for(const s of[-1,1])k.box(s*.25,.78,.12,.1,.12,.38,sh,{rx:.5,rz:s*.1,c:.04});
  const m=k.mesh(M);m.position.set(x,.27,z);m.rotation.y=ry;scene.add(m);agents.push({m,y:.27,p:rr(0,6),d:rr(0,.16)});
}
agent(-10.5,-8.35,.1,{sh:'#c25d45',nod:.18,long:1});agent(-7.1,-8.4,-.05,{sh:'#4c8f84',tilt:.28,nod:.2});agent(-3.5,-8.35,.1,{sh:'#d3a146',bun:1,nod:.1});agent(0,-8.4,0,{sh:'#8b5b91',nod:.42});agent(3.5,-8.35,-.12,{sh:'#5f86b5',long:1,tilt:-.2});agent(7,-8.4,0,{sh:'#b4b2a6',nod:.25});agent(10.5,-8.35,-.1,{sh:'#c9507a',bun:1,nod:.12});

/* ---------- city outside ---------- */
const back=(t,w,h,x,y,z,o={})=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t,fog:false,transparent:true,depthWrite:false,...o}));m.position.set(x,y,z);m.renderOrder=-10+z/100;scene.add(m);return m};
back(tex(1024,512,(g,w,h)=>{const q=g.createLinearGradient(0,0,0,h);[[0,'#0b1634'],[.35,'#1b2f5e'],[.54,'#4a4a80'],[.64,'#a8617a'],[.7,'#e8905c'],[.76,'#9a5a68'],[1,'#141b38']].forEach(s=>q.addColorStop(...s));g.fillStyle=q;g.fillRect(0,0,w,h);
  for(let i=0;i<260;i++){const y=rr(.15,.72)*h,k=y/h;g.globalAlpha=rr(.05,.2);g.fillStyle=k>.55?pick(['#ffb27a','#d5708a','#6b5a94']):pick(['#33508c','#142349','#58619a']);g.beginPath();g.ellipse(R()*w,y,rr(30,150),rr(3,12),rr(-.08,.08),0,7);g.fill()}
  g.globalAlpha=1;for(let i=0;i<70;i++){g.fillStyle=`rgba(255,245,220,${rr(.2,.8)})`;g.fillRect(R()*w,R()*h*.35,1.6,1.6)}}),170,85,0,20.5,-75);
function skyline(base,lit,n,lo,hi,dens){return tex(2048,768,(g,w,h)=>{
  for(let i=0;i<n;i++){
    const bw=rr(.028,.07)*w,x=i/n*w+rr(-20,20)-20,bh=rr(lo,hi)*h,y=h-bh,q=g.createLinearGradient(0,y,0,h);q.addColorStop(0,base[0]);q.addColorStop(1,base[1]);g.fillStyle=q;g.fillRect(x,y,bw,bh);
    if(R()<.35){g.fillRect(x+bw*.2,y-26,bw*.6,28)}else if(R()<.3){g.beginPath();g.moveTo(x,y);g.lineTo(x+bw,y-46);g.lineTo(x+bw,y);g.fill()}
    if(R()<.4){g.fillRect(x+bw*.48,y-74,4,76);g.fillStyle='#ff4a3a';g.beginPath();g.arc(x+bw*.48+2,y-74,6,0,7);g.fill()}
    g.fillStyle='rgba(255,170,130,.16)';g.fillRect(x+bw-7,y,7,bh);
    const cw=rr(9,13),ch=rr(12,17),band=R()<.3;for(let yy=y+14;yy<h-4;yy+=ch){const row=R()<.16;for(let xx=x+7;xx<x+bw-10;xx+=cw)if(row||R()<dens){g.fillStyle=pick(lit);g.globalAlpha=rr(.45,1);g.fillRect(xx,yy,band?cw:cw*.55,ch*.42)}}g.globalAlpha=1;
  }
  const q=g.createLinearGradient(0,h*.55,0,h);q.addColorStop(0,'rgba(220,120,90,0)');q.addColorStop(1,'rgba(230,130,90,.35)');g.globalCompositeOperation='source-atop';g.fillStyle=q;g.fillRect(0,0,w,h);
})}
back(skyline(['#4b4a7c','#6b567f'],['#ffd9a0','#ffc27a'],40,.54,.69,.3),130,26,4,0,-58);
back(skyline(['#2b3868','#41427a'],['#ffe0a6','#ffb870','#b9ecff'],20,.48,.73,.4),96,18,-5,0,-40);
back(skyline(['#152046','#232c5c'],['#ffe7b8','#ffc070','#a8e6ff'],9,.44,.79,.5),64,12,3,0,-26);

/* ---------- assemble ---------- */
scene.add(room.mesh(M),metal.mesh(Mm),glow.mesh(glowMat,false),fix.mesh(M,false));
const fairyM=fairy.map(k=>{const m=k.mesh(glowMat.clone(),false);scene.add(m);return m});

/* light shafts and dust */
const shaftT=tex(64,256,(g,w,h)=>{const q=g.createLinearGradient(0,0,0,h);q.addColorStop(0,'rgba(190,225,255,.9)');q.addColorStop(1,'rgba(190,225,255,0)');g.fillStyle=q;g.fillRect(0,0,w,h);g.globalCompositeOperation='destination-in';const p=g.createLinearGradient(0,0,w,0);p.addColorStop(0,'rgba(0,0,0,0)');p.addColorStop(.5,'#000');p.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=p;g.fillRect(0,0,w,h)});
const shaftMat=new THREE.MeshBasicMaterial({map:shaftT,transparent:true,opacity:.1,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false});
for(const x of[-9,-4.5,0,4.5,9]){const g=new THREE.PlaneGeometry(1.6,H-.15),p=g.attributes.position;for(let i=0;i<p.count;i++)if(p.getY(i)<0)p.setX(i,p.getX(i)*2.3);const m=new THREE.Mesh(g,shaftMat);m.position.set(x,H/2,-.1);scene.add(m)}
const dustN=phone?160:320,dustP=new Float32Array(dustN*3);for(let i=0;i<dustN;i++)dustP.set([rr(-11,11),rr(.2,H-.2),rr(-9,8)],i*3);
const dustG=new THREE.BufferGeometry();dustG.setAttribute('position',new THREE.BufferAttribute(dustP,3));
const dotT=tex(32,32,g=>{const q=g.createRadialGradient(16,16,0,16,16,16);q.addColorStop(0,'#fff');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,32,32)});
const dust=new THREE.Points(dustG,new THREE.PointsMaterial({map:dotT,size:.035,color:'#cfe6ff',transparent:true,opacity:.5,depthWrite:false,blending:THREE.AdditiveBlending}));scene.add(dust);

/* loose papers for the big hit */
const papers=[];for(let i=0;i<26;i++){const m=new THREE.Mesh(new THREE.PlaneGeometry(.21,.29),new THREE.MeshStandardMaterial({color:pick(['#f0e9d8','#f0e9d8','#f3dc6a','#9fe0c4']),side:THREE.DoubleSide,roughness:1}));m.visible=false;m.userData={v:new THREE.Vector3(),r:new THREE.Vector3()};scene.add(m);papers.push(m)}

/* ---------- lights ---------- */
const lights=[],L=(l,tube=false,x,y,z)=>{if(x!==undefined)l.position.set(x,y,z);scene.add(l);lights.push({l,i:l.intensity,tube});return l};
L(new THREE.HemisphereLight('#86a4bd','#4a3648',1.15),true);
const key=L(new THREE.DirectionalLight('#f2f0e2',1.5),true,2.5,9,3.2);key.target.position.set(0,0,-1.2);scene.add(key.target);
key.castShadow=true;key.shadow.mapSize.set(phone?1024:2048,phone?1024:2048);Object.assign(key.shadow.camera,{left:-14,right:14,top:13,bottom:-13,near:1,far:24});key.shadow.bias=-.0006;key.shadow.normalBias=.03;key.shadow.radius=4;
ceil.castShadow=false;
const spot=L(new THREE.SpotLight('#fff3dc',80,13,.85,.85,1.6),true,0,H-.1,.6);spot.target.position.set(0,0,0);scene.add(spot.target);
L(new THREE.DirectionalLight('#ff9a78',.55),false,-5,3.2,-14);
for(const x of[-8.4,-1.2,5.6])L(new THREE.PointLight('#42d6ff',5.5,5.5,1.7),false,x,1.35,-4.1);
for(const x of[-7,0,7])L(new THREE.PointLight('#4fc9ff',5,4.5,1.7),false,x,1.5,-7.75);
const red=L(new THREE.PointLight('#ff4632',9,7,1.6),false,-4.4,2.3,-5.5);
L(new THREE.PointLight('#ff8a35',28,8,1.5),false,1.75,2.8,-3.6);L(new THREE.PointLight('#ff8a35',20,7.5,1.5),false,-8.6,2.7,-3.2);L(new THREE.PointLight('#ffa03f',19,7.5,1.5),false,7.6,2.7,-3.1);
L(new THREE.PointLight('#ff9a4a',26,10,1.4),false,2,2.5,8.4);L(new THREE.PointLight('#9fdcff',14,7,1.5),false,9.2,1.6,11.6);L(new THREE.PointLight('#ffd0a0',16,8,1.5),false,-5.8,2.6,11.6);

/* ---------- painting the frame ---------- */
const HF=THREE.HalfFloatType,rt=(o={})=>new THREE.WebGLRenderTarget(4,4,{type:HF,...o});
const A=rt({samples:phone?0:4});A.depthTexture=new THREE.DepthTexture(4,4);A.depthTexture.type=THREE.UnsignedIntType;
const B=rt({depthBuffer:false}),b1=rt({depthBuffer:false}),b2=rt({depthBuffer:false}),b3=rt({depthBuffer:false}),b4=rt({depthBuffer:false});
const quadS=new THREE.Scene(),quadC=new THREE.OrthographicCamera(-1,1,1,-1,0,1),quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2));quad.frustumCulled=false;quadS.add(quad);
const pass=(f,u)=>new THREE.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 vUv;\n'+f});
/* Direction-following Kuwahara filter: flattens detail into strokes that run along each edge. */
const pPaint=pass(`uniform sampler2D t;uniform vec2 px;uniform float rad;
vec3 S(vec2 u){vec3 c=min(texture2D(t,u).rgb,vec3(40.));return c/(1.+max(c.r,max(c.g,c.b)));}
float Y(vec2 o){return dot(S(vUv+o*px*1.5),vec3(.3,.59,.11));}
void main(){
  float a=Y(vec2(-1,-1)),b=Y(vec2(0,-1)),c=Y(vec2(1,-1)),d=Y(vec2(-1,0)),e=Y(vec2(1,0)),f=Y(vec2(-1,1)),g=Y(vec2(0,1)),h=Y(vec2(1,1));
  vec2 G=vec2(c+2.*e+h-a-2.*d-f,f+2.*g+h-a-2.*b-c);float l=length(G);
  vec2 n=l>.015?G/l:vec2(.35,.94);vec2 tn=vec2(-n.y,n.x);float an=smoothstep(.01,.25,l);float rd=rad*mix(.12,1.,clamp(texture2D(t,vUv).a,0.,1.));
  vec2 U=tn*mix(1.,1.7,an)*rd/3.*px,V=n*mix(1.,.6,an)*rd/3.*px;
  vec3 sum=vec3(0.);float ws=0.;
  for(int k=0;k<4;k++){
    vec2 sg=vec2(k==0||k==3?1.:-1.,k<2?1.:-1.);vec3 m=vec3(0.),q=vec3(0.);
    for(int i=0;i<4;i++)for(int j=0;j<4;j++){vec3 s=S(vUv+U*float(i)*sg.x+V*float(j)*sg.y);m+=s;q+=s*s;}
    m/=16.;q=abs(q/16.-m*m);float w=1./(1.+pow(255.*(q.r+q.g+q.b)*3.,4.));w=max(w,1e-9);sum+=m*w;ws+=w;
  }
  vec3 o=sum/ws;o=o/max(1.-max(o.r,max(o.g,o.b)),.02);gl_FragColor=vec4(o,1.);
}`,{t:{value:null},px:{value:new THREE.Vector2()},rad:{value:4}});
const pBlur=pass(`uniform sampler2D t;uniform vec2 d;uniform float cut;void main(){vec3 s=vec3(0.);float w=0.;for(int i=-5;i<=5;i++){float k=exp(-float(i*i)/9.);vec3 c=min(texture2D(t,vUv+d*float(i)).rgb,vec3(6.));float y=max(c.r,max(c.g,c.b));c*=cut>0.?smoothstep(cut,cut*2.2,y):1.;s+=c*k;w+=k;}gl_FragColor=vec4(s/w,1.);}`,{t:{value:null},d:{value:new THREE.Vector2()},cut:{value:0}});
/* Final grade, plus the fight's screen effects: zoom blur, speed lines and the two-tone impact frame. */
const pOut=pass(`uniform sampler2D t,g1,g2,dp,br;uniform vec2 px,foc,ldir;uniform float near,far,flash,zoom,lines,radial,imp,tm;
float D(vec2 o){float z=texture2D(dp,vUv+o*px).x;return near*far/(far-z*(far-near));}
void main(){
  vec3 s=texture2D(br,gl_FragCoord.xy/900.).rgb,s2=texture2D(br,gl_FragCoord.yx/420.).rgb;
  vec2 q=vUv-foc;vec3 c=texture2D(t,vUv).rgb;
  if(zoom>.002){vec3 z=c;for(int i=1;i<9;i++){float k=1.-zoom*float(i)/8.*smoothstep(.02,.55,length(q));z+=vec3(texture2D(t,foc+q*k).r,texture2D(t,foc+q*(k-zoom*.012)).g,texture2D(t,foc+q*(k-zoom*.03)).b);}c=z/9.;}
  float d=D(vec2(0)),w=1.6;float e=(D(vec2(w,0))+D(vec2(-w,0))+D(vec2(0,w))+D(vec2(0,-w))-4.*d)/d;
  float ln=smoothstep(.03,.16,abs(e))*smoothstep(60.,14.,d)*smoothstep(.3,.6,s.r+.12);
  c=mix(c,c*vec3(.3,.24,.42),ln*.62);
  c+=texture2D(g1,vUv).rgb*.42+texture2D(g2,vUv).rgb*.5;
  c+=vec3(.5,.1,.05)*flash;
  if(lines>.002){float asp=px.y/px.x;vec2 p=vec2(q.x*asp,q.y);
    float u=mix(dot(p,vec2(-ldir.y,ldir.x))*1.7,atan(p.y,p.x)*1.4,radial),v=mix(dot(p,ldir)*.12,length(p)*.09,radial)-tm*1.9;
    float n=smoothstep(.62,.74,texture2D(br,vec2(v*.35,u)).r);
    c+=vec3(1.5,1.6,1.8)*n*lines*smoothstep(.12,.6,mix(abs(dot(p,vec2(-ldir.y,ldir.x)))*1.5,length(p),radial));}
  c*=1.12;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=clamp(c,0.,1.);
  float y=dot(c,vec3(.3,.59,.11));
  c=mix(vec3(y),c,1.16);
  c+=mix(vec3(-.012,.004,.032),vec3(.03,.008,-.03),smoothstep(.04,.6,y));
  c*=.93+.14*s.r;c+=(s2.b-.5)*.022;
  vec2 v=vUv-.5;c*=1.-dot(v,v)*.85;
  if(imp>.01){float k=smoothstep(.2,.25,y+(s.r-.5)*.12);c=mix(c,mix(vec3(.02,.015,.05),vec3(1.,.93,.8),k),imp);}
  c=clamp(c,0.,1.);c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
  gl_FragColor=vec4(c,1.);
}`,{t:{value:B.texture},g1:{value:b2.texture},g2:{value:b4.texture},dp:{value:A.depthTexture},br:{value:brush},px:{value:new THREE.Vector2()},foc:{value:new THREE.Vector2(.5,.5)},ldir:{value:new THREE.Vector2(1,0)},near:{value:.1},far:{value:200},flash:{value:0},zoom:{value:0},lines:{value:0},radial:{value:0},imp:{value:0},tm:{value:0}});
const run=(m,to)=>{quad.material=m;gl.setRenderTarget(to);gl.render(quadS,quadC)};
let brushK=.30,scale=1,PW=4,PH=4;
let off=-1,offGoal=0,baseFov=44;
function offset(){const p=$('panel');offGoal=p.hidden?(document.body.classList.contains('fight')||document.body.classList.contains('bare')?0:document.querySelector('footer').offsetHeight):p.offsetHeight}
function size(){
  const w=innerWidth,h=innerHeight,dpr=Math.min(devicePixelRatio||1,phone?1.25:1.5)*scale;gl.setPixelRatio(dpr);gl.setSize(w,h,false);
  PW=Math.max(2,Math.floor(w*dpr));PH=Math.max(2,Math.floor(h*dpr));A.setSize(PW,PH);B.setSize(PW,PH);
  const q=n=>[Math.max(2,PW/n|0),Math.max(2,PH/n|0)];b1.setSize(...q(4));b2.setSize(...q(4));b3.setSize(...q(12));b4.setSize(...q(12));
  cam.aspect=w/h;baseFov=w/h<1?64:w/h<1.4?52:44;cam.fov=baseFov;offset();
  pPaint.uniforms.px.value.set(1/PW,1/PH);pOut.uniforms.px.value.set(1/PW,1/PH);
}
function render(){
  gl.setRenderTarget(A);gl.render(scene,cam);
  pPaint.uniforms.t.value=A.texture;pPaint.uniforms.rad.value=brushK*9*Math.max(.6,PH/900);run(pPaint,B);
  const blur=(src,to,x,y,cut)=>{pBlur.uniforms.t.value=src.texture;pBlur.uniforms.d.value.set(x,y);pBlur.uniforms.cut.value=cut;run(pBlur,to)};
  blur(B,b1,1/b1.width,0,1.05);blur(b1,b2,0,1/b1.height,0);blur(b2,b3,1.2/b3.width,0,0);blur(b3,b4,0,1.2/b3.height,0);
  run(pOut,null);
}

/* ---------- camera ---------- */
const VIEWS={fight:{a:.09,y:1.95,r:7.1,t:[0,1.62,-1.2]},shoulder:{a:-1.12,y:2.15,r:4.9,t:[.7,1.25,-.5]},reverse:{a:Math.PI-.3,y:2.3,r:5.2,t:[-.4,1.5,1.6]},wide:{a:.62,y:3.05,r:10.4,t:[-.6,1.2,-1.6]}};
const cur={a:.09,y:1.95,r:7.1,t:new THREE.Vector3(0,1.62,-1.2)},goal={a:.09,y:1.95,r:7.1,t:new THREE.Vector3(0,1.62,-1.2)};let touched=0;
const near=a=>{while(a-goal.a>Math.PI)a-=2*Math.PI;while(a-goal.a<-Math.PI)a+=2*Math.PI;return a};
function view(n){const v=VIEWS[n];Object.assign(goal,{a:near(v.a),y:v.y,r:v.r});goal.t.set(...v.t);touched=0;document.querySelectorAll('#views button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===n))}
function setGoal(a,y,r,t){Object.assign(goal,{a:near(a),y,r:r*(cam.aspect<1?1.3:1)});goal.t.set(...t);touched=1}
const free=()=>{touched=1;document.querySelectorAll('#views button').forEach(b=>b.setAttribute('aria-pressed','false'))};
const pts=new Map();let pinch=0;
cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY]);pinch=0});
cv.addEventListener('pointermove',e=>{const p=pts.get(e.pointerId);if(!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];p[0]=e.clientX;p[1]=e.clientY;free();
  if(pts.size===2){const[u,v]=[...pts.values()],d=Math.hypot(u[0]-v[0],u[1]-v[1]);if(pinch)goal.r=clamp(goal.r*pinch/d,2.6,10.4);pinch=d}else{goal.a-=dx*.005;goal.y=clamp(goal.y+dy*.009,.5,4.6)}});
for(const n of['pointerup','pointercancel'])cv.addEventListener(n,e=>{pts.delete(e.pointerId);pinch=0});
cv.addEventListener('wheel',e=>{e.preventDefault();free();goal.r=clamp(goal.r*Math.exp(e.deltaY*.001),2.6,10.4)},{passive:false});
cv.addEventListener('keydown',e=>{const k={ArrowLeft:[-.12,0],ArrowRight:[.12,0],ArrowUp:[0,.15],ArrowDown:[0,-.15]}[e.key];if(!k)return;e.preventDefault();free();goal.a+=k[0];goal.y=clamp(goal.y+k[1],.5,4.6)});

/* ---------- reactions ---------- */
const fx={hit:-9,super:-9,ko:-9};let now=0,shown=37;
function fire(n){fx[n]=now;if(n==='hit')papers.forEach(p=>{p.visible=true;p.position.set(rr(-5,5),rr(.8,1.3),rr(-4.6,-3.4));p.userData.v.set(rr(-1.4,1.4),rr(2.6,5.6),rr(.2,2.4));p.userData.r.set(rr(-5,5),rr(-5,5),rr(-5,5))})}
const stage=self.stage={view,fire,cur,goal,scene,cam,Kit,tex,canvas,paint,setGoal,offset,brush,still,phone,H,post:pOut.uniforms,pace:1,camK:4.5,roll:0,shake:0,fov:0};
function step(t,dt,wd=dt){
  if(off<0)off=offGoal;
  now=t;const m=still?0:1,h=t-fx.hit,s=t-fx.super,k=t-fx.ko;
  const pop=h<0||h>2.2?0:Math.min(1,h/.16)*(1-clamp((h-1.35)/.8,0,1));
  agents.forEach(a=>{const q=h<2.4?clamp(pop-a.d*(h<.4?1:0),0,1):0;a.m.position.y=a.y+q*.42+m*Math.sin(t*1.1+a.p)*.008});
  papers.forEach(p=>{if(!p.visible)return;const u=p.userData;u.v.y-=4.2*wd;u.v.multiplyScalar(1-.9*wd);if(p.position.y<.02&&u.v.y<0){p.position.y=.012+(p.id%9)*.001;p.rotation.set(-Math.PI/2,0,u.r.z);if(h>5)p.visible=false}else{p.position.addScaledVector(u.v,wd);p.rotation.x+=u.r.x*wd;p.rotation.y+=u.r.y*wd}});
  const n=s<3.4?Math.min(999,Math.round(37+Math.pow(clamp(s/1.3,0,1),2)*962)):37;if(n!==shown){shown=n;dash(n)}
  const al=s<3.4?1:0;red.intensity=9+al*(38+10*Math.sin(t*9)*m);pOut.uniforms.flash.value=al*.05*(1+.4*Math.sin(t*9)*m)*(1-clamp(s-2.6,0,.8)/.8);
  let pw=1;if(k<1.9)pw=k<.08?.5:k<1.45?.03:.03+.97*clamp((k-1.45)/.4,0,1);
  const flick=still?1:(Math.sin(t*2.1)+Math.sin(t*5.3)>1.15?.55:1);
  tubes.forEach(q=>q.material.color.setScalar(pw*(q===badTube?flick:1)));shaftMat.opacity=.1*pw;
  for(const q of lights)if(q.tube)q.l.intensity=q.i*(q.l.isHemisphereLight?Math.max(pw,.2):pw);
  parols.forEach((p,i)=>{p.rotation.z=m*Math.sin(t*.7+i*1.7)*.045;p.rotation.y=m*Math.sin(t*.43+i)*.22;p.material.color.setScalar((.92+m*.12*Math.sin(t*1.8+i*2))*(k<1.6?.12:1))});
  fairyM.forEach((f,i)=>f.material.color.setScalar(k<1.6?.05:.45+.75*(m?+(Math.sin(t*2.2+i*2.09)>0):1)));
  dust.position.set(Math.sin(t*.07)*.6*m,Math.sin(t*.11)*.25*m,0);
  const e=dt>0?1-Math.exp(-dt*(still?60:stage.camK)):1;
  cur.a+=(goal.a-cur.a)*e;cur.y+=(goal.y-cur.y)*e;cur.r+=(goal.r-cur.r)*e;cur.t.lerp(goal.t,e);off+=(offGoal-off)*(dt>0?1-Math.exp(-dt*7):1);cam.setViewOffset(innerWidth,innerHeight,0,off/2,innerWidth,innerHeight);
  const a=cur.a+(touched?0:m*Math.sin(t*.22)*.055),sh=((h<.45?(1-h/.45)*.05:0)+stage.shake)*m,rt=performance.now()/1000;
  const x=clamp(cur.t.x+Math.sin(a)*cur.r,-W+.6,W-.6),z=clamp(cur.t.z+Math.cos(a)*cur.r,-9.4,8.4);
  const nr=Math.max(clamp((-z-2.6)/1,0,1),clamp((z-7.9)/.5,0,1)*.6);
  cam.position.set(x+sh*Math.sin(rt*71),clamp(Math.max(cur.y,mix(.35,2.05,nr))+sh*Math.cos(rt*83),.25,H-.2),z);cam.lookAt(cur.t);
  cam.rotateZ((stage.roll+sh*.25*Math.sin(rt*57))*m);cam.fov=baseFov+stage.fov*m;cam.updateProjectionMatrix();
  pOut.uniforms.tm.value=rt%60;
  parols.forEach(p=>p.visible=p.position.distanceTo(cam.position)>2.6);
}

/* ---------- controls ---------- */
$('views').addEventListener('click',e=>{const v=e.target.dataset.v;if(v)view(v)});
$('fx').addEventListener('click',e=>{const f=e.target.dataset.f;if(f)fire(f)});
$('brushsize').addEventListener('input',e=>brushK=e.target.value/100);
$('show').addEventListener('click',e=>{const b=document.body.classList.toggle('bare');e.target.textContent=b?'Show':'Hide';e.target.setAttribute('aria-label',b?'Show controls':'Hide controls');size()});
addEventListener('resize',size);size();
Object.assign(stage,{step,render,info:()=>gl.info,gl});
self.initFight(stage);
step(0,0);render();$('msg').classList.add('off');
if(self.stopLoop)return;
let last=performance.now(),slow=0,frames=0;
gl.setAnimationLoop(ts=>{const dt=Math.min(.05,Math.max(0,(ts-last)/1000)),raw=ts-last;last=ts;stage.tick(dt);const wd=dt*stage.pace;step(now+wd,dt,wd);render();
  if(++frames>20&&raw<400){slow=slow*.95+raw*.05;if(slow>30&&scale>.5&&frames>60){scale=Math.max(.5,scale*.82);size();frames=0;slow=16}}});
}
if(!self.THREE)$('msg').textContent='The 3D library did not load. Check your connection and reload.';
else requestAnimationFrame(()=>setTimeout(start,30));
}
