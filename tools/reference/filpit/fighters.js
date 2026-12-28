/* The two fighters: jointed bodies built from painted shapes, a pose library, and the blending that makes poses snap. */
self.FighterKit=stage=>{
const{Kit,paint,tex,scene}=stage,V=THREE.Vector3;
/* Pose numbers. Swing is forward, out is away from the body, bend is always positive.
   [pitch, lean, twist, head, armR:[swing,out,bend], armL, legR, legL, yaw, roll] */
const P=(pitch,lean,twist,head,aR,aL,lR,lL,yaw=0,roll=0)=>[pitch,lean,twist,head,...aR,...aL,...lR,...lL,yaw,roll];
const POSE={
idle:   P(0,-.28,-.35,.18,[.35,.35,1.75],[.95,.15,1.45],[-.55,.2,.75],[.8,.15,.95]),
idle2:  P(0,-.34,-.3,.2,[.45,.3,1.7],[.85,.2,1.55],[-.6,.22,.9],[.88,.17,1.1]),
low:    P(0,-.72,-.5,.5,[-.9,.5,.6],[.7,.35,.9],[-.8,.3,1.5],[1.35,.25,1.75]),
dash:   P(-.62,-.5,.15,.75,[-1.5,.35,.25],[-1.2,.45,.35],[-.85,.1,.35],[1.15,.1,1.6]),
back:   P(.25,.1,-.3,-.1,[.7,.7,.7],[1.0,.6,.8],[.9,.15,1.3],[.35,.15,.5]),
wind:   P(.05,.12,-1.0,.05,[-1.1,.5,1.6],[1.35,.15,.7],[-.45,.2,.9],[.7,.15,.9]),
jabR:   P(-.06,-.3,1.0,.12,[1.6,.02,.02],[.1,.45,2.1],[-.95,.12,.12],[1.0,.12,1.0]),
jabL:   P(-.06,-.3,-1.0,.12,[.1,.45,2.1],[1.6,.02,.02],[-.8,.12,.25],[.95,.12,.95]),
elbow:  P(-.1,-.42,.75,.2,[1.5,.6,2.3],[-.5,.5,1.2],[-.95,.12,.2],[1.05,.12,1.15]),
upper:  P(.1,.28,.9,.5,[2.95,.05,.15],[-.6,.5,1.0],[-.3,.12,.15],[1.05,.1,1.6]),
kick:   P(.35,.35,.5,-.35,[-.9,.7,.5],[.8,.7,1.4],[1.5,.06,.02],[-.25,.05,.12]),
kickhi: P(.5,.5,.2,-.55,[-1.1,.8,.4],[.3,.9,.9],[2.15,.05,.02],[-.45,.05,.05]),
round:  P(.2,.3,.9,-.2,[-1.2,.9,.3],[1.2,.9,.6],[1.35,.75,.05],[-.1,.05,.35],.5),
axe:    P(-.3,-.35,.3,.3,[-1.0,.8,.4],[.5,.9,.9],[.75,.05,.03],[-.6,.1,1.1]),
fly:    P(-1.15,-.05,.4,.9,[-.9,.5,.4],[.7,.6,1.4],[.35,.05,.02],[1.5,.1,2.2]),
over:   P(.4,.5,0,.1,[3.0,.2,.75],[3.0,.2,.75],[-.55,.15,1.7],[.65,.2,1.8]),
smash:  P(-.35,-1.0,0,.65,[.95,.12,.08],[.95,.12,.08],[-.95,.25,.35],[1.25,.25,1.35]),
spin:   P(0,-.1,1.4,0,[.3,1.35,.15],[.3,1.35,.2],[-.3,.25,.6],[.5,.2,.8]),
cut:    P(-.12,-.85,1.1,.6,[.6,1.5,.05],[-1.1,.8,.4],[-1.15,.2,.12],[1.35,.2,1.45]),
sheath: P(0,-.55,-1.2,.45,[.9,-.25,1.9],[-.3,.35,1.5],[-.75,.25,1.1],[1.05,.2,1.3]),
throw:  P(-.12,-.4,1.15,.25,[1.75,.1,.02],[-.8,.7,.6],[-1.0,.12,.2],[1.05,.12,1.1]),
wave:   P(-.05,-.2,.9,.15,[1.5,.85,.1],[1.2,1.0,.2],[-.8,.2,.3],[.95,.18,.95]),
grab:   P(-.12,-.4,.1,.25,[1.55,.12,.25],[1.55,.12,.25],[-.8,.15,.35],[.95,.15,1.0]),
toss:   P(.3,.55,.3,.35,[2.75,.2,.2],[2.75,.2,.2],[-.35,.15,.3],[.55,.15,.8]),
call:   P(.05,.2,.1,.35,[3.05,.15,.05],[-.3,.5,1.7],[-.35,.25,.3],[.45,.2,.5]),
guardlo:P(0,-.7,-.1,.55,[1.35,-.1,1.35],[1.5,-.1,1.2],[-.6,.35,1.75],[1.25,.35,2.0]),
guard:  P(.05,-.15,-.1,.05,[1.5,-.12,1.75],[1.6,-.1,1.6],[-.7,.2,.75],[.6,.2,.8]),
parry:  P(.02,.05,-1.05,.1,[-.8,.6,.9],[1.65,.35,.1],[-.75,.2,.4],[.75,.2,.8]),
hurt:   P(.25,.4,.5,.6,[.7,.9,.5],[.9,.9,.6],[-.2,.2,.5],[.6,.2,.4]),
hurt2:  P(-.25,-.75,-.4,-.35,[.9,.4,.6],[1.1,.4,.5],[-.4,.2,.6],[.4,.2,.8]),
curl:   P(1.05,.7,.1,.65,[1.5,.55,.2],[1.8,.55,.25],[1.0,.2,.35],[.75,.2,.75]),
curl2:  P(1.3,.35,-.3,.3,[1.1,.8,.4],[2.1,.6,.2],[1.25,.25,.7],[.55,.25,.3]),
star:   P(.12,.2,0,.4,[.2,1.95,.15],[.2,1.95,.15],[.1,.6,.2],[.1,.6,.2],1.35),
ball:   P(0,-1.15,0,-.5,[1.2,.2,1.7],[1.2,.2,1.7],[2.0,.15,2.3],[2.0,.15,2.3]),
air:    P(-.1,-.3,-.3,.25,[-.4,.95,.7],[.6,1.0,.8],[-.45,.2,1.25],[1.05,.2,1.55]),
land:   P(-.1,-.95,.35,.7,[.75,.25,.1],[-1.0,.7,.3],[-.9,.4,1.55],[1.5,.35,2.0]),
slide:  P(.05,-.45,-.4,.4,[.8,.6,.8],[.3,.8,.6],[-.75,.3,.9],[1.15,.3,.75]),
dizzy:  P(-.05,-.5,.2,-.35,[.15,.25,.25],[.1,.25,.3],[-.35,.25,.5],[.35,.25,.6],0,.12),
down:   P(1.5,.1,0,.05,[.4,1.1,.3],[.3,1.2,.4],[.25,.25,.5],[.1,.2,.15]),
win:    P(0,.15,.35,.2,[2.75,.35,.5],[-.35,.5,1.8],[-.15,.2,.1],[.25,.15,.2],.5),
lean:   P(.45,.3,-.4,-.3,[-.3,.8,.6],[.9,.7,1.7],[-.1,.15,.2],[.9,.15,.7])
};
const skin='#b97a50',skinM='#c08758';
function parts(who){ // one Kit per joint, each in that joint's own space, facing +x
  const K={},k=n=>K[n]||(K[n]=new Kit());
  const S=who==='suga',sk=S?skin:skinM;
  const limb=(n,len,r1,r2,c,o={})=>{const q=k(n);q.geo(new THREE.CapsuleGeometry(1,1,5,10),c,0,-len/2,0,{s:[(r1+r2)/2,len/2.6,(r1+r2)/2]});q.ball(0,0,0,r1,c);q.ball(0,-len,0,r2,c)};
  const face=q=>{
    q.cyl(0,.03,0,.055,.065,.14,sk);q.ball(.015,.17,0,.135,sk,{s:[1,1.13,.92],seg:18,seg2:14});q.ball(.06,.09,0,.075,sk,{s:[1,.8,.9]});
    q.ball(.152,.155,0,.022,sk,{s:[1.2,1,.8]});
    for(const s of[-1,1]){q.ball(-.01,.16,s*.125,.03,sk,{s:[.8,1.2,.5]});q.box(.128,.19,s*.052,.02,.036,.05,'#f7f1e4',{c:.008});q.box(.139,.188,s*.05,.01,.034,.022,'#1a1016',{c:.004});q.box(.14,.225,s*.055,.02,.016,.068,'#1b1218',{rx:s*.32,c:.004})}
    q.box(.135,.085,0,.02,.02,.062,'#5e2420',{c:.006});
  };
  if(S){
    const hood='#737a55',shirt='#3a2f2c',short='#27355e',hair='#1a161c';
    const h=k('hips');h.box(0,.02,0,.27,.2,.33,short,{c:.07});h.box(.05,.1,0,.24,.09,.38,'#1b1c22',{c:.03});h.box(.17,.07,-.05,.1,.13,.21,'#23242c',{c:.04});h.box(.225,.09,-.05,.012,.012,.17,'#c9a14a');
    const c=k('chest');c.box(0,.2,0,.28,.46,.4,hood,{c:.09});c.box(.045,.2,0,.24,.44,.19,shirt,{c:.05});c.box(-.12,.42,0,.14,.13,.3,'#646b49',{c:.06});c.box(.1,.03,0,.02,.12,.4,hood,{c:.01});
    c.box(.169,.28,0,.012,.02,.15,'#e04a35');for(const z of[-.055,0,.055]){c.box(.17,.3,z,.012,.022,.045,'#ffb23c',{c:.003});c.box(.17,.265,z-.006,.012,.07,.018,'#ffb23c',{rx:-.25,c:.003})}
    c.tube([[.1,.44,.09],[.17,.32,.07],[.16,.14,.1]],.006,'#eef0f0');c.tube([[.1,.44,-.09],[.17,.3,-.08],[.15,.12,.02]],.006,'#eef0f0');
    const q=k('head');face(q);q.ball(-.025,.225,0,.15,hair,{s:[1,.95,1]});
    for(let i=0;i<26;i++){const a=i*2.4,e=.25+(i%7)*.19,x=-Math.cos(a)*Math.sin(e)*.13,z=Math.sin(a)*Math.sin(e)*.13,y=Math.cos(e)*.13;q.geo(new THREE.ConeGeometry(.045,.17,4),hair,x*1.05-.02,.235+y,z*1.05,{rz:-x*7+.35*(i%3-1),rx:z*7})}
    for(let i=0;i<4;i++)q.geo(new THREE.ConeGeometry(.03,.12,4),hair,.12,.27,-.075+i*.05,{rz:-2.4+(i%2)*.3});
    for(const s of['R','L']){limb('arm'+s,.29,.082,.07,hood);limb('fore'+s,.25,.068,.05,hood);k('fore'+s).ball(0,-.31,0,.062,sk,{s:[1.05,1.1,.8]});k('fore'+s).box(0,-.255,0,.115,.05,.115,'#5b6244',{c:.02});
      limb('leg'+s,.42,.1,.07,sk);k('leg'+s).cyl(0,-.17,0,.115,.145,.4,short,{seg:14});k('leg'+s).box(0,-.2,s==='R'?.13:-.13,.05,.32,.016,'#e8e4d8',{c:.004});
      limb('shin'+s,.41,.07,.045,sk);const f=k('foot'+s);f.box(.06,-.035,0,.25,.075,.1,sk,{c:.03});f.box(.065,-.08,0,.3,.028,.125,'#4a6ea8',{c:.012});f.tube([[.12,-.005,0],[.05,.012,.045],[-.01,-.03,.055]],.011,'#2f4f86',{n:6});f.tube([[.12,-.005,0],[.05,.012,-.045],[-.01,-.03,-.055]],.011,'#2f4f86',{n:6})}
    k('foreR').box(.015,-.38,0,.03,.19,.1,'#15171f',{c:.01});
    const g=k('glowR');g.box(.033,-.38,0,.008,.165,.085,'#ffb545',{k:2.4,c:.002});
  }else{
    const dress='#8464ad',hair='#1c171d',wood='#a8713f';
    const h=k('hips');h.box(0,.03,0,.27,.22,.35,dress,{c:.08});
    const c=k('chest');c.box(0,.18,0,.28,.42,.37,dress,{c:.1});c.ball(.08,.24,0,.13,dress,{s:[.9,.8,1.25]});c.box(0,.4,0,.17,.07,.24,sk,{c:.03});
    const flw=(q,x,y,z,s)=>{q.ball(x,y,z,.026*s,pickC(x+y+z),{seg:7,seg2:5});q.ball(x+.008,y,z,.012*s,'#ffd76a',{seg:6,seg2:4})};
    for(let i=0;i<12;i++)flw(c,.12+(i%3)*.012,.05+(i*.137)%.3,-.15+(i*.083)%.3,1);
    c.box(-.02,.4,.13,.3,.045,.13,'#efe9dc',{c:.02});c.box(.13,.27,.14,.035,.27,.12,'#efe9dc',{c:.015});c.box(-.14,.25,.14,.035,.32,.12,'#e4ddce',{c:.015});
    const q=k('head');face(q);q.ball(-.03,.215,0,.152,hair,{s:[1,.98,1]});q.ball(-.09,.37,0,.085,hair);for(let i=0;i<9;i++)q.geo(new THREE.ConeGeometry(.022,.12,4),hair,-.1+Math.cos(i)*.05,.41+(i%3)*.02,Math.sin(i*1.9)*.06,{rz:Math.cos(i*2.3)*1.1,rx:Math.sin(i*1.7)*1.1});
    q.box(-.05,.4,0,.05,.05,.15,'#b9683a',{c:.015});for(const z of[-.055,.02,.09])q.cyl(.075,.315-Math.abs(z)*.35,z,.032,.032,.065,'#ec5f9a',{rx:1.57,seg:10});
    q.ball(.0,.14,.13,.018,'#ffcf5a',{seg:7,seg2:5});q.ball(0,.14,-.13,.018,'#ffcf5a',{seg:7,seg2:5});
    const sk2=k('skirt');sk2.geo(new THREE.CylinderGeometry(.17,.28,.6,20,3,true),dress,0,-.24,0);sk2.geo(new THREE.CylinderGeometry(.278,.27,.05,20,1,true),'#6a4d92',0,-.53,0);
    for(let i=0;i<34;i++){const a=i*2.399,t=.12+(i*.0271)%.82,r=.165+.11*t;flw(sk2,Math.cos(a)*r,.06-.6*t,Math.sin(a)*r,1.05)}
    for(const s of['R','L']){limb('arm'+s,.28,.075,.058,sk);k('arm'+s).ball(0,-.02,0,.095,dress,{s:[1,.9,1]});limb('fore'+s,.25,.058,.045,sk);k('fore'+s).ball(0,-.3,0,.058,sk,{s:[1.05,1.1,.8]});
      limb('leg'+s,.42,.1,.07,sk);limb('shin'+s,.41,.07,.045,sk);const f=k('foot'+s);f.box(.055,-.035,0,.23,.07,.095,sk,{c:.03});f.box(.06,-.078,0,.28,.028,.12,'#b98a55',{c:.012});f.box(.09,-.01,0,.07,.035,.11,'#8a5a32',{c:.012})}
    const w=k('foreR');w.box(0,-.62,0,.05,.5,.25,wood,{c:.02});w.box(0,-.35,0,.045,.14,.1,wood,{c:.015});for(let i=0;i<8;i++)w.box(.027,-.45-i*.045,0,.016,.02,.19,'#d6a468',{c:.004});
    const f=k('foreL');f.cyl(0,-.38,0,.014,.016,.2,'#8a6a3a',{seg:7});f.geo(new THREE.CylinderGeometry(.19,.19,.02,22),'#e2c98a',0,-.6,0,{rx:1.57,s:[1,1,1.15]});for(let i=-3;i<4;i++)f.box(i*.05,-.6,.012,.008,.34-Math.abs(i)*.05,.006,'#b8964f',{c:.001});
  }
  return K;
  function pickC(n){const a=['#ff8a5c','#f2a03a','#ff7f9d','#ffb0a0'];return a[Math.abs(Math.round(n*997))%4]}
}
const cache={};
const tree=[['hips','body'],['skirt','hips'],['chest','hips'],['head','chest'],['armR','chest'],['foreR','armR'],['glowR','foreR'],['armL','chest'],['foreL','armL'],['legR','hips'],['shinR','legR'],['footR','shinR'],['legL','hips'],['shinL','legL'],['footL','shinL']];
const at={hips:[0,0,0],skirt:[0,0,0],chest:[0,.12,0],head:[0,.46,0],armR:[0,.37,.21],foreR:[0,-.29,0],glowR:[0,0,0],armL:[0,.37,-.21],foreL:[0,-.29,0],legR:[0,-.03,.095],shinR:[0,-.42,0],footR:[0,-.41,0],legL:[0,-.03,-.095],shinL:[0,-.42,0],footL:[0,-.41,0]};
const glowM=new THREE.MeshBasicMaterial({vertexColors:true,fog:false});

class Fighter{
  constructor(who,ghost){
    this.who=who;this.ghost=ghost;const col=self.FilPit.F[who].color;
    const geos=cache[who]||(cache[who]=(()=>{const K=parts(who),g={};for(const n in K)g[n]=K[n].geometry();return g})());this.geos=geos;
    this.mat=ghost?new THREE.MeshBasicMaterial({color:new THREE.Color(col).multiplyScalar(1.25),transparent:true,opacity:.34,depthWrite:false,fog:false})
      :paint({transparent:true,emissive:new THREE.Color(1,1,1),emissiveIntensity:0,side:THREE.DoubleSide},true);
    this.root=new THREE.Group();this.body=new THREE.Group();this.body.rotation.order='YXZ';this.root.add(this.body);this.root.scale.setScalar(1.1);
    this.j={body:this.body};this.mesh=[];
    for(const[n,p]of tree){const g=new THREE.Group();g.position.set(...at[n]);g.rotation.order='ZXY';this.j[p].add(g);this.j[n]=g;
      if(geos[n]){const m=new THREE.Mesh(geos[n],n==='glowR'&&!ghost?glowM:this.mat);m.castShadow=!ghost;m.receiveShadow=!ghost;m.renderOrder=10;m.frustumCulled=false;g.add(m);this.mesh.push(m)}}
    scene.add(this.root);
    this.x=0;this.y=0;this.z=0;this.face=1;this.turnA=0;this.spin=0;this.whirl=0;this.k=16;this.flash=0;this.squash=0;this.idle=0;
    this.cur=POSE.idle.slice();this.goal=POSE.idle;this.vx=0;this.vy=0;this.lx=0;this.ly=0;this.t=Math.random()*9;this.tmp=new V;this.lift=0;this.jit=0;
  }
  set(n,k=30){this.goal=POSE[n];this.pose=n;this.k=k}
  snap(n){this.set(n);this.cur=this.goal.slice()}
  place(x,y,z=0){this.x=this.lx=x;this.y=this.ly=y;this.z=z;this.spin=this.whirl=0;this.jit=0;this.flash=0}
  world(n,out=new V){const m=this.j[n];return m.getWorldPosition(out)}
  tip(n,out=new V){return out.set(0,n[0]==='f'&&n[1]==='o'&&n[2]==='r'?(this.who==='marites'&&n==='foreR'?-.75:-.4):-.03,0).applyMatrix4(this.j[n].matrixWorld)}
  mid(out=new V){return out.set(this.x,this.root.position.y+this.body.position.y*1.1,this.z)}
  update(dt){
    const c=this.cur,g=this.goal,e=1-Math.exp(-dt*this.k),j=this.j;this.t+=dt;
    for(let i=0;i<c.length;i++)c[i]+=(g[i]-c[i])*e;
    if(dt>0){const f=Math.min(1,dt*18);this.vx+=((this.x-this.lx)/dt-this.vx)*f;this.vy+=((this.y-this.ly)/dt-this.vy)*f;this.lx=this.x;this.ly=this.y}
    const want=this.face>0?0:Math.PI;this.turnA+=(want-this.turnA)*(1-Math.exp(-dt*26));
    const b=this.idle?Math.sin(this.t*2.6)*.035:0,fv=this.vx*this.face;
    this.body.rotation.set(c[17],this.turnA-c[16]*this.face+this.whirl,c[0]+this.spin);
    j.hips.rotation.z=0;j.chest.rotation.set(0,c[2],c[1]+b);j.head.rotation.set(0,-c[2]*.75,c[3]-b);
    j.armR.rotation.set(-c[5],0,c[4]+b);j.foreR.rotation.z=c[6];j.armL.rotation.set(c[8],0,c[7]-b);j.foreL.rotation.z=c[9];
    j.legR.rotation.set(-c[11],0,c[10]);j.shinR.rotation.z=-c[12];j.legL.rotation.set(c[14],0,c[13]);j.shinL.rotation.z=-c[15];
    // feet stay flat near the ground, point in the air
    const fl=Math.max(0,1-this.y*3);for(const s of['R','L']){const o=s==='R'?10:13;const tot=c[0]+this.spin+c[o]-c[o+2];j['foot'+s].rotation.z=fl*Math.max(-.9,Math.min(.9,-tot))+(1-fl)*-.55}
    if(this.who==='marites'){const sw=(c[10]+c[13])/2,sp=Math.abs(c[10]-c[13]);const sk=j.skirt,lag=Math.max(-.7,Math.min(.7,-fv*.055));sk.rotation.z+=((sw*.55+lag)-sk.rotation.z)*Math.min(1,dt*16);sk.scale.set(1+sp*.2,1-Math.min(.2,sp*.07),1+(Math.abs(c[11])+Math.abs(c[14]))*.35)}
    const sq=this.squash;this.body.scale.set(1+sq*.5,1-sq*.6,1+sq*.5);this.squash*=Math.exp(-dt*11);
    const jx=this.jit?Math.sin(this.t*190)*this.jit:0;
    this.body.position.y=0;this.root.position.set(this.x+jx,0,this.z);this.root.updateMatrixWorld(true);
    let low=1e9;for(const n of['footR','footL','head','chest','foreR','foreL','hips']){const y=this.world(n,this.tmp).y-(n[0]==='f'&&n[1]==='o'&&n[2]==='o'?.1:n==='head'?.05:.13);if(y<low)low=y}
    this.lift=-low;this.body.position.y=(this.lift+this.y)/1.1;this.root.updateMatrixWorld(true);
    if(!this.ghost){this.mat.emissiveIntensity=(this.white||0)*.95+this.flash*.6}
  }
  show(v){this.root.visible=v}
  dispose(){scene.remove(this.root);this.mat.dispose()}
}
return{Fighter,POSE,glowM};
};
