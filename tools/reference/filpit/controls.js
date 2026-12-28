/* Pixel icons, aim wheels, sliders and switches for the move panel. */
self.Controls=(()=>{
const COL={Defense:'#f4f1ea',Super:'#7fdcff',Special:'#ff4038',Attack:'#ffd21f',Movement:'#f4f1ea',Control:'#f4f1ea'};
const o=(x,y,r)=>`M${x-r} ${y}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0`;
/* s = stroked path, f = filled path, on a 16 by 16 grid; drawn once, then hardened into pixels */
const I={
guard:{s:'M3 3H13V8Q13 12 8 14Q3 12 3 8Z',f:'M3 3H13V7H3Z'},guardlo:{s:'M3 3H13V8Q13 12 8 14Q3 12 3 8Z',f:'M3 8H13Q13 12 8 14Q3 12 3 8Z'},
dodge:{s:'M12.5 11A5.5 5.5 0 1 1 12 4.5',f:'M9.5 6H15V.5Z'},burst:{s:'M8 1V4M8 12V15M1 8H4M12 8H15M3 3L5 5M11 11L13 13M13 3L11 5M5 11L3 13',f:o(8,8,2.4)},
hustle:{s:'M8 6V10M8 7L3 3M8 7L13 5M8 10L4 14.5M8 10L12 14',f:o(8,3.4,2.1)},parry:{s:'M2 13L9 6M7 13L2 8M11 1V4M15 5H12M14 2L12 4',f:'M7 4L12 9L9 9L7 7Z'},
bonus:{s:'M8 14V6M3 14V11M13 14V11',f:'M8 1L13 7H3Z'},jackpot:{s:'M2 3.5H13L7 14',f:'M2 2H14V5H2Z'},allin:{s:'M3 14H13M8 1V3M2 3L3.5 4.5M14 3L12.5 4.5',f:'M4 5H12V7H4ZM4 8.5H12V10.5H4ZM4 12H12V14H4Z'},
town:{f:'M1 1H10V7H6L3 10V7H1ZM7 9H15V14H14V16L11.5 14H7Z'},laundry:{s:'M4 2H12V14H4ZM5 6H11M5 8.5H11M5 11H11',f:o(14,3,1.2)+o(2,12,1.2)},
ic:{s:'M8 1V15M1 8H15M3 3L13 13M13 3L3 13',f:o(8,8,1.8)},
reel:{s:o(8,8,6.4),f:'M5 4H11V6.5L8.7 12H6L8.4 6.6H5Z'},coins:{f:o(3.5,12.5,2.6)+o(9,8,2.6)+o(13.4,3.2,2.2)+'M1 5H5V6.5H1ZM6 1.5H9V3H6Z'},rumor:{f:'M1 2H15V11H8L4 15V11H1ZM4 5.5V7.5H6V5.5ZM7 5.5V7.5H9V5.5ZM10 5.5V7.5H12V5.5Z',eo:1},gust:{s:'M1 5H10Q13 5 13 3Q12 1 10 2M1 8H14M1 11H9Q12 11 11 13.5Q9 15 8 13'},
trap:{s:o(8,6,3.6)+'M2 13H14M5 15H11'},boost:{f:'M9 0L3 9H7L6 16L13 6H9Z'},
quick:{s:'M1 5H4M0 8H3M1 11H4',f:'M5 4H13L15 6V11L13 13H5Z'},mid:{s:'M3 2V7L8 11H15',f:'M11 9H15V13H9Z'},grab:{s:'M4 2V9Q4 14 8 14Q12 14 12 9V2M4 2L2 4M12 2L14 4'},heavy:{s:'M8 1V9M3 14H13',f:'M3 7H13L8 13Z'},late:{s:'M2 14L12 4M3 9L7 13',f:'M10 2H15V7Z'},
wait:{f:'M1 7H4V10H1ZM6.5 7H9.5V10H6.5ZM12 7H15V10H12Z'},step:{s:'M2 8H12',f:'M9 3L15 8L9 13Z'},dash:{s:'M1 5H9M1 11H9',f:'M8 1.5L14 5L8 8.5ZM8 7.5L14 11L8 14.5Z'},back:{s:'M14 12Q12 4 5 8',f:'M8 3V12L1 9Z'},side:{s:'M8 4V12',f:'M8 0L12 5H4ZM8 16L12 11H4Z'},jump:{s:'M5 14V7M11 14V7',f:'M5 2L8.5 7H1.5ZM11 2L14.5 7H7.5Z'},air:{s:'M4 3H14M1 6H10M5 9H15M2 12H11',c:'#d25ce6'}
};
const memo={};
function icon(id,cat){
  if(memo[id])return memo[id];const d=I[id]||I.wait,c=document.createElement('canvas');c.width=c.height=16;const g=c.getContext('2d',{willReadFrequently:true});g.lineWidth=1.8;g.strokeStyle=g.fillStyle='#fff';
  if(d.s)g.stroke(new Path2D(d.s));if(d.f)g.fill(new Path2D(d.f),d.eo?'evenodd':'nonzero');
  const q=g.getImageData(0,0,16,16),n=parseInt((d.c||COL[cat]).slice(1),16);for(let i=0;i<q.data.length;i+=4){const on=q.data[i+3]>105;q.data[i]=n>>16;q.data[i+1]=n>>8&255;q.data[i+2]=n&255;q.data[i+3]=on?255:0}g.putImageData(q,0,0);return memo[id]=c.toDataURL()}
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
const names=['right','up right','up','up left','left','down left','down','down right'];
const say=v=>{const l=Math.hypot(v.x,v.y);return l<.12?'none':names[(Math.round(Math.atan2(v.y,v.x)/(Math.PI/4))+8)%8]};
/* A round dial. Drag the dot, or use the arrow keys; double-click or Home returns it to rest. */
function wheel(label,get,set,o={}){
  const w=el('div','wheel'+(o.dim?' dim':'')),t=el('span','',label),b=el('div','dial');b.tabIndex=0;b.setAttribute('role','slider');b.setAttribute('aria-label',label);b.setAttribute('aria-valuemin',0);b.setAttribute('aria-valuemax',7);
  b.innerHTML='<svg viewBox="-50 -50 100 100" aria-hidden="true"><circle r="46"/><path d="M-46 0H46M0-46V46M-32.5-32.5L32.5 32.5M-32.5 32.5L32.5-32.5"/><line/><rect width="14" height="14"/></svg>';
  const dot=b.querySelector('rect'),ln=b.querySelector('line');
  const draw=()=>{const v=get(),x=v.x*40,y=-v.y*40;dot.setAttribute('x',x-7);dot.setAttribute('y',y-7);ln.setAttribute('x2',x);ln.setAttribute('y2',y);b.setAttribute('aria-valuetext',say(v));b.setAttribute('aria-valuenow',(Math.round(Math.atan2(v.y,v.x)/(Math.PI/4))+8)%8)};
  const put=(x,y,end)=>{let l=Math.hypot(x,y);if(o.free&&l<.22){x=y=0}else{if(l>1||!o.free){x/=l||1;y/=l||1}if(o.up&&y<.35){y=.35;x=Math.sign(x||1)*.937}}set({x,y},end);draw()};
  const at=(e,end)=>{const r=b.getBoundingClientRect();put((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2,end)};let down=false;
  b.onpointerdown=e=>{down=true;b.setPointerCapture(e.pointerId);at(e)};b.onpointermove=e=>{if(down)at(e)};b.onpointerup=e=>{if(down){down=false;at(e,true)}};b.onpointercancel=()=>{down=false};
  b.onkeydown=e=>{const k={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];if(k){const v=get();put(v.x+k[0]*.75,v.y+k[1]*.75,true);e.preventDefault()}else if(e.key==='Home'){put(...(o.free?[0,0]:[1,0]),true);e.preventDefault()}};
  if(o.free)b.ondblclick=()=>put(0,0,true);
  w.append(t,b);draw();return w}
function slider(label,q,get,set){const w=el('label','dist'),t=el('span','',label),r=el('input'),v=el('output');r.type='range';r.min=q.dist[0];r.max=q.dist[1];r.step=.1;r.value=get();v.textContent=get().toFixed(1)+' m';r.oninput=()=>{v.textContent=(+r.value).toFixed(1)+' m';set(+r.value)};w.append(t,r,v);return w}
function toggle(text,on,fn,o={}){const b=el('button','sw',text);b.type='button';b.setAttribute('aria-pressed',!!on);b.disabled=!!o.off;if(o.title)b.title=o.title;b.append(el('i'));b.onclick=()=>fn(b.getAttribute('aria-pressed')!=='true');return b}
/* The fighter's own resource, drawn as a tiny machine. */
function gauge(f,sym,color){const c=el('canvas','gauge');c.width=c.height=30;const g=c.getContext('2d'),R=(x,y,w,h,k)=>{g.fillStyle=k;g.fillRect(x,y,w,h)};
  if(f.who==='suga'){R(3,4,24,20,'#8a93a5');R(1,6,28,16,'#8a93a5');R(5,7,20,12,'#120d12');R(6,8,18,10,'#fff1cf');
    if(sym==='7'){R(11,9,8,2,'#d8362a');R(16,11,2,2,'#d8362a');R(14,13,2,4,'#d8362a')}else if(sym==='Bell'){R(14,9,2,1,'#c98a2a');R(12,10,6,4,'#f0a81e');R(11,14,8,2,'#f0a81e');R(14,16,2,1,'#c98a2a')}else{R(15,9,1,3,'#3f8a3a');R(12,11,3,1,'#3f8a3a');R(10,12,4,4,'#d8362a');R(16,12,4,4,'#d8362a')}
    for(let i=0;i<3;i++){R(6+i*7,21,5,5,'#120d12');R(7+i*7,22,3,3,i<f.stack?'#ffb52e':'#3b3f4c')}}
  else for(let i=0;i<3;i++){const x=[1,16,8][i],y=[3,3,16][i],k=i<f.stack?color:'#3b3f4c';R(x,y,13,8,k);R(x+1,y-1,11,10,k);R(x+2,y+9,3,2,k);if(i<f.stack)for(let j=0;j<3;j++)R(x+3+j*3,y+3,2,2,'#120d12')}
  c.setAttribute('role','img');return c}
return{icon,wheel,slider,toggle,gauge,el,COL}})();
