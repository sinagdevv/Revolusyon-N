/* Practice fight: menus, move picking with ghost preview, bot turns, replay and the bot-versus-bot demo. */
self.initFight=stage=>{
const $=id=>document.getElementById(id),P=self.FilPit,U=self.Controls,FK=self.FighterKit(stage),SK=self.ShowKit(stage,FK),{cam,still}=stage;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),V=THREE.Vector3;
let mode='off',S=null,F=[],G=[],show=null,gshow=null,me=0,level='easy',sel=[{},{}],view=0,hover=null,botId=null,hist=[],ri=0,wait=0,shownHp=[100,100],whos=['suga','marites'],gloop=0,seed=(Date.now()%99991)+1,combT=0,shoutT=0,swing=0;
const opt={show:true,after:true,freeze:false,speed:1,sound:true};try{Object.assign(opt,JSON.parse(localStorage.getItem('filpit-opts')||'{}'))}catch(e){}
const keep=()=>{SK.opt.after=opt.after;SK.audio.set(opt.sound);try{localStorage.setItem('filpit-opts',JSON.stringify(opt))}catch(e){}};
const traps=[null,null],floats=[];
const setHidden=(id,h)=>{$(id).hidden=h};
function panel(n){setHidden('panel',!n);for(const k of['setup','plan','over','watch'])setHidden(k,k!==n);stage.offset()}
function fighters(){F.forEach(f=>f.dispose());G.forEach(f=>f.dispose());F=whos.map(w=>new FK.Fighter(w));G=whos.map(w=>new FK.Fighter(w,true));G.forEach(f=>f.show(false));
  show=new SK.Show(F,false,{hit:onHit,shout,note,clash:(p)=>comboText(show.combo,-1),trap:setTrap,done:onDone});gshow=new SK.Show(G,true)}
function setTrap(own,x,style){if(traps[own]){stage.scene.remove(traps[own]);traps[own]=null}if(x!==null&&x!==undefined){const m=SK.trapMesh(style);m.position.x=x;stage.scene.add(m);traps[own]=m}}
function syncTraps(st){[0,1].forEach(i=>{const t=st.traps.find(q=>q.own===i);setTrap(i,t?t.x:null,t&&t.style)})}
function enter(){document.body.classList.add('fight');setHidden('hud',false);SK.audio.on()}
function leave(){mode='off';document.body.classList.remove('fight');setHidden('hud',true);panel(null);$('caption').textContent='';F.forEach(f=>f.dispose());G.forEach(f=>f.dispose());F=[];G=[];show=gshow=null;[0,1].forEach(i=>setTrap(i,null));SK.clearFx();clearText();stage.camK=4.5;stage.pace=1;stage.view('fight');stage.offset()}
function match(){seed=(seed*16807)%2147483647;S=P.fresh(whos[0],whos[1],seed);hist=[];SK.clearFx();clearText();fighters();[0,1].forEach(i=>setTrap(i,null));F.forEach((f,i)=>{f.place(S.f[i].x,0);f.face=i?-1:1;f.turnA=i?Math.PI:0;f.snap('idle');f.idle=1});shownHp=[100,100];hud(S)}

/* ---------- HUD ---------- */
function bars(){[0,1].forEach(i=>{const h=Math.max(0,shownHp[i]);$('hp'+i).style.transform=$('lg'+i).style.transform=`scaleX(${h/100})`;$('hpn'+i).textContent=Math.round(h)})}
function hud(st){const n=whos.map((w,i)=>P.F[w].name+(whos[0]===whos[1]?` ${i+1}`:''));[0,1].forEach(i=>{const f=st.f[i],D=P.F[f.who];$('nm'+i).textContent=n[i];$('mt'+i).style.transform=`scaleX(${f.meter/300})`;$('mt'+i).parentNode.classList.toggle('full',f.meter>=100);$('bt'+i).style.transform=`scaleX(${f.burst/100})`;$('bt'+i).parentNode.classList.toggle('full',f.burst>=100);
    const p=$('ps'+i);p.textContent=`${D.stack} ${f.stack}/3${f.who==='suga'&&f.stack>=3?' · Free Spin ready':''}`;p.style.setProperty('--c',D.color)});
  $('turn').textContent='Turn '+st.turn;$('adv').textContent=st.adv?`${n[st.adv>0?0:1]} +${Math.abs(st.adv)}`:'Even';bars()}
const pv=new V;function toScreen(x,y,z=0){pv.set(x,y,z).project(cam);return[(pv.x*.5+.5)*innerWidth,(.5-pv.y*.5)*innerHeight]}
function float(text,x,y,big,col){const b=document.createElement('b');b.textContent=text;if(big)b.className='big';if(col)b.style.color=col;$('floats').append(b);floats.push({b,x:x+(Math.random()-.5)*.5,y,t:0,l:big?1:.7})}
function onHit(a,b,part,combo,p,pw){if(part>0){shownHp[b]-=part;bars();float(String(part),p.x,p.y+.45,pw>.7,pw>.7?'#ffcf5a':'')}if(combo>1)comboText(combo,a)}
function comboText(n,a){if(n<2)return;const c=$('combo');c.className=a===1?'b':'a';c.innerHTML='';c.append(String(n));const s=document.createElement('small');s.textContent=a<0?'clashes':'hits';c.append(s);c.style.opacity=1;combT=1;if(!still)c.animate([{scale:1.5},{scale:1}],{duration:140,easing:'cubic-bezier(.2,1.6,.4,1)'})}
function shout(i,text,t){const s=$('shout');s.textContent=text;s.style.opacity=1;s.style.textShadow=`6px 6px 0 ${P.F[whos[i]].color}`;shoutT=t;if(!still)s.animate([{transform:'translateX(-30%) skewX(-24deg) scale(1.5)',opacity:0},{transform:'none',opacity:1}],{duration:200,easing:'cubic-bezier(.1,1.3,.3,1)'})}
function note(i,text){if(text&&F[i])float(text,F[i].x,F[i].y+2.15,true,P.F[whos[i]].color)}
function clearText(){floats.splice(0).forEach(q=>q.b.remove());$('combo').style.opacity=$('shout').style.opacity=0}
const lockBox=[0,1].map(()=>{const d=document.createElement('div');d.className='locks';$('floats').append(d);return d});
function lockTags(on){lockBox.forEach((d,i)=>{d.replaceChildren();if(!on||!S)return;const f=S.f[i],L=[];if(f.reel)L.push(['Reeling','']);if(f.y>.05)L.push(['Air Options',f.air]);L.slice(0,5).forEach(([n,t])=>{const s=document.createElement('span');s.textContent=t?`${n} ${t}`:n;d.append(s)})})}

/* ---------- planning ---------- */
const seat=c=>c?1-me:me; // column 0 is always yours
function plan(){
  mode='plan';view=0;hover=null;botId=null;const foe=1-me,old=sel[me].di,last=sel[foe].id;sel=[{},{}];if(old)sel[me].di=old;
  const L=P.legal(S,foe);sel[foe].id=(L.find(q=>q.id===last)||L.find(q=>q.id==='mid')||L.find(q=>q.id==='guard')||L[0]).id;
  if(S.f[me].reel)catOn='Defense';
  if(S.f[me].know)botId=P.bot(S,foe,level,Math.random);
  hud(S);syncTraps(S);lockTags(true);panel('plan');deck();
  const m=(S.f[0].x+S.f[1].x)/2,g=Math.abs(S.f[0].x-S.f[1].x),h=(S.f[0].y+S.f[1].y)/2;stage.camK=4.5;stage.setGoal((me?1:-1)*.42,1.7+h*.5,clamp(5+g*.6,6,8.4),[m,1+h*.6,-.2]);
}
const full=i=>P.norm(S,i,{...sel[i],id:sel[i].id||'wait'});
function change(rebuild=true){if(sel[me].id&&P.why(S,me,sel[me].id,sel[me]))sel[me].id=null;if(rebuild)deck();else info();ghosts()}
const KEYS='QWERASDFT',lineup=(i,cat)=>P.F[S.f[i].who].moves.filter(z=>z.cat===cat);
let catOn='Attack'; // the category the letter keys act on, and the open one on a phone
function tabFace(c){const i=seat(c),b=$('tab'+c),s=sel[i],q=s.id&&P.move(S,i,s.id),im=U.el('img'),d=U.el('span');im.src=U.icon(q?q.id==='hold'?'wait':q.id:'wait',q&&q.cat!=='Control'?q.cat:'Movement');im.alt='';d.append(U.el('small','',c?'Your guess':'Your move'),q?q.name:'Pick a skill');b.replaceChildren(im,d);if(view!==c)b.append(U.el('kbd','','G'));b.setAttribute('aria-selected',view===c)}
function deck(){
  const keepId=document.activeElement&&document.activeElement.dataset.k,i=seat(view),f=S.f[i],s=sel[i],q=s.id?P.move(S,i,s.id):null,box=$('side');
  tabFace(0);tabFace(1);box.className=view?'foe':'';box.replaceChildren();
  // resources of whoever is on show
  const lv=U.el('div','lv'),g=U.gauge(f,S.sym,P.F[f.who].color);g.setAttribute('aria-label',`${P.F[f.who].stack} ${f.stack} of 3${f.who==='suga'?`, reel shows ${S.sym}`:''}`);g.title=g.getAttribute('aria-label');
  const t=U.el('span');t.append(U.el('b','',`Level ${Math.floor(f.meter/100)}`),U.el('b','',`Burst ${f.burst}%`),U.el('b','',`Air ${f.air}`));const lb=U.el('div','lb'),li=U.el('i');li.style.transform=`scaleX(${f.meter/300})`;lb.append(li);const bu=U.el('div','bu'),bi=U.el('i');bi.style.transform=`scaleX(${f.burst/100})`;bu.append(bi);lv.append(t,lb,bu);$('stat').replaceChildren(g,lv);
  const a=P.advOf(S,me),p=$('adv2');p.textContent=`advantage: ${a>0?'+':a<0?'−':''}${Math.abs(a)}`;p.style.color=a>0?'#43d667':a<0?'#ff5a68':'#a9adb6';
  const bar=U.el('div'),cats=U.el('div','cats');bar.id='catbar';
  P.cats.forEach((cat,n)=>{const d=U.el('div',cat===catOn?'cur':''),h=U.el('h3',cat===catOn?'on':''),gr=U.el('div','grid');gr.style.setProperty('--n',{Super:2,Special:2,Movement:4}[cat]||3);h.append(U.el('kbd','',n+1),cat);d.dataset.cat=cat;
    const cb=U.el('button','',cat);cb.type='button';cb.dataset.k='cat'+cat;cb.setAttribute('aria-pressed',cat===catOn);cb.onclick=()=>{catOn=cat;deck()};bar.append(cb);
    lineup(i,cat).forEach((z,k)=>{const b=U.el('button','tile'),w=P.why(S,i,z.id,s),im=U.el('img');b.type='button';b.dataset.id=z.id;b.dataset.k=z.id;im.src=U.icon(z.id,cat);im.alt='';b.append(im,U.el('span','',z.name));b.setAttribute('aria-label',z.name+(w?`, unavailable: ${w}`:''));b.setAttribute('aria-disabled',!!w);b.setAttribute('aria-pressed',z.kind==='mod'?!!s.ic:s.id===z.id);
      const lk=f.locks[z.id]||(cat==='Special'&&f.locks.allsp);if(w&&lk)b.append(U.el('em','',lk));if(cat===catOn&&!w)b.append(U.el('kbd','',KEYS[k]));gr.append(b)});
    d.append(h,gr);cats.append(d)});
  box.append(bar,cats);core(i,s,q,f);opts();info();stage.offset();
  if(keepId){const k=document.querySelector(`#plan [data-k="${keepId}"]`);if(k&&!k.disabled)k.focus({preventScroll:true})}
}
/* everything you touch after choosing a skill, in one place beside the deck */
function core(i,s,q,f){const box=$('core'),dials=U.el('div'),acts=U.el('div'),mods=U.el('div');dials.id='dials';acts.id='acts';mods.id='mods';const done=end=>{if(end){info();ghosts()}};
  if(q&&q.aim)dials.append(U.wheel(q.aim==='shot'?'Aim':'Direction',()=>full(i).aim,(v,end)=>{sel[i].aim=v;done(end)},{up:q.aim==='up'}));
  if(q&&q.dist)dials.append(U.slider('Distance',q,()=>full(i).dist,v=>{sel[i].dist=v;ghosts()}));
  dials.append(U.wheel('DI',()=>sel[i].di||{x:0,y:0},(v,end)=>{sel[i].di=v;done(end)},{free:true,dim:1}));
  const l=U.el('button','','Lock In');l.type='button';l.id='lock';l.dataset.k='lock';l.disabled=!sel[me].id;l.onclick=lockIn;l.append(U.el('kbd','','Space'));
  const h=U.el('button','hold','Hold');h.type='button';h.dataset.k='hold';h.setAttribute('aria-pressed',s.id==='hold');h.onclick=()=>choose('hold');h.append(U.el('kbd','','X'));h.onmouseenter=()=>{hover=[i,'hold'];info()};h.onmouseleave=()=>{hover=null;info()};acts.append(l,h);
  const add=(k,key,text,on,off,title)=>{const b=U.toggle(text,on,()=>flip(k),{off,title});b.dataset.k=k;b.prepend(U.el('kbd','',key));mods.append(b)};
  add('flip','Z','Flip',s.flip,!q||!q.flip,'Reverse the direction of this skill');add('fc','C',`Free Cancel ${f.fc}`,s.fc,!f.fc||!q||!P.off(q),'If this attack leaves you behind, cancel its recovery');
  if(P.canWC(S,i))add('wc','V','Whiff Cancel',s.wc,false,'Spend 35 Burst to erase your disadvantage. No Movement or Defense next turn');
  box.replaceChildren(dials,acts,mods)}
const flip=k=>{const i=seat(view);sel[i][k]=!sel[i][k];change()};
function choose(id){const i=seat(view),o=sel[i],w=P.why(S,i,id,o);if(w){hover=[i,id];info();return}hover=null;const q=P.move(S,i,id);if(P.cats.includes(q.cat))catOn=q.cat;
  if(id==='ic')o.ic=!o.ic;else sel[i]=o.id===id?o:{id,di:o.di,ic:o.ic,wc:o.wc,fc:o.fc};change()}
function opts(){const b=$('opts');b.replaceChildren();const t=(k,text,fn)=>{const x=U.toggle(text,opt[k],v=>{opt[k]=v;keep();opts();fn&&fn()});x.dataset.k=k;b.append(x)};
  t('show','show prediction',ghosts);t('after','afterimages');t('freeze','freeze prediction on turn ready',ghosts);
  const s=U.el('span','','prediction speed:');b.append(s);for(const v of[.25,1]){const x=U.el('button','sp',`x${v}`);x.type='button';x.setAttribute('aria-pressed',opt.speed===v);x.onclick=()=>{opt.speed=v;keep();opts()};b.append(x)}
  t('sound','sound');const l=U.el('button','end','Leave');l.type='button';l.onclick=leave;b.append(l)}
function info(){const i=hover?hover[0]:seat(view),id=hover?hover[1]:sel[i].id,box=$('info');box.replaceChildren();
  if(!id){box.textContent=(S.f[me].know&&botId?`Rumor: they will use ${P.move(S,1-me,botId.id).cat}. `:'')+(S.f[me].reel?'You are reeling. Use Defense or Movement, and set DI to drift out of the combo.':'Pick a skill, set its direction, then lock in. Ghosts show how it plays against your guess.');return}
  const q=P.move(S,i,id),w=P.why(S,i,id,sel[i]),b=U.el('b','',q.name+(q.own?` (${q.own})`:''));const st=[];
  if(q.fr<99)st.push(`${q.fr} frames`);if(q.dmg)st.push(`${q.dmg} damage`);if(q.bars)st.push(`${q.bars} bar${q.bars>1?'s':''}`);if(P.off(q)&&q.h!=='grab')st.push({mid:'mid',low:'low',over:'overhead'}[q.h]);if(q.adv)st.push(`+${q.adv[0]} on hit`,`${q.adv[1]<0?'−'+-q.adv[1]:'+'+q.adv[1]} blocked`);if(q.lock)st.push(`locks ${q.lock} turns`);
  let t=` ${w?`Unavailable: ${w}. `:''}${q.info}`;if(!w&&!hover&&i===me&&q.range&&q.range<9&&Math.abs(S.f[0].x-S.f[1].x)>q.range)t+=' Out of range from here.';const sp=U.el('span');st.forEach((x,n)=>sp.append(n?' · ':' ',U.el('i','',x)));box.append(b,t,sp)}
function ghosts(){if(mode!=='plan'||!opt.show||!sel[me].id||!sel[1-me].id){G.forEach(f=>f.show(false));return}gshow.play(P.resolve(S,sel.map((c,i)=>full(i))));gloop=0;G.forEach(f=>{f.show(true);f.snap('idle')})}
$('side').addEventListener('click',e=>{const b=e.target.closest('.tile');if(b)choose(b.dataset.id)});
for(const[n,on]of[['pointerover',1],['pointerout',0],['focusin',1]])$('side').addEventListener(n,e=>{const b=e.target.closest('.tile');if(!b||e.pointerType==='touch')return;hover=on?[seat(view),b.dataset.id]:null;info()});
function look(c){view=c;hover=null;const s=sel[seat(c)];if(s.id){const k=P.move(S,seat(c),s.id).cat;if(P.cats.includes(k))catOn=k}deck()}
$('tab0').onclick=()=>look(0);$('tab1').onclick=()=>look(1);
/* One hand on the keys: 1 to 5 choose a category, letters choose the skill, arrows steer, Space locks in. */
addEventListener('keydown',e=>{if(mode!=='plan'||e.ctrlKey||e.metaKey||e.altKey)return;const at=document.activeElement,field=at&&(at.classList.contains('dial')||at.tagName==='INPUT'||at.tagName==='SELECT'),k=e.key.toUpperCase(),i=seat(view);let ok=true;
  if(k>='1'&&k<='5'&&k.length===1){catOn=P.cats[k-1];deck()}
  else if(e.code==='Space'){if(!e.repeat)lockIn()}
  else if(k==='`'||k==='G')look(1-view);
  else if(k==='X')choose('hold');
  else if(k==='Z'||k==='C'||k==='V'){const b=document.querySelector(`#mods [data-k=${{Z:'flip',C:'fc',V:'wc'}[k]}]`);if(b&&!b.disabled)b.click()}
  else if(k.startsWith('ARROW')&&!field&&at.id!=='c'){const d={ARROWLEFT:[-1,0],ARROWRIGHT:[1,0],ARROWUP:[0,1],ARROWDOWN:[0,-1]}[k],q=sel[i].id&&P.move(S,i,sel[i].id);
    if(!e.shiftKey&&q&&q.dist){const s=P.side(S,i)*(q.neg||sel[i].flip?-1:1);sel[i].dist=clamp(full(i).dist+(d[1]||d[0]*s)*.3,q.dist[0],q.dist[1])}
    else{const n=!e.shiftKey&&q&&q.aim?'aim':'di',v=n==='aim'?full(i).aim:sel[i].di||{x:0,y:0};let x=v.x+d[0]*.75,y=v.y+d[1]*.75;const l=Math.hypot(x,y);sel[i][n]=n==='di'&&l<.3?{x:0,y:0}:l>1||n==='aim'?P.unit(x,y):{x,y}}change()}
  else if(k.length===1&&KEYS.includes(k)){const z=lineup(i,catOn)[KEYS.indexOf(k)];if(z)choose(z.id);else ok=false}
  else ok=false;
  if(ok)e.preventDefault()});
function lockIn(){if(!sel[me].id||mode!=='plan')return;const foe=1-me,c=[];c[me]=full(me);c[foe]=botId||P.bot(S,foe,level,Math.random,S.f[foe].know?P.move(S,me,sel[me].id).cat:null);turn(c)}

/* ---------- playing a turn ---------- */
function perform(R){SK.audio.on();mode=mode==='replay'||mode==='demo'?mode:'act';G.forEach(f=>f.show(false));lockTags(false);$('caption').textContent='';shownHp=R.start&&hist.length?R.S0.f.map(f=>f.hp):shownHp;R.mv.forEach((q,i)=>{if(q.cost)shownHp[i]-=q.cost});bars();swing=(Math.random()<.5?-1:1)*(.12+Math.random()*.22);show.rate=mode==='replay'?1.12:1;show.play(R)}
function turn(ids){const R=P.resolve(S,ids);R.S0=S;hist.push(R);S=R.S;panel(null);perform(R)}
function onDone(){const R=show.R;shownHp=R.S.f.map(f=>f.hp);hud(R.S);if(!R.S.over)syncTraps(R.S);
  if(mode==='act'){$('caption').textContent=R.text;if(R.S.over)over();else plan()}
  else if(mode==='replay'){ri++;if(ri<hist.length)replayTurn();else over()}
  else if(mode==='demo'){$('caption').textContent=R.text;wait=R.S.over?2.6:.55}}
function over(){mode='over';lockTags(false);G.forEach(f=>f.show(false));const w=S.over===3?-1:S.over-1;$('result').textContent=w<0?'Double KO':`${P.F[whos[w]].name} wins`;$('quote').textContent=w<0?'Both of you missed the last jeep home.':P.F[whos[w]].win;panel('over')}
function replayTurn(){$('watchn').textContent=`Replay, turn ${ri+1} of ${hist.length}`;const R=hist[ri];hud(R.S0);syncTraps(R.S0);perform(R)}
function demoTurn(){if(!S||S.over){whos=Math.random()<.5?['suga','marites']:['marites','suga'];match();S.f.forEach(f=>f.meter=160);hud(S)}
  const ids=[0,1].map(i=>P.bot(S,i,'show',Math.random)),R=P.resolve(S,ids);R.S0=S;hist.push(R);S=R.S;$('watchn').textContent=`${R.mv[0].name} against ${R.mv[1].name}`;perform(R)}
$('practice').onclick=()=>{enter();whos=['suga','marites'];match();mode='setup';panel('setup');stage.setGoal(-.25,1.6,6.2,[0,1.2,-.2])};
$('demo').onclick=()=>{enter();mode='demo';panel('watch');$('skip').textContent='Leave';S=null;demoTurn()};
$('picks').onclick=e=>{const b=e.target.closest('button');if(!b)return;level=$('level').value;const w=b.dataset.who;whos=[w,w==='suga'?'marites':'suga'];me=0;match();plan()};
$('rematch').onclick=()=>{match();plan()};$('switch').onclick=()=>{whos=[whos[1],whos[0]];match();plan()};
$('replay').onclick=()=>{mode='replay';ri=0;SK.clearFx();panel('watch');$('skip').textContent='Skip';replayTurn()};
$('skip').onclick=()=>{if(mode==='demo')leave();else{mode='over';show.done=true;const R=hist[hist.length-1];F.forEach((f,i)=>{f.show(true);f.place(R.end[i].x,0);f.white=0;f.snap(R.S.f[i].hp<=0?'down':'win')});SK.clearFx();shownHp=R.S.f.map(f=>f.hp);hud(R.S);over()}};
document.querySelectorAll('.leave').forEach(b=>b.onclick=leave);
keep();

/* ---------- every frame ---------- */
const mid=new V;
stage.tick=dt=>{
  if(mode==='off'){stage.pace=1;return}
  let d=dt;const acting=show&&!show.done;
  if(acting){d=show.tick(dt);stage.pace=clamp(d/Math.max(dt,1e-4),.02,1);
    const v=show.view;v.t-=dt;const a=F[0],b=F[1],mx=(a.x+b.x)/2,my=(a.y+b.y)/2,gap=Math.abs(a.x-b.x),hi=Math.max(a.y,b.y);const on=v.t>0;
    stage.camK=on?12:9;const q=on?v:{};
    stage.setGoal(q.a??swing,q.y??1.3+my*.6,q.r??clamp(4+gap*.62+Math.abs(a.y-b.y)*.5+hi*.62,4.5,8.4),[q.x??mx,q.ty??1.12+my*.82,0]);
    stage.roll+=((on?(q.a||0)*.09:0)-stage.roll)*(1-Math.exp(-dt*6))}
  else{stage.pace=mode==='plan'?.12:1;d=dt*(mode==='plan'?.2:1);for(const f of F)f.update(mode==='plan'&&f.idle?dt*.6:d);stage.roll*=Math.exp(-dt*6);
    if(mode==='plan'&&opt.show&&sel[me].id){if(gshow.done){gloop+=dt;if(gloop>.55&&!opt.freeze)ghosts()}else gshow.tick(dt*opt.speed)}
    if(mode==='demo'&&(wait-=dt)<=0)demoTurn()}
  if(show)SK.tickFx(show,dt,d);
  for(const t of traps)if(t&&t.userData.spin)t.rotation.y+=dt*2.4;
  for(let i=floats.length-1;i>=0;i--){const q=floats[i];q.t+=dt;if(q.t>q.l){q.b.remove();floats.splice(i,1);continue}const[x,y]=toScreen(q.x,q.y+q.t*.7),k=1+Math.max(0,.09-q.t)*9;q.b.style.transform=`translate(${clamp(x,60,innerWidth-60)}px,${Math.max(118,y)}px) translate(-50%,-50%) scale(${still?1:k})`;q.b.style.opacity=clamp((q.l-q.t)*4,0,1)}
  if(combT>0){combT-=dt;if(combT<=0)$('combo').style.opacity=0}if(shoutT>0){shoutT-=dt;if(shoutT<=0)$('shout').style.opacity=0}
  if(mode==='plan')lockBox.forEach((b,i)=>{const[x,y]=toScreen(F[i].x,F[i].y+2.35);b.style.transform=`translate(${clamp(x,110,innerWidth-110)}px,${Math.max(innerHeight<620?150:188,y)}px) translate(-50%,-100%)`});
};
self.filpit={get S(){return S},set S(v){S=v},get F(){return F},get show(){return show},get mode(){return mode},get sel(){return sel},change,turn,plan,match,P,start(a,b){enter();whos=[a,b];me=0;match();plan()}};
};
