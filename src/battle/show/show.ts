import * as THREE from 'three';
import type { Engine } from '@/engine/engine';
import { changes } from '../feedback/derive';
import type { FeedbackEvent, FeedbackKind } from '../feedback/events';
import type { Beat, Move, Prop, State, Style, Turn, Vec } from '../rules/types';
import type { Fighter, Joint } from './fighter';
import { flow, type Cue, type Timed } from './flow';
import { koAccent, parryBurst, shardPal, type Fx } from './fx';
import { HOT } from './looks';
import { signatureHit } from './signature';
import { drawStyle, fxFor } from './vfx/registry';
import type { PoseName } from './poses';

/** where the camera should go for a moment: angle round the fight, height, distance, what to look at, seconds */
export interface Shot { a?: number; y?: number; r?: number; x?: number; ty?: number; t?: number }
export interface Calls { /** whether a super has a film of its own */ film?(i: number, move: string): boolean; /** starts it; the clock stands still until it is over */ roll?(i: number, move: string): void; /** the fight is decided and the winner takes the picture */ crown?(i: number): void; ko?(): void; /** every confirmed combat result, for sound, the arena and anything else that reacts */ event?(e: FeedbackEvent): void; hit?(a: number, b: number, dmg: number, combo: number, p: THREE.Vector3, power: number): void; shout?(i: number, text: string, t: number): void; note?(i: number, text: string): void; clash?(p: THREE.Vector3, last: boolean): void; trap?(own: number, x: number | null, style?: Style): void; /** a bodyguard has done their job */ guard?(i: number): void; /** Lola's robot stands up */ mecha?(i: number): void; /** the place reacts: 1 a heavy hit, 2 a super */ jolt?(k: number): void; done?(): void }
const E = { lin: (p: number) => p,/** a push-off, then a long glide */ out: (p: number) => 1-Math.pow(1-(p+(p*p*(3-2*p)-p)*.8),3.2),in: (p: number) => p*p*p,io: (p: number) => p<.5?4*p*p*p:1-Math.pow(-2*p+2,3)/2,hang: (p: number) => 1-Math.pow(1-p,2)};
type Spot = { x?: number; y?: number; z?: number }; type Ease = keyof typeof E; type Acts = Record<string, (b: Beat, R: Turn) => void>;
interface Tween { f: Fighter; a: Record<string, number>; b: Record<string, number>; t: number; d: number; e: (p: number) => number; arc: number; fn?: (p: number) => void }
interface Opt { d?: number; pose?: PoseName; face?: number; z?: number; ease?: Ease; arc?: number; spin?: number; gone?: number; fast?: number; size?: number; ang?: number; a0?: number; sweep?: number; rev?: number; thick?: number; sq?: number; col?: THREE.Color; col2?: THREE.Color; life?: number; x?: number; y?: number; h?: number; part?: number; trail?: Joint; miss?: boolean }
/** from where a fighter is to where they should be */
const span = (f: Fighter, to: Spot) => { const a: Record<string, number> = {}; for (const k in to) a[k] = f[k as 'x']; return { a, b: { ...to } as Record<string, number> }; };
const FAR: Style[] = ['reel', 'bubble', 'coins', 'gust', 'thrown', 'spray', 'wave'], WAVES: Style[] = ['coins', 'gust', 'spray'];
/** what a prop scatters when it hits */
const BITS: Partial<Record<Prop, THREE.Color[]>> = { pipe: [HOT.fire, HOT.gold], drink: [HOT.cyan, HOT.white], quake: [HOT.dust, HOT.fire], beams: [HOT.fire, HOT.dust], veg: [HOT.leaf, HOT.fire], light: [HOT.white, HOT.gold], wheel: [HOT.cyan, HOT.white], cat: [HOT.teal, HOT.gold], bigcat: [HOT.teal, HOT.gold], ghost: [HOT.teal, HOT.white], foam: [HOT.white, HOT.beer], chair: [HOT.red, HOT.white], notes: [HOT.pink, HOT.cyan], cake: [HOT.choco, HOT.paper], choco: [HOT.choco, HOT.gold], cart: [HOT.white, HOT.gold], boxes: [HOT.paper, HOT.gold], tape: [HOT.red, HOT.white], scissors: [HOT.gold, HOT.white], cash: [HOT.green, HOT.paper], stamp: [HOT.red, HOT.gold] };
const bits = (m: Move) => BITS[m.prop!] ?? [HOT.gold, HOT.white], trapCol = (s?: Style) => s === 'coin' || s === 'wall' ? HOT.gold : s === 'wire' ? HOT.cyan : HOT.soap;
const V = THREE.Vector3, clamp = THREE.MathUtils.clamp, rnd = (a: number, b: number) => a + Math.random() * (b - a);

/** Turns a resolved turn into choreography, from FilPit. Everything is placed on a clock at a cursor; wait() moves the cursor. Ghosts run the same code without the effects. */
export function showKit(e: Engine, fx: Fx) {
const post = e.post, cam = e.cam, vA = new V(), vB = new V(), vC = new V(), vD = new V();
const colorOf=(f: Fighter)=>f.tones;
class Show{
  /* scheduling state: q what happens when, tw what is moving */
  t=0;c=0;q: Timed[]=[];tw: Tween[]=[];stop=0;slow=1;slowT=0;combo=0;done=true;end=0;rate=1;P: Vec[]=[{x:0,y:0},{x:0,y:0}];R!: Turn;view: Shot={t:0};lastImp=-9;
  /** how much the clock gives way to a whirl, so a full turn is seen and not skipped */ private give=1;
  dimV=0;dimT=0;zoom=0;lineV=0;lineT=0;impT=0;
  constructor(readonly F: Fighter[],readonly ghost: boolean,readonly cb: Calls={}){}
  /** drops everything about the last turn it was given: a preview must not outlive the pick it showed */
  forget(){this.done=true;this.q=[];this.tw=[];(this as {R?: Turn}).R=undefined}
  /** lays the fighter's own clip for a move over the poses, so its blow lands `lead` seconds from now. Nothing happens for a move without one. */
  own(i: number,m: Move,lead: number,o: {d?: number;follow?: number;from?: number}={}){const f=this.F[i],c=f.clip(m.id);if(c){const u: Cue={i,kind:'own',lead,follow:o.follow??.1,from:o.from??0,natural:f.lasts(c[0])*(c[1]-(o.from??0))};this.at(o.d||0,()=>{f.idle=0;f.own(c[0],{lead:u.lead,hit:c[1],follow:u.follow,from:u.from})},u)}return this}
  /* scheduling: everything is placed at the cursor, wait() moves it */
  /** the beat being laid out, and the beat whose moment is being played: events carry it so they know what happened */
  cx: Beat|null=null;bn=-1;run: Beat|null=null;rn=-1;
  at(d: number,fn: () => void,cue?: Cue){const B=this.cx,n=this.bn;this.q.push([this.c+d,()=>{this.run=B;this.rn=n;fn()},cue]);return this}
  /** announces a confirmed result. Never called for ghosts (previews), never changes anything */
  ev(kind: FeedbackKind,x: Partial<FeedbackEvent>={}){if(this.ghost||!this.cb.event)return;const R=this.R,B=this.run,a=x.a??B?.a??-1,b=x.b??B?.b??-1,own=B&&B.a===a?B.m:a>=0?R.mv[a]:undefined,vs=B&&B.a===a?B.vs:b>=0?R.mv[b]:undefined;
    this.cb.event({kind,turn:R.S.turn-1,beat:x.beat??this.rn,a,b,fighters:[this.F[0].who,this.F[1].who],move:x.move??own,vs:x.vs??vs,power:0,dmg:0,combo:0,heavy:!!own?.heavy,...x})}
  wait(d: number){this.c+=d;return this}
  go(i: number,to: Spot,dur: number,ease: Ease='out',arc=0,d=0){const f=this.F[i];if(to.x!==undefined)this.P[i].x=to.x;if(to.y!==undefined)this.P[i].y=to.y;
    this.at(d,()=>{this.tw=this.tw.filter(q=>q.f!==f||!('x'in q.b||'y'in q.b)||!('x'in to||'y'in to));this.tw.push({f,...span(f,to),t:0,d:dur,e:E[ease],arc})});return this}
  num(i: number,k: 'spin'|'whirl',v: number,dur: number,ease: Ease='lin',d=0){this.at(d,()=>{const f=this.F[i];this.tw.push({f,a:{[k]:f[k]},b:{[k]:v},t:0,d:dur,e:E[ease],arc:0})});return this}
  pose(i: number,n: PoseName,k=34,d=0){const u: Cue={i,kind:'pose',k,early:n==='toss'?.08:undefined};return this.at(d,()=>{this.F[i].idle=0;this.F[i].set(n,k,u.time)},u)}
  face(i: number,s: number,d=0){return this.at(d,()=>{this.F[i].face=s})}
  dir(i: number){return Math.sign(this.P[1-i].x-this.P[i].x)||1}
  fx(d: number,fn: () => void){if(!this.ghost)this.at(d,fn);return this}
  /* director */
  hold(t: number){if(!fx.still)this.stop=Math.max(this.stop,t)}
  slowmo(k: number,t: number){if(!fx.still){this.slow=k;this.slowT=t}}
  shot(o: Shot){if(!fx.still)this.view={t:.5,...o}}
  punch(z: number,shake: number,x?: number,y=0){if(this.ghost)return;this.zoom=Math.max(this.zoom||0,z);fx.shake=Math.max(fx.shake,shake);fx.fov=Math.max(-13,fx.fov-z*34);if(x!==undefined){vA.set(x,y,0).project(cam);post.u.foc.value.set(clamp(vA.x*.5+.5,.1,.9),clamp(vA.y*.5+.5,.1,.9))}}
  dim(v: number,t: number){this.dimV=v;this.dimT=t}
  lines(v: number,t: number,dx=1,dy=0,radial=0){if(fx.still)return;this.lineV=v;this.lineT=t;post.u.ldir.value.set(dx,dy).normalize();post.u.radial.value=radial}
  impact(t: number){if(fx.still||this.t-(this.lastImp??-9)<1.1)return;this.lastImp=this.t;this.impT=t;this.dimV=.93;this.dimT=Math.max(this.dimT||0,t+.03)}

  /* ---------- building blocks ---------- */
  // burst dash: crescent and shards where you left, afterimages on the way
  dash(i: number,x: number,y: number,dur=.12,o: Opt={}){const f=this.F[i],a={...this.P[i]},s=o.face||Math.sign(x-a.x)||this.dir(i);
    this.face(i,s);this.pose(i,o.pose||(y>a.y+.5?'fly':'dash'),60);
    this.fx(0,()=>{const c=colorOf(f);f.mid(vA);this.ev('dash',{a:i,air:y>.5});const g=Math.atan2(y-a.y,(x-a.x)||.001);
      fx.put(fx.slashes,vA.clone(),{size:.95,ang:g+Math.PI,a0:-1.5,sweep:3,thick:.5,col:HOT.cyan,col2:HOT.blue,life:.3,sq:1});fx.put(fx.rings,vA.clone(),{size:.8,col:HOT.cyan,life:.25,thick:.3,sq:.8});
      fx.burst(vA.clone(),9,{dir:g+Math.PI,wide:1.3,v:8,col:[HOT.white,HOT.cyan],size:.06,life:.35,g:1});if(a.y<.2)this.dust(f.x,8,-s);fx.after(f,.32,.7);this.lines(.55,dur+.08,Math.cos(g),Math.sin(g))});
    this.go(i,{x,y,z:o.z||0},dur,o.ease||'out');if(!this.ghost)for(let k=1;k<4;k++)this.at(dur*k/4.5,()=>fx.after(f,.24,.5));return this}
  // blink: vanish and reappear, for aerial crossups
  blink(i: number,x: number,y: number,o: Opt={}){const f=this.F[i];this.fx(0,()=>{fx.after(f,o.fast?.12:.2,o.fast?.35:.7,!o.fast);f.mid(vA);fx.burst(vA.clone(),6,{v:5,col:HOT.cyan,size:.05,life:.25,g:0});this.ev('dash',{a:i,air:true})});
    this.at(0,()=>{f.show(false)});this.go(i,{x,y},.001);this.at(o.gone??.045,()=>{f.show(true);if(!this.ghost&&!o.fast){fx.after(f,.16,.7,1)}});return this}
  dust(x: number,n: number,s=0){for(let k=0;k<n;k++)fx.shard(vD.set(x+rnd(-.2,.2),.06,rnd(-.2,.3)),vC.set((s||rnd(-1,1))*rnd(1,4),rnd(.6,2.6),rnd(-1,1)).clone(),{col:HOT.dust,size:rnd(.05,.12),life:.5,g:5,drag:3,sp:9})}
  swing(i: number,o: Opt={}){const f=this.F[i];this.fx(o.d||0,()=>{const c=colorOf(f),mf=this.run?.a===i?fxFor(f.who,this.run.m.id):undefined,sk=mf?.slash;f.mid(vA);vA.x+=f.face*(o.x??.45);vA.y+=o.y??.2;this.ev('swing',{a:i});if(o.miss)this.ev('miss',{a:i});if(mf?.startup&&!o.miss)drawStyle(fx,mf.startup,mf,vA.clone(),f.face>0?0:Math.PI,0,true);fx.put(fx.slashes,vA.clone(),{size:o.size||sk?.size||1.15,ang:o.ang||0,a0:o.a0??-1.3,sweep:o.sweep??sk?.sweep??3.1,flip:f.face*(o.rev?1:1),thick:o.thick??sk?.thick??.5,sq:o.sq??sk?.sq??.6,col:o.col||c[0],col2:o.col2||c[1],life:o.life||.3});{const j=o.trail??mf?.trail?.joint;if(j)fx.trail(f,j,c[0],.2,mf?.trail?.w??.16)}});return this}
  // the contact itself. pw 0..1 sets how hard everything reacts
  smack(a: number,b: number,pw: number,o: Opt={}){const A=this.F[a],B=this.F[b];
    this.at(o.d||0,()=>{const s=Math.sign(B.x-A.x)||A.face;B.face=-s;B.idle=0;B.free();B.set(o.pose||(pw>.6?'hurt':Math.random()<.5?'hurt':'hurt2'),70,.1);B.squash=.18+pw*.25;B.jit=pw>.3?.035:.02;
      if(this.ghost)return;B.flash=.6+pw*.4;B.mid(vA);const p=vA.clone();p.x-=s*.18;p.y+=o.h??.25;const g=o.ang??(s>0?.35:Math.PI-.35);
      const tA=colorOf(A);this.hold(.035+pw*.12);this.ev('hit',{a,b,power:pw,dmg:o.part||0,combo:this.combo+1,point:{x:p.x,y:p.y,z:p.z},counter:!!this.run?.counter});
      const cnt=!!this.run?.counter,pal=shardPal(A.who,tA),ca=Math.cos(g),sa=Math.sin(g);
      if(cnt){fx.burst(p,12,{dir:g,wide:1.2,v:15,col:[HOT.white,HOT.white,HOT.cyan],size:.045,life:.26,g:2});fx.put(fx.wedges,p,{size:.9+pw*.7,ang:g,col:HOT.white,col2:HOT.cyan,life:.16});for(let k=0;k<2;k++)fx.put(fx.slashes,p,{size:1.3,ang:g+k*Math.PI/2,a0:-1.4,sweep:2.8,sq:.1,thick:.3,col:HOT.white,col2:HOT.cyan,life:.16})}
      else if(pw<=.3){fx.burst(p,6+Math.round(pw*10),{v:6,col:pal,size:.05,life:.3,g:3});fx.put(fx.wedges,p,{size:.42,ang:rnd(0,6),col:HOT.white,col2:pal[0],life:.14})}
      else if(pw<=.6){fx.burst(p,10+Math.round(pw*10),{dir:g,wide:1.6,v:7+pw*8,col:pal,size:.06,life:.4});fx.put(fx.wedges,p,{size:.8+pw,ang:g,col:pal[0],col2:pal[1],life:.24});for(let k=0;k<2;k++)fx.put(fx.slashes,p,{size:1.1,ang:g+(k?.18:-.18),a0:-1.4,sweep:2.2,sq:.08,thick:.25,col:pal[0],col2:HOT.white,life:.18})}
      else{fx.burst(p,Math.round(14+pw*14),{dir:g,wide:3.4,v:7+pw*8,col:[pal[0],HOT.white,...pal],size:.07+pw*.04,life:.5+pw*.2});fx.put(fx.wedges,p,{size:1.4+pw*1.6,ang:g,col:pal[0],col2:pal[1],life:.3});fx.put(fx.wedges,p,{size:.7+pw,ang:rnd(0,6),col:HOT.white,col2:pal[0],life:.2});fx.put(fx.rings,p,{size:.7+pw*1.6,col:pal[0],life:.3,thick:.35});
        vB.set(B.x,.05,0);fx.put(fx.rings,vB.clone(),{size:1.5+pw*1.5,flat:1,col:pal[1],life:.34,thick:.3});for(let k=0;k<3;k++)fx.put(fx.slashes,p.clone().add(vC.set(-ca*1.1,-sa*1.1+(k-1)*.22,0)),{size:1.2,ang:g,a0:-1.5,sweep:.5,sq:.05,thick:.2,col:HOT.white,col2:pal[0],life:.2,wait:k*.015});
        for(let k=0;k<5;k++)fx.shard(p.clone(),vC.set(Math.cos(g+rnd(-1.1,1.1))*rnd(5,11),Math.sin(g+rnd(-1.1,1.1))*rnd(5,11),0).clone(),{col:pal[k%pal.length],size:.07,life:.45,g:4,sp:.001})}
      signatureHit(fx,A.who,p,g,pw,1,this.run?.a===a?this.run.m.id:undefined);
      this.punch(.03+pw*.13,.015+pw*.1,p.x,p.y);this.combo++;this.cb.hit?.(a,b,o.part||0,this.combo,p,pw);if(pw>.85){this.impact(.07);this.cb.jolt?.(1)}},{i:b,kind:'hurt'});
    this.at((o.d||0)+.1,()=>{B.jit=0});return this}
  spark(p: THREE.Vector3,col=HOT.white,n=14){fx.burst(p,n,{v:9,col:[col,HOT.white],size:.06,life:.32,g:3})}
  ground(x: number,pw=1){this.fx(0,()=>{fx.crack(x,1.6+pw*2);vA.set(x,.05,0);fx.put(fx.rings,vA.clone(),{size:2+pw*2,flat:1,col:HOT.gold,life:.5,thick:.35});fx.put(fx.rings,vA.clone(),{size:1.3+pw,flat:1,col:HOT.white,life:.3,thick:.5});this.dust(x,20);fx.burst(vA.clone(),16,{dir:1.57,wide:1.9,v:9,col:[HOT.dust,HOT.gold],size:.1,life:.7,g:14,sp:8});this.ev('ground',{a:this.run?.a??0,b:this.run?.b??1,power:pw,point:{x,y:.05,z:0}});this.punch(.1,.13,x,.4)});return this}
  flashOut(i: number,t: number,d=0){this.fx(d,()=>{const f=this.F[i];f.white=1;this.dim(.9,t);f.mid(vA);fx.burst(vA.clone(),20,{v:3.4,col:[HOT.cyan,HOT.white],size:.045,life:.7,g:-1,drag:1.5});this.ev('windup',{a:i});post.u.foc.value.set(.5,.5)});this.fx(d+t*.72,()=>{this.F[i].white=0});return this}
  shout(i: number,text: string,t=.9,d=0){this.fx(d,()=>this.cb.shout?.(i,text,t));return this}
  // victim flies in an arc, body curled backwards
  fly(i: number,x: number,y: number,dur: number,o: Opt={}){this.pose(i,o.pose||'curl',40);if(o.spin)this.num(i,'spin',o.spin,dur);this.go(i,{x,y},dur,o.ease||'hang',o.arc||0);if(!this.ghost)for(let k=0;k<5;k++)this.at(dur*k/5,()=>{const f=this.F[i];fx.after(f,.16,.3);f.mid(vA);fx.shard(vA.clone(),vB.set(0,0,0).clone(),{col:HOT.white,size:.05,life:.35,g:0,sp:5})});return this}
  unspin(i: number,d=0){return this.at(d,()=>{const f=this.F[i];f.spin=0;f.whirl=0})}
  shareOf(b: Beat,arr: number[]){ // damage split so the bar drains with the combo
    const t=arr.reduce((s,q)=>s+q,0);let left=b.dmg;return arr.map((q,i)=>{const v=i===arr.length-1?left:Math.min(left,Math.floor(b.dmg*q/t));left-=v;return v})}

  /* ---------- a whole turn ---------- */
  play(R: Turn,face=[1,-1]){
    this.q=[];this.tw=[];this.t=this.c=0;this.stop=0;this.slow=1;this.slowT=0;this.combo=0;this.done=false;this.R=R;this.view={t:0};this.lastImp=-9;
    R.start.forEach((s,i)=>{this.P[i]={x:s.x,y:s.y};const f=this.F[i];f.place(s.x,s.y);f.face=Math.sign(R.start[1-i].x-s.x)||face[i];f.white=0;f.show(true)});
    R.mods.forEach((m,i)=>{if(m.ic||m.wc)this.cancel(i,m.ic?'Instant Cancel':'Whiff Cancel',m.ic?HOT.cyan:HOT.violet)});
    this.fx(0,()=>this.ev('revealed',{beat:-1}));
    this.opening(R);
    R.beats.forEach((b,n)=>{this.cx=b;this.bn=n;(this as unknown as Acts)['do_'+b.k](b,R)});this.cx=null;this.bn=-1;
    R.mods.forEach((m,i)=>{if(m.fc)this.cancel(i,'Free Cancel',HOT.gold)});
    // settle into the state the rules ended on
    this.wait(.1);[0,1].forEach(i=>{const e=R.end[i],s=Math.sign(R.end[1-i].x-e.x)||1,re=R.S.f[i].reel,dead=R.S.f[i].hp<=0,m=R.mv[i];
      if(dead){this.pose(i,'down',18);this.go(i,{x:e.x,y:0,z:0},.4,'in');this.unspin(i);this.fx(.4,()=>{this.dust(e.x,16);this.ev('knockdown',{a:i,b:1-i,beat:-1});fx.shake=Math.max(fx.shake,.06)});return}
      this.go(i,{x:e.x,y:e.y,z:0},.24,'out');this.unspin(i,.02);this.face(i,s,.02);
      this.pose(i,e.y>.05?(re?'curl':'air'):re?'dizzy':m.kind==='block'&&R.beats.some(b=>b.k==='block')?(m.h==='low'?'guardlo':'guard'):'idle',16,.03);this.at(.25,()=>{const f=this.F[i];f.idle=e.y<.05?1:0;f.jit=0;f.white=0})});
    const from=(R as Turn&{from?: State}).from;if(from&&!this.ghost){const ch=changes(from,R.S);this.at(.05,()=>{for(const p of ch.passives)this.ev('passive',{a:p.i,b:1-p.i,level:p.level,stack:p.stack,beat:-1});for(const x of ch.effects)this.ev('effect',{a:x.i,b:1-x.i,beat:-1});for(const i of ch.heals)this.ev('heal',{a:i,b:1-i,beat:-1});for(const i of ch.critical)this.ev('critical',{a:i,b:1-i,beat:-1})})}
    const over=R.S.over;if(over&&over<3&&!this.ghost){const w=over-1;this.at(.12,()=>{this.hold(.2);this.cb.ko?.();this.ev('ko',{a:w,b:1-w,beat:-1});const L=this.F[1-w];L.mid(vA);koAccent(fx,vA.clone(),shardPal(this.F[w].who,colorOf(this.F[w])))});this.wait(1.15);this.at(0,()=>{this.cb.crown?.(w);this.ev('finished',{a:w,b:1-w,winner:w,beat:-1})})}else if(over&&!this.ghost){this.at(.12,()=>{this.cb.ko?.();this.ev('doubleKo',{a:0,b:1,beat:-1})});this.at(.9,()=>this.ev('finished',{a:0,b:1,winner:-1,beat:-1}))}
    this.wait(over===3?1.4:over?.3:.36);this.end=this.c;flow(this.q).sort((a,b)=>a[0]-b[0]);return this;
  }
  // a cancel: the body flashes, a ring snaps shut around it and recovery is gone
  cancel(i: number,text: string,col: THREE.Color){const f=this.F[i];this.fx(0,()=>{f.flash=1;f.mid(vA);fx.put(fx.rings,vA.clone(),{size:1.7,col,life:.32,thick:.5});fx.put(fx.wedges,vA.clone(),{size:1.2,ang:rnd(0,6),col,col2:HOT.white,life:.26});fx.burst(vA.clone(),18,{v:7,col:[col,HOT.white],size:.06,life:.4,g:0});fx.after(f,.4,.8,1);this.ev('cancel',{a:i,beat:-1});this.hold(.07);this.punch(.05,.03,f.x,f.y+1);this.cb.note?.(i,text)});this.wait(.12);return this}
  opening(R: Turn){ // both commit: anticipation poses, movement skills
    const offK=['strike','grab','proj','cone','super'],sup=R.mv.some(m=>m.kind==='super'),atk=R.beats.find(b=>['hit','block','parry','dodge','side','jump','short'].includes(b.k));
    let T=.12;
    [0,1].forEach(i=>{const m=R.mv[i],s=this.dir(i),me={...this.P[i]},to=R.moved[i],atkM=offK.includes(m.kind),dx=to.x-me.x;
      if(m.kind==='jump'||m.kind==='air'||m.held&&m.kind==='move'){
        if(m.kind==='air'){this.dash(i,to.x,to.y,.17,{pose:Math.abs(to.y-me.y)>.5?'fly':'dash'});this.pose(i,to.y>.05?'air':'land',26,.18);T=Math.max(T,.22)}
        else if(m.kind==='jump'){const turn=dx*s>=0?-s:s;this.pose(i,'low',70);this.fx(.04,()=>{this.dust(me.x,9);this.ev('jump',{a:i,beat:-1});if(me.y>.1){vA.set(me.x,me.y,0);fx.put(fx.rings,vA.clone(),{size:1.2,flat:1,col:HOT.cyan,life:.3,thick:.5})}});this.pose(i,'ball',44,.05);this.go(i,{x:to.x,y:to.y},.3,'hang',.25,.05);this.num(i,'spin',turn*6.283,.27,'lin',.05);this.unspin(i,.33);this.pose(i,'air',30,.32);if(!this.ghost)for(let k=1;k<4;k++)this.at(.05+k*.07,()=>fx.after(this.F[i],.2,.4));T=Math.max(T,.36)}
        else{this.pose(i,me.y>.1?'air':'slide',30);this.go(i,{x:to.x,y:to.y},.24,'io');this.pose(i,'land',40,.22);this.fx(.24,()=>this.dust(to.x,8,Math.sign(dx)));T=Math.max(T,.28)}
        return}
      if(me.y>.1&&!atkM){this.go(i,{y:0},.16,'in');this.pose(i,'air',30);this.fx(.16,()=>this.dust(me.x,5))}
      if(atkM)this.pose(i,me.y>.1?'over':m.late?'sheath':m.kind==='grab'||m.style==='slam'?'low':'wind',26,.03);
      else if(m.kind==='move'){const away=dx*s<0;T=.24;
        if(away&&(m.neg||Math.abs(dx)>1.4)){this.pose(i,'back',40);this.go(i,{x:to.x,y:0},.26,'hang',m.neg?.7:.3);this.num(i,'spin',s*6.283,.26);this.unspin(i,.27);this.pose(i,'land',50,.24);this.fx(0,()=>{this.dust(me.x,6,s);if(m.id==='dash')fx.after(this.F[i],.3,.7)});this.fx(.26,()=>this.dust(to.x,6))}
        else if(m.id==='dash')this.dash(i,to.x,0,.17,{});else{this.pose(i,away?'back':'low',40);this.go(i,{x:to.x},.18);this.fx(0,()=>this.dust(me.x,4,-Math.sign(dx)))}}
      else if(m.kind==='side'&&!atk){this.pose(i,'back',40);this.go(i,{z:i?-.9:.9},.16);this.go(i,{z:0},.2,'io',0,.22);this.fx(.03,()=>fx.after(this.F[i],.3,.6))}
      else if(m.kind==='dodge'&&!atk){this.pose(i,'lean',44);this.own(i,m,.14,{follow:.12});this.fx(.05,()=>{fx.after(this.F[i],.35,.6)});this.pose(i,'low',30,.25)}
      else if(m.kind==='block')this.pose(i,m.h==='low'?'guardlo':'guard',40);else if(m.kind==='parry')this.pose(i,atk?'low':'parry',36,.05);
    });
    this.wait(T);
  }

  do_neutral(b: Beat,R: Turn){const busy=R.mv.every(m=>['hold','block','parry'].includes(m.kind));if(busy){this.pose(0,'low',12);this.pose(1,'low',12)}this.wait(.34)}
  do_burst(b: Beat){const{a,b:v}=b,s=this.dir(a),off_=['strike','grab','super'].includes(b.vs.kind),e=b.end;
    if(off_&&!b.both){this.dash(v,this.P[a].x+s*.95,this.P[a].y,.1);this.wait(.09);this.pose(v,'jabR',80);this.wait(.02)}
    this.pose(a,'star',90);this.fx(0,()=>{const f=this.F[a];f.white=1;this.dim(.88,.45);f.mid(vA);const p=vA.clone(),c=colorOf(f);this.ev('burst',{a,b:v});this.hold(.22);for(let k=0;k<3;k++){fx.put(fx.rings,p,{size:2+k*1.2,col:k%2?HOT.white:HOT.cyan,life:.45,wait:k*.06,thick:.5});fx.put(fx.wedges,p,{size:1.8+k*.7,ang:k,col:HOT.cyan,col2:c[0],life:.4,wait:k*.05})}fx.burst(p,60,{v:14,col:[HOT.cyan,HOT.white,c[0]],size:.1,life:.7,g:0,drag:2.4});this.lines(1,.35,0,1,1);this.shot({r:5.4,a:s*.3,y:1.2,t:.9});this.punch(.16,.14,p.x,p.y);this.impact(.07);this.cb.note?.(a,'Burst!');if(b.both)this.F[v].white=1});
    this.wait(.08);this.fx(.03,()=>{this.F[a].white=this.F[v].white=0});this.fly(v,e[v].x,0,.42,{arc:1.3});this.num(v,'spin',s*12.566,.4);this.unspin(v,.41);this.pose(v,'land',46,.4);this.fx(.42,()=>this.dust(e[v].x,12,s));if(b.both)this.fly(a,e[a].x,0,.4,{arc:.9});else{this.go(a,{x:e[a].x,y:0},.3,'in');this.pose(a,'idle',16,.2)}this.wait(.5)}
  do_hustle(b: Beat){const f=this.F[b.a],c=colorOf(f);this.pose(b.a,'win',30);this.fx(0,()=>{this.cb.shout?.(b.a,'HUSTLE',.75);this.ev('hustle',{a:b.a,b:b.b});this.shot({a:-f.face*.55,r:3.6,x:f.x,y:1.2,t:.75});this.lines(.35,.5,0,1,1)});for(let k=0;k<4;k++)this.fx(.06+k*.11,()=>{f.squash=.16;f.mid(vA);const p=vA.clone();fx.put(fx.rings,p.clone().setY(.05),{size:1.5,flat:1,col:c[k%2],life:.4,thick:.4});fx.burst(p,8,{dir:1.57,wide:2.4,v:6,col:[c[0],HOT.gold],size:.08,life:.6,g:8,sp:12})});this.pose(b.a,'call',34,.3);this.wait(.68)}

  do_whiffs(b: Beat,R: Turn){ // both swing through each other at speed
    [0,1].forEach(i=>{const x=b.end[i].x;this.dash(i,x,0,.12);this.pose(i,'cut',60,.1);this.swing(i,{d:.1,trail:'foreR'})});this.wait(.42)}
  do_set(b: Beat){const f=this.F[b.a],s=this.dir(b.a);this.pose(b.a,'throw',50);this.own(b.a,b.m,.2,{follow:.24});this.wait(.14);this.at(.06,()=>{this.cb.trap?.(b.a,b.x,b.m.style)});this.fx(.06,()=>{vA.set(b.x,.2,0);fx.put(fx.rings,vA.clone(),{size:1.1,flat:1,col:trapCol(b.m.style),life:.4,thick:.5});fx.burst(vA.clone(),b.m.style==='wall'?30:12,{dir:1.57,wide:2.4,v:b.m.style==='wall'?8:4,col:trapCol(b.m.style),size:.06});this.ev('trapSet',{a:b.a,b:b.b})});this.wait(.3)}
  do_boost(b: Beat){if(b.m.cat==='Super'&&b.m.bars!>1)return this.power(b);const f=this.F[b.a],c=b.m.heal?[HOT.green,HOT.white]:b.m.fx?.[0]==='smoke'?[HOT.dust,HOT.white]:colorOf(f);if(b.m.heal)this.fx(.2,()=>this.ev('flourish',{a:b.a,note:'fx.gulp'}));if(b.m.heal)this.fx(.42,()=>this.cb.note?.(b.a,`+${b.m.heal}`));this.pose(b.a,'call',30);this.own(b.a,b.m,.42,{follow:.3});this.fx(.05,()=>{f.white=.35;this.ev('boost',{a:b.a,b:b.b});for(let k=0;k<26;k++){const a=k*2.4;f.mid(vA);fx.shard(vA.clone().add(vB.set(Math.cos(a)*1.3,-.9+k*.05,Math.sin(a)*1.3)),vC.set(-Math.cos(a)*2,3,-Math.sin(a)*2).clone(),{col:c[k%2],size:.07,life:.6,g:-3,drag:1})}fx.put(fx.rings,f.mid(new V).setY(.05),{size:1.8,flat:1,col:c[0],life:.6,thick:.4});this.shot({a:-f.face*.5,r:3.8,x:f.x,t:.5})});this.fx(.42,()=>{f.white=0;f.mid(vA);fx.put(fx.wedges,vA.clone(),{size:1.3,col:c[0],col2:c[1],life:.3})});this.wait(.6)}
  // a super that changes the fighter instead of hitting: the intro, then the change
  power(b: Beat){const a=b.a,f=this.F[a];this.superIntro(b);this.at(0,()=>{if(b.m.fx?.[0]==='mecha'){f.mecha=true;this.cb.mecha?.(a)}});this.pose(a,b.m.fx?.[0]==='mecha'?'win':'call',30);this.fx(0,()=>{const c=colorOf(f);f.flash=1;f.mid(vA);for(let k=0;k<3;k++)fx.put(fx.rings,vA.clone().setY(.05),{size:2.2+k,flat:1,col:c[k%2],life:.6,wait:k*.08,thick:.4});fx.burst(vA.clone(),34,{v:9,col:c,size:.08,life:.8,g:2,sp:9});if(b.m.fx?.[0]==='twin')for(let k=1;k<4;k++)fx.after(f,.3+k*.2,.8,k===3)});this.wait(.5)}
  // a Generated skill is being typed, or has just broken
  do_type(b: Beat){const a=b.a,f=this.F[a],bad=b.by==='fail',c=bad?HOT.red:HOT.teal;this.at(0,()=>{f.idle=0;f.own(bad?'GenerateFail':'Generate',{lead:.2,hit:.5,follow:.22})});
    this.fx(.05,()=>{f.mid(vA);vA.y+=.4;this.ev(bad?'glitch':'typing',{a,b:1-a,beat:-1});for(let k=0;k<(bad?22:14);k++)fx.shard(vA.clone().add(vB.set(f.face*rnd(.2,.9),rnd(-.5,.5),rnd(-.2,.3))),vC.set(rnd(-1,1)*(bad?4:.6),rnd(.4,bad?4:1.8),0).clone(),{col:k%3?c:HOT.white,size:.06,life:.6,g:bad?8:-1,drag:1,sp:.001});this.cb.note?.(a,bad?'Glitch!':'Generating…')});this.wait(bad?.4:.34)}
  // it appears beside her, whatever she is doing, and goes for them
  do_gen(b: Beat){const{a,b:v}=b,s=this.dir(a),A=this.F[a],B=this.F[v],kind=b.m.prop!,d=.26,how=b.by;this.fx(0,()=>{const x0=A.x+s*.3,y0=A.y+2.3,m=fx.things.get(A,kind);this.ev('generate',{a,b:v});this.cb.note?.(a,b.m.name);fx.put(fx.rings,vA.set(x0,y0,.1).clone(),{size:1.3,col:HOT.teal,life:.35});fx.add(m,(t,dt,m)=>{const p=clamp((t-.12)/d,0,1),q=p*p;m.position.set(x0+(B.x-s*.3-x0)*q,y0+(B.y+1.1-y0)*q+Math.sin(p*3.14)*.35,.15);m.rotation.set(0,s>0?Math.PI/2:-Math.PI/2,Math.sin(t*22)*.15);m.scale.setScalar(Math.min(1,t*12));if(dt>0)fx.burst(m.position.clone(),1,{v:2,col:HOT.teal,size:.06,life:.35,g:0})},.12+d)});this.wait(.12+d);
    if(how==='hit'){for(let k=0;k<2;k++){this.fx(0,()=>fx.put(fx.slashes,vA.set(B.x,B.y+1.1,.3).clone(),{size:1.4,ang:k*1.9+.4,a0:-1.4,sweep:3,sq:.4,col:HOT.teal,col2:HOT.gold,life:.24}));this.smack(a,v,k?.6:.3,{part:k?Math.ceil(b.dmg/2):Math.floor(b.dmg/2),pose:k?'curl':'hurt'});this.wait(.08)}this.fly(v,b.end[v].x,b.end[v].y,.26,{arc:.4});this.wait(.28)}
    else if(how==='block'){this.pose(v,'guard',90);this.fx(0,()=>{B.mid(vA);vA.x-=s*.4;const p=vA.clone();this.ev('shield',{a:v,b:a});const tD=colorOf(B);fx.put(fx.rings,p,{size:1.4,col:tD[0],life:.3});fx.burst(p,16,{v:8,col:[tD[0],tD[1]],size:.06});this.cb.hit?.(a,v,b.dmg,0,p,.1);this.cb.note?.(v,'Blocked')});this.wait(.26)}
    else{this.pose(v,'lean',80);this.fx(0,()=>{fx.after(B,.4,.7);this.ev('dodge',{a,b:v});this.cb.note?.(v,'Dodged!')});this.wait(.26)}}
  // the pixel copy steps out and repeats the blow
  do_echo(b: Beat){const{a,b:v}=b,s=this.dir(a),B=this.F[v];this.fx(0,()=>{const A=this.F[a];fx.after(A,.4,.9);fx.after(A,.3,.8,1);vA.set(B.x-s*.3,B.y+1.1,.3);fx.put(fx.slashes,vA.clone(),{size:1.5,ang:s>0?.3:2.8,a0:-1.4,sweep:3.2,col:HOT.teal,col2:HOT.white,life:.28});for(let k=0;k<12;k++)fx.shard(vA.clone(),vC.set(s*rnd(2,8),rnd(-1,4),0).clone(),{col:HOT.teal,size:.07,life:.5,g:4,sp:.001})});this.smack(a,v,.4,{part:b.dmg,d:.03});this.wait(.22)}
  // something stands in the way: the attack arrives there and goes no further
  do_shield(b: Beat,R: Turn){const{a,b:v}=b,s=this.dir(a),T={...this.P[v]},phys=!FAR.includes(b.m.style!);this.P[v]={x:b.x,y:0};if(FAR.includes(b.m.style!))this.shoot(b);else this.strike(b);this.P[v]=T;
    this.fx(0,()=>{vA.set(b.x-s*.15,1.1,.2);const p=vA.clone(),c=b.by==='wall'?HOT.gold:HOT.white;this.ev('shield',{a,b:v});this.hold(.1);fx.put(fx.wedges,p,{size:1.4,ang:rnd(0,6),col:c,col2:HOT.gold,life:.3});fx.put(fx.rings,p,{size:1.8,col:c,life:.35});fx.burst(p,22,{dir:s>0?Math.PI:0,wide:2.4,v:8,col:[c,HOT.white],size:.07,life:.45});this.punch(.07,.06,b.x,1.1);this.cb.note?.(v,b.by==='wall'?'Wall!':'Bodyguard!');if(b.by==='guard')this.cb.guard?.(v)});this.wait(.06);
    if(phys){this.pose(a,'back',40);this.go(a,{x:R.end[a].x,y:0},.26,'hang',.4);this.pose(a,'land',44,.24)}this.wait(.34)}
  do_trap(b: Beat){const s=Math.sign(this.P[b.b].x-this.P[b.a].x)||1,x=b.x;this.go(b.b,{x},.05);this.at(.05,()=>{this.cb.trap?.(b.a,null)});
    this.fx(.05,()=>{vA.set(x,.2,0);const c=trapCol(b.m.style);fx.put(fx.wedges,vA.clone(),{size:1.7,col:c,col2:HOT.white,life:.35});fx.burst(vA.clone(),30,{dir:1.57,wide:2,v:10,col:[c,HOT.white],size:.08,life:.7,g:9})});
    this.smack(b.a,b.b,.45,{d:.05,part:b.dmg,pose:'curl',h:-.4});this.wait(.06);this.num(b.b,'spin',s*6.283,.36);this.go(b.b,{x,y:0},.38,'lin',1.3);this.unspin(b.b,.38);this.pose(b.b,'land',50,.36);this.wait(.42)}
  do_armor(b: Beat){this.wait(.02);const a=b.b,s=this.dir(a),v=this.P[b.a].x;this.dash(a,v-s*.95,0,.1);this.wait(.09);this.pose(a,'jabR',80);this.fx(.02,()=>{const T=this.F[b.a];T.flash=1;T.mid(vA);fx.burst(vA.clone(),16,{v:8,col:[HOT.red,HOT.gold]});fx.put(fx.rings,vA.clone(),{size:1.5,col:HOT.red,life:.3});this.ev('armor',{a:b.a,b:b.b});this.cb.hit?.(a,b.a,b.dmg,0,vA.clone(),.2);this.punch(.05,.04,T.x,1)});this.wait(.14);this.go(a,{x:v-s*2.2},.12);this.pose(a,'slide',40);this.wait(.08)}

  /* both strike at once: they trade across the room, then blow apart */
  do_clash(b: Beat,R: Turn){
    const pts=[[0,.1],[-1.5,1.3],[1.4,2.1],[0,1.5]],c=(R.end[0].x+R.end[1].x)/2;let s=this.dir(0);
    this.fx(0,()=>this.shot({r:5.6,t:2.2,a:.28}));
    pts.forEach(([x,y],n)=>{const X=c+x,last=n===pts.length-1,poses: PoseName[]=['cut','kick','jabR','round'];
      [0,1].forEach(i=>{const d=i?-s:s;this.dash(i,X-d*.5,y,last?.16:.095,{pose:y>this.P[i].y+.4?'fly':'dash',face:d});this.pose(i,poses[(n+i)%4],90,(last?.16:.095)-.025)});
      this.wait(last?.16:.095);
      this.fx(0,()=>{const p=new V(X,y+.95,.1);this.hold(last?.16:.05);this.ev('clash',{a:0,b:1,power:last?.9:.5,combo:this.combo+1});fx.put(fx.wedges,p,{size:last?2.4:1.2,ang:rnd(0,6),col:last?HOT.gold:HOT.cyan,col2:last?HOT.fire:HOT.blue,life:last?.42:.24});fx.put(fx.rings,p,{size:last?3.4:1.8,col:HOT.white,life:.35});this.spark(p,HOT.gold,last?40:16);fx.put(fx.slashes,p,{size:1.2,ang:rnd(0,6),sweep:3,col:HOT.cyan,col2:HOT.blue,life:.25});this.punch(last?.16:.07,last?.12:.05,X,y+.9);if(last)this.impact(.08);this.F.forEach(f=>f.flash=.7);this.combo++;this.cb.clash?.(p,last)});
      this.wait(.05);s=-s;
      if(!last){[0,1].forEach(i=>{const d=i?s:-s;this.pose(i,i?'ball':'curl2',50);this.num(i,'spin',(i?-1:1)*d*6.283,.13);this.go(i,{x:X+(i?1:-1)*(s>0?-1:1)*-1.3,y:clamp(y+(i?.5:-.2),0,2.4)},.12);this.unspin(i,.13)});this.wait(.13)}});
    [0,1].forEach(i=>{const e=R.end[i],d=Math.sign(e.x-c)||(i?1:-1);this.pose(i,'curl2',50);this.go(i,{x:e.x,y:0},.42,'hang',.5);this.num(i,'spin',(d>0?-1:1)*6.283,.34);this.unspin(i,.35);this.face(i,-d,.3);this.pose(i,'land',44,.34);this.fx(.4,()=>this.dust(e.x,9,d));this.cbDmg(i)});this.wait(.56)}
  cbDmg(i: number){this.fx(0,()=>{const f=this.F[i];f.mid(vA);this.cb.hit?.(1-i,i,4,0,vA.clone(),.3)})}

  /* attacker's approach, shared by hits and every way of stopping them */
  strike(b: Beat){const a=b.a,v=b.b,s=this.dir(a),T=this.P[v],st=b.m.style!;
    if(st==='slam'){const top=Math.max(2.3,T.y+1.4);this.own(a,b.m,.37,{follow:.16});this.dash(a,(this.P[a].x+T.x)/2-s*.3,top,.2,{pose:'over'});this.num(a,'spin',-6.283*s,.26,'io',.02);this.fx(.1,()=>{this.shot({y:.7,r:5,a:-s*.35,t:.6})});this.wait(.27);this.unspin(a);this.fx(0,()=>{const f=this.F[a];f.mid(vA);vA.y+=.7;fx.put(fx.wedges,vA.clone(),{size:.7,col:HOT.white,col2:HOT.gold,life:.2});this.hold(.05)});this.wait(.03);this.pose(a,'smash',70);this.go(a,{x:T.x-s*.62,y:T.y+.05},.075,'in');this.swing(a,{d:.02,size:1.7,a0:2.2,sweep:-3.3,sq:1,thick:.55,trail:'foreR'});this.wait(.075)}
    else if(st==='late'){this.pose(a,'sheath',24);this.own(a,b.m,.5,{follow:.14});this.flashOut(a,.5);this.fx(0,()=>this.shot({a:-s*.55,r:3.7,y:1.15,x:this.F[a].x,t:.5}));this.shout(a,b.m.name.replace(/[“”]/g,''),.6);this.wait(.5)}
    else if(st==='grab'){this.own(a,b.m,.15,{follow:.08});this.dash(a,T.x-s*.8,T.y,.12);this.wait(.1);this.pose(a,'grab',80);this.wait(.04)}
    else if(st==='spin'){this.own(a,b.m,.2,{d:.03,follow:.06});this.dash(a,T.x-s*1.05,T.y,.13);this.wait(.08);this.pose(a,'round',60);this.num(a,'whirl',-s*6.283,.17);this.swing(a,{d:.05,size:1.35,sq:.28,a0:-2.4,sweep:5,trail:'footR'});this.wait(.14);this.unspin(a,.04)}
    else{this.own(a,b.m,.11,{follow:.03});this.dash(a,T.x-s*.95,T.y,.09);this.wait(.075);this.pose(a,'jabR',90);this.swing(a,{size:.8,sq:.35,thick:.6,life:.2,trail:'foreR'});this.wait(.025)}}
  // projectile or wave leaves the hand; resolves after `fly` seconds
  shoot(b: Beat,far?: number){const a=b.a,s=far===undefined?this.dir(a):b.sd||this.dir(a),x0=this.P[a].x+s*.6,y0=this.P[a].y+1.05,X=far??this.P[b.b].x-s*.2,wave=b.m.style==='wave',y1=wave?.42:far===undefined?this.P[b.b].y+1:Math.max(.25,y0+(b.ay||0)*Math.abs(far-x0)),st=b.m.style!,d=Math.max(.12,Math.abs(X-x0)/17);
    this.pose(a,'wind',30);this.own(a,b.m,.23,{follow:.2});this.fx(.02,()=>{const f=this.F[a];f.tip('foreR',vA);fx.burst(vA.clone(),8,{v:3,col:colorOf(f)[0],size:.05,life:.3,g:0});this.ev('windup',{a})});this.wait(.2);this.pose(a,WAVES.includes(st)?'wave':'throw',80);
    this.at(.03,()=>{this.go_(a,{x:this.F[a].x-s*.18},.1)});
    this.fx(.03,()=>{this.ev('release',{a,b:b.b});const g=(t: number)=>vC.set(x0+(X-x0)*t,y0+(y1-y0)*t,.05);const f=this.F[a];f.tip('foreR',vA);fx.put(fx.wedges,vA.clone(),{size:.9,col:colorOf(f)[0],col2:colorOf(f)[1],life:.2});this.lines(.4,d+.1,s,0);this.punch(.03,.03);
      if(st==='reel'){const m=fx.reel(.34);fx.add(m,(t,dt,m)=>{m.position.copy(g(Math.min(1,t/d)));m.rotation.z-=s*dt*40;if(dt>0)fx.burst(m.position.clone(),2,{dir:s>0?Math.PI:0,wide:1,v:4,col:[HOT.gold,HOT.fire],size:.07,life:.35,g:2})},d)}
      else if(st==='bubble'){const m=fx.bubble('Alam mo ba…',.95);fx.add(m,(t,dt,m)=>{const p=Math.min(1,t/d);m.position.copy(g(p));m.position.y+=.15*Math.sin(t*26);m.scale.set(.95+p*.5,(.95+p*.5)*.586,1);if(dt>0)fx.burst(m.position.clone(),1,{v:2,col:HOT.pink,size:.07,life:.3,g:0})},d)}
      else if(st==='coins')for(let k=0;k<46;k++)fx.shard(vA.set(x0,y0+rnd(-.2,.2),rnd(-.1,.2)),vB.set(s*rnd(9,20),rnd(-3,4.5),rnd(-2.4,2.4)).clone(),{col:k%4?HOT.gold:HOT.white,size:rnd(.07,.13),life:rnd(.35,.8),g:7,drag:1.3,sp:22});
      else if(st==='thrown')this.toss(b,g,d,s);else if(st==='spray')this.spray(b,vA.set(x0,y0,.05).clone(),s);else if(wave)this.roll(b,x0,X,d,s);
      else for(let k=0;k<5;k++)fx.add(new THREE.Object3D,((k)=>{let shot=0;return(t)=>{if(t>k*.035&&!shot){shot=1;const p=g(Math.min(1,(k+1)/5)).clone();fx.put(fx.slashes,p,{size:.9+k*.22,ang:s>0?0:Math.PI,a0:-1.35,sweep:2.7,thick:.4,col:HOT.soap,col2:HOT.violet,life:.3});fx.burst(p,7,{dir:s>0?0:Math.PI,wide:.8,v:12,col:HOT.soap,size:.05,life:.4,g:0})}}})(k),.3)});
    this.wait(.03+(WAVES.includes(st)?.13:d))}
  toss(b: Beat,g: (t: number) => THREE.Vector3,d: number,s: number){const k=b.m.prop!,c=bits(b.m),lob=b.m.arc?1.7:k==='cash'?.35:0,A=this.F[b.a];
    if(k==='light'){this.ev('flourish',{a:b.a,note:'fx.spot'});const m=fx.things.get(A,k),p=g(0).clone(),q=g(1).clone();m.position.copy(p).lerp(q,.5);m.scale.set(-s*Math.max(.5,p.distanceTo(q)),1.6,1.6);fx.add(m,()=>{},d+.16);this.punch(.05,.02);return}
    const m=fx.things.get(A,k);fx.add(m,(t,dt,m)=>{const p=Math.min(1,t/d);m.position.copy(g(p));m.position.y+=lob*4*p*(1-p);if(k==='cat'||k==='ghost')m.rotation.set(0,s>0?Math.PI/2:-Math.PI/2,Math.sin(t*20)*.2);else m.rotation.z-=s*dt*(k==='cake'?7:21);if(dt>0)fx.burst(m.position.clone(),1,{dir:s>0?Math.PI:0,wide:1,v:3,col:c,size:.06,life:.3,g:1})},d)}
  spray(b: Beat,p: THREE.Vector3,s: number){const k=b.m.prop!,c=bits(b.m),A=this.F[b.a];
    if(k!=='scissors'){this.ev('release',{a:b.a,b:b.b});if(k!=='veg')this.ev('flourish',{a:b.a,note:'fx.splash'})}if(k==='scissors'){for(const q of [1,-1])fx.put(fx.slashes,vA.copy(p).add(vB.set(s*.9,q*.1,.1)).clone(),{size:1.5,ang:s>0?q*.35:Math.PI-q*.35,a0:-q*1.5,sweep:q*2.8,sq:.7,thick:.7,col:HOT.white,col2:HOT.gold,life:.34});this.ev('release',{a:b.a,b:b.b});return}
    for(let n=0;n<44;n++)fx.shard(vA.copy(p).add(vB.set(0,rnd(-.15,.15),rnd(-.1,.1))).clone(),vC.set(s*rnd(6,17),rnd(-2.5,4.5),rnd(-2.4,2.4)).clone(),{col:c[n%4?0:1],size:k==='veg'?.06:rnd(.07,.16),life:rnd(.3,.65),g:k==='foam'?4:7,drag:2,sp:k==='veg'?14:2});
    if(k==='veg')for(let n=0;n<9;n++){const m=fx.things.get(A,'veg',n),v=vC.set(s*rnd(9,15),rnd(1,4.5),rnd(-2,2)).clone();m.position.copy(p);fx.add(m,(t,dt,m)=>{v.y-=14*dt;m.position.addScaledVector(v,dt);if(m.position.y<.12){m.position.y=.12;v.y*=-.4;v.x*=.6}m.rotation.x+=dt*9;m.rotation.z-=s*dt*13},.6)}}
  roll(b: Beat,x0: number,X: number,d: number,s: number){const k=b.m.prop!,c=bits(b.m);this.ev('release',{a:b.a,b:b.b});if(k!=='quake')this.ev('flourish',{a:b.a,note:'fx.roll'});
    if(k==='quake'){const n=6;for(let i=0;i<n;i++)fx.add(new THREE.Object3D,((i)=>{let shot=0;return(t: number)=>{if(t>=d*i/n&&!shot){shot=1;const x=x0+(X-x0)*(i+1)/n;if(i%2)fx.crack(x,1.5);vA.set(x,.05,0);fx.put(fx.rings,vA.clone(),{size:1.1+i*.12,flat:1,col:HOT.fire,life:.35,thick:.5});fx.burst(vA.clone(),9,{dir:1.57,wide:1,v:8,col:[HOT.dust,HOT.fire],size:.11,life:.5,g:15,sp:8});fx.shake=Math.max(fx.shake,.05)}}})(i),d+.1);return}
    const m=fx.things.get(this.F[b.a],k),r=k==='cart'?.62:.42;fx.add(m,(t,dt,m)=>{const p=Math.min(1,t/d);m.position.set(x0+(X-x0)*p,r,.05);if(k==='cart')m.rotation.set(0,s>0?Math.PI/2:-Math.PI/2,0);else{m.rotation.x=Math.PI/2;m.rotation.y+=s*dt*16}if(dt>0)fx.burst(vA.set(m.position.x-s*.3,.08,0).clone(),2,{dir:s>0?2.6:.5,wide:.8,v:4,col:c,size:.07,life:.35,g:9})},d)}
  go_(i: number,to: Spot,dur: number){const f=this.F[i];this.tw.push({f,...span(f,to),t:0,d:dur,e:E.out,arc:0})}

  do_hit(b: Beat,R: Turn){const st=b.m.style!;if(b.counter)this.fx(0,()=>this.cb.note?.(b.a,'Counter!'));
    if(b.m.kind==='super')this.superIntro(b);
    else if(FAR.includes(st))this.shoot(b);else this.strike(b);
    if(b.m.cat==='Super'&&b.m.kind==='strike')this.fx(0,()=>{const f=this.F[b.a];f.mid(vA);fx.put(fx.rings,vA.clone(),{size:2.6,col:HOT.cyan,life:.35,thick:.45});this.dim(.6,.35);this.cb.shout?.(b.a,b.m.name,.7)});
    (this as unknown as Acts)['hit_'+st](b,R);
    if(b.wall)this.wall(b)}
  wall(b: Beat){const v=b.b,w=b.wall!;this.fx(0,()=>{const f=this.F[v];f.mid(vA);vA.x+=w*.3;fx.put(fx.wedges,vA.clone(),{size:2.1,col:HOT.white,col2:HOT.gold,life:.4});fx.put(fx.rings,vA.clone(),{size:2.8,col:HOT.gold,life:.4});fx.burst(vA.clone(),30,{dir:w>0?Math.PI:0,wide:2.4,v:9,col:[HOT.white,HOT.dust,HOT.gold],size:.09,life:.7,g:9,sp:9});this.hold(.12);this.punch(.14,.16,f.x,1.2);this.ev('wall',{a:b.a,b:b.b,power:1});f.flash=1;f.squash=.5;this.cb.note?.(b.a,'Wall splat!')});this.pose(v,'star',60);this.wait(.2)}
  hit_quick(b: Beat){const{a,b:v}=b,s=this.dir(a),d=this.shareOf(b,[1,1,1,2]),y=this.P[v].y;let x=this.P[v].x;
    (['jabR','jabL','elbow'] as PoseName[]).forEach((p,n)=>{this.pose(a,p,110);if(n)this.swing(a,{size:.75,sq:.35,thick:.6,life:.16,a0:n%2?1.2:-1.2,sweep:n%2?-2.8:2.8});this.smack(a,v,.18,{part:d[n],d:.02});x+=s*.16;this.go(v,{x},.06,'out',0,.02);this.go(a,{x:x-s*.92},.06,'out',0,.02);this.wait(.095)});
    this.num(a,'whirl',-s*6.283,.12);this.pose(a,'kick',90);this.swing(a,{size:1.25,sq:.3,a0:-2,sweep:4.2,trail:'footR'});this.wait(.09);this.unspin(a);this.smack(a,v,.6,{part:d[3],pose:'curl'});this.wait(.04);this.fly(v,b.end[v].x,0,.34,{arc:.45});this.pose(v,'land',44,.3);this.fx(.32,()=>this.dust(this.F[v].x,10,s));this.pose(a,'idle',12,.12);this.wait(.3)}
  hit_spin(b: Beat){const{a,b:v}=b,s=this.dir(a),d=this.shareOf(b,[2,2,3]),x=this.P[v].x,e=b.end;
    this.smack(a,v,.35,{part:d[0]});this.wait(.08);this.num(a,'whirl',-s*6.283,.14);this.pose(a,'kick',70);this.swing(a,{size:1.4,sq:.3,a0:-2.4,sweep:5,trail:'footR'});this.wait(.12);this.unspin(a);this.smack(a,v,.35,{part:d[1]});this.go(v,{x:x+s*.2},.06);this.wait(.07);
    this.pose(a,'kickhi',90);this.num(a,'spin',s*.35,.07);this.swing(a,{size:1.6,sq:1.1,a0:-1.4,sweep:3.2,trail:'footR',y:.4});this.wait(.05);this.smack(a,v,.8,{part:d[2],ang:1.35,pose:'curl'});this.fx(0,()=>this.shot({y:1,r:5,a:s*.3,t:.7}));this.wait(.04);this.unspin(a,.05);
    this.fly(v,x+s*.5,2.3,.26);this.num(v,'spin',s*-6.283,.42,'out');this.wait(.24);this.pose(a,'land',30);this.fly(v,e[v].x,e[v].y,.3,{ease:'in'});this.unspin(v,.3);this.wait(.24)}
  hit_slam(b: Beat){const{a,b:v}=b,s=this.dir(a),d=this.shareOf(b,[5,2,2,2,4]),x=this.P[v].x,e=b.end,M=(e[0].x+e[1].x)/2;
    this.smack(a,v,.9,{part:d[0],pose:'hurt2',ang:-1.2,h:.5});this.go(v,{x,y:0},.05);this.go(a,{y:0},.05);this.wait(.04);this.ground(x+s*.1,1);this.wait(.12);
    // bounce, then chase into the air
    this.fly(v,x+s*.35,2.2,.24);this.num(v,'spin',-s*6.283,.4,'out');this.pose(a,'land',60);this.wait(.17);let side=-s;
    [.2,.16,.16].forEach((w,n)=>{const vx=x+s*.35+side*-.12*n,vy=2.1+n*.12;if(n===0)this.dash(a,vx+side*.8,vy,.1,{face:-side});else{this.blink(a,vx+side*.8,vy);this.face(a,-side)}this.wait(n?.055:.09);this.pose(a,(['kick','round','upper'] as PoseName[])[n],110);this.swing(a,{size:1.2,sq:.5,ang:rnd(-.6,.6),trail:n?'foreR':'footR'});this.wait(.025);this.smack(a,v,.35,{part:d[1+n]});this.go(v,{x:vx-side*.15,y:vy+.1},.06);this.unspin(v);this.wait(.085);side=-side});
    const ds=Math.sign(e[v].x-e[a].x)||s;this.blink(a,e[a].x,e[a].y+.15);this.face(a,ds);this.wait(.06);this.pose(a,'elbow',90);this.go(v,{x:e[a].x+ds*.85,y:e[v].y},.03);this.swing(a,{size:1.6,sq:.8,thick:.6,trail:'foreR'});this.wait(.04);this.smack(a,v,.85,{part:d[4],pose:'curl'});this.fx(0,()=>this.slowmo(.35,.3));this.wait(.05);this.fly(v,e[v].x,e[v].y,.22);this.pose(a,'air',16,.08);this.wait(.22)}
  hit_late(b: Beat){ // step through them, a beat of silence, then every cut lands at once
    const{a,b:v}=b,s=this.dir(a),d=this.shareOf(b,[1,1,1,1,1,5]),x=this.P[v].x,y=this.P[v].y,e=b.end;
    this.at(0,()=>{this.F[a].set('cut',120)});this.dash(a,x+s*2.1,y>.6?.0:0,.06,{pose:'cut'});this.pose(v,'hurt2',50,.03);
    this.fx(.02,()=>{fx.put(fx.slashes,new V(x,y+1,.2),{size:2.6,ang:s>0?0:Math.PI,a0:-2.7,sweep:5.2,sq:.1,thick:.8,col:HOT.white,col2:HOT.cyan,life:.4});this.lines(1,.2,s,0);this.shot({a:s*.3,r:5.6,y:1.2,x:x+s*.7,t:1.2})});
    this.pose(a,'cut',80,.05);this.wait(.1);this.fx(0,()=>{this.dim(.82,.42);const V_=this.F[v];V_.white=1});this.pose(v,'star',60);this.wait(.3);this.pose(a,'sheath',14);this.fx(0,()=>{this.F[v].white=0});
    for(let n=0;n<5;n++){this.fx(0,()=>{fx.put(fx.slashes,new V(x+rnd(-.2,.2),y+1+rnd(-.3,.3),.25),{size:1.7,ang:n*1.25+rnd(0,.5),a0:-2.6,sweep:5,sq:.12,thick:.75,col:HOT.white,col2:colorOf(this.F[a])[0],life:.26})});this.smack(a,v,.22,{part:d[n],pose:n%2?'hurt':'hurt2'});this.wait(.048)}
    this.smack(a,v,1,{part:d[5],pose:'curl'});this.wait(.05);this.fly(v,(x+e[v].x)/2,2.1,.24);this.num(v,'spin',s*6.283,.46);this.wait(.24);this.fly(v,e[v].x,e[v].y,.26,{ease:'in'});this.unspin(v,.26);this.go(a,{x:e[a].x},.3,'io');this.wait(.24)}
  hit_grab(b: Beat){const{a,b:v}=b,s=this.dir(a),d=this.shareOf(b,[1,1,1,3]),x=this.P[a].x+s*.1,y=this.P[a].y,e=b.end;
    this.smack(a,v,.2,{part:d[0],pose:'curl2'});this.fx(0,()=>this.shot({r:4,a:s*.4,t:.8}));this.wait(.08);
    // giant swing: both turn about the thrower
    const T=.42,W=2.25;this.pose(a,'grab',40);this.num(a,'whirl',-s*6.283*W,T,'in');this.pose(v,'curl2',40);this.P[v]={x:x-s*.9,y:y+.35};
    this.at(0,()=>{const A=this.F[a],B=this.F[v];this.tw=this.tw.filter(q=>q.f!==B);this.tw.push({f:B,a:{},b:{},t:0,d:T,e:E.in,arc:0,fn:p=>{const g=(s>0?0:Math.PI)-s*6.283*W*p*-1;B.x=A.x+Math.cos(g)*1.0;B.z=Math.sin(g)*1.0*-s;B.y=y+.25+p*.35;if(!this.ghost&&Math.random()<.5)fx.after(B,.18,.35)}})});
    this.fx(.1,()=>{this.lines(.5,.35,0,1,1);fx.put(fx.rings,new V(x,.06,0),{size:2.2,flat:1,col:HOT.white,life:.4})});this.wait(T);this.unspin(a);this.at(0,()=>{this.F[v].z=0});
    this.face(a,-s);this.pose(a,'toss',80);this.fx(0,()=>{this.ev('dash',{a,air:false});this.lines(.8,.25,-s,.5)});this.fly(v,x-s*1.7,2.2,.16,{ease:'out'});this.num(v,'spin',s*6.283,.2);this.wait(.16);this.unspin(v,.05);
    this.blink(a,x-s*1.0,2.35);this.face(a,-s);this.wait(.07);this.pose(a,'axe',90);this.num(a,'spin',s*6.283,.12);this.swing(a,{size:1.6,a0:2.3,sweep:-3.6,sq:1,trail:'footR'});this.wait(.08);this.unspin(a);this.smack(a,v,.35,{part:d[1]});this.wait(.05);
    this.smack(a,v,.8,{part:d[2]+d[3],pose:'curl',ang:-1.2});this.wait(.05);this.fly(v,e[v].x,0,.13,{ease:'in'});this.wait(.13);this.ground(e[v].x,.55);this.pose(v,'down',50);this.wait(.06);this.go(v,{x:e[v].x,y:0},.3,'lin',.6);this.pose(v,'land',30,.22);this.go(a,{x:e[a].x,y:0},.28,'in');this.pose(a,'land',40,.2);this.fx(.28,()=>this.dust(e[a].x,8));this.wait(.3)}
  hit_reel(b: Beat){const{a,b:v}=b,s=this.dir(a),d=this.shareOf(b,[1,1,1,1,3]),y=this.P[v].y,e=b.end;let x=this.P[v].x;
    this.fx(0,()=>{const m=fx.reel(.42);fx.add(m,(t,dt,m)=>{const f=this.F[v];m.position.set(f.x-s*.35,f.y+1.05,.15);m.rotation.z-=s*dt*46;m.scale.setScalar(.42+t*.5)},.36)});
    for(let n=0;n<4;n++){this.smack(a,v,.2,{part:d[n]});x+=s*.1;this.go(v,{x},.05);this.wait(.085)}
    this.fx(0,()=>{const f=this.F[v];f.mid(vA);this.ev('flourish',{a});fx.burst(vA.clone(),34,{v:11,col:[HOT.gold,HOT.gold,HOT.white],size:.11,life:.9,g:12,sp:20,up:3});this.cb.note?.(a,b.sym||'')});this.smack(a,v,.75,{part:d[4],pose:'curl'});this.wait(.05);
    this.fly(v,e[v].x,e[v].y,.4,{arc:.9});this.num(v,'spin',s*-6.283,.36);this.unspin(v,.37);if(!e[v].y)this.pose(v,'land',44,.36);this.pose(a,'idle',12,.15);this.wait(.38)}
  hit_bubble(b: Beat){const{a,b:v}=b,s=this.dir(a),d=this.shareOf(b,[1,1,2]),e=b.end,W=['Hala!','Totoo ba?','Grabe!'];
    W.forEach((w,n)=>{this.fx(0,()=>{const m=fx.bubble(w,1.1+n*.3,n===2?'#ffd9ec':'#fff6e2'),f=this.F[v];const X=f.x+[-.7,.75,0][n],Y=f.y+[1.5,1.75,2.2][n];fx.add(m,(t,dt,m)=>{const k=Math.min(1,t*11),u=1.1+n*.3;m.position.set(X,Y+t*.3,.5);m.scale.set(u*k*(1+.12*Math.sin(t*50)*Math.exp(-t*9)),u*.586*k,1);m.material.opacity=clamp((.75-t)*5,0,1)},.75)});this.smack(a,v,n<2?.3:.65,{part:d[n],pose:n%2?'hurt2':'hurt'});this.wait(.13)});
    this.fly(v,e[v].x,e[v].y,.34,{arc:.5});this.pose(v,'land',40,.28);this.pose(a,'idle',12,.1);this.wait(.34)}
  hit_coins(b: Beat){const{a,b:v}=b,s=this.dir(a),d=this.shareOf(b,[1,1,1,1,1,2]),e=b.end;let x=this.P[v].x;for(let n=0;n<5;n++){this.smack(a,v,.16,{part:d[n],h:rnd(-.3,.5)});this.fx(0,()=>this.ev('flourish',{a:b.a}));x+=s*.08;this.go(v,{x},.05);this.wait(.055)}this.smack(a,v,.6,{part:d[5],pose:'curl'});this.wait(.04);this.fly(v,e[v].x,e[v].y,.36,{arc:.7});this.num(v,'spin',s*6.283,.33);this.unspin(v,.34);this.pose(v,'land',44,.32);this.pose(a,'idle',12,.15);this.wait(.36)}
  // a thrown thing: it lands, breaks up or bounces off, and they go over
  hit_thrown(b: Beat){const{a,b:v}=b,s=this.dir(a),k=b.m.prop!,c=bits(b.m),d=this.shareOf(b,[2,3]),e=b.end,soft=k==='light'||k==='cash';this.smack(a,v,.35,{part:d[0]});
    this.fx(0,()=>{const f=this.F[v];f.mid(vA);const p=vA.clone();fx.burst(p,26,{v:8,col:c,size:.09,life:.7,g:10,sp:10,up:2});if(k==='light'){f.white=.8;this.dim(.4,.2);this.cb.note?.(a,'Blinded!')}else if(k==='tape'){for(let n=0;n<4;n++)fx.put(fx.rings,p.clone().add(vB.set(0,-.5+n*.3,.1)),{size:1.1,col:HOT.red,life:.6,wait:n*.05,thick:.35,sq:.35,ang:n%2?.3:-.3});this.cb.note?.(a,'Tied up!')}else if(k==='cat')for(let n=0;n<3;n++)fx.put(fx.slashes,p.clone().add(vB.set(0,.2-n*.2,.3)),{size:1.2,ang:s>0?-.5:3.6,a0:-1.2,sweep:2.5,sq:.2,col:HOT.teal,col2:HOT.gold,life:.3,wait:n*.04});
      else if(k!=='cash'){const m=fx.things.get(this.F[a],k),w=vC.set(-s*rnd(2,4),rnd(4,6),rnd(1,2)).clone();m.position.copy(p);fx.add(m,(t,dt,m)=>{w.y-=16*dt;m.position.addScaledVector(w,dt);if(m.position.y<.15){m.position.y=.15;w.y*=-.35;w.x*=.5}m.rotation.z+=s*dt*11},k==='cake'?.12:.8)}});this.wait(.09);this.at(0,()=>{this.F[v].white=0});
    this.smack(a,v,soft?.35:.65,{part:d[1],pose:k==='tape'?'star':'curl'});this.wait(.05);this.fly(v,e[v].x,e[v].y,.34,{arc:soft?.15:.7});if(!soft){this.num(v,'spin',-s*6.283,.31);this.unspin(v,.32)}this.pose(v,'land',44,.3);this.pose(a,'idle',12,.12);this.wait(.35)}
  hit_spray(b: Beat){const{a,b:v}=b,s=this.dir(a),d=this.shareOf(b,[1,1,1,2]),e=b.end,c=bits(b.m);let x=this.P[v].x;for(let n=0;n<3;n++){this.smack(a,v,.18,{part:d[n],h:rnd(-.3,.4)});this.fx(0,()=>{const f=this.F[v];f.mid(vA);fx.burst(vA.clone(),9,{dir:s>0?0:Math.PI,wide:2,v:7,col:c,size:.08,life:.5,g:8})});x+=s*.12;this.go(v,{x},.05);this.wait(.065)}if(b.m.fx)this.fx(0,()=>this.cb.note?.(b.a,'Slowed!'));this.smack(a,v,.55,{part:d[3],pose:'curl'});this.wait(.04);this.fly(v,e[v].x,e[v].y,.34,{arc:.4});this.pose(v,'land',44,.3);this.pose(a,'idle',12,.15);this.wait(.35)}
  // something along the floor takes their legs away
  hit_wave(b: Beat){const{a,b:v}=b,s=this.dir(a),k=b.m.prop!,c=bits(b.m),d=this.shareOf(b,[1,1]),e=b.end,A=this.F[a];this.smack(a,v,k==='cart'?.75:.5,{part:d[0],pose:'curl2',h:-.5,ang:1.2});this.fx(0,()=>fx.burst(vA.set(this.F[v].x,.2,0).clone(),24,{dir:1.57,wide:2,v:9,col:c,size:.1,life:.7,g:13,sp:9}));
    if(k==='choco'){this.go(v,{x:this.P[v].x,y:.9},.16,'hang');this.fx(0,()=>{const m=fx.things.get(A,k),x=this.F[v].x;fx.add(m,(t,dt,m)=>{const q=t<.16?t/.16*1.5:1.5*(1-(t-.16)/.16);m.position.set(x+s*q,.42,.05);m.rotation.x=Math.PI/2;m.rotation.y+=(t<.16?s:-s)*dt*16},.34)});this.wait(.3)}else if(k==='cart'){this.fx(0,()=>{const m=fx.things.get(A,k);fx.add(m,(t,dt,m)=>{m.position.set(this.F[v].x-s*.5,.62,.05);m.rotation.set(0,s>0?Math.PI/2:-Math.PI/2,0)},.24)});this.wait(.05)}else{this.ground(this.P[v].x,.5);this.wait(.12)}
    this.smack(a,v,.6,{part:d[1],pose:'curl',ang:1.4});this.wait(.04);this.fly(v,e[v].x,e[v].y,.4,{arc:k==='quake'?1.3:.7});this.num(v,'spin',-s*6.283,.37);this.unspin(v,.38);this.pose(v,k==='quake'?'down':'land',44,.37);this.pose(a,'idle',12,.15);this.wait(k==='quake'?.52:.42)}
  // from above: what falls depends on whose super it is
  hit_drop(b: Beat){const{a,b:v}=b,s=this.dir(a),A=this.F[a],k=b.m.prop!,c=bits(b.m),x=clamp(this.P[v].x,-3,3),e=b.end,put=(m: THREE.Object3D,fn: (t: number,dt: number,m: THREE.Object3D) => boolean | void,life: number)=>fx.add(m,fn,life);
    this.pose(a,k==='notes'?'call':'win',20);this.go(v,{x,y:0},.1);this.pose(v,'guard',40);this.fx(0,()=>{this.shot({r:6.4,y:1.1,a:.12*s,x,ty:1.9,t:2});this.dim(.62,1.8)});
    const rain=(kind: Prop | 'note',n: number,gap_: number,sz: number,parts: number[],pw: number)=>{for(let i=0;i<n;i++){const ox=(i%2?1:-1)*(1.25-i*.17),h=kind==='beams'?1.3*sz:.4*sz;this.fx(0,()=>{const m=fx.things.get(A,kind,i),at=.17,tilt=rnd(-.3,.3);m.scale.setScalar(sz);put(m,(t,dt,m)=>{const p=Math.min(1,t/at);m.position.set(x+ox,h+(1-p)*7,-.25-i*.05);m.rotation.set(kind==='beams'?0:t<at?t*9:at*9,i,tilt)},1.5-i*gap_)});this.wait(.17);this.smack(a,v,.4,{part:parts[i],pose:i%2?'hurt':'hurt2'});this.ground(x+ox*.9,.3);this.wait(gap_-.05)}};
    const up=()=>{this.pose(v,'star',50);this.go(v,{x,y:1.2},.2);this.wait(.16)},end=(hit: number,lift=1.2)=>{this.smack(a,v,1,{part:hit,pose:'curl',ang:1.57});this.wait(.05);this.fly(v,e[v].x,0,.46,{arc:lift,ease:'lin'});this.num(v,'spin',-s*6.283,.44);this.unspin(v,.45);this.pose(v,'down',50,.44);this.pose(a,'win',12,.1);this.wait(.46);this.ground(e[v].x,.4);this.wait(.14)};
    if(k==='beams'||k==='boxes'){const d=this.shareOf(b,[2,2,2,2,2,6]);this.ground(x,.8);this.wait(.1);rain(k,5,.13,k==='boxes'?.85:1,d,.4);this.fx(0,()=>{const m=fx.things.get(A,k==='boxes'?'cake':'beams');m.scale.setScalar(k==='boxes'?4:1.7);put(m,(t,dt,m)=>{const p=Math.min(1,t/.26);m.position.set(x,(k==='boxes'?1.1:.7)+(1-p*p)*7.5,.1);if(k==='beams')m.rotation.z=1.45;return t<.62},.7)});this.wait(.26);this.ground(x,1.3);end(d[5])}
    else if(k==='stamp'){const d=this.shareOf(b,[1,1,8]);this.pose(v,'dizzy',30);this.fx(0,()=>{for(let n=0;n<3;n++)fx.put(fx.rings,vA.set(x,.05,0).clone(),{size:3.4,flat:1,col:HOT.red,life:.6,wait:n*.16,thick:.3});this.ev('windup',{a})});this.wait(.5);this.fx(0,()=>{const m=fx.things.get(A,k);m.scale.setScalar(1.25);put(m,(t,dt,m)=>{const p=Math.min(1,t/.16),out=clamp((t-.75)*3,0,1);m.position.set(x,(1-p*p*p)*9+out*out*9,.0)},1.05)});this.wait(.15);this.pose(v,'down',90);this.smack(a,v,.9,{part:d[0]+d[1],pose:'down',ang:-1.57});this.ground(x,1.5);this.fx(0,()=>{for(let n=0;n<3;n++)fx.put(fx.wedges,vA.set(x,.7,.4).clone(),{size:2.6+n*.7,ang:n,col:HOT.red,col2:HOT.gold,life:.5,wait:n*.05})});this.shout(a,'APPROVED!',.8);this.wait(.62);end(d[2],1.5)}
    else if(k==='notes'){const d=this.shareOf(b,[1,1,1,1,1,1,4]);up();for(let n=0;n<6;n++){this.fx(0,()=>{A.mid(vA);vA.y+=.6;fx.put(fx.rings,vA.clone(),{size:4.2,col:n%2?HOT.pink:HOT.cyan,life:.5,thick:.3});const m=fx.things.get(A,'note'),y=rnd(.8,2.2),x0=A.x+s*.4;put(m,(t,dt,m)=>{const p=Math.min(1,t/.2);m.position.set(x0+(x-x0)*p,1.7+(y-1.7)*p+Math.sin(t*30)*.1,.3);m.rotation.z=Math.sin(t*20)*.4},.22);this.lines(.6,.16,s,0);this.ev('release',{a,b:v});this.ev('flourish',{a,power:n,note:'fx.wail'})});this.wait(.12);this.smack(a,v,.28,{part:d[n],pose:n%2?'star':'hurt2'});this.go(v,{y:1+n*.1},.06)}this.shout(a,'♪ AAAAAH! ♪',.5);this.wait(.2);this.fx(0,()=>{for(let n=0;n<4;n++)fx.put(fx.rings,vA.set(x,2,.2).clone(),{size:3+n,col:n%2?HOT.pink:HOT.white,life:.6,wait:n*.05,thick:.5})});end(d[6])}
    else if(k==='bigcat'){const d=this.shareOf(b,[1,1,1,1,6]);up();for(let n=0;n<4;n++){const w=n%2?1:-1;this.fx(0,()=>{const m=fx.things.get(A,'cat');m.scale.setScalar(1.5);put(m,(t,dt,m)=>{const p=t/.2;m.position.set(x+w*(3-p*6),1.9+Math.sin(p*3)*.6,.2);m.rotation.y=w>0?-Math.PI/2:Math.PI/2},.2);this.ev('dash',{a})});this.wait(.1);this.smack(a,v,.3,{part:d[n],pose:n%2?'curl':'star'});this.wait(.08)}this.fx(0,()=>{this.slowmo(.4,.3);const m=fx.things.get(A,k);put(m,(t,dt,m)=>{const p=Math.min(1,t/.34);m.position.set(x-s*5*(1-p)+s*Math.max(0,t-.34)*9,4.6-3*p,-.2);m.rotation.set(0,s>0?Math.PI/2:-Math.PI/2,-s*.45);if(dt>0)fx.burst(m.position.clone(),4,{v:4,col:c,size:.12,life:.6,g:0})},.9)});this.wait(.32);end(d[4],1.5)}
    else{const n=9,d=this.shareOf(b,[...Array(n).fill(1),5]);this.fx(0,()=>{const m=fx.things.get(A,'wheel'),x0=A.x+s*.8;m.scale.setScalar(1.5);put(m,(t,dt,m)=>{const p=Math.min(1,t/.2);m.position.set(x0+(x-s*.55-x0)*p*p,.8+Math.sin(p*3.14)*.8+(t>.2?.35:0),.15);m.rotation.y=Math.PI/2;m.rotation.x+=dt*30;if(dt>0)fx.burst(m.position.clone(),3,{dir:s>0?2.5:.6,wide:1.4,v:10,col:c,size:.08,life:.35,g:6})},1.12)});this.wait(.2);this.pose(v,'star',50);this.go(v,{y:.5},.2);for(let q=0;q<n;q++){this.smack(a,v,.2,{part:d[q],pose:q%2?'hurt':'star',h:rnd(-.3,.5)});if(q%3===0)this.fx(0,()=>this.cb.jolt?.(1));this.wait(.085)}this.wait(.1);end(d[n])}}
  // the running supers: through them and back again with whatever is in hand
  ram(b: Beat){const{a,b:v}=b,A=this.F[a],cart=b.m.prop!=='chair'&&A.who==='hoardencia',n=4,d=this.shareOf(b,[1,1,1,1,4]),x=clamp(this.P[v].x,-2.6,2.6),e=b.end,s0=this.dir(a);let s=s0;
    this.fx(0,()=>{this.dim(.6,1.6);this.shot({r:6,a:.12,y:1.2,x,t:1.7});if(cart){const m=fx.things.get(A,'cart');fx.add(m,(t,dt,m)=>{m.position.set(A.x+A.face*.85,A.y+.62,.1);m.rotation.y=A.face>0?Math.PI/2:-Math.PI/2},1.25)}});
    for(let k=0;k<n;k++){this.dash(a,x+s*2.1,0,.15,{face:s,pose:cart?'grab':'dash'});this.wait(.065);this.smack(a,v,.45,{part:d[k],pose:k%2?'curl':'star'});this.fx(0,()=>{if(!cart){for(let q=0;q<2;q++){const m=fx.things.get(A,'chair'),w=vC.set(s*rnd(2,6),rnd(3,7),rnd(-1,2)).clone();m.position.set(x+rnd(-.4,.4),.6,rnd(-.3,.3));fx.add(m,(t,dt,m)=>{w.y-=15*dt;m.position.addScaledVector(w,dt);if(m.position.y<.2){m.position.y=.2;w.y*=-.4}m.rotation.z-=s*dt*10;m.rotation.x+=dt*6},1)}}else fx.burst(vA.set(x,1,.2).clone(),14,{v:9,col:[HOT.gold,HOT.paper],size:.1,life:.6,g:12,sp:14})});this.go(v,{x:x+s*.15,y:.3+k*.22},.08);this.wait(.17);s=-s}
    this.dash(a,x-s*.8,0,.12,{face:s});this.wait(.1);this.pose(a,'low',70);this.fx(0,()=>{this.slowmo(.3,.28);this.F[a].white=1});this.wait(.1);this.fx(0,()=>{this.F[a].white=0});this.pose(a,cart?'upper':'smash',110);this.swing(a,{size:2,sq:1.1,a0:-1.5,sweep:3.4,thick:.6,trail:'foreR'});this.wait(.04);this.smack(a,v,1,{part:d[n],pose:'curl',ang:1.2});this.ground(x,.9);this.wait(.05);this.fly(v,e[v].x,0,.5,{arc:1.7,ease:'lin'});this.num(v,'spin',-s*12.566,.48);this.unspin(v,.49);this.pose(v,'down',50,.48);this.go(a,{x:e[a].x,y:0},.4,'io',0,.1);this.wait(.5);this.ground(e[v].x,.5);this.wait(.14)}
  hit_gust(b: Beat){const{a,b:v}=b,s=this.dir(a),d=this.shareOf(b,[1,1,2]),e=b.end;this.smack(a,v,.3,{part:d[0]});this.fx(0,()=>this.lines(1,.5,s,.12));this.wait(.05);this.fly(v,this.P[v].x+s*.8,1.3,.16);this.num(v,'spin',s*12.566,.62);this.wait(.15);this.smack(a,v,.2,{part:d[1],pose:'curl2'});this.wait(.06);this.smack(a,v,.5,{part:d[2],pose:'curl'});this.wait(.04);this.fly(v,e[v].x,e[v].y,.42,{arc:.5});this.unspin(v,.43);this.pose(v,'land',44,.38);this.pose(a,'idle',12,.15);this.wait(.42)}

  superIntro(b: Beat){const a=b.a,s=this.dir(a);
    if(!this.ghost&&!fx.still&&this.cb.film?.(a,b.m.id)){this.pose(a,'call',60);this.fx(.12,()=>{this.cb.roll?.(a,b.m.id);this.ev('superStart',{a,b:b.b})});this.fx(.13,()=>{this.cb.jolt?.(2);this.lines(.7,.5,0,1,1)});this.wait(.3);return}
    this.fx(0,()=>{this.cb.jolt?.(2);this.shot({a:-s*.75,r:2.5,y:1.0,x:this.P0(a),t:.85,ty:1.3+this.F[a].y});this.lines(.8,.8,0,1,1)});this.pose(a,'call',30);this.own(a,b.m,.56,{follow:.28});this.flashOut(a,.8);this.shout(a,b.m.name,1.1);
    this.fx(.05,()=>{const f=this.F[a],c=colorOf(f);for(let k=0;k<3;k++)fx.put(fx.rings,f.mid(new V),{size:2.2,col:c[k%2],life:.5,wait:k*.13,thick:.25});});
    this.fx(.56,()=>{const f=this.F[a],c=colorOf(f);f.mid(vA);fx.put(fx.wedges,vA.clone(),{size:2.6,col:c[0],col2:c[1],life:.45});fx.burst(vA.clone(),40,{v:12,col:c,size:.09,life:.7,g:2});this.ev('superStart',{a,b:b.b});this.punch(.12,.08,f.x,1.2)});this.wait(.84)}
  P0(i: number){return this.F[i].x}
  hit_rush(b: Beat){if(b.m.id!=='allin'&&b.m.id!=='laundry')return this.ram(b); // vanish, then strike from every side while they never touch the ground
    const{a,b:v}=b,s=this.dir(a),soap=b.m.id==='laundry',H=10,w=Array(H).fill(1).concat(6),d=this.shareOf(b,w),e=b.end;let x=clamp(this.P[v].x,-3,3);
    this.dash(a,this.P[v].x-s*.85,this.P[v].y,.09);this.wait(.08);this.pose(a,'upper',100);this.smack(a,v,.5,{part:d[0],ang:1.4,d:.02,pose:'curl'});this.swing(a,{size:1.6,sq:1.2,a0:-1.5,sweep:3.2,trail:'foreR'});this.wait(.07);this.fly(v,x,1.7,.14);this.wait(.11);
    this.fx(0,()=>{this.dim(.7,1.6);this.shot({r:4.7,a:.15,t:2,y:1.9});this.lines(.55,1.3,0,1,1)});const ps: PoseName[]=['kick','jabR','axe','elbow','round','jabL','kickhi','cut','over'];
    for(let n=1;n<H;n++){const g=n*2.4+.4,ox=Math.cos(g)*1.05,oy=Math.sin(g)*.75,T=n<5?.105:.07;this.blink(a,x+ox,Math.max(.1,1.75+oy),{gone:.025,fast:1});this.face(a,ox>0?-1:1);this.pose(a,ps[n%9],140,.01);this.wait(.034);
      this.fx(0,()=>fx.put(fx.slashes,new V(x+ox*.35,2.65+oy*.3,.3),{size:1.35,ang:g+Math.PI,a0:-1.5,sweep:3.2,sq:.55,thick:.6,col:soap?HOT.soap:HOT.gold,col2:soap?HOT.violet:HOT.fire,life:.26}));if(soap)this.fx(0,()=>fx.burst(new V(x,2.6,.2),5,{v:4,col:HOT.soap,size:.1,life:.8,g:-1,drag:2,sp:3}));
      this.smack(a,v,.22,{part:d[n],pose:n%2?'curl2':'star'});this.go(v,{x:x-ox*.12,y:1.7+n*.05-oy*.05},.05);this.wait(T-.034)}
    // finisher from above
    this.blink(a,x-s*.25,3.0);this.face(a,s);this.pose(a,'over',80);this.pose(v,'star',50);this.fx(0,()=>{this.slowmo(.25,.32);this.shot({r:5.2,y:.6,a:-s*.3,t:.9});this.F[a].white=1});this.wait(.13);this.fx(0,()=>{this.F[a].white=0});this.pose(a,'smash',110);this.go(a,{y:2.35},.05,'in');this.swing(a,{size:2.2,a0:2.4,sweep:-3.8,sq:1.1,thick:.6,trail:'foreR'});this.wait(.045);this.smack(a,v,1,{part:d[H],pose:'curl',ang:-1.57});this.wait(.04);
    this.fly(v,x+s*.3,0,.09,{ease:'in'});this.wait(.09);this.ground(x+s*.3,1.3);this.pose(v,'down',60);this.wait(.16);this.go(v,{x:e[v].x,y:0},.5,'lin',.9);this.num(v,'spin',-s*6.283,.45);this.pose(v,'curl2',30);this.unspin(v,.46);this.pose(v,'land',40,.44);this.go(a,{x:e[a].x,y:0},.36,'in');this.pose(a,'land',50,.3);this.fx(.36,()=>this.dust(e[a].x,12));this.wait(.52)}
  hit_jackpot(b: Beat){const{a,b:v}=b,s=this.dir(a),d=this.shareOf(b,[2,2,2,1,1,1,1,5]),x=clamp(this.P[v].x,-3,3),e=b.end;
    this.pose(a,'call',30);this.fx(0,()=>{this.shot({r:6.4,y:1.1,a:.1,x,ty:1.9,t:1.9});this.dim(.62,1.7)});this.go(v,{x,y:0},.1);this.pose(v,'guard',40);
    [-1.15,1.15,0].forEach((o,n)=>{this.fx(0,()=>{const m=fx.reel(n===2?1.0:.85);const at=.2;fx.add(m,(t,dt,m)=>{const p=Math.min(1,t/at);m.position.set(x+o*1.35,(n===2?1.0:.85)+(1-p*p*p)*6+(n===2&&t>at?2.05+Math.sin(t*9)*.05:0)*clamp((t-at)*5,0,1),n===2?-.6:-.5);const lock=.62+n*.13;if(t<lock)m.rotation.z-=dt*30;else m.rotation.z+=(Math.round(m.rotation.z/6.2832)*6.2832-m.rotation.z)*Math.min(1,dt*30)},1.55-n*.2)});this.wait(.2);this.smack(a,v,n===2?.6:.45,{part:d[n],pose:n%2?'hurt':'hurt2'});this.ground(x+o*1.1,.4);this.wait(.06)});
    this.pose(v,'star',50);this.go(v,{y:1.2},.3);this.wait(.26);[0,1,2].forEach(n=>{this.fx(0,()=>{this.ev('flourish',{a});this.punch(.05,.03)});this.shout(a,['7','7 7','7 7 7'][n],.35);this.wait(.13)});
    for(let k=0;k<4;k++)this.fx(k*.06,()=>{for(let j=0;j<45;j++)fx.shard(vA.set(x+rnd(-1.6,1.6),rnd(.4,1.4),rnd(-.6,.8)),vB.set(rnd(-4,4),rnd(5,13),rnd(-2,3)).clone(),{col:j%5?HOT.gold:HOT.white,size:rnd(.09,.17),life:rnd(.8,1.5),g:15,drag:.6,sp:rnd(10,26)})});
    for(let n=0;n<4;n++){this.smack(a,v,.25,{part:d[3+n],pose:n%2?'curl':'star',h:rnd(-.4,.5)});this.go(v,{y:1.4+n*.25},.07);this.wait(.08)}
    this.smack(a,v,1,{part:d[7],pose:'curl',ang:1.57});this.fx(0,()=>{for(let k=0;k<3;k++)fx.put(fx.wedges,new V(x,2,.2),{size:2.4+k*.7,ang:k,col:HOT.gold,col2:HOT.fire,life:.5,wait:k*.06})});this.wait(.05);this.fly(v,e[v].x,0,.5,{arc:1.5,ease:'lin'});this.num(v,'spin',-s*12.566,.48);this.unspin(v,.49);this.pose(v,'down',50,.48);this.pose(a,'win',12,.1);this.wait(.5);this.ground(e[v].x,.4);this.wait(.14)}
  hit_town(b: Beat){const{a,b:v}=b,s=this.dir(a),W=['Uy!','Balita ko…','Weh?','Siya pala!','Grabe siya!'],d=this.shareOf(b,[1,1,1,1,1,4]),x=clamp(this.P[v].x,-3,3),e=b.end;
    this.pose(a,'elbow',20);this.go(v,{x,y:.5},.2);this.pose(v,'dizzy',30);this.fx(0,()=>{this.shot({r:6,y:1.5,a:-.1,x,ty:1.8,t:2});this.dim(.68,1.9)});
    W.forEach((w,n)=>{const g=n*1.257+.6,ox=Math.cos(g)*1.9,oy=1.75+Math.sin(g)*1.15;this.fx(0,()=>{const m=fx.bubble(w,1.7,n%2?'#ffd9ec':'#fff6e2');fx.add(m,(t,dt,m)=>{const k=Math.min(1,t*9),pull=clamp((t-(.95-n*.11))*7,0,1);m.position.set(x+ox*(1-pull),oy+(1.5-oy)*pull,.4);const u=1.7*k*(1-pull*.55);m.scale.set(u,u*.586,1);return pull<1},3);this.ev('release',{a,b:v})});this.pose(v,n%2?'hurt':'dizzy',30);this.face(v,n%2?1:-1);this.wait(.11)});
    this.wait(.42);for(let n=0;n<5;n++){this.fx(0,()=>{fx.put(fx.wedges,new V(x+rnd(-.3,.3),1.7+rnd(-.3,.3),.4),{size:1.3,ang:n,col:HOT.pink,col2:HOT.violet,life:.25})});this.smack(a,v,.28,{part:d[n],pose:n%2?'star':'curl'});this.go(v,{y:.7+n*.16},.06);this.wait(.1)}
    this.smack(a,v,1,{part:d[5],pose:'curl'});this.fx(0,()=>{const m=fx.bubble('CONFIRMED!',3.3,'#ffe27a');fx.add(m,(t,dt,m)=>{const k=Math.min(1,t*14),u=3.3*(1+Math.exp(-t*14)*.7);m.position.set(x,2.5,.9);m.scale.set(u*k,u*k*.586,1);m.material.rotation=.09;m.material.opacity=clamp((.85-t)*5,0,1)},.85);fx.put(fx.wedges,new V(x,1.8,.2),{size:3,col:HOT.pink,col2:HOT.violet,life:.5})});this.wait(.05);this.fly(v,e[v].x,0,.46,{arc:1.3,ease:'lin'});this.num(v,'spin',-s*6.283,.44);this.unspin(v,.45);this.pose(v,'down',50,.44);this.pose(a,'win',12,.1);this.wait(.46);this.ground(e[v].x,.4);this.wait(.14)}

  /* ---------- attacks that get stopped ---------- */
  incoming(b: Beat){const st=b.m.style!;if(b.m.kind==='super')this.superIntro(b);if(FAR.includes(st))this.shoot(b);else if(st==='jackpot'||st==='town'||st==='drop'){this.shootBig(b)}else if(st==='late'){this.strike(b);const s=this.dir(b.a);this.dash(b.a,this.P[b.b].x-s*.8,this.P[b.b].y,.07,{pose:'cut'});this.swing(b.a,{size:1.8,sq:.2,a0:-2.5,sweep:5,col:HOT.white});this.wait(.05)}else if(st==='rush'){this.dash(b.a,this.P[b.b].x-this.dir(b.a)*.85,this.P[b.b].y,.09);this.wait(.08)}else this.strike(b)}
  shootBig(b: Beat){if(b.m.style==='drop'){const x=this.P[b.b].x,A=this.F[b.a],k=b.m.prop!;this.fx(0,()=>{for(let n=0;n<(k==='stamp'||k==='bigcat'?1:3);n++){const m=fx.things.get(A,k==='notes'?'note':k==='bigcat'?'cat':k,n),ox=k==='stamp'||k==='bigcat'?0:(n-1)*1.1;if(k==='bigcat')m.scale.setScalar(2);fx.add(m,(t,dt,m)=>{const p=Math.min(1,t/.26);m.position.set(x+ox,(k==='stamp'?1.9:1.5)+(1-p*p)*5,.1);if(t>.26&&!m.userData.b){m.userData.b=1;fx.burst(m.position.clone(),18,{v:9,col:bits(b.m),size:.1,life:.6,g:9,sp:12})}},.34)}});this.wait(.26);return}const x=this.P[b.b].x,j=b.m.style==='jackpot';this.fx(0,()=>{for(let n=0;n<3;n++){const m=j?fx.reel(.7):fx.bubble(['Uy!','Weh?','Grabe!'][n],1.6);const ox=(n-1)*1.1;fx.add(m,(t,dt,m)=>{const p=Math.min(1,t/.26);m.position.set(x+ox,1.4+(1-p*p)*5,.1);if(j)m.rotation.z-=dt*30;if(t>.26&&!m.userData.b){m.userData.b=1;fx.burst(m.position.clone(),22,{v:9,col:j?[HOT.gold]:[HOT.pink,HOT.violet],size:.1,life:.6,g:9,sp:12})}},.3)}});this.wait(.26)}
  do_block(b: Beat){this.incoming(b);const{a,b:v}=b,s=this.dir(a),phys=b.m.kind==='strike'||b.m.style==='rush',n=b.m.kind==='super'?6:b.m.heavy?1:3,ps: PoseName[]=['jabL','kick','elbow','round','axe','jabR'],T=this.P[v];
    this.pose(v,b.vs.h==='low'?'guardlo':'guard',90);for(let k=0;k<n;k++){const big=k===n-1;if(k&&phys){this.pose(a,ps[k%6],120);this.swing(a,{size:.95,sq:.4,life:.18})}this.wait(.03);
      this.fx(0,()=>{const f=this.F[v];f.mid(vA);vA.x-=s*.42;vA.y+=.3;const p=vA.clone();fx.put(fx.slashes,p,{size:big?1.15:.75,ang:s>0?Math.PI:0,a0:-1.3,sweep:2.6,thick:.35,col:HOT.cyan,col2:HOT.blue,life:.24});fx.burst(p,big?20:9,{dir:s>0?Math.PI:0,wide:2.2,v:8,col:[HOT.cyan,HOT.white],size:.06,life:.35});this.ev('block',{a,b:v});f.squash=.12;f.flash=.35;this.hold(big?.09:.04);this.punch(big?.07:.03,big?.06:.02,p.x,p.y);if(big){fx.put(fx.rings,p,{size:1.7,col:HOT.cyan,life:.3});this.cb.hit?.(a,v,b.dmg,0,p,.1);this.cb.note?.(v,'Blocked')}});
      T.x+=s*.12;this.go(v,{x:T.x},.05);if(phys)this.go(a,{x:T.x-s*.9},.05);this.wait(.07)}
    this.go(v,{x:b.end[v].x},.3);this.fx(0,()=>this.dust(this.F[v].x,10,s));this.go(a,{x:b.end[a].x,y:0},.26,'hang',phys?.5:0);if(phys){this.pose(a,'back',36);this.num(a,'spin',s*6.283,.25);this.unspin(a,.26);this.pose(a,'land',44,.24)}this.wait(.32)}
  do_parry(b: Beat){this.incoming(b);const{a,b:v}=b,s=this.dir(a),phys=b.m.kind==='strike'||b.m.style==='rush';
    this.pose(v,'parry',160);this.own(v,b.vs,.05,{follow:.14,from:.25});this.wait(.02);
    this.fx(0,()=>{const f=this.F[v];f.mid(vA);vA.x-=s*.4;vA.y+=.35;const p=vA.clone();f.white=1;this.ev('parry',{a,b:v});if(f.look.ride)this.ev('flourish',{a:v,note:'fx.horn'});this.dim(.86,.42);this.hold(.26);fx.put(fx.wedges,p,{size:2.7,ang:rnd(0,6),col:colorOf(f)[0],col2:colorOf(f)[1],life:.55});fx.put(fx.rings,p,{size:2.6,col:HOT.white,life:.4});parryBurst(fx,p,shardPal(f.who,colorOf(f)));fx.burst(p,46,{v:11,col:[colorOf(f)[0],colorOf(f)[1],HOT.white],size:.09,life:.7,g:0,drag:2.6});this.shot({r:3.9,a:s*.45,y:1.3,t:.7});this.punch(.13,.07,p.x,p.y);this.cb.note?.(v,'Parry!');this.impact(.06)});
    this.wait(.07);this.fx(.03,()=>{this.F[v].white=0});
    if(phys){ // the counter: one clean push that sends them tumbling
      this.pose(a,'star',70);this.wait(.1);this.pose(v,'kick',90);this.swing(v,{size:1.3,sq:.4,col:HOT.cyan,col2:HOT.blue,trail:'footR'});this.wait(.05);this.fx(0,()=>{const f=this.F[a];f.flash=.6;f.mid(vA);fx.burst(vA.clone(),14,{v:8,col:HOT.cyan});this.ev('hit',{a:v,b:a,power:.3,combo:1});this.punch(.06,.05,f.x,1)});this.fly(a,b.end[a].x-s*.2,0,.36,{arc:.9});this.num(a,'spin',s*6.283,.34);this.unspin(a,.35);this.pose(a,'dizzy',30,.36);this.wait(.4)}
    else this.wait(.24)}
  do_dodge(b: Beat){const{a,b:v}=b,s=this.dir(a),x=this.P[v].x,phys=['strike','grab'].includes(b.m.kind)||b.m.style==='rush';this.incoming(b);
    this.fx(0,()=>{fx.after(this.F[v],.6,.85);fx.after(this.F[v],.45,.6,1);this.slowmo(.22,.26);this.dim(.45,.3);this.ev('dodge',{a,b:v});this.cb.note?.(v,'Dodged!')});
    if(phys){this.pose(v,'lean',90);this.go(v,{z:.75},.05);this.go(a,{x:x+s*.35},.12);this.pose(a,'cut',60);this.swing(a,{size:1.4,sq:.3});this.wait(.1);this.blink(v,b.end[v].x,0);this.go(v,{z:0},.02);this.go(a,{x:b.end[a].x,y:0},.16);this.face(v,Math.sign(b.end[a].x-b.end[v].x));this.pose(v,'land',60,.05);this.wait(.24)}
    else{this.pose(v,'ball',70);this.blink(v,x-s*.4,1.4,{gone:.06});this.num(v,'spin',-s*6.283,.3);this.go(v,{x:b.end[v].x,y:0},.32,'in',0,.07);this.unspin(v,.38);this.pose(v,'land',60,.36);this.wait(.42)}}
  do_side(b: Beat){const{a,b:v}=b,s=this.dir(a);this.go(v,{z:1.15},.16,'out',.1,Math.max(0,b.m.style==='slam'?.24:.02));this.pose(v,'slide',50,.02);this.incoming(b);this.fx(0,()=>{fx.after(this.F[v],.4,.7);if(['strike','grab'].includes(b.m.kind))this.ev('miss',{a,b:v});this.cb.note?.(v,'Sidestep!')});if(b.m.style==='slam')this.ground(this.P[v].x-s*.4,.7);this.wait(.16);this.go(v,{x:b.end[v].x,z:0},.22,'io');this.go(a,{x:b.end[a].x,y:0},.2);this.wait(.24)}
  do_jump(b: Beat){const{a,b:v}=b,s=this.dir(a),up={...this.P[v]},phys=['strike','grab'].includes(b.m.kind);this.P[v]={x:up.x,y:0};
    this.fx(.05,()=>{this.cb.note?.(v,'Over it!');this.slowmo(.4,.2);this.shot({y:.7,a:.2,r:5.4,t:.7})});this.pose(v,'ball',60);this.num(v,'spin',-s*12.566,.42);this.unspin(v,.43);this.pose(v,'air',40,.42);if(!this.ghost)for(let k=1;k<6;k++)this.at(k*.07,()=>fx.after(this.F[v],.2,.4));
    if(phys){this.dash(a,b.end[a].x,0,.13);this.wait(.1);this.pose(a,'cut',60);this.swing(a,{size:1.4,sq:.3,trail:'footR',miss:true});this.wait(.34)}else{this.shoot(b);this.wait(.2)}
    this.P[v]=up;this.go(v,{x:b.end[v].x,y:b.end[v].y},.1);this.wait(.06)}
  do_short(b: Beat){const{a}=b,s=b.sd||this.dir(a);if(s!==this.dir(a))this.face(a,s);if(['strike','grab'].includes(b.m.kind)||b.m.style==='rush'){if(b.m.kind==='super')this.superIntro(b);const x=b.end[a].x;if(b.m.style==='slam'){this.go(a,{x,y:0},.4,'lin',2.2);this.pose(a,'over',50);this.num(a,'spin',-s*6.283,.32);this.unspin(a,.33);this.pose(a,'smash',70,.33);this.swing(a,{d:.34,size:1.6,a0:2.2,sweep:-3.3,sq:1,miss:true});this.wait(.4);this.ground(x+s*.4,.5)}else{this.dash(a,x,0,.13);this.wait(.11);this.pose(a,'cut',70);this.swing(a,{size:1.4,sq:.35,trail:'foreR',miss:true})}this.wait(.26)}
    else{this.shoot(b,this.P[a].x+s*Math.min(b.m.range,6)*.9);this.wait(.2)}}

  /* ---------- clock ---------- */
  tick(dt: number){if(this.done)return 0;let k=1;
    if(this.stop>0){this.stop-=dt;k=.02}else if(this.slowT>0){this.slowT-=dt;k=this.slow}
    if(fx.still)k=1;let top=0;for(const q of this.tw)for(const n of ['spin','whirl'])if(n in q.b)top=Math.max(top,Math.abs(q.b[n]-q.a[n])/q.d);this.give+=(clamp(27/Math.max(top,1),.58,1)-this.give)*(1-Math.exp(-dt*22));const d=dt*k*(this.rate||1)*this.give;this.t+=d;
    while(this.q.length&&this.q[0][0]<=this.t)this.q.shift()![1]();
    for(let i=this.tw.length-1;i>=0;i--){const q=this.tw[i];q.t+=d;const p=q.d>0?Math.min(1,q.t/q.d):1,e=q.e(p);if(q.fn)q.fn(e);for(const n in q.b)(q.f as unknown as Record<string,number>)[n]=q.a[n]+(q.b[n]-q.a[n])*e;if(q.arc)q.f.y=(q.a.y!==undefined?q.a.y+(q.b.y-q.a.y)*e:0)+q.arc*4*p*(1-p);if(p>=1)this.tw.splice(this.tw.indexOf(q),1)}
    for(const f of this.F){f.update(d);f.flash=Math.max(0,f.flash-dt*9)}
    if(this.t>=this.end&&!this.q.length){this.done=true;this.cb.done?.()}
    return d}
}
return Show;
}
export type Show = InstanceType<ReturnType<typeof showKit>>;
