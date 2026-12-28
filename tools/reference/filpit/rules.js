/* Turn rules: fighters, moves and the simultaneous-turn resolver. No drawing here.
   A choice is {id, flip, aim:{x,y}, dist, di:{x,y}, fc, ic, wc}. resolve(state,[choiceA,choiceB]) returns
   the next state plus a list of beats that show.js performs. Times are in frames; lower startup lands first. */
self.FilPit=(()=>{
const X=4.6; // arena half-width; past this is a wall splat
const BAR=100,BARS=3; // super meter: three levels of 100
const m=(id,name,cat,kind,o={})=>({id,name,cat,kind,lock:0,dmg:0,fr:99,range:0,bars:0,info:'',...o});
/* dir v = straight or vertical (sidestep avoids it), h = horizontal.
   h: mid, low (beats High Block) or over (beats Low Block). up: reaches an airborne opponent.
   adv: frames of advantage for the attacker on [hit, block, whiff]. */
const uni=(al)=>({ // skills every fighter shares; al holds the fighter's own names for them
  def:[
    m('guard','High Block','Defense','block',{h:'over',own:al.guard,info:'Stops mid and overhead attacks. Loses to lows and grabs.'}),
    m('guardlo','Low Block','Defense','block',{h:'low',own:al.guard,info:'Stops mid and low attacks. Loses to overheads and grabs.'}),
    m('dodge','Spot Dodge','Defense','dodge',{lock:3,own:al.dodge,info:'Slips behind one attack. Delayed and flipped attacks catch it.'}),
    m('burst','Burst','Defense','burst',{info:'Spends the full Burst meter. Invincible, and blasts the opponent away. Works while reeling.'}),
    m('hustle','Hustle','Defense','hustle',{info:'A taunt that builds 70 Super Meter. Any hit stops it.'})],
  mov:[
    m('wait','Wait','Movement','hold',{info:'Resets you to neutral. If they swing and miss, you gain extra frames.'}),
    m('step','Walk','Movement','move',{dist:[.4,1.6,1.1],flip:1,own:al.step,info:'A careful step. Flip to walk back.'}),
    m('dash','Dash','Movement','move',{dist:[1.6,3.6,2.8],flip:1,own:al.dash,info:'A burst dash. Flip to dash away.'}),
    m('back','Back Hop','Movement','move',{dist:[1,2.4,1.7],neg:1,own:al.back,info:'Hops out of short range.'}),
    m('side','Sidestep','Movement','side',{own:al.side,info:'Slides around straight and vertical attacks.'}),
    m('jump','Jump','Movement','jump',{aim:'up',own:al.jump,info:'Leaves the ground. Clears lows, grabs and quick hits. In the air it costs 1 Air Option.'}),
    m('air','Air Dash','Movement','air',{aim:'any',info:'Bursts in any direction while airborne. Costs 1 Air Option. Can cross over them.'})],
  ic:m('ic','Instant Cancel','Super','mod',{bars:1,info:'After landing a hit: ends your attack at once for +8 frames and unlocks the skill you just used. Combine it with any move.'})});
const U1=uni({guard:'Bag Guard',dodge:'Lucky Slip',step:'Shuffle',dash:'Chase the Loss',back:'Cash Out',side:'Side Bet',jump:'Lucky Leap'}),U2=uni({guard:'Washboard Guard',dodge:'“Who, Me?”',step:'Slipper Shuffle',dash:'Rush to the Scene',back:'Not My Business',side:'Sidewalk Sidestep',jump:'Skirt Hop'});
const holdM=m('hold','Hold','Control','hold',{info:'Keeps doing what you did last turn: carries a dash or jump onward, or keeps blocking.'});
const F={
suga:{name:'Suga-Roll',title:'The Scatter Gods',color:'#f0573d',stack:'Scatter',win:'“Isang spin pa, uuwi na ako.”',moves:[...U1.def,
  m('parry','Double or Nothing','Defense','parry',{lock:2,info:'Bats an attack away, leaves them reeling and unlocks one of your skills.'}),
  m('bonus','Bonus Round','Super','strike',{bars:1,dmg:14,fr:7,range:4.2,dir:'h',h:'mid',up:1,style:'spin',adv:[12,-4,-9],flip:1,info:'A flashy launcher that extends combos. Reaches the air.'}),
  m('jackpot','Jackpot 777','Super','super',{bars:2,dmg:35,fr:16,range:9,dir:'h',h:'mid',up:1,style:'jackpot',adv:[2,-12,-14],info:'Three giant reels crash down and pay out. Armored, full arena.'}),
  m('allin','All In','Super','super',{bars:3,dmg:45,fr:8,range:4.4,dir:'h',h:'mid',up:1,style:'rush',cost:15,adv:[2,-14,-14],info:'Bets 15 of your health on a glowing flurry. Armored.'}),U1.ic,
  m('reel','Reel Shot','Special','proj',{lock:3,dmg:12,fr:10,range:9,dir:'v',h:'mid',aim:'shot',style:'reel',adv:[4,-2,-4],info:'Fires a spinning reel where you aim. The symbol on your reel decides the bonus.'}),
  m('coins','Coin Scatter','Special','cone',{lock:3,dmg:10,fr:11,range:4.6,dir:'h',h:'mid',up:1,style:'coins',flip:1,adv:[4,-4,-6],info:'A wide fan of coins. Catches sidesteps and jumps.'}),
  m('trap','Bonus Trap','Special','trap',{lock:3,dmg:8,fr:12,dist:[.8,3.4,1.9],style:'coin',info:'Leaves a glowing coin on the floor for 3 turns, as far out as you set it.'}),
  m('boost','Power Bank Boost','Special','boost',{lock:3,fr:14,info:'Gains 50 Super Meter and 1 Scatter. Any hit stops it.'}),
  m('quick','Quick Tap','Attack','strike',{dmg:5,fr:4,range:3.1,dir:'v',h:'mid',style:'quick',flip:1,adv:[4,-1,-3],info:'Fastest hit. Interrupts slower moves.'}),
  m('mid','Slipper Kick','Attack','strike',{dmg:8,fr:10,range:3.8,dir:'h',h:'low',style:'spin',flip:1,adv:[9,-5,-6],info:'Low spinning kicks that launch. Beats High Block and sidesteps.'}),
  m('grab','Borrow Money','Attack','grab',{dmg:7,fr:9,range:2.9,dir:'h',h:'grab',style:'grab',flip:1,adv:[6,0,-8],info:'Beats every block, loses to attacks. Steals 25 meter.'}),
  m('heavy','Lever Pull','Attack','strike',{lock:2,dmg:18,fr:14,range:4.3,dir:'v',h:'over',up:1,style:'slam',heavy:1,flip:1,adv:[10,-9,-10],info:'Overhead smash that bounces them into the air. Beats Low Block.'}),
  m('late','Slow Spin','Attack','strike',{lock:2,dmg:16,fr:18,range:4,dir:'h',h:'mid',up:1,style:'late',heavy:1,late:1,flip:1,adv:[10,-7,-9],info:'Pauses, then cuts straight through. Catches dodges.'}),
  ...U1.mov,holdM]},
marites:{name:'Marites',title:'The All-Knowing Neighbor',color:'#a98aff',stack:'Rumor',win:'“Hindi ako tsismosa. Updated lang.”',moves:[...U2.def,
  m('parry','Talk to the Fan','Defense','parry',{lock:2,info:'Slaps an attack aside, leaves them reeling and unlocks one of your skills.'}),
  m('bonus','Hot Tea','Super','strike',{bars:1,dmg:12,fr:7,range:4.4,dir:'h',h:'mid',up:1,style:'spin',adv:[12,-4,-9],flip:1,info:'A towel launcher that extends combos. Reaches the air.'}),
  m('town','Talk of the Town','Super','super',{bars:2,dmg:28,fr:16,range:9,dir:'h',h:'mid',up:1,style:'town',adv:[2,-12,-14],info:'Giant speech bubbles burst around them and lock one Special. Armored, full arena.'}),
  m('laundry','Laundry Day','Super','super',{bars:3,dmg:40,fr:8,range:4.4,dir:'h',h:'mid',up:1,style:'rush',adv:[2,-14,-14],info:'A soapy flurry of washboard and fan. Armored.'}),U2.ic,
  m('rumor','Spread Rumor','Special','proj',{lock:3,dmg:6,fr:10,range:9,dir:'v',h:'mid',aim:'shot',style:'bubble',adv:[5,-1,-4],info:'Sends gossip where you aim. On hit, their last skill stays locked 2 more turns.'}),
  m('gust','Fan Gust','Special','cone',{lock:3,dmg:8,fr:11,range:4.6,dir:'h',h:'low',style:'gust',flip:1,adv:[5,-3,-6],info:'Wind along the floor that pushes back. Beats High Block and sidesteps.'}),
  m('trap','Soap Spill','Special','trap',{lock:3,dmg:5,fr:12,dist:[.8,3.4,1.9],style:'soap',info:'Leaves slippery soap for 3 turns, as far out as you set it.'}),
  m('boost','Eavesdrop','Special','boost',{lock:3,fr:14,info:'Gains 1 Rumor and 25 Super Meter. Any hit stops it.'}),
  m('quick','Fan Slap','Attack','strike',{dmg:4,fr:3,range:3.1,dir:'v',h:'mid',style:'quick',flip:1,adv:[4,0,-3],info:'Fastest hit in the game.'}),
  m('mid','Towel Whip','Attack','strike',{dmg:7,fr:10,range:4.2,dir:'h',h:'low',style:'spin',flip:1,adv:[9,-5,-6],info:'Low spinning towel that launches. Beats High Block and sidesteps.'}),
  m('grab','Ear Pinch','Attack','grab',{dmg:8,fr:9,range:2.9,dir:'h',h:'grab',style:'grab',flip:1,adv:[6,0,-8],info:'Beats every block, loses to attacks.'}),
  m('heavy','Washboard Slam','Attack','strike',{lock:2,dmg:17,fr:14,range:4.3,dir:'v',h:'over',up:1,style:'slam',heavy:1,flip:1,adv:[10,-9,-10],info:'Overhead smash that bounces them into the air. Beats Low Block.'}),
  m('late','“Wait, There’s More!”','Attack','strike',{lock:2,dmg:15,fr:18,range:4,dir:'h',h:'mid',up:1,style:'late',heavy:1,late:1,flip:1,adv:[10,-7,-9],info:'Turns away, then cuts straight through. Catches dodges.'}),
  ...U2.mov,holdM]}
};
for(const k in F)F[k].by=Object.fromEntries(F[k].moves.map(q=>[q.id,q]));
const cats=['Defense','Super','Special','Attack','Movement'];
const off=q=>['strike','grab','proj','cone','super'].includes(q.kind);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const SYM=['Cherry','Bell','7'];
function fresh(a,b,seed=1){
  const f=(who,x)=>({who,x,y:0,hp:100,meter:50,burst:50,air:2,fc:2,stack:0,locks:{},last:null,reel:0,know:0,hit:0,whiff:0,noMD:0,prev:null});
  return{turn:1,seed:seed%2147483646+1,sym:SYM[seed%3],traps:[],over:0,adv:0,f:[f(a,-1.95),f(b,1.95)]};
}
const move=(S,i,id)=>F[S.f[i].who].by[id];
const side=(S,i)=>Math.sign(S.f[1-i].x-S.f[i].x)||(i?-1:1);
const advOf=(S,i)=>i?-S.adv:S.adv;
const WC=35; // Burst spent by a Whiff Cancel
const canIC=(S,i)=>S.f[i].hit&&S.f[i].meter>=BAR,canWC=(S,i)=>S.f[i].whiff&&advOf(S,i)<0&&S.f[i].burst>=WC;
/* Why a move cannot be picked, or '' if it can. c carries the modifiers already switched on. */
function why(S,i,id,c={}){
  const f=S.f[i],q=move(S,i,id),n=v=>v+(v>1?' turns':' turn'),up=f.y>.05;
  if(id==='hold'||id==='wait')return'';
  if(id==='ic')return canIC(S,i)?'':f.hit?'Needs 1 bar':'Land a hit first';
  if(id==='burst')return f.burst>=100?'':'Needs full Burst';
  if(f.noMD&&(q.cat==='Movement'||q.cat==='Defense'))return'Whiff Cancel';
  if(f.reel&&q.cat!=='Defense'&&q.cat!=='Movement')return'Reeling';
  if(f.reel&&id==='hustle')return'Reeling';
  if(f.locks[id]&&!(c.ic&&canIC(S,i)&&f.last===id))return n(f.locks[id]);
  if(q.cat==='Special'&&f.locks.allsp)return n(f.locks.allsp);
  if(q.bars&&f.meter-(c.ic?BAR:0)<q.bars*BAR)return`Needs ${q.bars} bar${q.bars>1?'s':''}`;
  if(q.cost&&f.hp<=q.cost)return'Low health';
  if(q.kind==='air'&&!up)return'Airborne only';
  if(['move','side'].includes(q.kind)&&up)return'On the ground only';
  if((q.kind==='air'||q.kind==='jump')&&up&&f.air<1)return'No Air Options';
  return'';
}
const legal=(S,i,c)=>F[S.f[i].who].moves.filter(q=>q.kind!=='mod'&&!why(S,i,q.id,c));
const unit=(x,y)=>{const l=Math.hypot(x,y)||1;return{x:x/l,y:y/l}};
function autoAim(S,i,q){const s=side(S,i),a=S.f[i],b=S.f[1-i];
  if(q.aim==='up')return unit(s*.6,.8);if(q.aim==='any')return unit(s,.15);
  const hi=b.y>.9,me=a.y>.9;return hi&&!me?unit(s,.55):me&&!hi?unit(s,-.5):{x:s,y:0}}
/* fill in whatever a choice leaves out */
function norm(S,i,c){c=typeof c==='string'?{id:c}:{...c};const q=move(S,i,c.id);
  if(q.dist)c.dist=clamp(c.dist??q.dist[2],q.dist[0],q.dist[1]);
  if(q.aim){c.aim=c.aim?unit(c.aim.x,q.aim==='up'?Math.max(.35,c.aim.y):c.aim.y):autoAim(S,i,q)}
  c.flip=!!(c.flip&&q.flip);c.di=c.di||{x:0,y:0};c.ic=!!(c.ic&&canIC(S,i));c.wc=!!(c.wc&&canWC(S,i));c.fc=!!(c.fc&&S.f[i].fc>0&&off(q));return c}
/* Hold continues the last action, so it becomes that action here. */
function effective(S,i,c){const q=move(S,i,c.id);if(q.id!=='hold')return q;const p=S.f[i].prev;
  if(p&&p.block)return{...move(S,i,p.block),name:'Hold',held:1};
  if(p&&(p.dx||p.y>.05))return{...q,kind:'move',held:1,go:p.dx*.6};return q}
function shift(S,i,q,c){ // displacement of a movement skill: [dx, height]
  const f=S.f[i],s=side(S,i);
  if(q.held)return[q.go||0,0];
  if(q.kind==='move')return[s*c.dist*(q.neg?-1:1)*(c.flip?-1:1),0];
  if(q.kind==='jump')return[c.aim.x*2.7,clamp(1+c.aim.y*.8+f.y*.35,1.2,2.5)];
  if(q.kind==='air')return[c.aim.x*3.2,clamp(f.y+c.aim.y*1.1,0,2.5)];return null}
function resolve(S0,ids){
  const S=JSON.parse(JSON.stringify(S0)),f=S.f,ch=[norm(S,0,ids[0]),norm(S,1,ids[1])],mv=[effective(S,0,ch[0]),effective(S,1,ch[1])],beats=[],say=[];
  // cancels happen before anything moves
  let lead=S.adv;const mods=[{},{}];
  ch.forEach((c,i)=>{const sg=i?-1:1;
    if(c.wc){f[i].burst-=WC;if(lead*sg<0)lead=0;mods[i].wc=1}
    if(c.ic){f[i].meter-=BAR;lead+=8*sg;if(f[i].last)delete f[i].locks[f[i].last];mods[i].ic=1}});
  const fr=i=>mv[i].fr-Math.max(0,i?-lead:lead),face=[0,1].map(i=>{const s=side(S,i);return(mv[i].kind==='proj'?Math.sign(ch[i].aim.x)||s:s)*(ch[i].flip?-1:1)});
  let adv=0;const gain=(i,v)=>{adv=i?-v:v},wasReel=f.map(q=>q.reel);
  const nm=i=>F[f[i].who].name,dir=i=>Math.sign(f[1-i].x-f[i].x)||(i?-1:1),gap=()=>Math.abs(f[0].x-f[1].x);
  const landed=[false,false],reel=[0,0],dealt=[0,0];let ended=false;
  const start=f.map(q=>({x:q.x,y:q.y}));
  // movement goes first, so spacing decides what reaches
  const sh=[0,1].map(i=>shift(S0,i,mv[i],ch[i])),go=i=>sh[i]&&(sh[i][1]>.05||start[i].y>.05);
  f.forEach((q,i)=>{if((mv[i].kind==='air'||mv[i].kind==='jump')&&start[i].y>.05)q.air--});
  [0,1].forEach(i=>{if(!sh[i]||go(i))return;const d=dir(i);let dx=sh[i][0];if(dx*d>0)dx=d*Math.min(Math.abs(dx),Math.max(0,gap()-1.3));f[i].x=clamp(f[i].x+dx,-X,X)});
  [0,1].forEach(i=>{f[i].y=0;if(go(i)){f[i].x=clamp(f[i].x+sh[i][0],-X,X);f[i].y=sh[i][1]}});
  const aloft=i=>f[i].y>.9||start[i].y>.9&&!wasReel[i]&&off(mv[i]);
  const moved=f.map(q=>({x:q.x,y:q.y}));
  const from=start.map(q=>q.x);
  beats.push({k:'open'});
  // floor traps
  S.traps=S.traps.filter(t=>{
    const v=1-t.own;if(f[v].y>.05||start[v].y>.05||mv[v].kind==='burst')return true;
    const a=Math.min(from[v],f[v].x)-.45,b=Math.max(from[v],f[v].x)+.45;
    if(t.x<a||t.x>b)return true;
    const q=F[f[t.own].who].by.trap;f[v].hp-=q.dmg;f[t.own].meter+=20;moved[v].x=t.x;f[v].x=t.x;dealt[t.own]+=q.dmg;
    beats.push({k:'trap',a:t.own,b:v,m:q,dmg:q.dmg,x:t.x});say.push(`${nm(v)} hits ${q.name}`);return false;
  });
  const settle=()=>{ // keep both inside the arena and at least 1.3 apart, without swapping sides
    const s=Math.sign(f[1].x-f[0].x)||1;for(const q of f)if(Math.abs(q.x)>X){const o=q.x-Math.sign(q.x)*X;for(const z of f)z.x=clamp(z.x-(z===q?o:0),-X,X)}
    if(gap()<1.3){const c=clamp((f[0].x+f[1].x)/2,-X+.65,X-.65);f[0].x=c-s*.65;f[1].x=c+s*.65}};
  const hurt=(a,b,dmg,big)=>{f[b].hp-=dmg;f[a].meter+=dmg*2.4;f[b].meter+=dmg*1.5;f[b].burst+=dmg*1.1;dealt[a]+=dmg;
    if(big&&f[b].stack)f[b].stack--;};
  const aimed=(a,q)=>{if(q.kind!=='proj')return true;const y=ch[a].aim.y,hi=aloft(1-a)||f[1-a].y>.9||wasReel[1-a]&&start[1-a].y>.9,me=start[a].y>.9;return hi&&!me?y>.2:me&&!hi?y<-.12:Math.abs(y)<.35};
  const height=(a,q)=>q.kind==='strike'&&start[a].y>.9?'over':q.h;
  function contact(a,q,d){ // what happens when attack q meets defence d
    const b=1-a,turned=face[a]!==dir(a);
    if(d.kind==='dodge'&&ch[a].flip&&gap()<=q.range)return'hit';
    if(turned||!aimed(a,q)||gap()>q.range)return'short';
    if(aloft(b)&&q.kind!=='proj'&&!q.up&&start[a].y<.9)return'jump';
    if(d.kind==='block'){const h=height(a,q);return h==='grab'||h==='low'&&d.h==='over'||h==='over'&&d.h==='low'?'hit':'block'}
    if(d.kind==='parry')return q.kind==='grab'?'hit':'parry';
    if(d.kind==='dodge')return q.late?'hit':'dodge';
    if(d.kind==='side')return q.dir==='v'?'side':'hit';
    return'hit';
  }
  function hit(a,q,countered){
    const b=1-a,A=f[a],B=f[b],d=dir(a);let dmg=q.dmg,note='';
    if(q.id==='reel'){if(S.sym==='Cherry'){dmg+=4;note=' Cherry: +4 damage.'}else if(S.sym==='7'){note=' Lucky 7: launched!'}else note=' Bell: reeling.'}
    if(wasReel[b])dmg=Math.max(1,Math.round(dmg*.8));
    const beat={k:'hit',sym:q.id==='reel'?S0.sym:'',a,b,m:q,vs:mv[b],dmg,from:[A.x,B.x],counter:countered};
    hurt(a,b,dmg,q.heavy);landed[a]=true;
    let g=2.4,ya=0,yb=0,r=0,swap=false;
    switch(q.style){
      case'quick':g=2.3;break;
      case'spin':g=1.7;yb=1.15;r=1;break;
      case'slam':g=1.35;ya=1.75;yb=2.05;r=1;break;
      case'late':g=2.6;yb=1.35;r=1;swap=true;break;
      case'grab':g=3.2;swap=true;break;
      case'reel':g=gap()+.9;if(S.sym==='7'){yb=1.4;r=1}else if(S.sym==='Bell')r=1;break;
      case'bubble':g=gap()+.6;break;
      case'coins':g=gap()+1;break;case'gust':g=gap()+2.2;break;
      default:g=3.4;
    }
    const s=swap?-d:d,mid=swap?B.x:A.x;
    if(['reel','bubble','coins','gust'].includes(q.style))B.x=A.x+d*g;
    else{const c=(A.x+B.x)/2+s*.35;A.x=c-s*g/2;B.x=c+s*g/2}
    if(Math.abs(B.x)>X){const w=Math.sign(B.x);beat.wall=w;B.x=w*X;if(Math.abs(A.x-B.x)<g)A.x=B.x-s*Math.min(g,3);hurt(a,b,3);beat.dmg+=3;note+=' Wall splat!'}
    // directional influence bends the victim's flight
    const di=ch[b].di;if(di.x||di.y){B.x=clamp(B.x+di.x*1.2,-X,X);if(yb)yb=clamp(yb+di.y*.7,.5,2.5)}
    settle();
    A.y=ya;B.y=yb;if(r&&!wasReel[b])reel[b]=1;gain(a,q.adv[0]);f[a].hit=1;
    if(q.id==='grab'&&A.who==='suga'){const t=Math.min(25,B.meter);B.meter-=t;A.meter+=t}
    if(q.id==='rumor'&&B.last){B.locks[B.last]=(B.locks[B.last]||0)+2;note+=` ${F[B.who].by[B.last].name} stays locked.`}
    if(q.id==='town'){const o=F[B.who].moves.find(z=>z.cat==='Special'&&!B.locks[z.id]);if(o){B.locks[o.id]=3;note+=` ${o.name} is locked.`}}
    if(A.who==='suga'&&q.cat!=='Super')A.stack=Math.min(3,A.stack+1);
    beat.swap=swap;beat.end=[{x:A.x,y:A.y},{x:B.x,y:B.y}];beats.push(beat);
    say.push(`${q.name} lands for ${beat.dmg}.${note}`);
    if(B.hp<=0)ended=true;
  }
  function meet(a,q,d){ // resolves one attack against a non-attacking opponent
    const b=1-a,A=f[a],B=f[b],s=dir(a),c=contact(a,q,d),beat={k:c,a,b,m:q,vs:d,sd:face[a],ay:ch[a].aim?ch[a].aim.y:0};let ay=0,by=f[b].y;gain(a,c==='block'?q.adv[1]:q.adv[2]);if(c!=='hit'&&c!=='block')f[a].whiff=1;
    if(c==='hit'){if(d.kind==='block'&&q.kind!=='grab')say.push(height(a,q)==='low'?'Low hit under a High Block.':'Overhead through a Low Block.');hit(a,q);return}
    if(c==='block'){B.meter+=10;const chip=q.kind==='super'?Math.round(q.dmg*.3):Math.round(q.dmg*.12);beat.dmg=chip;hurt(a,b,chip);landed[a]=false;
      B.x=clamp(B.x+s*(q.kind==='super'?1.4:.7),-X,X);if(q.kind==='strike'||q.style==='rush')A.x=B.x-s*1.9;say.push(`${d.name} holds. ${chip} chip damage.`);if(B.hp<=0)ended=true}
    if(c==='parry'){landed[b]=true;reel[a]=q.kind==='proj'?0:1;B.meter+=30;gain(a,-14);let best=null;for(const k in B.locks)if(k!=='allsp'&&(!best||B.locks[k]>B.locks[best]))best=k;
      if(best)delete B.locks[best];if(q.kind==='strike'||q.style==='rush'){A.x=B.x-s*2.4}say.push(`${d.name}! ${nm(a)} is ${reel[a]?'reeling':'denied'}.`)}
    if(c==='dodge'){landed[b]=true;B.meter+=8;if(q.kind==='strike'||q.kind==='grab'||q.style==='rush'){const bx=B.x;A.x=bx-s*.3;B.x=clamp(bx-s*2.3,-X,X);if(Math.abs(A.x-B.x)<1.3)A.x=B.x+s*1.6}say.push(`${d.name} slips past ${q.name}.`)}
    if(c==='side'){B.meter+=6;if(q.kind==='strike')A.x=B.x-s*1.4;say.push(`${d.name} goes around ${q.name}.`)}
    if(c==='jump'){B.meter+=10;if(q.kind==='strike'||q.kind==='grab')A.x=clamp(A.x+s*Math.min(1.2,Math.max(0,gap()-.9)),-X,X);say.push(`${q.name} passes under them.`)}
    if(c==='short'){const z=face[a];if(q.kind==='strike'||q.kind==='grab'||q.style==='rush')A.x=clamp(A.x+z*(z===s?Math.min(1.6,Math.max(0,gap()-1.6)):1.4),-X,X);
      if(d.id==='wait'){gain(b,-q.adv[2]+4);B.meter+=15}
      say.push(z!==s?`${q.name} swings the wrong way.`:!aimed(a,q)?`${q.name} is aimed ${aloft(b)?'too low':'off target'}.`:`${q.name} falls short.`)}
    settle();A.y=0;B.y=aloft(b)&&!off(d)?by:0;beat.end=[{x:A.x,y:A.y},{x:B.x,y:B.y}];beats.push(beat);
  }
  const setup=i=>{const q=mv[i],A=f[i];landed[i]=true;
    if(q.kind==='trap'){const x=clamp(A.x+dir(i)*ch[i].dist,-X,X);S.traps=S.traps.filter(t=>t.own!==i);S.traps.push({own:i,x,ttl:4,style:q.style});beats.push({k:'set',a:i,m:q,x});say.push(`${nm(i)} sets ${q.name}.`)}
    else if(q.kind==='hustle'){A.meter+=70;beats.push({k:'hustle',a:i,m:q});say.push(`${nm(i)} hustles for 70 meter.`)}
    else{A.meter+=A.who==='suga'?50:25;A.stack=Math.min(3,A.stack+1);beats.push({k:'boost',a:i,m:q});say.push(`${q.name}: +1 ${F[A.who].stack}.`)}};
  f.forEach(q=>{q.hit=q.whiff=0});mv.forEach((q,i)=>{if(q.cost)f[i].hp-=q.cost;if(q.bars)f[i].meter-=q.bars*BAR});
  const O=[0,1].filter(i=>off(mv[i])),P=[0,1].filter(i=>['trap','boost','hustle'].includes(mv[i].kind));
  if(f[0].hp<=0||f[1].hp<=0)ended=true;
  const BU=[0,1].filter(i=>mv[i].kind==='burst');
  if(!ended&&BU.length){ // burst beats everything, including another burst
    BU.forEach(i=>{f[i].burst=0});const a=BU[0],s=dir(a),c=(f[0].x+f[1].x)/2;
    if(BU.length===2){f[a].x=c-s*2.2;f[1-a].x=c+s*2.2}else f[1-a].x=f[a].x+s*Math.max(gap(),4.2);
    settle();f.forEach(q=>{q.y=0});gain(a,BU.length===2?0:3);beats.push({k:'burst',a,b:1-a,both:BU.length===2,vs:mv[1-a],end:f.map(q=>({x:q.x,y:0}))});say.push(BU.length===2?'Both burst!':`${nm(a)} bursts out!`);
  }else if(!ended){
    if(O.length===2){
      const r=O.map(i=>face[i]===dir(i)&&aimed(i,mv[i])&&gap()<=mv[i].range&&!(start[1-i].y>.9&&!wasReel[1-i]&&mv[i].kind!=='proj'&&!mv[i].up&&start[i].y<.9));let[a,b]=fr(0)<=fr(1)?[0,1]:[1,0];
      const sup=O.filter(i=>mv[i].kind==='super'),phys=i=>mv[i].kind==='strike'||mv[i].style==='rush';
      if(sup.length===1){a=sup[0];b=1-a}
      else if(mv[a].kind==='grab'&&mv[b].kind==='strike'&&r[b])[a,b]=[b,a];
      if(!r[0]&&!r[1]){beats.push({k:'whiffs',end:null});const s=dir(0),c=(f[0].x+f[1].x)/2;f[0].x=c-s*1.1;f[1].x=c+s*1.1;f[0].y=f[1].y=0;beats[beats.length-1].end=f.map(q=>({x:q.x,y:0}));say.push('Both attacks cut the air.')}
      else if(r[0]&&r[1]&&!(sup.length===1)&&Math.abs(fr(0)-fr(1))<2&&(phys(0)&&phys(1)||mv[0].kind===mv[1].kind)){
        const s=dir(0),c=clamp((f[0].x+f[1].x)/2,-2.6,2.6);f[0].x=c-s*1.8;f[1].x=c+s*1.8;f.forEach(q=>{q.y=0;q.meter+=30;q.hp-=Math.min(4,q.hp-1)});
        beats.push({k:'clash',end:f.map(q=>({x:q.x,y:0})),ms:mv});say.push('Clash! Both take 4.');
      }else{
        if(!r[a])[a,b]=[b,a];
        if(mv[a].kind==='super'&&fr(b)<fr(a)&&r[b]&&mv[b].kind!=='super'){f[a].hp=Math.max(1,f[a].hp-Math.round(mv[b].dmg/2));f[b].meter+=6;beats.push({k:'armor',a,b,m:mv[b],dmg:Math.round(mv[b].dmg/2)});say.push(`${nm(a)} powers through.`)}
        hit(a,mv[a],fr(b)-fr(a)>3);
      }
    }else if(O.length===1){
      const a=O[0],b=1-a;
      if(P.length&&(contact(a,mv[a],mv[b])!=='hit'||fr(b)<fr(a)&&mv[b].kind==='trap'))setup(b);
      meet(a,mv[a],mv[b]);
    }else{P.forEach(setup);if(!P.length)beats.push({k:'neutral',ms:mv})}
  }
  if(!(f[0].y>.9||f[1].y>.9))settle();
  // Free Cancel: skip the recovery of an attack that left you behind
  ch.forEach((c,i)=>{const mine=i?-adv:adv;if(c.fc&&mine<0){adv=0;f[i].fc--;f[i].whiff=0;mods[i].fc=1;say.push(`${nm(i)} free cancels.`)}});
  if(!O.length||BU.length)f.forEach(q=>{q.fc=2});
  // meter, locks, stacks
  f.forEach((A,i)=>{
    const q=mv[i];A.meter=clamp(Math.round(A.meter+6+(q.id==='wait'?6:0)),0,BAR*BARS);A.burst=clamp(Math.round(A.burst+5),0,100);A.hp=Math.max(0,Math.round(A.hp));
    for(const k in A.locks)if(--A.locks[k]<=0)delete A.locks[k];
    if(q.lock){
      let n=q.lock+(landed[i]?0:1);
      if(A.who==='suga'&&q.cat==='Special'&&S0.f[i].stack>=3){n=0;A.stack=Math.max(0,A.stack-3);say.push('Free Spin! No lock.')}
      if(n)A.locks[q.id]=n;A.last=q.id;
      const M=f[1-i];if(M.who==='marites')M.stack=Math.min(3,M.stack+1);
    }
    if(!q.lock&&off(q))A.last=null;if(q.kind==='super')A.locks.allsp=2;
    A.reel=reel[i];A.noMD=ch[i].wc?1:0;if(A.y<.05){A.y=0;A.air=2}
    A.prev=q.kind==='block'?{block:q.id}:sh[i]?{dx:sh[i][0],y:A.y}:null;
  });
  f.forEach((A,i)=>{A.know=0;if(A.who==='marites'&&A.stack>=3){A.stack=0;A.know=1}});
  S.traps.forEach(t=>t.ttl--);S.traps=S.traps.filter(t=>t.ttl>0);
  if(f[0].hp<=0||f[1].hp<=0)S.over=f[0].hp<=0&&f[1].hp<=0?3:f[0].hp<=0?2:1;
  S.adv=adv;S.turn++;S.seed=S.seed*16807%2147483647;S.sym=SYM[S.seed%3];
  const end=f.map(q=>({x:q.x,y:q.y}));
  return{S,mv,ch,mods,moved,beats,end,start,text:say.join(' ')||'Both fighters look for an opening.'};
}
/* The sensible ways to use a move, for the bot to weigh. */
function ways(S,i,q,few){
  const s=side(S,i),o=[{id:q.id}];if(few)return o;
  if(q.aim==='up')o.push({id:q.id,aim:unit(s,.5)},{id:q.id,aim:unit(-s,.6)});
  if(q.aim==='any')o.push({id:q.id,aim:unit(-s,.1)},{id:q.id,aim:unit(s,-.7)});
  if(q.aim==='shot'&&S.f[1-i].y<.9)o.push({id:q.id,aim:unit(s,.5)});
  if(q.kind==='move'&&q.flip)o.push({id:q.id,flip:1});
  return o}
/* Bot: weighs each move against what the opponent could do. known = opponent's category, if Marites read it. */
function bot(S,i,level,rnd,known){
  const j=1-i,s=side(S,i),mods={ic:canIC(S,i)&&S.f[i].meter>=2*BAR&&rnd()<.8,wc:canWC(S,i)&&rnd()<.7},mine=legal(S,i,mods).filter(q=>q.id!=='hold');
  let theirs=legal(S,j);if(known){const k=theirs.filter(q=>q.cat===known);if(k.length)theirs=k}
  const dress=c=>{const g=rnd()*6.283,away=rnd()<.6;return{...c,...mods,fc:S.f[i].fc>0,di:away?unit(-s,rnd()*1.6-.6):{x:Math.cos(g),y:Math.sin(g)}}};
  if(level==='easy'&&rnd()<.5){const c=mine.filter(q=>q.kind!=='hold'&&q.kind!=='burst');if(!c.length)return dress({id:'wait'});const q=c[Math.floor(rnd()*c.length)],w=ways(S,i,q);return dress(w[Math.floor(rnd()*w.length)])}
  const wt=q=>({Attack:3,Super:4,Special:2,Defense:1.2,Movement:1.2,Control:.4})[q.cat];let best=[],top=-1e9;
  for(const q of mine)for(const c of ways(S,i,q)){let v=0,w=0;
    for(const o of theirs){const ids=[];ids[i]={...c,...mods};ids[j]={id:o.id};const T=resolve(S,ids).S,a=T.f[i],b=T.f[j];
      let z=(a.hp-S.f[i].hp)-(b.hp-S.f[j].hp)+(b.reel-a.reel)*6+(a.meter-S.f[i].meter)*.025+(i?-T.adv:T.adv)*.18+(a.burst-S.f[i].burst)*.03;if(T.over===i+1)z+=60;if(T.over===j+1)z-=60;const k=wt(o);v+=z*k;w+=k}
    v=v/w+rnd()*(level==='show'?9:4.5)-(q.lock?.8:0)+(level==='show'?(q.kind==='super'?26:q.bars?9:off(q)?4:q.kind==='air'||q.kind==='jump'?3:q.id==='wait'?-9:0):0);best.push([v,c]);top=Math.max(top,v)}
  best=best.filter(z=>z[0]>top-1.5);return dress(best[Math.floor(rnd()*best.length)][1]);
}
return{F,cats,X,BAR,BARS,WC,fresh,move,why,legal,resolve,bot,off,norm,autoAim,side,advOf,canIC,canWC,unit};
})();
