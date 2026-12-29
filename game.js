/* 일곱 번째 밤 - 게임 화면 (PixiJS). 규칙·AI는 engine.js 그대로 사용.
   카드·판·글자는 미리 그림(텍스처)으로 만들어 두고, PixiJS가 움직임·빛·효과를 맡음. 창이 세로로 길면 세로 화면, 가로로 넓으면 가로 화면 */
(async()=>{'use strict';
/* ===== 조절 값 ===== */
const CFG={lunge:170,back:240,hitWait:430,reveal:1050,foeGap:380,banner:1100,   // 연출 시간(ms)
  vol:.28};                                                                    // 효과음 크기 (0~1)
const R=.72, SERIF='"Noto Serif KR","Batang","바탕",serif', SANS='"Noto Sans KR","Malgun Gothic","맑은 고딕",sans-serif';
const E=Engine, BY=Object.fromEntries(CARDS.map(c=>[c.id,c])), EL=Object.keys(DECKS);
const COL={불:['#ff8a3c','#8a2410','#1d0906'],물:['#62b8ff','#15508f','#06111f'],숲:['#84d86e','#22602a','#071407'],대지:['#e3a85e','#70461a','#170d04'],
  금속:['#bccada','#4a586a','#0c1016'],빛:['#ffe07a','#8f6e12','#1a1404'],암흑:['#bd8cf2','#4a2376','#0d0616'],무:['#ffd98a','#5a4422','#0b0a14']};
const GRADE={커먼:'#b8bcc4',언커먼:'#5fd47e',레어:'#5aa8ff',에픽:'#d65ad0',전설:'#ffd24a'};   /* 등급 표시 색: 회색·초록·파랑·자주·금 (오른쪽 위 다이아, 등급 칩, 아래 보석) */
const COVER={불:'U747',물:'U527',숲:'U725',대지:'U414',금속:'U470',빛:'U468',암흑:'U622'};
/* 덱 편성·뽑기 화면(meta.js)에서 쓰는 카드 그림 한 장 */
function cardCanvas(c,z=1){const v=document.createElement('canvas');v.width=Math.ceil(308*z);v.height=Math.ceil(432*z);const k=v.getContext('2d'),d=()=>{k.setTransform(z,0,0,z,0,0);k.clearRect(0,0,308,432);face(k,c)};
  Promise.all([c.pic?load(c.id):0,c.kind==='유니트'&&c.el!=='무'?load('bg_'+c.el):0]).then(d);return v}
function backCanvas(z=1){const v=document.createElement('canvas');v.width=Math.ceil(308*z);v.height=Math.ceil(432*z);const k=v.getContext('2d');k.setTransform(z,0,0,z,0,0);back(k);if(!pic('back'))load('back').then(()=>{if(pic('back')){k.clearRect(0,0,308,432);back(k)}});return v}
const STYLE={불:'빠르게 몰아쳐 끝냄',물:'얼리고 약하게 만듦',숲:'모일수록 강해짐',대지:'코인에 승부를 검',금속:'아이템으로 강해짐',빛:'막고 회복하며 버팀',암흑:'피를 빨고 되살림'};
const KW={속공:'낸 턴에 바로 공격합니다.',수호:'상대는 이 유니트부터 공격해야 합니다. 수호가 있는 동안 라이프도 공격받지 않습니다.',관통:'상대 DP를 무시합니다.',흡혈:'전투로 준 피해만큼 라이프를 회복합니다.',재생:'내 턴 시작마다 HP를 1 회복합니다.',보호막:'처음 받는 피해를 한 번 막습니다.',무리:'같은 속성의 다른 내 유니트 수만큼 AP가 오릅니다(최대 3).',장비숙련:'아이템을 장착하면 AP와 DP가 1씩 오릅니다.',연격:'한 턴에 두 번 공격합니다.',빙결:'다음 자기 턴에 공격하지 못합니다.',맹독:'전투로 피해를 준 유니트를 파괴합니다.',침묵:'능력과 효과가 모두 사라집니다.',휩쓸기:'유니트를 공격할 때 그 양옆 유니트에게도 AP의 절반(올림)만큼 피해를 줍니다.',분신:'AP 1 · HP 1의 복제 유니트. 죽으면 사라집니다.',코인:'싸울 때마다 던져 앞면 수만큼 능력이 바뀝니다.'};
const ICON={함정:new Path2D('M6 46h52M10 46l6-20 7 13 9-19 9 19 7-13 6 20M24 54h16'),아이템:new Path2D('M12 52 42 22 50 6l8 8-16 8M8 44l12 12M14 50l-6 8'),마법:new Path2D('M32 4l7 19 21 1-16 13 6 21-18-12-18 12 6-21L4 24l21-1z'),지형:new Path2D('M3 54 24 18l11 18 8-12 18 30zM17 30l7 5 6-6'),
  인첸트:(()=>{const p=new Path2D('M32 13 48 42H16zM32 51 16 22h32z');p.moveTo(59,32);p.arc(32,32,27,0,7);p.moveTo(51,32);p.arc(32,32,19,0,7);return p})()};
const TG=['dmg','weaken','freeze','destroy','buff','bounce','silence','gravedmg'];
const wait=ms=>new Promise(r=>setTimeout(r,ms)), clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), easeOut=x=>1-(1-x)*(1-x);

/* ===== 상태 ===== */
let W=0,H=0,VW=1600,VH=900,SC=1,OX=0,OY=0,DPR=1,now=0,L={};
let scene='load', g=null, me=0, foe=1, level=1, busy=false, sel=null, game=0, hover=null, btns=[], zones=[], mbtns=[];
let opt={mute:false}; try{Object.assign(opt,JSON.parse(localStorage.duel||'{}'))}catch{}
const save=()=>{try{localStorage.duel=JSON.stringify(opt)}catch{}};
const V={hand:[[],[]],units:new Map(),ghosts:[],parts:[],floats:[],casts:[],shake:0,banner:null,reveal:null,say:null,hero:[{f:0},{f:0}],modal:null,spawn:null,mull:null};
const mouse={x:-9,y:-9,down:false,sx:0,sy:0,moved:false,touch:false};
const tweens=[];
function tw(o,to,dur,ease=x=>x){return new Promise(r=>{const from={};for(const k in to)from[k]=o[k];tweens.push({o,from,to,dur,t:0,ease,r})})}

/* ===== 화면 크기에 따른 자리 (세로 900 기준의 가로 화면 / 가로 720 기준의 세로 화면) ===== */
function calcLayout(){W=innerWidth;H=innerHeight;DPR=Math.min(2.5,devicePixelRatio||1);const port=H>W*1.05;
  if(port){VW=720;VH=clamp(720*H/W,1180,1600)}else{VH=900;VW=clamp(900*W/H,1280,2200)}
  SC=Math.min(W/VW,H/VH);OX=(W-VW*SC)/2;OY=(H-VH*SC)/2;
  if(port){const r=50,fo=148,ex=Math.max(0,VH-1180),hh=230+Math.min(100,ex*.3),ho=104,hm=VH-.86*hh-66,top=ho+r+18,bot=hm-r-30,fm=clamp(bot-top-44-fo-60-44,184,300),blk=44+fo+60+fm+44,y0=top+Math.max(0,(bot-top-blk)/2);
    L={port,fhOpp:fo,fhMe:fm,gap:8,handH:hh,bigH:520,heroR:r,deckW:70,bandW:712,
      enchOpp:y0+17,rowOpp:y0+44+fo/2,mid:y0+44+fo+30,rowMe:y0+44+fo+60+fm/2,enchMe:y0+blk-17,
      heroMe:{x:VW/2,y:hm},heroOpp:{x:VW/2,y:ho},costMe:{x:150,y:hm-8},costOpp:{x:150,y:ho-8},deckMe:{x:VW-100,y:hm-16},deckOpp:{x:VW-100,y:ho-12},
      terr:{x:118,w:196},end:{x:VW-168,w:156,h:50},line:[226,VW-178],oppHand:{x:VW*.3,y:4,sp:26,s:.3},spread:VW-hh*R-24,
      mull:{title:118,sub:168,cols:3,s:1.2*230/hh,dx:216,y:[402,700],btn:880},topBtn:[['help',58,'규칙'],['mute',92,null],['quit',84,'그만두기']]}}
  else{const fh=200,r=66;
    L={port,fhOpp:fh,fhMe:fh,gap:16,handH:236,bigH:470,heroR:r,deckW:104,bandW:860,enchOpp:140,rowOpp:265,mid:382,rowMe:500,enchMe:640,
      heroMe:{x:140,y:520},heroOpp:{x:140,y:222},costMe:{x:140,y:520+r+34},costOpp:{x:140,y:222+r+34},deckMe:{x:VW-140,y:520},deckOpp:{x:VW-140,y:218},
      terr:{x:140,w:210,dy:15},end:{x:VW-235,w:190,h:58},line:[260,VW-260],oppHand:{x:VW/2,y:14,sp:46,s:.52},spread:VW*.5,
      mull:{title:150,sub:206,cols:9,s:1.32,dx:236*R*1.42,y:[440],btn:690},topBtn:[['help',84,'규칙'],['mute',104,null],['quit',100,'그만두기']]}}
  L.sayY=L.rowMe+L.fhMe/2+64;L.dropY=VH-L.handH*.64-30}
const heroPos=i=>i===me?L.heroMe:L.heroOpp, deckPos=i=>i===me?L.deckMe:L.deckOpp, costPos=i=>i===me?L.costMe:L.costOpp;
const FH=i=>Math.min(i===me?L.fhMe:L.fhOpp,((L.bandW-8)/Math.max(1,g?g.p[i].field.length:1)-L.gap)/R), FW=i=>FH(i)*R, HW=()=>L.handH*R;

/* ===== 그림 불러오기 ===== */
const IM={};
function load(n){if(IM[n]!==undefined)return IM[n].p;const m=new Image(),o=IM[n]={m,ok:false};o.p=new Promise(r=>{m.onload=()=>{o.ok=true;r()};m.onerror=()=>r()});m.src='img/'+n+'.webp';return o.p}
const pic=n=>IM[n]&&IM[n].ok?IM[n].m:null, cpic=c=>c.pic?pic(c.id):null;
const loadCards=cs=>Promise.all([...new Set(cs)].filter(c=>c.pic).map(c=>load(c.id)));

/* ===== 효과음 (파일 없이 즉석에서 만듦) ===== */
let AC=null,NB=null;const lastS={};
function audio(){if(AC||opt.mute)return;try{AC=new(window.AudioContext||window.webkitAudioContext)();NB=AC.createBuffer(1,AC.sampleRate,AC.sampleRate);const d=NB.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}catch{AC=null}}
function tone(type,f0,f1,dur,vol,delay=0){const t=AC.currentTime+delay,o=AC.createOscillator(),a=AC.createGain();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);
  a.gain.setValueAtTime(vol*CFG.vol,t);a.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(a).connect(AC.destination);o.start(t);o.stop(t+dur+.03)}
function noise(dur,vol,freq,delay=0){const t=AC.currentTime+delay,s=AC.createBufferSource(),f=AC.createBiquadFilter(),a=AC.createGain();s.buffer=NB;f.type='bandpass';f.frequency.value=freq;f.Q.value=.8;
  a.gain.setValueAtTime(vol*CFG.vol,t);a.gain.exponentialRampToValueAtTime(.0001,t+dur);s.connect(f).connect(a).connect(AC.destination);s.start(t);s.stop(t+dur+.03)}
const SFX={draw:()=>noise(.09,.5,2600),click:()=>tone('triangle',700,900,.05,.5),play:()=>{tone('sine',170,55,.18,1);noise(.12,.5,500)},spell:()=>{tone('sine',420,1100,.3,.6);tone('triangle',630,1500,.3,.3,.05)},
  swing:()=>noise(.13,.45,1400),hit:()=>{noise(.16,1,900);tone('square',200,60,.14,.5)},face:()=>{tone('sine',120,38,.4,1);noise(.25,.8,300)},death:()=>{tone('sawtooth',280,45,.38,.5);noise(.3,.5,700)},
  heal:()=>{tone('sine',520,780,.2,.5);tone('sine',780,1040,.22,.4,.1)},block:()=>tone('triangle',1300,900,.12,.6),freeze:()=>{tone('sine',1800,2400,.25,.35);noise(.2,.3,5000)},
  coin:()=>{tone('sine',1500,1900,.09,.5);tone('sine',1900,2300,.12,.4,.08)},turn:()=>{tone('triangle',440,440,.14,.6);tone('triangle',660,660,.22,.6,.13)},foe:()=>{tone('triangle',330,330,.14,.5);tone('triangle',247,247,.22,.5,.13)},
  win:()=>[523,659,784,1047].forEach((f,k)=>tone('triangle',f,f,.3,.7,k*.13)),lose:()=>[392,330,262,196].forEach((f,k)=>tone('triangle',f,f,.35,.7,k*.16)),no:()=>tone('square',150,110,.12,.35)};
function sfx(n){if(opt.mute||!AC)return;const t=performance.now();if(t-(lastS[n]||0)<70)return;lastS[n]=t;try{SFX[n]()}catch{}}

/* ===== 2D 그리기 도구 (텍스처를 만들 때만 씀) ===== */
function rr(k,x,y,w,h,r){k.beginPath();k.roundRect(x,y,w,h,r)}
function T(k,s,x,y,font,color,align='center',stroke,sw){k.font=font;k.textAlign=align;k.textBaseline='middle';if(stroke){k.lineJoin='round';k.lineWidth=sw||4;k.strokeStyle=stroke;k.strokeText(s,x,y)}k.fillStyle=color;k.fillText(s,x,y)}
const MC=document.createElement('canvas').getContext('2d');
function fit(k,s,maxW,weight,size,fam){let z=size;do{k.font=`${weight} ${z}px ${fam}`;if(k.measureText(s).width<=maxW)break;z-=1}while(z>size*.55);return k.font}
const WR=new Map();
function wrap(k,s,maxW,font){const key=font+'|'+maxW+'|'+s;let o=WR.get(key);if(o)return o;k.font=font;o=[];let line='';
  for(const w of s.split(' ')){const t=line?line+' '+w:w;if(k.measureText(t).width<=maxW){line=t;continue}if(line)o.push(line);line=w;
    while(k.measureText(line).width>maxW){let n=line.length-1;while(n>1&&k.measureText(line.slice(0,n)).width>maxW)n--;o.push(line.slice(0,n));line=line.slice(n)}}
  if(line)o.push(line);WR.set(key,o);return o}
function contain(k,im,x,y,w,h){const s=Math.min(w/im.naturalWidth,h/im.naturalHeight),dw=im.naturalWidth*s,dh=im.naturalHeight*s;k.drawImage(im,x+(w-dw)/2,y+h-dh,dw,dh)}
function cover(k,im,x,y,w,h,top=.5){const s=Math.max(w/im.naturalWidth,h/im.naturalHeight),sw=w/s,sh=h/s;k.drawImage(im,(im.naturalWidth-sw)/2,(im.naturalHeight-sh)*top,sw,sh,x,y,w,h)}
function lg(k,x0,y0,x1,y1,...st){const q=k.createLinearGradient(x0,y0,x1,y1);st.forEach((c,i)=>q.addColorStop(i/(st.length-1),c));return q}
function rg(k,x,y,r0,r1,...st){const q=k.createRadialGradient(x,y,r0,x,y,r1);st.forEach((c,i)=>q.addColorStop(i/(st.length-1),c));return q}
/* 카드 한 장을 (x,y) 중심에 폭 w로 그림 (판·창 그림 안에서 쓸 때). 카드 안 좌표는 300x420 */
function place(k,x,y,w,fn){k.save();k.translate(x,y);const z=w/300;k.scale(z,z);k.translate(-150,-210);fn(k);k.restore()}

/* ----- 카드 그림 ----- */
function body(k,c,big){const[l,m,d]=COL[c.el]||COL.무,unit=c.kind==='유니트';
  k.fillStyle='#0008';rr(k,4,8,300,420,16);k.fill();k.fillStyle=d;rr(k,0,0,300,420,16);k.fill();
  k.save();rr(k,6,6,288,408,11);k.clip();
  if(unit){const bg=c.el!=='무'&&pic('bg_'+c.el);if(bg)cover(k,bg,6,6,288,408);else legendBg(k,c)
    const im=cpic(c);if(im){if(big){k.shadowColor=l;k.shadowBlur=18}contain(k,im,8,big?54:46,284,big?250:300);k.shadowBlur=0}}
  else{k.fillStyle=lg(k,0,0,0,420,m,d);k.fillRect(0,0,300,420);k.fillStyle=rg(k,150,150,10,220,l+'44',l+'00');k.fillRect(0,0,300,420);k.strokeStyle=l+'14';k.lineWidth=1;k.beginPath();for(let i=-420;i<300;i+=22){k.moveTo(i,0);k.lineTo(i+420,420);k.moveTo(i+420,0);k.lineTo(i,420)}k.stroke();k.fillStyle=rg(k,150,210,120,300,'#0000','#000a');k.fillRect(0,0,300,420)}
  k.restore();return[l,m,d]}
/* 전설(무 속성) 배경: 밤하늘 + 금빛 햇살 + 별 */
function legendBg(k,c){let h=7;for(const ch of c.id||'x')h=(h*31+ch.charCodeAt(0))%9973;const rnd=()=>(h=(h*1103515245+12345)%2147483648)/2147483648;
  k.fillStyle=rg(k,150,170,10,330,'#4a3a78','#1c1838','#07070f');k.fillRect(0,0,300,420);
  k.save();k.translate(150,175);k.rotate(rnd()*.5);for(let i=0;i<14;i++){k.rotate(Math.PI/7);k.fillStyle=lg(k,0,0,0,-330,'#ffe9a044','#ffd76a00');k.beginPath();k.moveTo(0,0);k.lineTo(-16-(i%2)*10,-330);k.lineTo(16+(i%2)*10,-330);k.closePath();k.fill()}k.restore();
  k.fillStyle=rg(k,150,175,4,150,'#fff3c066','#ffd76a00');k.fillRect(0,0,300,420);
  for(let i=0;i<46;i++){const x=rnd()*300,y=rnd()*420,r=rnd()*1.5+.3;k.fillStyle=i%5?'#ffffffb0':'#ffe08ae0';k.beginPath();k.arc(x,y,r,0,7);k.fill()}
  k.fillStyle=lg(k,0,260,0,420,'#0000','#000b');k.fillRect(0,0,300,420)}
/* 등급별 카드 틀 (v0.3.3): 커먼 = 속성 색 민무늬, 언커먼 = 속성 색 + 잔무늬, 레어 = 고풍스러운 황동, 에픽 = 화려한 금, 전설 = 무지개 */
const GR5=['커먼','언커먼','레어','에픽','전설'],BRASS=['#f0dba8','#7a5c26'],GOLD=['#fff3b0','#d9941a'],PLAT=['#ffffff','#8d7fb8'],RAIN=['#ff7a8a','#ffc46a','#fff59a','#8dffa8','#7ad4ff','#c79aff','#ff8ae0','#ff7a8a'];
function dia(k,x,y,w,h){k.beginPath();k.moveTo(x,y-h);k.lineTo(x+w,y);k.lineTo(x,y+h);k.lineTo(x-w,y);k.closePath()}
function frame(k,c,l){const gi=Math.max(0,GR5.indexOf(c.grade));
  if(gi<2){if(gi){k.save();rr(k,6,6,288,408,11);k.clip();k.shadowColor='#3fd070';k.shadowBlur=18;k.strokeStyle='#3fd070aa';k.lineWidth=8;rr(k,4,4,292,412,13);k.stroke();k.stroke();k.restore()}k.strokeStyle=l;k.lineWidth=gi?3:2.5;rr(k,6,6,288,408,11);k.stroke();
    if(gi){k.save();k.globalAlpha=.75;k.setLineDash([2,6]);k.lineWidth=1.6;rr(k,12.5,12.5,275,395,7);k.stroke();k.restore();
      for(const[x,y,w,h]of[[6,210,5,11],[294,210,5,11],[150,414,11,5]]){k.fillStyle=l;dia(k,x,y,w,h);k.fill();k.strokeStyle='#0009';k.lineWidth=1;k.stroke()}}return}
  const[a,b]=gi>3?GOLD:gi>2?PLAT:BRASS,tint=gi===2?'#3f8cff':'#b44cff',met=lg(k,0,0,300,420,a,b,a,b,a);   /* 레어는 사파이어빛, 에픽은 보랏빛이 감돎 */
  k.save();rr(k,6,6,288,408,11);k.clip();if(gi>3){k.fillStyle=lg(k,0,0,300,420,'#fff0','#fff0',a+'40','#fff0','#fff0',a+'1c','#fff0');k.fillRect(0,0,300,420)}else{/* 틀 안쪽을 따라 고르게 감도는 빛 */k.shadowColor=tint;k.shadowBlur=gi>2?26:20;k.strokeStyle=tint+(gi>2?'cc':'aa');k.lineWidth=gi>2?12:9;rr(k,4,4,292,412,13);k.stroke();k.stroke()}k.restore();
  k.save();{k.shadowColor=gi>3?'#ffffff':tint;k.shadowBlur=gi>3?18:gi>2?16:11}k.strokeStyle=gi>3?lg(k,0,0,300,420,...RAIN):met;k.lineWidth=[0,0,4.5,6.5,8][gi];rr(k,6,6,288,408,11);k.stroke();k.restore();
  k.strokeStyle=gi>3?a:tint;k.lineWidth=gi>3?1.3:1.6;rr(k,13,13,274,394,7);k.stroke();
  if(gi===2){/* 고풍: 모서리 곡선 장식 + 징 */k.strokeStyle=met;k.lineWidth=2.2;for(const[x,y,r0]of[[13,13,0],[287,13,.5],[287,407,1],[13,407,1.5]]){k.beginPath();k.arc(x,y,20,r0*Math.PI,(r0+.5)*Math.PI);k.stroke();k.beginPath();k.arc(x,y,12,r0*Math.PI,(r0+.5)*Math.PI);k.stroke();
      k.fillStyle=rg(k,x-1,y-1,.5,5.5,'#fff','#2f7bff');k.beginPath();k.arc(x,y,5,0,7);k.fill();k.strokeStyle='#0009';k.lineWidth=1;k.stroke();k.strokeStyle=met;k.lineWidth=2.2}}
  if(gi>2){const z=gi>3?44:36;for(const sx of[1,-1])for(const sy of[1,-1]){k.save();k.translate(sx>0?5:295,sy>0?415:5);k.scale(sx,sy);k.fillStyle=lg(k,0,-z,z,0,a,b);k.beginPath();k.moveTo(0,0);k.lineTo(z,0);k.lineTo(z*.62,-z*.2);k.lineTo(z*.34,-z*.34);k.lineTo(z*.2,-z*.62);k.lineTo(0,-z);k.closePath();k.fill();k.strokeStyle='#0009';k.lineWidth=1;k.stroke();
      k.fillStyle=gi>3?'#fff':rg(k,z*.2-1,-z*.2-1,.5,5,'#fff','#b44cff');k.beginPath();k.arc(z*.2,-z*.2,gi>3?3.2:4.5,0,7);k.fill();k.restore()}
    for(const[x,y,w,h]of[[6,210,9,26],[294,210,9,26],[150,414,30,8]]){k.fillStyle=lg(k,x-w,y-h,x+w,y+h,a,b,a);dia(k,x,y,w,h);k.fill();k.strokeStyle='#0009';k.lineWidth=1;k.stroke()}
    if(gi===3){k.strokeStyle=a;k.lineWidth=1;rr(k,17,17,266,386,5);k.stroke()}}}
/* 등급 보석: 커먼 1개 ~ 전설 5개 (카드 아래 가운데). 색은 오른쪽 위 다이아와 같음 */
function gems(k,c){const gi=Math.max(0,GR5.indexOf(c.grade)),col=GRADE[c.grade]||'#bbb',n=gi+1,w=n*16+12;k.fillStyle='#0b0d13';rr(k,150-w/2,400,w,17,8.5);k.fill();k.strokeStyle=col;k.lineWidth=1.4;k.stroke();
  for(let i=0;i<n;i++){k.fillStyle=col;dia(k,150-(n-1)*8+i*16,408.5,5.5,6);k.fill()}}
function banner(k,c,l,m,d){k.fillStyle=lg(k,16,0,284,0,m,d);rr(k,16,14,268,38,6);k.fill();k.strokeStyle=l;k.lineWidth=1.6;k.stroke();
  k.fillStyle=rg(k,28,26,2,30,'#fff',l,m);k.beginPath();k.arc(34,33,25,0,7);k.fill();k.strokeStyle='#fff';k.lineWidth=2.6;k.stroke();
  T(k,c.cost,34,35,`900 31px ${SANS}`,'#fff','center','#0009',4);T(k,c.name,66,34,fit(k,c.name,188,900,20,SERIF),c.grade==='전설'?'#ffe9a0':c.grade==='에픽'?'#f0dcff':'#fff','left','#000a',3);
  k.fillStyle=GRADE[c.grade]||'#bbb';dia(k,267,33,11,13);k.fill();k.strokeStyle='#000a';k.lineWidth=1.2;k.stroke();k.fillStyle='#ffffff88';k.beginPath();k.moveTo(267,20);k.lineTo(278,33);k.lineTo(267,29);k.closePath();k.fill()}
/* 손패·확대용 카드 앞면 */
function face(k,c,o={}){const[l,m,d]=body(k,c,true),unit=c.kind==='유니트';
  if(!unit){k.save();rr(k,22,62,256,176,5);k.clip();k.fillStyle='#0d0707';k.fillRect(22,62,256,176);const im=cpic(c);
      if(im)cover(k,im,22,62,256,176);else{k.fillStyle=rg(k,150,150,8,150,l+'55',l+'00');k.fillRect(22,62,256,176);k.translate(86,86);k.scale(2,2);k.strokeStyle=l;k.lineWidth=2.4;k.lineJoin=k.lineCap='round';k.stroke(ICON[c.kind])}
    k.restore();k.strokeStyle=l;k.lineWidth=1.6;rr(k,22,62,256,176,5);k.stroke()}
  frame(k,c,l);banner(k,c,l,m,d);
  const y0=unit?292:250;k.fillStyle='rgba(16,8,6,.9)';rr(k,16,y0,268,408-y0-2,6);k.fill();k.strokeStyle=l;k.lineWidth=1.6;k.stroke();
  T(k,c.th?c.kind+' · '+c.th:c.kind,28,y0+15,`700 12px ${SANS}`,l,'left');k.font=`800 12px ${SANS}`;{const gw=k.measureText(c.grade).width+16;k.fillStyle=GRADE[c.grade]||l;rr(k,274-gw,y0+6,gw,18,9);k.fill();T(k,c.grade,274-gw/2,y0+15.5,`800 12px ${SANS}`,'#10131a','center')}
  k.strokeStyle=m;k.lineWidth=1;k.beginPath();k.moveTo(28,y0+26);k.lineTo(272,y0+26);k.stroke();
  const txt=c.text||'효과 없음',maxL=unit?3:7;let fs=unit?13.5:16,lines;do{lines=wrap(k,txt,244,`500 ${fs}px ${SANS}`);if(lines.length<=maxL)break;fs-=1}while(fs>9);
  const lh=fs*1.28;lines.slice(0,maxL+1).forEach((s,i)=>T(k,s,28,y0+36+lh*i+lh*.2,`500 ${fs}px ${SANS}`,c.text?'#fff':'#fff8','left'));
  if(unit){const vals=[['AP',o.ap??c.ap,c.ap],['DP',o.dp??c.dp,c.dp],['HP',o.hp??c.hp,o.max??c.hp]];
    vals.forEach(([n,v,b],i)=>{const x=24+i*86;k.fillStyle=m;rr(k,x,372,80,28,4);k.fill();T(k,n,x+8,387,`700 12px ${SANS}`,'#ffffffc0','left');
      T(k,v,x+72,387,`900 22px ${SANS}`,v>b?'#9dff8f':v<b?'#ff7a66':'#fff','right')})}gems(k,c)}
/* 필드에 놓인 유니트 */
function token(k,u,i){const c=u.c,[l]=body(k,c,false);frame(k,c,l);
  k.fillStyle='#000b';k.beginPath();k.roundRect(8,8,284,40,[9,9,0,0]);k.fill();T(k,c.name,150,29,fit(k,c.name,268,900,26,SERIF),'#fff','center');
  const ap=g.ap(u,i),dp=g.dp(u,i);
  const ks=[...new Set([...(c.k||[]),...u.items.flatMap(t=>t.up.k||[])])].filter(x=>x!=='보호막'||u.shield);if(c.coin)ks.push('코인'+c.coin.n);if(u.items.length)ks.push('장착'+u.items.length);
  if(ks.length){const s=ks.join(' · ');k.fillStyle='#000a';k.fillRect(8,296,284,34);T(k,s,150,314,fit(k,s,272,700,23,SANS),'#ffe9b0','center')}
  if(E.has(u,'수호')){k.strokeStyle='#d9e1ea';k.lineWidth=9;rr(k,3,3,294,414,15);k.stroke();k.strokeStyle='#59667a';k.lineWidth=2;rr(k,0,0,300,420,16);k.stroke()}
  if(u.frozen>0){k.fillStyle='rgba(150,215,255,.42)';rr(k,6,6,288,408,11);k.fill();T(k,'빙결',150,190,`900 46px ${SERIF}`,'#eaf7ff','center','#134a72',7)}
  if(u.shield){k.fillStyle=rg(k,150,200,120,235,'#cfe9ff00','#cfe9ffb0');rr(k,6,6,288,408,11);k.fill();k.strokeStyle='#dff1ffcc';k.lineWidth=3;k.stroke()}
  const st=[[56,ap,c.ap,'#e0661f','#7a2c08','AP'],[150,dp,c.dp,'#2f7fd0','#123a6a','DP'],[244,u.hp,u.hp<u.max?1e9:c.hp,'#3f9b45','#174a1b','HP']];
  for(const[x,v,b,c1,c2,n]of st){k.fillStyle=rg(k,x-10,358,4,44,c1,c2);k.beginPath();k.arc(x,372,38,0,7);k.fill();k.strokeStyle='#fff';k.lineWidth=3;k.stroke();
    T(k,n,x,349,`800 15px ${SANS}`,'#ffffffcc','center');T(k,v,x,380,`900 44px ${SANS}`,v>b?'#a8ff9a':v<b?'#ff8a75':'#fff','center','#000b',5)}}
function back(k){k.fillStyle='#0008';rr(k,4,8,300,420,16);k.fill();const bi=pic('back');if(bi){/* 그린 뒷면 그림이 있으면 그것을 씀 */k.save();rr(k,0,0,300,420,16);k.clip();cover(k,bi,0,0,300,420);k.restore();k.strokeStyle='#d2ac64';k.lineWidth=3;rr(k,1.5,1.5,297,417,15);k.stroke();return}k.fillStyle=lg(k,0,0,300,420,'#2b3554','#10162a');rr(k,0,0,300,420,16);k.fill();k.strokeStyle='#d2ac64';k.lineWidth=5;rr(k,10,10,280,400,10);k.stroke();
  k.lineWidth=2;rr(k,24,24,252,372,6);k.stroke();k.fillStyle='#d2ac64';k.beginPath();k.moveTo(150,130);k.lineTo(210,210);k.lineTo(150,290);k.lineTo(90,210);k.closePath();k.fill();
  k.fillStyle='#10162a';k.beginPath();k.moveTo(150,165);k.lineTo(184,210);k.lineTo(150,255);k.lineTo(116,210);k.closePath();k.fill()}

/* ===== PixiJS 준비 ===== */
const app=new PIXI.Application();
await app.init({canvas:document.getElementById('cv'),resizeTo:window,antialias:true,autoDensity:true,resolution:Math.min(2.5,devicePixelRatio||1),background:'#090c14'});
const cv=app.canvas, root=new PIXI.Container(), mk=()=>{const c=new PIXI.Container();c.sortableChildren=true;root.addChild(c);return c};
const bgSp=new PIXI.Sprite(), terSp=new PIXI.Sprite(), vigSp=new PIXI.Sprite();app.stage.addChild(bgSp,terSp,vigSp,root);
const Lhud=mk(),Lopp=mk(),Lunit=mk(),Lhand=mk(),Lfx=mk(),Ltop=mk(),Lmodal=mk();
/* 2D 캔버스에 그린 것을 텍스처로. w,h는 화면 좌표 단위 크기 */
function canvasTex(w,h,res,paint){const c=document.createElement('canvas');c.width=Math.max(1,Math.ceil(w*res));c.height=Math.max(1,Math.ceil(h*res));const k=c.getContext('2d');k.scale(res,res);paint(k);
  let t;try{t=new PIXI.Texture({source:new PIXI.CanvasSource({resource:c,autoGenerateMipmaps:res>1.2})})}catch{t=PIXI.Texture.from(c)}t._k=1/res;return t}
const TX=new Map();function cached(key,w,h,res,paint){let t=TX.get(key);if(!t){t=canvasTex(w,h,res,paint);TX.set(key,t)}return t}
function setTex(sp,t){if(sp.texture!==t){sp.texture=t}sp._k=t._k;return sp}
function spr(t,ax=.5,ay=.5){const s=new PIXI.Sprite(t);s.anchor.set(ax,ay);s._k=t._k;s.scale.set(t._k);return s}
/* 한 번만 쓰고 버리는 텍스처를 가진 스프라이트: 내용(key)이 바뀌면 다시 그림 */
function repaint(sp,key,w,h,res,paint){if(sp._key===key)return false;const old=sp._own;const t=canvasTex(w,h,res,paint);sp.texture=t;sp._k=t._k;sp.scale.set(t._k);sp._own=t;sp._key=key;if(old)old.destroy(true);return true}
const CA={x:150/308,y:210/432}, FR=()=>DPR>=1.5?2:1.5;                                    // 카드 텍스처 안에서 카드 가운데의 위치, 카드 앞면 해상도
const faceTex=c=>cached('f'+c.id,308,432,FR(),k=>face(k,c)), backTex=()=>cached('back'+(pic('back')?1:0),308,432,1,back);load('back');load('bg_duel').then(()=>{try{bgKey=''}catch{}});
const glowTex=()=>cached('glow',400,520,1,k=>{k.shadowColor='#fff';k.shadowBlur=26;k.strokeStyle='#fff';k.lineWidth=9;rr(k,47,47,306,426,18);k.stroke();k.shadowBlur=12;k.stroke()});
const whiteTex=()=>cached('white',300,420,.5,k=>{k.fillStyle='#fff';rr(k,0,0,300,420,16);k.fill()});
const swapTex=()=>cached('swap',300,420,1,k=>{k.fillStyle='#3a0a06b8';rr(k,0,0,300,420,16);k.fill();T(k,'교체',150,210,`900 58px ${SERIF}`,'#ff8a75','center','#000',8)});
const dotTex=()=>cached('dot',32,32,1,k=>{k.fillStyle=rg(k,16,16,0,16,'#fff','#ffffffcc','#fff0');k.fillRect(0,0,32,32)});
const fxG=new PIXI.Graphics();Lfx.addChild(fxG);
const pool=[];function dot(){const s=pool.pop()||spr(dotTex());s.blendMode='add';s.visible=true;Lfx.addChild(s);return s}

/* ===== 효과 ===== */
function burst(x,y,color,n,sp=1){for(let i=0;i<n;i++){const a=Math.random()*6.283,v=(60+Math.random()*260)*sp,d=dot();d.tint=color;V.parts.push({d,x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-60,t:0,max:.35+Math.random()*.5,z:5+Math.random()*9,gr:420})}}
function floatText(x,y,s,color,size=46){const w=size*(String(s).length*.75+1.2),h=size*1.6,t=cached('fl'+s+color+size,w,h,Math.min(2,SC*DPR),k=>T(k,s,w/2,h/2,`900 ${size}px ${SANS}`,color,'center','#150604',size>30?9:6)),d=spr(t);d.zIndex=50;Lfx.addChild(d);
  V.floats.push({d,x,y:y-V.floats.filter(f=>Math.abs(f.x-x)<40&&f.t<.3).length*38,t:0})}
function say(s,ms=1400){V.say={s,t:0,ms}}
function bannerShow(s,color){V.banner={s,color,t:0}}

/* ===== 자리 계산 ===== */
function layout(){if(!g)return;for(const i of[0,1]){const f=g.p[i].field;f.forEach((u,k)=>{const s=V.units.get(u.uid);if(s){s.tx=VW/2+(k-(f.length-1)/2)*(FW(i)+L.gap);s.ty=i===me?L.rowMe:L.rowOpp}});
    const hs=V.hand[i],n=hs.length,M=L.mull,O=L.oppHand;
    if(i===me&&V.mull)hs.forEach((s,k)=>{const row=Math.floor(k/M.cols),inRow=Math.min(M.cols,n-row*M.cols),sp=Math.min(M.dx,(VW-40)/inRow);s.tx=VW/2+(k%M.cols-(inRow-1)/2)*sp;s.ty=M.y[Math.min(row,M.y.length-1)]+(V.mull.set.has(k)?22:0);s.tr=0;s.ts=M.s});
    else if(i===me){const sp=Math.min(HW()*.8,L.spread/Math.max(1,n-1));hs.forEach((s,k)=>{const o=k-(n-1)/2;s.tx=VW/2+o*sp;s.ty=VH-L.handH*.36+o*o*3.2;s.tr=o*.04;s.ts=1})}
    else hs.forEach((s,k)=>{const o=k-(n-1)/2;s.tx=O.x+o*O.sp;s.ty=O.y-o*o*1.2;s.tr=Math.PI-o*.035;s.ts=O.s})}}
function reconcile(){if(!g)return;let fresh=0;
  for(const i of[0,1]){const old=V.hand[i],used=new Set(),out=[];
    for(const c of g.p[i].hand){let s=null;for(let k=0;k<old.length;k++)if(!used.has(k)&&old[k].c===c){s=old[k];used.add(k);break}
      if(!s){const d=deckPos(i);s={c,i,x:d.x,y:d.y,r:0,s:.42,tx:d.x,ty:d.y,tr:0,ts:1,delay:fresh++*.07}}out.push(s)}
    V.hand[i]=out;
    for(const u of g.p[i].field)if(!V.units.has(u.uid)){const sp=V.spawn||{x:VW/2,y:i===me?VH-90:70};V.units.set(u.uid,{u,i,x:sp.x,y:sp.y,tx:sp.x,ty:sp.y,ox:0,oy:0,s:1.4,ts:1,flash:.6});
      setTimeout(()=>{const s=V.units.get(u.uid);if(s)burst(s.tx,s.ty+FH(s.i)*.4,COL[u.c.el][0],14,.6)},150)}}
  const alive=new Set(g.p.flatMap(p=>p.field.map(u=>u.uid)));
  for(const[id,s]of V.units)if(!alive.has(id)){V.units.delete(id);s.t=0;V.ghosts.push(s);burst(s.x,s.y,COL[s.u.c.el][0],30);burst(s.x,s.y,'#ffffff',10);sfx('death')}
  if(fresh)sfx('draw');V.spawn=null;layout()}

/* ===== 진행 ===== */
function clearBoard(){V.units.clear();V.hand=[[],[]];V.ghosts=[];V.casts=[];V.reveal=null;V.banner=null;V.mull=null;V.modal=null;sel=null}
function startScene(){game++;g=null;busy=false;scene='menu';clearBoard();META.show()}
/* c = {mine:[카드 id], myEl, foe:[카드 id], foeEl, level:0~2, foeLife} — meta.js가 넘김 */
async function begin(c){const id=++game;level=c.level;busy=true;clearBoard();META.hide();
  me=Math.random()<.5?0:1;foe=1-me;const D=[];D[me]=c.mine.map(i=>BY[i]);D[foe]=c.foe.map(i=>BY[i]);scene='load';
  await Promise.all([loadCards([...D[0],...D[1]]),load('bg_'+c.myEl),load('bg_'+c.foeEl)]);if(id!==game)return;
  {const hs=[];hs[me]=c.myEl;hs[foe]=c.foeEl;g=new E.Game(D[0],D[1],Math.floor(Math.random()*2**31),null,hs)}if(c.foeLife)g.p[foe].life=g.p[foe].maxLife=c.foeLife;g.names=[];g.names[me]=c.myEl;g.names[foe]=c.foeEl;scene='duel';V.mull={set:new Set()};reconcile()}
/* 시작 손패 교체가 끝나면 첫 턴 시작 */
async function afterMull(){const id=game,m=V.mull;if(!m||!g)return;V.mull=null;const idx=[...m.set];
  if(idx.length){g.mulligan(me,idx);V.hand[me]=V.hand[me].filter((s,k)=>!m.set.has(k));sfx('swing')}
  const fi=g.p[foe].hand.map((c,k)=>c.cost>=5?k:-1).filter(k=>k>=0);if(fi.length){g.mulligan(foe,fi);V.hand[foe]=V.hand[foe].filter((s,k)=>!fi.includes(k))}
  reconcile();if(idx.length||fi.length)say(`나 ${idx.length}장, 상대 ${fi.length}장 교체`,1500);await wait(idx.length||fi.length?1100:300);if(id!==game)return;
  g.start();reconcile();if(me===0){busy=false;bannerShow('내 턴','#ffd76a');sfx('turn')}else{bannerShow('상대가 먼저 시작합니다','#ff8a75');foeTurn(id)}}
async function act(fn,o={}){const id=game,snap=[];for(const i of[0,1])for(const u of g.p[i].field)snap.push({u,hp:u.hp,sh:u.shield,fr:u.frozen});const lf=g.p.map(p=>p.life);
  const as=o.a&&V.units.get(o.a.uid);
  if(as){const ts=o.t&&V.units.get(o.t.uid),tp=ts||heroPos(o.life);as.top=true;sfx('swing');await tw(as,{ox:(tp.x-as.x)*.72,oy:(tp.y-as.y)*.72},CFG.lunge,x=>x*x);if(id!==game)return}
  fn();let hit=0;
  for(const f of g.fired.splice(0)){const h=heroPos(f.i);V.casts.push({c:f.c,x:h.x,y:h.y,t:0});say(`함정 발동! ${f.c.name}`,1900);floatText(VW/2,L.mid,'함정 발동!','#d9a0ff',44);sfx('spell')}
  for(const s of snap){const sp=V.units.get(s.u.uid);if(!sp)continue;const d=s.u.hp-s.hp;
    if(d<0){floatText(sp.x,sp.y,''+d,'#ff5a45');sp.flash=1;burst(sp.x,sp.y,'#ffc38a',10-d*4);hit=Math.max(hit,-d)}
    else if(d>0){floatText(sp.x,sp.y,'+'+d,'#96ec8e');sfx('heal')}
    else if(s.u.dead){floatText(sp.x,sp.y,s.u.gone||'파괴',s.u.gone?'#9fd0ff':'#ff5a45',38);hit=Math.max(hit,2)}
    else if(s.sh&&!s.u.shield){floatText(sp.x,sp.y,'막음','#cfe9ff',38);sfx('block')}
    if(s.u.frozen>s.fr){floatText(sp.x,sp.y-40,'빙결','#cfe9ff',34);sfx('freeze')}}
  g.p.forEach((p,i)=>{const d=p.life-lf[i];if(!d)return;const h=heroPos(i);floatText(h.x+70,h.y-20,(d>0?'+':'')+d,d>0?'#96ec8e':'#ff5a45',58);
    if(d<0){V.hero[i].f=1;burst(h.x,h.y,'#ff6a50',28);hit=Math.max(hit,2-d);sfx('face')}else sfx('heal')});
  if(o.a)for(const u of[o.a,o.t])if(u&&u.c.coin&&u.heads!==undefined){const sp=V.units.get(u.uid);if(sp){floatText(sp.x,sp.y-L.fhOpp*.62,`코인 앞면 ${u.heads}/${u.c.coin.n}`,'#ffe09a',24);sfx('coin')}u.heads=undefined}
  if(hit){V.shake=Math.min(20,5+hit*2);sfx('hit')}
  if(as){await wait(70);await tw(as,{ox:0,oy:0},CFG.back,easeOut);as.top=false;if(id!==game)return}
  reconcile();await wait(hit?CFG.hitWait:200);if(id!==game)return;if(g.win!==null)finish()}
function needs(c){if(c.kind==='아이템')return'item';const f=(c.fx||[]).find(e=>TG.includes(e.a)&&(c.kind==='마법'||e.t==='S'));return f?(f.a==='buff'?'mine':'foe'):null}
function targets(){if(!sel||!g)return[];if(sel.t==='pow')return sel.side==='mine'?g.p[me].field:g.p[foe].field;if(sel.t==='atk')return g.targets(me);const c=g.p[me].hand[sel.k];if(!c)return[];const n=needs(c);
  if(!n||(c.kind==='유니트'&&!sel.pin))return[];return n==='foe'?g.p[foe].field:n==='item'?g.p[me].field.filter(u=>u.items.length<2):g.p[me].field}
function clearSel(){if(sel&&sel.t==='hand'){const s=V.hand[me][sel.k];if(s)s.drag=false}sel=null}
async function use(k,tg){const id=game,c=g.p[me].hand[k],s=V.hand[me][k];busy=true;clearSel();
  if(c.kind==='유니트'){V.spawn=s?{x:s.x,y:Math.min(s.y,L.rowMe+60)}:null;sfx('play')}else{V.casts.push({c,x:s?s.x:VW/2,y:s?s.y:VH-100,t:0});sfx('spell')}
  await act(()=>g.play(me,k,tg));if(id!==game)return;busy=false}
async function attack(u,t){const id=game;busy=true;clearSel();await act(()=>g.attack(me,u,t||null),{a:u,t,life:foe});if(id!==game)return;busy=false}
/* 영웅 능력 (v0.6): 초상화 옆 버튼. 대상이 필요하면 고른 뒤 발동 */
function heroPress(){if(scene!=='duel'||V.modal||V.mull||busy||!g||g.cur!==me||g.win!==null)return;const p=g.p[me],H=p.hero;if(!H)return;
  if(!g.canHero(me)){say(p.used?'영웅 능력은 한 턴에 한 번 씁니다':p.cost<H.cost?`코스트가 ${H.cost-p.cost} 모자랍니다`:H.a==='sprout'?'유니트는 5장까지 놓을 수 있습니다':H.a==='fort'?'내 유니트가 없습니다':'상대 유니트가 없습니다');sfx('no');return}
  const side=H.a==='fort'?'mine':(H.a==='dmg'||H.a==='freeze')&&g.p[foe].field.length?'foe':null,l=side==='mine'?g.p[me].field:g.p[foe].field;
  if(side&&l.length>1){clearSel();sel={t:'pow',side};say(`${H.pow}: ${side==='foe'?'상대':'내'} 유니트를 고르세요`,2400);return}heroUse(side?l[0]:null)}
async function heroUse(tg){const id=game,H=g.p[me].hero,h=heroPos(me);busy=true;clearSel();sfx('spell');burst(h.x,h.y,COL[g.names[me]][0],26);say(`${H.pow} — ${H.d}`,1800);await act(()=>g.hero(me,tg));if(id!==game)return;busy=false}
async function endTurn(){if(busy||!g||g.win!==null||g.cur!==me||scene!=='duel'||V.modal)return;clearSel();busy=true;sfx('click');foeTurn(game,true)}
async function foeTurn(id,pass){busy=true;if(pass){bannerShow('상대 턴','#ff8a75');sfx('foe');await act(()=>g.next())}else reconcile();await wait(750);
  for(let k=0;k<40&&g&&id===game&&g.win===null;k++){const a=E.think(g,foe,level);if(!a)break;
    if(a.play!==undefined){const c=g.p[foe].hand[a.play];if(c.kind==='함정'){say('상대가 함정을 깔았습니다',1500);sfx('draw');await wait(700)}else{V.reveal={c,t:0};sfx(c.kind==='유니트'?'play':'spell');await wait(CFG.reveal)}if(id!==game)return;V.reveal=null;V.spawn={x:VW/2,y:L.mid-40};await act(()=>E.doAct(g,foe,a))}
    else if(a.hero){const H=g.p[foe].hero,h=heroPos(foe);say(`상대 영웅 능력: ${H.pow} — ${H.d}`,1900);sfx('spell');burst(h.x,h.y,COL[g.names[foe]][0],26);await wait(500);if(id!==game)return;await act(()=>E.doAct(g,foe,a))}
    else await act(()=>E.doAct(g,foe,a),{a:a.atk,t:a.to,life:me});
    if(id!==game)return;await wait(CFG.foeGap)}
  if(!g||id!==game||g.win!==null)return;await act(()=>g.next());if(id!==game||g.win!==null)return;busy=false;bannerShow('내 턴','#ffd76a');sfx('turn')}
function finish(){if(V.modal&&V.modal.t==='end')return;busy=true;clearSel();const w=g.win===me;V.modal={t:'end',w,lines:META.result(w)};sfx(w?'win':'lose');if(w)for(let i=0;i<5;i++)setTimeout(()=>burst(VW*(.25+Math.random()*.5),VH*(.2+Math.random()*.3),['#ffd76a','#ff8a3c','#62b8ff','#84d86e'][i%4],40,1.3),i*220)}
function forecast(a,b){const rgv=(u,i,s)=>{const c=u.c.coin||{},v=(c.n||0)*(c[s]||0),x=s==='ap'?g.ap(u,i):g.dp(u,i);return[Math.max(0,x+Math.min(0,v)),Math.max(0,x+Math.max(0,v))]};
  const f=(x,i,y,j)=>{if(y.shield)return'0(보호막)';const A=rgv(x,i,'ap'),D=E.has(x,'관통')?[0,0]:rgv(y,j,'dp'),lo=A[0]?Math.max(1,A[0]-D[1]):0,hi=A[1]?Math.max(1,A[1]-D[0]):0;return lo===hi?`${lo}`:`${lo}~${hi}`};return[f(a,me,b,foe),f(b,foe,a,me)]}
function whyNot(c){const p=g.p[me];return c.cost>p.cost?`코스트가 ${c.cost-p.cost} 모자랍니다`:c.kind==='유니트'?'유니트는 5장까지 놓을 수 있습니다':c.kind==='아이템'?'장착할 유니트가 없습니다':c.kind==='지형'?'이미 깔려 있는 지형입니다':'인첸트는 3장까지, 같은 카드는 1장만 놓을 수 있습니다'}

/* ===== 입력 ===== */
function inRect(x,y,cx,cy,w,h){return Math.abs(x-cx)<=w/2&&Math.abs(y-cy)<=h/2}
function bigRect(s){const h=L.bigH,w=h*R;return{x:clamp(s.tx,w/2+8,VW-w/2-8),y:VH-h/2-8,w,h}}
function pick(){const{x,y}=mouse,bl=V.modal?mbtns:btns;for(let i=bl.length-1;i>=0;i--){const b=bl[i];if(x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h)return{t:'btn',id:b.id}}
  if(scene!=='duel'||V.modal||!g)return null;
  const hs=V.hand[me];if(hover&&hover.t==='hand'&&hs[hover.k]&&!mouse.down&&!sel&&!V.mull){const b=bigRect(hs[hover.k]);if(inRect(x,y,b.x,b.y,b.w,b.h))return hover}
  for(let k=hs.length-1;k>=0;k--){const s=hs[k];if(!s.drag&&inRect(x,y,s.x,s.y,HW()*s.s,L.handH*s.s))return{t:'hand',k}}
  for(const s of V.units.values())if(inRect(x,y,s.x,s.y,FW(s.i),FH(s.i)))return{t:'unit',u:s.u,i:s.i};
  for(const z of zones)if(inRect(x,y,z.x,z.y,z.w,z.h))return z.q;return null}
function setMouse(e){mouse.x=(e.clientX-OX)/SC;mouse.y=(e.clientY-OY)/SC;mouse.touch=e.pointerType==='touch'}
function tryResolve(h){if(!sel||!h)return false;if(sel.t==='pow'){if(h.t==='unit'&&targets().includes(h.u)){heroUse(h.u);return true}return false}
  if(sel.t==='atk'){const tl=g.targets(me);if(h.t==='unit'&&h.i===foe){if(tl.includes(h.u)){attack(sel.u,h.u);return true}say('수호 유니트부터 공격해야 합니다');sfx('no');return false}
    if(h.t==='hero'&&h.i===foe){if(g.canFace(me)){attack(sel.u,null);return true}say('수호 유니트가 있으면 라이프를 공격할 수 없습니다');sfx('no')}return false}
  if(h.t==='unit'&&targets().includes(h.u)){use(sel.k,h.u);return true}return false}
function press(id){sfx('click');const[a,v]=id.split(':');
  if(a==='end')endTurn();else if(a==='hero')heroPress();else if(a==='foehero'){const H=g&&g.p[foe].hero;if(H)say(`상대 영웅 ${H.name} · ${H.pow}(코스트 ${H.cost}): ${H.d}`,2600)}else if(a==='mull')afterMull();else if(a==='help')V.modal={t:'help'};else if(a==='quit')V.modal={t:'quit'};else if(a==='close')V.modal=null;else if(a==='home'){if(g&&g.win===null)META.result(false,true);startScene()}
  else if(a==='mute'){opt.mute=!opt.mute;save();if(!opt.mute){audio();sfx('click')}}}
cv.addEventListener('pointerdown',e=>{if(e.button>0){clearSel();return}audio();setMouse(e);mouse.down=true;mouse.sx=mouse.x;mouse.sy=mouse.y;mouse.moved=false;try{cv.setPointerCapture(e.pointerId)}catch{}
  const h=pick();if(h&&h.t==='btn'){mouse.down=false;press(h.id);return}
  if(scene==='duel'&&V.mull&&!V.modal){if(h&&h.t==='hand'){const m=V.mull.set;m.has(h.k)?m.delete(h.k):m.add(h.k);sfx('draw');layout()}mouse.down=false;return}
  if(scene!=='duel'||V.modal||busy||!g||g.cur!==me||g.win!==null)return;
  if(sel){if(tryResolve(h))return;clearSel()}
  if(!h)return;
  if(h.t==='hand'){const c=g.p[me].hand[h.k],s=V.hand[me][h.k];if(!g.can(me,c)){say(whyNot(c));sfx('no');s.x+=8;return}
    const n=needs(c);if(c.kind==='마법'&&n&&!(n==='foe'?g.p[foe].field:g.p[me].field).length){say(n==='foe'?'상대 유니트가 없습니다':'내 유니트가 없습니다');sfx('no');return}
    sel={t:'hand',k:h.k,arrow:c.kind!=='유니트'&&!!n};if(!sel.arrow)s.drag=true;sfx('draw');if(sel.arrow&&!mouse.touch)say(n==='foe'?'상대 유니트를 고르세요':'내 유니트를 고르세요')}
  else if(h.t==='unit'&&h.i===me){const u=h.u;if(!u.ready){say(u.frozen?'빙결되어 공격할 수 없습니다':u.hits?'이미 공격했습니다':'낸 턴에는 공격할 수 없습니다');sfx('no');return}
    sel={t:'atk',u};sfx('click');if(!g.targets(me).length)say('상대 초상화를 눌러 직접 공격하세요');else if(!g.canFace(me))say('수호 유니트부터 공격해야 합니다')}});
cv.addEventListener('pointermove',e=>{setMouse(e);if(mouse.down&&Math.hypot(mouse.x-mouse.sx,mouse.y-mouse.sy)>10)mouse.moved=true;
  if(sel&&sel.t==='hand'&&!sel.arrow&&!sel.pin&&mouse.down&&mouse.moved){const s=V.hand[me][sel.k];if(s){s.x=mouse.x;s.y=mouse.y;s.r=0}}});
function release(){if(!mouse.down)return;mouse.down=false;if(!sel||busy)return;
  if(sel.t==='hand'&&!mouse.moved&&mouse.touch){clearSel();return}                  /* 손가락으로 톡 누르면 크게 보기만 (실수로 내지 않게) */
  if(sel.t==='hand'&&!sel.arrow&&!sel.pin){const k=sel.k,c=g.p[me].hand[k],s=V.hand[me][k];if(!c||!s){clearSel();return}
    if(mouse.moved&&mouse.y>L.dropY){clearSel();return}                          /* 손으로 되돌림 */
    if(c.kind==='유니트'&&needs(c)&&(needs(c)==='foe'?g.p[foe].field:g.p[me].field).length){sel.pin=true;if(!mouse.moved){s.x=s.tx;s.y=L.dropY-L.handH*.5}say(needs(c)==='foe'?'효과를 줄 상대 유니트를 고르세요':'효과를 줄 내 유니트를 고르세요',1800);return}
    use(k);return}
  if(mouse.moved){const h=pick();if(!tryResolve(h)&&!sel?.pin)clearSel()}}
cv.addEventListener('pointerup',e=>{setMouse(e);release()});cv.addEventListener('pointercancel',()=>{mouse.down=false;clearSel()});
cv.addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('keydown',e=>{if(e.key==='Escape'){if(V.modal&&V.modal.t!=='end')V.modal=null;else clearSel()}else if(e.code==='KeyE')endTurn();else if(e.code==='KeyM')press('mute')});

/* ===== 판·창 그림 (내용이 바뀔 때만 다시 그림) ===== */
function button(k,list,id,x,y,w,h,label,o={}){const hot=hover&&hover.t==='btn'&&hover.id===id&&!o.off;if(!o.off)list.push({id,x,y,w,h});
  k.save();if(o.glow){k.shadowColor='#ffd76a';k.shadowBlur=22}
  k.fillStyle=o.off?'#ffffff1c':o.on||o.gold?lg(k,0,y,0,y+h,hot?'#ffe9a6':'#f0cc7e','#b98a3a'):hot?'#ffffff3a':'#ffffff1e';rr(k,x,y+(hot?-2:0),w,h,o.r??8);k.fill();k.restore();
  if(!o.off&&!(o.on||o.gold)){k.strokeStyle='#ffffff30';k.lineWidth=1.2;k.stroke()}
  T(k,label,x+w/2,y+h/2+1+(hot?-2:0),`${o.weight||800} ${o.size||18}px ${o.serif?SERIF:SANS}`,o.off?'#ffffff70':o.on||o.gold?'#2a2118':'#f0e5cd','center')}
function drawHero(k,i){const p=g.p[i],h=heroPos(i),el=g.names[i],[l,m,d]=COL[el],r=L.heroR,mine=i===me;zones.push({x:h.x,y:h.y,w:r*2,h:r*2,q:{t:'hero',i}});
  if(!mine&&sel&&sel.t==='atk'&&g.canFace(me)){k.save();k.shadowColor='#ff5a45';k.shadowBlur=30;k.strokeStyle='#ff5a45';k.lineWidth=8;k.beginPath();k.arc(h.x,h.y,r+8,0,7);k.stroke();k.restore()}
  k.fillStyle='#0009';k.beginPath();k.arc(h.x+3,h.y+6,r+4,0,7);k.fill();
  k.save();k.beginPath();k.arc(h.x,h.y,r,0,7);k.clip();k.fillStyle=lg(k,h.x-r,h.y-r,h.x+r,h.y+r,m,d);k.fillRect(h.x-r,h.y-r,r*2,r*2);k.fillStyle=rg(k,h.x,h.y,5,r,l+'88',l+'00');k.fillRect(h.x-r,h.y-r,r*2,r*2);
  const im=pic(COVER[el]);if(im)cover(k,im,h.x-r,h.y-r,r*2,r*2,.15);k.restore();
  k.strokeStyle=d;k.lineWidth=8;k.beginPath();k.arc(h.x,h.y,r,0,7);k.stroke();k.strokeStyle=l;k.lineWidth=3;k.stroke();
  T(k,`${mine?'나':'상대'} · ${p.hero?p.hero.name:el}`,h.x,h.y-r-20,`800 17px ${SERIF}`,'#f0e5cd','center','#000a',4);
  const gx=h.x+r*.74,gy=h.y+r*.7;k.fillStyle=rg(k,gx-8,gy-10,3,34,'#ff8a75','#8f1410');k.beginPath();k.arc(gx,gy,31,0,7);k.fill();k.strokeStyle='#fff';k.lineWidth=3;k.stroke();
  T(k,Math.max(0,p.life),gx,gy+2,`900 32px ${SANS}`,'#fff','center','#000a',5);
  const top=Math.max(p.max,p.cost),c=costPos(i);for(let n=0;n<10;n++){const x=c.x-72+n*16;k.beginPath();k.moveTo(x,c.y-10);k.lineTo(x+6,c.y);k.lineTo(x,c.y+10);k.lineTo(x-6,c.y);k.closePath();
    k.fillStyle=n<p.cost?'#7fdcff':n<top?'#2c5d78':'#0006';k.fill();k.strokeStyle=n<p.cost?'#e6f8ff':'#ffffff30';k.lineWidth=1.2;k.stroke()}
  T(k,`코스트 ${p.cost}/${p.max}`,c.x,c.y+26,`700 15px ${SANS}`,'#cfefff','center','#000a',3);
  const H=p.hero;if(H){const bw=L.port?138:170,bh=44,bx=L.port?h.x+r+34:h.x-bw/2,by=L.port?h.y-bh/2-4:mine?h.y+r+72:h.y-r-80,can=mine&&g.cur===me&&!busy&&g.win===null&&!V.mull&&g.canHero(me);
    button(k,btns,mine?'hero':'foehero',bx,by,bw,bh,p.used?`${H.pow} ✓`:`${H.pow} ◆${H.cost}`,{size:L.port?15:17,weight:800,gold:can,on:mine&&sel&&sel.t==='pow',glow:mine&&sel&&sel.t==='pow'})}}
function drawDeck(k,i){const p=g.p[i],d=deckPos(i),w=L.deckW,hh=w*1.4,n=Math.min(4,Math.ceil(p.deck.length/12));for(let j=0;j<n;j++)place(k,d.x-j*3,d.y-j*3,w,back);
  if(!n){k.strokeStyle='#ffffff30';k.setLineDash([6,6]);k.lineWidth=2;rr(k,d.x-w/2,d.y-hh/2,w,hh,8);k.stroke();k.setLineDash([])}
  T(k,`덱 ${p.deck.length}`,d.x,d.y+hh/2+22,`800 17px ${SANS}`,'#f0e5cd','center','#000a',4);T(k,`버린 카드 ${p.grave.length}`,d.x,d.y+hh/2+44,`600 13px ${SANS}`,'#f0e5cda0','center')}
/* 인첸트와 함정을 한 줄에. 상대 함정은 이름을 숨김 */
function drawEnch(k,i){const p=g.p[i],y=i===me?L.enchMe:L.enchOpp,list=[...p.ench.map(c=>({c})),...p.traps.map(c=>({c,trap:1}))],n=list.length,w=Math.min(166,(L.bandW-16)/Math.max(1,n)-8);
  list.forEach((e,j)=>{const c=e.c,hid=e.trap&&i!==me,x=VW/2+(j-(n-1)/2)*(w+8),[l,m,d]=e.trap?['#d9a0ff','#4a2470','#1a0c2a']:COL[c.el]||COL.무;if(!hid)zones.push({x,y,w,h:32,q:{t:'ench',c}});
    k.fillStyle=lg(k,x-w/2,0,x+w/2,0,m,d);rr(k,x-w/2,y-16,w,32,6);k.fill();k.strokeStyle=l;k.lineWidth=1.6;if(e.trap)k.setLineDash([5,3]);k.stroke();k.setLineDash([]);
    k.save();k.translate(x-w/2+5,y-11);k.scale(.34,.34);k.strokeStyle=l;k.lineWidth=5;k.stroke(e.trap?ICON.함정:ICON.인첸트);k.restore();
    const s=hid?'함정 ?':c.name;T(k,s,x+10,y+1,fit(k,s,w-38,700,15,SANS),'#fff','center')})}
const dropping=()=>!!(sel&&sel.t==='hand'&&!sel.arrow&&!sel.pin&&mouse.down&&mouse.moved);
function drawBoard(k){const my=g.cur===me&&!busy&&g.win===null,p=g.p[me],t=g.terrain,drop=dropping(),bw=L.bandW;
  for(const[y,mine]of[[L.rowOpp,0],[L.rowMe,1]]){k.fillStyle=mine&&drop?(mouse.y<L.dropY?'#ffd76a33':'#ffd76a14'):'#0000002e';{const fh=mine?L.fhMe:L.fhOpp;rr(k,VW/2-bw/2,y-fh/2-8,bw,fh+16,18)};k.fill();
    k.strokeStyle=mine&&drop?'#ffd76a':'#ffffff14';k.lineWidth=mine&&drop?2.5:1.5;k.stroke()}
  if(drop&&!p.field.length)T(k,'여기에 놓으세요',VW/2,L.rowMe,`800 22px ${SERIF}`,'#ffd76aa0');
  k.strokeStyle='#ffffff22';k.lineWidth=2;k.beginPath();k.moveTo(L.line[0],L.mid);k.lineTo(L.line[1],L.mid);k.stroke();const mx=(L.line[0]+L.line[1])/2;
  k.fillStyle='#d2ac64';k.beginPath();k.moveTo(mx,L.mid-9);k.lineTo(mx+9,L.mid);k.lineTo(mx,L.mid+9);k.lineTo(mx-9,L.mid);k.closePath();k.fill();
  {const x=L.terr.x,w=L.terr.w,y=L.mid+(L.terr.dy||0),c=t?COL[t.el]:null;k.fillStyle=t?lg(k,x-w/2,0,x+w/2,0,c[1],c[2]):'#0005';rr(k,x-w/2,y-18,w,36,7);k.fill();k.strokeStyle=t?c[0]:'#ffffff25';k.lineWidth=1.6;k.stroke();
    const s=t?'지형 · '+t.name:'지형 없음';T(k,s,x,y+1,fit(k,s,w-20,700,15,SANS),t?'#fff':'#ffffff70','center');if(t)zones.push({x,y,w,h:36,q:{t:'ench',c:t}})}
  drawHero(k,foe);drawHero(k,me);drawDeck(k,foe);drawDeck(k,me);drawEnch(k,foe);drawEnch(k,me);
  const idle=my&&!sel&&!p.hand.some(c=>g.can(me,c))&&!p.field.some(u=>u.ready),e=L.end;
  button(k,btns,'end',e.x,L.mid-e.h/2,e.w,e.h,my?'턴 끝내기':V.mull?'준비 중':g.win===null?'상대 턴':'끝',{gold:my,off:!my,size:L.port?19:22,serif:true,weight:900,glow:idle});
  let x=VW-12;for(const[id,w,label]of[...L.topBtn].reverse()){x-=w;button(k,btns,id,x,16,w,34,label||(opt.mute?'소리 켜기':'소리 끄기'),{size:14});x-=8}
  if(V.mull){const M=L.mull,n=V.mull.set.size;k.fillStyle='#05070db0';k.fillRect(0,0,VW,VH);T(k,'시작 손패',VW/2,M.title,`900 52px ${SERIF}`,'#f6ead0','center','#000',7);
    wrap(k,'바꾸고 싶은 카드를 누르세요. 고른 카드는 덱에 넣고 섞은 뒤 같은 수만큼 다시 뽑습니다.',VW-60,`500 19px ${SANS}`).forEach((s,i)=>T(k,s,VW/2,M.sub+i*26,`500 19px ${SANS}`,'#f0e5cdc8'));
    button(k,btns,'mull',VW/2-150,M.btn,300,64,n?`${n}장 바꾸고 시작`:'이대로 시작',{gold:true,size:24,serif:true,weight:900,glow:true})}}
function hudKey(){if(scene!=='duel'||!g)return[scene,VW,VH,opt.mute,hover&&hover.t==='btn'?hover.id:'',Object.keys(IM).filter(n=>IM[n].ok).length].join();
  return['d',VW,VH,me,g.names,g.cur,busy,g.win,opt.mute,hover&&hover.t==='btn'?hover.id:'',g.terrain&&g.terrain.id,sel?sel.t:'',sel&&sel.t==='atk'&&g.canFace(me),g.canHero(me),!!V.mull,dropping()&&(mouse.y<L.dropY?2:1),V.mull?V.mull.set.size:-1,
    ...g.p.map(p=>[p.used,p.life,p.cost,p.max,p.deck.length,p.grave.length,p.ench.map(c=>c.id).join('.')+'~'+p.traps.map(c=>c.id).join('.'),p.hand.length,p.field.length,p.field.filter(u=>u.ready).length].join('/'))].join()}
function notesPaint(c,u,w){const ks=[...new Set([...(c.k||[]),...(c.up&&c.up.k||[]),...(u?u.items.flatMap(t=>t.up.k||[]):[]),...(c.coin?['코인']:[]),...((c.text||'').includes('빙결')||u&&u.frozen?['빙결']:[])])];
  const rows=ks.map(n=>[n,KW[n]]);if(u&&u.items.length)rows.push(['장착',u.items.map(t=>`${t.name}(${t.text.replace('장착한 유니트: ','').replace(/\.$/,'')})`).join(', ')]);if(!rows.length)return null;
  const f=`500 15px ${SANS}`,Ls=rows.map(([n,s])=>[n,wrap(MC,s,w-28,f)]),h=Ls.reduce((a,[,l])=>a+26+l.length*20+8,0)+12;
  return{h,key:rows.join('|'),paint:k=>{k.fillStyle='#0b0f1aee';rr(k,1,1,w-2,h-2,10);k.fill();k.strokeStyle='#d2ac6488';k.lineWidth=1.5;k.stroke();let yy=22;for(const[n,l]of Ls){T(k,n,14,yy,`900 16px ${SERIF}`,'#ffd76a','left');yy+=24;for(const s of l){T(k,s,14,yy,f,'#f0e5cd','left');yy+=20}yy+=10}}}}
function drawModal(k){const m=V.modal;k.fillStyle='#05070dc8';k.fillRect(0,0,VW,VH);
  const panel=(w,h)=>{w=Math.min(w,VW-28);const x=VW/2-w/2,y=VH/2-h/2;k.fillStyle=lg(k,0,y,0,y+h,'#1c2742','#0e1424');rr(k,x,y,w,h,16);k.fill();k.strokeStyle='#d2ac64';k.lineWidth=3;k.stroke();return[x,y,w]};
  if(m.t==='end'){const[x,y]=panel(620,330+m.lines.length*32),w=m.w;T(k,w?'승리':'패배',VW/2,y+86,`900 84px ${SERIF}`,w?'#ffd76a':'#ff8a75','center','#000',8);
    const why=g.why==='덱'?`${w?'상대':'나'}의 덱이 비어 카드를 뽑지 못했습니다.`:`${w?'상대':'나'}의 라이프가 0이 되었습니다.`;T(k,`${why} ${Math.ceil(g.turn/2)}번째 턴에 끝났습니다.`,VW/2,y+170,`500 18px ${SANS}`,'#f0e5cd');
    m.lines.forEach((t,i)=>T(k,t,VW/2,y+218+i*32,`700 19px ${SANS}`,'#ffd76a'));button(k,mbtns,'home',VW/2-120,y+244+m.lines.length*32,240,58,'계속',{gold:true,size:20,weight:900})}
  else if(m.t==='quit'){const[x,y]=panel(520,250);T(k,'결투를 그만둘까요?',VW/2,y+70,`900 34px ${SERIF}`,'#f6ead0');T(k,'그만두면 진 것으로 처리됩니다.',VW/2,y+120,`500 18px ${SANS}`,'#f0e5cdc0');
    button(k,mbtns,'home',VW/2-210,y+164,200,54,'그만두기',{size:19});button(k,mbtns,'close',VW/2+10,y+164,200,54,'계속하기',{gold:true,size:19,weight:900})}
  else{const cols=L.port?1:2,pw=Math.min(860,VW-28),f=`500 16.5px ${SANS}`,f2=`500 14px ${SANS}`,cw=(pw-80)/cols-20;
    const rules=['시작할 때 손패에서 바꾸고 싶은 카드를 골라 한 번 다시 뽑을 수 있습니다.','나중에 시작하는 쪽은 카드를 1장 더 받고, 자기 1·2번째 턴에 코스트를 1 더 씁니다.','상대 라이프 '+E.LIFE+'을 0으로 만들면 이깁니다. 덱이 비어 카드를 못 뽑으면 집니다.','공명: 내 필드에 같은 테마 유니트가 3장 이상이면 그 유니트들이 강해집니다. 테마에 따라 AP 또는 DP가 1 오릅니다. 테마 이름은 카드 종류 옆에 적혀 있습니다.','영웅 능력: 초상화 옆 버튼으로 내 턴마다 한 번 씁니다(◆ 숫자가 코스트). '+(g.p[me].hero?`내 영웅 ${g.p[me].hero.name} — ${g.p[me].hero.pow}: ${g.p[me].hero.d}. `:'')+(g.p[foe].hero?`상대 영웅 ${g.p[foe].hero.name} — ${g.p[foe].hero.pow}: ${g.p[foe].hero.d}.`:''),'코스트는 매 턴 1씩 늘어 10까지 찹니다. 후공은 첫 두 턴에 1을 더 받습니다.','손패 카드를 내 필드로 끌어다 놓으면 냅니다. 마법·아이템은 대상 유니트로 끌어다 놓습니다.','금색으로 빛나는 내 유니트에서 상대 유니트로 끌면 공격합니다. 유니트는 낸 다음 턴부터 공격합니다.','상대에게 수호 유니트가 없으면 상대 초상화(라이프)를 바로 공격할 수 있습니다. 수호가 있으면 수호부터 쓰러뜨려야 합니다.','피해는 공격한 쪽 AP에서 받는 쪽 DP를 뺀 값이고 최소 1입니다. 양쪽이 동시에 피해를 줍니다.','지형은 양쪽의 해당 속성 유니트를 모두 강하게 합니다.','함정은 뒤집어 깔아 두는 카드입니다. 상대가 조건에 맞는 카드를 쓰면 저절로 발동하고 사라집니다. 2장까지 깔 수 있습니다.','카드를 누르고 있거나 마우스를 올리면 크게 보입니다. Esc: 선택 취소 · E: 턴 끝내기 · M: 소리'].map(s=>wrap(MC,s,pw-100,f));
    const ents=Object.entries(KW).map(([n,s])=>[n,wrap(MC,s,cw,f2)]),rowH=[];ents.forEach(([,l],j)=>{const r=Math.floor(j/cols);rowH[r]=Math.max(rowH[r]||0,24+l.length*17+8)});
    const h=96+rules.reduce((a,l)=>a+l.length*24,0)+18+rowH.reduce((a,b)=>a+b,0)+84,[x,y]=panel(pw,h);T(k,'규칙',x+40,y+52,`900 36px ${SERIF}`,'#ffd76a','left');let yy=y+100;
    for(const l of rules)l.forEach((s,j)=>{T(k,(j?'':'· ')+s,x+(j?56:40),yy,f,'#f0e5cd','left');yy+=24});yy+=18;
    ents.forEach(([n,l],j)=>{const r=Math.floor(j/cols),cx=x+40+(j%cols)*(cw+40),cy=yy+rowH.slice(0,r).reduce((a,b)=>a+b,0);T(k,n,cx,cy,`900 16px ${SERIF}`,'#ffd76a','left');l.forEach((s,q)=>T(k,s,cx,cy+20+q*17,f2,'#f0e5cdd0','left'))});
    button(k,mbtns,'close',VW/2-90,y+h-66,180,48,'닫기',{gold:true,size:19,weight:900})}}

/* ===== 화면에 올리는 물건들 ===== */
const hudSp=new PIXI.Sprite(),modalSp=new PIXI.Sprite(),pvCard=new PIXI.Sprite(),pvNotes=new PIXI.Sprite(),rvCard=new PIXI.Sprite(),rvLabel=new PIXI.Sprite(),banSp=new PIXI.Sprite(),saySp=new PIXI.Sprite(),fcSp=new PIXI.Sprite(),loadSp=new PIXI.Sprite();
Lhud.addChild(hudSp);Lmodal.addChild(modalSp);Ltop.addChild(pvCard,pvNotes,rvCard,rvLabel,banSp,saySp,fcSp,loadSp);
for(const s of[pvCard,rvCard])s.anchor.set(CA.x,CA.y);for(const s of[rvLabel,banSp,saySp,fcSp,loadSp])s.anchor.set(.5);
const heroFx=[0,1].map(()=>{const s=spr(dotTex());s.tint='#ff3a28';s.blendMode='add';s.alpha=0;Lfx.addChild(s);return s});
function cardDisp(layer,withGlow){const d=new PIXI.Container();d.glow=spr(glowTex());d.glow.blendMode='add';d.glow.visible=false;d.card=new PIXI.Sprite();d.card.anchor.set(CA.x,CA.y);d.over=spr(whiteTex());d.over.scale.set(2);d.over.alpha=0;d.addChild(d.glow,d.card,d.over);layer.addChild(d);return d}
const live=new Set();
function sweep(layer){for(const c of[...layer.children])if(c!==fxG&&c.card&&!live.has(c))c.destroy({children:true})}
function tokKey(u,i){return[g.ap(u,i),g.dp(u,i),u.hp,u.max,u.frozen>0,u.shield,u.items.map(t=>t.id).join('.')].join('|')}
function syncCards(){live.clear();if(scene!=='duel'||!g){sweep(Lopp);sweep(Lunit);sweep(Lhand);return}
  const my=g.cur===me&&!busy&&g.win===null,pulse=.55+.45*Math.sin(now/170),tl=sel?targets():[];
  /* 상대 손패 */
  V.hand[foe].forEach((s,k)=>{const d=s.d||(s.d=cardDisp(Lopp));live.add(d);setTex(d.card,backTex());d.card.scale.set(d.card._k);d.visible=!(s.delay>0);d.position.set(s.x,s.y);d.rotation=s.r;d.scale.set(HW()*s.s/300);d.zIndex=k});
  /* 유니트 */
  const paintU=s=>{const d=s.d||(s.d=cardDisp(Lunit));live.add(d);const key=tokKey(s.u,s.i);if(d.card._key!==key){const old=d.card._own,t=canvasTex(308,432,1,k=>token(k,s.u,s.i));d.card.texture=t;d.card.scale.set(t._k);d.card._own=t;d.card._key=key;if(old)old.destroy(true)}return d};
  for(const s of V.units.values()){const d=paintU(s),u=s.u,mine=s.i===me,hv=hover&&hover.t==='unit'&&hover.u===u;d.position.set(s.x+s.ox,s.y+s.oy-(hv?4:0));d.rotation=0;d.alpha=1;d.scale.set(FW(s.i)*s.s*(hv?1.04:1)/300);d.zIndex=s.top?20:1;d.over.alpha=Math.max(0,s.flash)*.75;
    let glow=null;if(sel&&sel.t==='atk'&&sel.u===u)glow='#ffffff';else if(tl.includes(u))glow=mine?'#8fe08a':'#ff5a45';else if(mine&&u.ready&&my&&!sel)glow='#ffd76a';
    d.glow.visible=!!glow;if(glow){d.glow.tint=glow;d.glow.alpha=glow==='#ffffff'?1:pulse}}
  for(const s of V.ghosts){const d=s.d;if(!d)continue;live.add(d);const p=s.t/.45;d.alpha=Math.max(0,1-p);d.position.set(s.x,s.y+s.t*30);d.rotation=s.t*.5*(s.i===me?1:-1);d.scale.set(FW(s.i)*(1+s.t*.3)/300);d.glow.visible=false;d.over.alpha=.5*(1-p)}
  /* 내 손패 */
  const hs=V.hand[me],hk=hover&&hover.t==='hand'&&!mouse.down&&!sel&&!V.mull?hover.k:-1;
  hs.forEach((s,k)=>{const d=s.d||(s.d=cardDisp(Lhand));live.add(d);setTex(d.card,faceTex(s.c));d.card.scale.set(d.card._k);const can=my&&g.can(me,s.c),on=sel&&sel.t==='hand'&&sel.k===k;
    d.visible=!(s.delay>0)&&k!==hk;d.position.set(s.x,s.y-(on&&!s.drag?70:0));d.rotation=s.drag?0:s.r;d.scale.set(HW()*s.s*(s.drag?1.08:1)/300);d.zIndex=s.drag?40:k;
    if(V.mull){const m=V.mull.set.has(k);d.card.tint='#ffffff';d.glow.visible=false;if(m!==!!d.mark?.visible){if(!d.mark){d.mark=spr(swapTex());d.addChild(d.mark)}d.mark.visible=m}}
    else{if(d.mark)d.mark.visible=false;d.card.tint=can||on?'#ffffff':'#8a8a8a';d.glow.visible=can||on;d.glow.tint=on?'#ffffff':'#ffd76a';d.glow.alpha=on?1:.75}});
  sweep(Lopp);sweep(Lunit);sweep(Lhand)}
function arrowDraw(){fxG.clear();fcSp.visible=false;if(!sel||busy||scene!=='duel')return;let x0,y0,color='#ff5a45';
  if(sel.t==='atk'){const s=V.units.get(sel.u.uid);if(!s)return;x0=s.x;y0=s.y-FH(me)*.3}
  else if(sel.t==='pow'){const h=heroPos(me);x0=h.x;y0=h.y-L.heroR;if(sel.side==='mine')color='#8fe08a'}
  else{const s=V.hand[me][sel.k],c=g.p[me].hand[sel.k];if(!s||!c||(!sel.arrow&&!sel.pin))return;x0=s.x;y0=s.y-(sel.pin?0:L.handH*.5+70);if(needs(c)!=='foe')color='#8fe08a'}
  const x1=mouse.x,y1=mouse.y,mx=(x0+x1)/2,my=Math.min(y0,y1)-90,n=22;
  for(let i=1;i<n;i++){const t=(i+(now/60%1))/n,a=1-t;fxG.circle(a*a*x0+2*a*t*mx+t*t*x1,a*a*y0+2*a*t*my+t*t*y1,4+t*5).fill({color,alpha:.35+t*.65})}
  const an=Math.atan2(y1-my,x1-mx),co=Math.cos(an),si=Math.sin(an),P=(x,y)=>[x1+x*co-y*si,y1+x*si+y*co];fxG.poly([...P(10,0),...P(-22,-17),...P(-14,0),...P(-22,17)]).fill({color}).stroke({color:'#ffffff',width:2});
  if(sel.t==='atk'&&hover&&hover.t==='unit'&&hover.i===foe&&g.targets(me).includes(hover.u)){const r=forecast(sel.u,hover.u),s=V.units.get(hover.u.uid),txt=`${r[0]} 주고 ${r[1]} 받음`;if(!s)return;MC.font=`800 19px ${SANS}`;const w=MC.measureText(txt).width+32;
    repaint(fcSp,txt,w,40,Math.min(2,SC*DPR),k=>{k.fillStyle='#000d';rr(k,2,2,w-4,36,8);k.fill();k.strokeStyle='#ff5a45';k.lineWidth=2;k.stroke();T(k,txt,w/2,21,`800 19px ${SANS}`,'#fff')});fcSp.visible=true;fcSp.position.set(clamp(s.x,w/2+4,VW-w/2-4),s.y-FH(foe)/2-30)}}
function previewDraw(){pvCard.visible=pvNotes.visible=false;if(!hover||mouse.down||(sel&&sel.pin)||V.modal||V.mull||scene!=='duel'||!g)return;const nw=250,res=Math.min(2,SC*DPR);let c,u,x,y,w,nx,ny,bottom;
  if(hover.t==='hand'&&!sel){const s=V.hand[me][hover.k];if(!s||s.delay>0)return;const b=bigRect(s);c=s.c;x=b.x;y=b.y;w=b.w;
    if(L.port){nx=clamp(x-nw/2,8,VW-nw-8);bottom=y-b.h/2-8}else{nx=x+w/2+12+nw>VW?x-w/2-12-nw:x+w/2+12;ny=y-b.h/2}}
  else{let ax,ay,aw;if(hover.t==='unit'){const s=V.units.get(hover.u.uid);if(!s||(sel&&sel.t==='atk'&&sel.u===s.u))return;c=s.u.c;u=s.u;ax=s.x;ay=s.y;aw=FW(s.i)}else if(hover.t==='ench'){c=hover.c;const z=zones.find(z=>z.q.c===c);if(!z)return;ax=z.x;ay=z.y;aw=z.w}else return;
    w=300;const h=420;
    if(L.port){x=ax>=VW/2?160:VW-160;y=clamp(ay>L.mid?ay-L.fhMe/2-h/2-14:ay+L.fhOpp/2+h/2+14,h/2+8,VH-h/2-8);nx=x<VW/2?x+w/2+10:x-w/2-10-nw;ny=y-h/2}
    else{const right=ax+aw/2+16+w+nw+16<VW;x=right?ax+aw/2+16+w/2:ax-aw/2-16-w/2;y=clamp(hover.t==='ench'?ay+(ay<VH/2?240:-240):ay,h/2+8,VH-h/2-8);nx=right?x+w/2+10:x-w/2-10-nw;ny=y-h/2}}
  if(u){const i=[...V.units.values()].find(s=>s.u===u).i,o={ap:g.ap(u,i),dp:g.dp(u,i),hp:u.hp,max:u.max};if(repaint(pvCard,c.id+JSON.stringify(o),308,432,FR(),k=>face(k,c,o)))pvCard.anchor.set(CA.x,CA.y)}
  else{if(pvCard._own){pvCard._own.destroy(true);pvCard._own=null}pvCard._key=null;setTex(pvCard,faceTex(c))}
  pvCard.visible=true;pvCard.position.set(x,y);pvCard.scale.set(w/300*pvCard._k);
  const N=notesPaint(c,u,nw);if(N){repaint(pvNotes,N.key+nw,nw,N.h,res,N.paint);pvNotes.visible=true;pvNotes.position.set(nx,clamp(bottom!==undefined?bottom-N.h:ny,8,VH-N.h-8))}}
function overlaysDraw(){const res=Math.min(2,SC*DPR);
  rvCard.visible=rvLabel.visible=!!V.reveal;if(V.reveal){const p=easeOut(Math.min(1,V.reveal.t/.22));setTex(rvCard,faceTex(V.reveal.c));rvCard.alpha=p;rvCard.position.set(VW/2,L.mid-10);rvCard.scale.set((.7+.3*p)*rvCard._k);
    repaint(rvLabel,'rv',160,40,res,k=>T(k,'상대가 냄',80,20,`800 20px ${SERIF}`,'#ff8a75','center','#000',5));rvLabel.position.set(VW/2,L.mid-240)}
  banSp.visible=!!V.banner;if(V.banner){const b=V.banner,p=b.t/(CFG.banner/1000),a=p<.2?p/.2:p>.75?(1-p)/.25:1,fs=L.port?46:60;
    repaint(banSp,b.s+b.color+VW,VW,120,Math.min(1.5,res),k=>{k.fillStyle=lg(k,0,0,VW,0,'#0000','#000c','#000c','#0000');k.fillRect(0,0,VW,120);T(k,b.s,VW/2,62,fit(k,b.s,VW-40,900,fs,SERIF),b.color,'center','#000',8)});banSp.alpha=clamp(a,0,1);banSp.position.set(VW/2+(1-easeOut(Math.min(1,p*4)))*-80,L.mid)}
  saySp.visible=!!V.say;if(V.say){const s=V.say,a=s.t<.15?s.t/.15:s.t>s.ms/1000-.25?(s.ms/1000-s.t)/.25:1;MC.font=`800 20px ${SANS}`;const w=Math.min(VW-16,MC.measureText(s.s).width+48);
    repaint(saySp,s.s+w,w,48,res,k=>{k.fillStyle='#000d';rr(k,2,2,w-4,44,10);k.fill();k.strokeStyle='#d2ac6488';k.lineWidth=1.5;k.stroke();T(k,s.s,w/2,25,fit(k,s.s,w-24,800,20,SANS),'#fff')});saySp.alpha=clamp(a,0,1);saySp.position.set(VW/2,L.sayY)}
  loadSp.visible=scene==='load';if(loadSp.visible){repaint(loadSp,'ld',300,60,res,k=>T(k,'불러오는 중…',150,30,`800 26px ${SERIF}`,'#f0e5cd','center','#000',5));loadSp.position.set(VW/2,VH/2)}}
let bgKey='';
function bgDraw(){const t=g&&scene==='duel'?g.terrain:null,tb=pic('bg_duel'),key=[W,H,t&&t.id,g&&scene==='duel'?g.names:'',me,!!tb].join();if(key===bgKey)return;bgKey=key;const c=t?COL[t.el]:null;
  repaint(bgSp,key,256,256,1,k=>{k.fillStyle=rg(k,128,115,2,190,c?c[1]:'#2c3b5c',c?c[2]:'#0a0e19');k.fillRect(0,0,256,256);if(tb&&!t){/* 탁자 그림 (256칸에 맞춰 눌러 그린 뒤 화면 크기로 늘림) */k.drawImage(tb,0,0,256,256);k.fillStyle='#070a1299';k.fillRect(0,0,256,256)}
    if(g&&scene==='duel'&&!t)for(const[i,y]of[[foe,.1],[me,.9]]){const e=COL[g.names[i]];k.fillStyle=rg(k,128,256*y,2,150,e[1]+'70',e[1]+'00');k.fillRect(0,0,256,256)}});bgSp.scale.set(W/256,H/256);
  const im=t&&cpic(t);terSp.visible=!!im;if(im){repaint(terSp,'t'+t.id,im.naturalWidth,im.naturalHeight,1,k=>{k.drawImage(im,0,0);k.fillStyle='#070a1288';k.fillRect(0,0,im.naturalWidth,im.naturalHeight)});terSp.anchor.set(.5);const s=Math.max(W/im.naturalWidth,H/im.naturalHeight);terSp.scale.set(s);terSp.position.set(W/2,H/2);terSp.alpha=.6}
  repaint(vigSp,'v',256,256,1,k=>{k.fillStyle=rg(k,128,128,70,185,'#0000','#000c');k.fillRect(0,0,256,256)});vigSp.scale.set(W/256,H/256)}
let hKey='',mKey='';
function hudDraw(){const key=hudKey();if(key!==hKey){hKey=key;btns=[];zones=[];repaint(hudSp,key,VW,VH,Math.min(2,SC*DPR),k=>{if(scene==='duel'&&g)drawBoard(k)})}
  const m=V.modal,mk2=m?[m.t,m.w,VW,VH,hover&&hover.t==='btn'?hover.id:''].join():'';modalSp.visible=!!m;if(!m)modalSp._key='';if(m&&mk2!==mKey){mbtns=[];repaint(modalSp,mk2,VW,VH,Math.min(2,SC*DPR),drawModal)}mKey=mk2}

/* ===== 매 프레임 ===== */
function resize(){calcLayout();root.scale.set(SC);root.position.set(OX,OY);hKey=mKey=bgKey='';layout()}
addEventListener('resize',resize);
app.ticker.add(tk=>{const dt=Math.min(.05,tk.deltaMS/1000);now=performance.now();
  for(let i=tweens.length-1;i>=0;i--){const w=tweens[i];w.t+=dt*1000;const p=Math.min(1,w.t/w.dur),e=w.ease(p);for(const k in w.to)w.o[k]=w.from[k]+(w.to[k]-w.from[k])*e;if(p>=1){tweens.splice(i,1);w.r()}}
  const kf=1-Math.exp(-dt*13);
  for(const hs of V.hand)for(const s of hs){if(s.delay>0){s.delay-=dt;continue}if(s.drag)continue;s.x+=(s.tx-s.x)*kf;s.y+=(s.ty-s.y)*kf;s.r+=(s.tr-s.r)*kf;s.s+=(s.ts-s.s)*kf}
  for(const s of V.units.values()){s.x+=(s.tx-s.x)*kf;s.y+=(s.ty-s.y)*kf;s.s+=(s.ts-s.s)*kf;if(s.flash>0)s.flash-=dt*3}
  V.ghosts=V.ghosts.filter(s=>(s.t+=dt)<.45);
  V.casts=V.casts.filter(c=>{c.t+=dt;if(!c.d){c.d=spr(faceTex(c.c),CA.x,CA.y);c.d.zIndex=30;Lfx.addChild(c.d)}const p=easeOut(Math.min(1,c.t/.55));c.d.alpha=1-p*p;c.d.position.set(c.x+(VW/2-c.x)*p,c.y+(L.mid-c.y)*p);c.d.scale.set(HW()*(1+p*.5)/300*c.d._k);if(c.t<.55)return true;c.d.destroy();return false});
  V.parts=V.parts.filter(p=>{p.t+=dt;p.vy+=p.gr*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;const a=1-p.t/p.max;if(a<=0){p.d.visible=false;Lfx.removeChild(p.d);pool.push(p.d);return false}p.d.alpha=a;p.d.position.set(p.x,p.y);p.d.scale.set(p.z*(1-p.t/p.max*.6)/14);return true});
  V.floats=V.floats.filter(f=>{f.t+=dt;const p=f.t/1.1;if(p>=1){f.d.destroy();return false}const sc=p<.15?.6+p/.15*.6:1.2-Math.min(.2,(p-.15)*.6);f.d.alpha=p>.7?(1-p)/.3:1;f.d.position.set(f.x,f.y-p*70);f.d.scale.set(sc*f.d._k);return true});
  [me,foe].forEach((i,n)=>{const h=V.hero[i],s=heroFx[n];if(h.f>0)h.f-=dt*2.5;s.alpha=scene==='duel'&&g?Math.max(0,h.f)*.9:0;if(g&&scene==='duel'){const p=heroPos(i);s.position.set(p.x,p.y);s.scale.set(L.heroR*2.6/32)}});
  if(V.banner&&(V.banner.t+=dt)>CFG.banner/1000)V.banner=null;if(V.say&&(V.say.t+=dt)>V.say.ms/1000)V.say=null;if(V.reveal)V.reveal.t+=dt;
  V.shake*=Math.exp(-dt*9);if(V.shake<.3)V.shake=0;root.position.set(OX+(Math.random()-.5)*V.shake*SC,OY+(Math.random()-.5)*V.shake*SC);
  hover=pick();cv.style.cursor=hover&&(hover.t==='btn'||(scene==='duel'&&(V.mull?hover.t==='hand':!busy&&g&&g.cur===me&&(hover.t==='hand'||(hover.t==='unit'&&(hover.i===me||sel))))))?'pointer':'default';
  bgDraw();hudDraw();syncCards();arrowDraw();previewDraw();overlaysDraw()});
window.DUEL={get g(){return g},get me(){return me},get busy(){return busy},get scene(){return scene},get V(){return V},get sel(){return sel},get btns(){return V.modal?mbtns:btns},get L(){return L},
  screen:(x,y)=>[x*SC+OX,y*SC+OY],hero:i=>heroPos(i),sync:()=>reconcile(),get VW(){return VW},get VH(){return VH},
  begin,finish,cardCanvas,backCanvas,COL,GRADE,STYLE,sfx:n=>{audio();sfx(n)},get mute(){return opt.mute},toggleMute(){opt.mute=!opt.mute;save();if(!opt.mute){audio();sfx('click')}}};
resize();await Promise.all(Object.values(COVER).map(load));startScene();
})();
