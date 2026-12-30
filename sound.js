/* 소리: 효과음과 배경 음악을 파일 없이 즉석에서 만듦 (Web Audio)
   - 효과음 SND.sfx(이름) / 배경 음악은 화면(메뉴·대결·뽑기)에 맞춰 스스로 바뀜
   - 크기는 맨 위 VOL 에서 조절 */
(function(){
const VOL={sfx:1,bgm:.45,rev:.5};
/* 효과음마다 크기 맞춤 (작게 만들어지는 소리를 키움) */
const GAIN={click:3,draw:5,add:3.2,remove:3.5,swing:3.5,token:2.8,rev0:2.2,rev1:3,no:2.4,item:1.9,block:1.5,coin:1.6,discard:1.5,hit:1.5,heal:1.4,freeze:1.5,spell:1.3,enchant:1.3,play:1.4,trapset:1.3,turn:1.2,rev2:1.3,pack:.7,fuse:.65,win:.8};
let AC=null,B=null,S=null,cur=null,musicOn=true,muted=false,timer=0;
try{musicOn=JSON.parse(localStorage.duelSnd||'{}').music!==false}catch{}
const F=n=>440*Math.pow(2,(n-69)/12);

/* ===== 소리 길 ===== */
function build(ctx){const b={};b.out=ctx.createDynamicsCompressor();b.out.threshold.value=-14;b.out.ratio.value=5;b.out.connect(ctx.destination);
  b.master=ctx.createGain();b.master.connect(b.out);
  const len=Math.floor(ctx.sampleRate*2.4),ir=ctx.createBuffer(2,len,ctx.sampleRate);for(let c=0;c<2;c++){const d=ir.getChannelData(c);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2.6)}
  b.rev=ctx.createConvolver();b.rev.buffer=ir;const rg=ctx.createGain();rg.gain.value=VOL.rev;b.rev.connect(rg).connect(b.master);
  b.nb=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);const d=b.nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  b.sb={};b.ctx=ctx;
  b.bgm=ctx.createGain();b.bgmR=ctx.createGain();b.bgm.gain.value=b.bgmR.gain.value=musicOn?VOL.bgm:0;b.bgm.connect(b.master);b.bgmR.connect(b.rev);return b}
function sbus(n){if(!B.sb[n]){const d=B.ctx.createGain(),r=B.ctx.createGain();d.gain.value=r.gain.value=VOL.sfx*(GAIN[n]||1);d.connect(B.master);r.connect(B.rev);B.sb[n]={d,r}}return B.sb[n]}
function layer(){const t=AC.currentTime,d=AC.createGain(),r=AC.createGain();for(const g of[d,r]){g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(1,t+1)}d.connect(B.bgm);r.connect(B.bgmR);return{d,r}}
function out(node,D,rv){node.connect(D.d);if(rv){const g=AC.createGain();g.gain.value=rv;node.connect(g).connect(D.r)}}
function env(t,dur,vol,att){const a=AC.createGain();a.gain.setValueAtTime(.0001,t);a.gain.linearRampToValueAtTime(vol,t+(att||.005));a.gain.exponentialRampToValueAtTime(.0001,t+dur);return a}

/* ===== 악기 ===== */
function tone(D,t,type,f0,f1,dur,vol,rv,att){const o=AC.createOscillator(),a=env(t,dur,vol,att);o.type=type;o.frequency.setValueAtTime(f0,t);if(f1!==f0)o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);o.connect(a);out(a,D,rv);o.start(t);o.stop(t+dur+.05)}
function noise(D,t,dur,vol,ft,f0,f1,q,rv,att){const s=AC.createBufferSource(),f=AC.createBiquadFilter(),a=env(t,dur,vol,att);s.buffer=B.nb;s.loop=true;f.type=ft;f.frequency.setValueAtTime(f0,t);if(f1&&f1!==f0)f.frequency.exponentialRampToValueAtTime(f1,t+dur);f.Q.value=q||.8;s.connect(f).connect(a);out(a,D,rv);s.start(t,Math.random());s.stop(t+dur+.05)}
function bell(D,t,f,dur,vol,rv,ratio,idx){const c=AC.createOscillator(),m=AC.createOscillator(),mg=AC.createGain(),a=env(t,dur,vol,.003);c.frequency.value=f;m.frequency.value=f*(ratio||3.01);mg.gain.setValueAtTime(f*(idx||2),t);mg.gain.exponentialRampToValueAtTime(1,t+dur*.6);m.connect(mg).connect(c.frequency);c.connect(a);out(a,D,rv);c.start(t);m.start(t);c.stop(t+dur+.05);m.stop(t+dur+.05)}
function pad(D,t,notes,dur,vol,cut,rv){const f=AC.createBiquadFilter(),a=AC.createGain();f.type='lowpass';f.frequency.value=cut;f.Q.value=.5;a.gain.setValueAtTime(.0001,t);a.gain.linearRampToValueAtTime(vol,t+dur*.3);a.gain.setValueAtTime(vol,t+dur*.75);a.gain.linearRampToValueAtTime(.0001,t+dur*1.25);
  for(const n of notes)for(const dt of[-7,7]){const o=AC.createOscillator();o.type='sawtooth';o.frequency.value=F(n);o.detune.value=dt;o.connect(f);o.start(t);o.stop(t+dur*1.25+.05)}f.connect(a);out(a,D,rv)}
function pluck(D,t,f,dur,vol,rv,type){const o=AC.createOscillator(),lp=AC.createBiquadFilter(),a=env(t,dur,vol,.004);o.type=type||'triangle';o.frequency.value=f;lp.type='lowpass';lp.frequency.setValueAtTime(Math.min(9000,f*6),t);lp.frequency.exponentialRampToValueAtTime(Math.max(200,f*1.2),t+dur);o.connect(lp).connect(a);out(a,D,rv);o.start(t);o.stop(t+dur+.05)}
const chord=(D,t,ns,dur,vol,rv,gap)=>ns.forEach((n,k)=>bell(D,t+k*(gap||0),F(n),dur,vol,rv,2,1.2));

/* ===== 효과음 ===== */
const SFX={
  click:t=>{tone(S,t,'triangle',1100,700,.05,.25);noise(S,t,.03,.12,'highpass',3000)},
  draw:t=>{noise(S,t,.11,.3,'bandpass',1800,4200,1.2);tone(S,t+.02,'sine',900,1300,.05,.08)},
  add:t=>{tone(S,t,'triangle',660,990,.07,.25);noise(S,t,.05,.15,'bandpass',3000,5000,1)},
  remove:t=>{tone(S,t,'triangle',700,440,.08,.22);noise(S,t,.05,.12,'bandpass',2500,1500,1)},
  play:t=>{tone(S,t,'sine',160,42,.3,.9);noise(S,t,.16,.45,'lowpass',700,200,.7);noise(S,t+.03,.3,.12,'bandpass',1200,3600,1.5,.5);bell(S,t+.06,F(76),.5,.1,.6)},
  token:t=>{tone(S,t,'sine',500,900,.1,.3);bell(S,t+.04,F(88),.3,.1,.4)},
  spell:t=>{noise(S,t,.45,.3,'bandpass',500,3800,2,.5,.08);chord(S,t+.08,[69,76,81],.7,.16,.7,.07)},
  item:t=>{noise(S,t,.05,.3,'highpass',4000);bell(S,t,F(84),.35,.22,.4,2.4,3);bell(S,t+.05,F(91),.45,.16,.5,2.4,3)},
  enchant:t=>{chord(S,t,[64,71,76,83],1,.13,.8,.09);noise(S,t,.8,.12,'bandpass',3000,6000,3,.6,.3)},
  terrain:t=>{tone(S,t,'sine',70,45,1.1,.7,.3,.1);noise(S,t,1,.3,'lowpass',300,900,.7,.5,.25);bell(S,t+.3,F(57),1.2,.12,.8,1.5,1)},
  trapset:t=>{tone(S,t,'square',220,110,.09,.18);noise(S,t,.06,.25,'bandpass',900,400,2);tone(S,t+.09,'sine',98,92,.35,.3,.4)},
  trap:t=>{noise(S,t,.08,.8,'highpass',2500);tone(S,t,'sawtooth',F(50),F(49),.6,.28,.6);tone(S,t,'sawtooth',F(56),F(56),.6,.22,.6);tone(S,t+.02,'sine',110,40,.4,.7);bell(S,t+.05,F(80),.8,.12,.8,1.41,4)},
  swing:t=>noise(S,t,.16,.4,'bandpass',3200,700,1.4,0,.03),
  hit:t=>{noise(S,t,.14,.8,'lowpass',2200,300,.8);tone(S,t,'square',190,55,.13,.3);tone(S,t,'sine',120,45,.16,.6)},
  hit2:t=>{noise(S,t,.25,1,'lowpass',3000,200,.8,.3);tone(S,t,'square',160,40,.2,.35);tone(S,t,'sine',95,30,.4,1,.2);noise(S,t+.02,.1,.4,'highpass',5000)},
  face:t=>{tone(S,t,'sine',110,30,.55,1,.3);noise(S,t,.3,.7,'lowpass',900,150,.8,.4);tone(S,t,'sawtooth',F(45),F(44),.4,.2,.5);tone(S,t,'sawtooth',F(51),F(50),.4,.15,.5)},
  death:t=>{tone(S,t,'sawtooth',300,40,.5,.28,.5);noise(S,t,.5,.35,'bandpass',2500,300,1.5,.6);tone(S,t+.05,'sine',80,35,.4,.5)},
  heal:t=>chord(S,t,[72,76,79,84],.6,.14,.6,.07),
  block:t=>{bell(S,t,F(93),.3,.3,.4,2.76,4);noise(S,t,.05,.3,'highpass',5000);tone(S,t,'triangle',400,300,.08,.2)},
  freeze:t=>{[96,91,88,84].forEach((n,k)=>bell(S,t+k*.05,F(n),.5,.12,.7,3.5,2));noise(S,t,.35,.2,'highpass',6000,9000,1,.5)},
  coin:t=>{bell(S,t,F(88),.25,.25,.3,2.5,2);bell(S,t+.09,F(93),.4,.22,.4,2.5,2)},
  turn:t=>{bell(S,t,F(69),.5,.25,.6,2,1.5);bell(S,t+.14,F(76),.8,.25,.7,2,1.5);noise(S,t,.3,.08,'highpass',5000,8000,1,.4,.1)},
  foe:t=>{tone(S,t,'triangle',F(57),F(57),.3,.3,.5);tone(S,t+.16,'triangle',F(51),F(51),.5,.3,.6);tone(S,t,'sine',70,50,.6,.3)},
  start:t=>{tone(S,t,'sine',65,40,1.6,.8,.5,.02);bell(S,t,F(45),2.2,.3,.9,1.41,3);noise(S,t,1.2,.2,'bandpass',300,2000,1,.6,.4);chord(S,t+.5,[57,64,69],1.2,.12,.8,.12)},
  hero:t=>{noise(S,t,.5,.3,'bandpass',300,5000,2,.5,.1);tone(S,t,'sawtooth',F(45),F(57),.45,.18,.5,.05);chord(S,t+.4,[64,69,76],.9,.15,.8)},
  discard:t=>{noise(S,t,.12,.3,'bandpass',2600,900,1.2);tone(S,t+.05,'sine',200,90,.2,.3,.3)},
  no:t=>{tone(S,t,'square',160,120,.08,.16);tone(S,t+.1,'square',130,100,.11,.16)},
  win:t=>{[[60,64,67],[65,69,72],[67,71,74],[72,76,79,84]].forEach((c,k)=>c.forEach(n=>pluck(S,t+k*.24,F(n),k>2?1.8:.5,.16,.6,'sawtooth')));chord(S,t+.72,[84,88,91,96],1.6,.1,.9,.08);tone(S,t+.72,'sine',65,65,1.4,.5,.3,.02)},
  lose:t=>{[[57,60,64],[55,58,62],[53,57,60],[50,53,57]].forEach((c,k)=>c.forEach(n=>pluck(S,t+k*.4,F(n),k>2?2.2:.7,.15,.7,'sawtooth')));tone(S,t,'sine',55,36,2.8,.5,.4,.1);noise(S,t+1.2,1.6,.1,'bandpass',400,150,2,.8,.4)},
  pack:t=>{tone(S,t,'sine',45,130,1,.7,.2,.5);noise(S,t,1,.35,'bandpass',200,4500,1.5,.4,.9);tone(S,t,'sawtooth',F(45),F(69),1,.1,.5,.8);noise(S,t+.95,.5,.6,'highpass',2500,6000,1,.7);chord(S,t+.95,[69,76,81,88],1.4,.14,.9)},
  rev0:t=>{noise(S,t,.1,.35,'bandpass',1500,4000,1.2);tone(S,t+.03,'sine',220,160,.08,.3)},
  rev1:t=>{noise(S,t,.1,.35,'bandpass',1500,4000,1.2);bell(S,t+.04,F(79),.5,.16,.6)},
  rev2:t=>{noise(S,t,.14,.35,'bandpass',1500,5000,1.2);chord(S,t+.04,[74,81,86],.9,.16,.8,.05);tone(S,t,'sine',120,60,.25,.4)},
  rev3:t=>{noise(S,t,.6,.3,'bandpass',400,5000,2,.6,.15);tone(S,t,'sine',90,45,.6,.8,.3);chord(S,t+.1,[69,73,76,81,88],1.6,.15,.9,.06);pad(S,t+.1,[57,64,69],.9,.08,1800,.6)},
  rev4:t=>{tone(S,t,'sine',80,28,1.2,1,.4);noise(S,t,.4,.8,'lowpass',2500,200,.8,.5);[60,64,67,72,76,79,84,88,91,96].forEach((n,k)=>bell(S,t+.12+k*.065,F(n),1.4,.13,.9,2,1.5));pad(S,t+.15,[48,60,64,67,72],1.8,.1,2600,.7);noise(S,t+.2,2,.12,'highpass',6000,10000,1,.8,.6);chord(S,t+.85,[84,88,91,96],2.4,.12,1)},
  fuse:t=>{noise(S,t,1,.3,'bandpass',400,5500,3,.5,.7);tone(S,t,'triangle',180,1300,1,.2,.5,.5);tone(S,t,'sine',60,110,1,.5,.2,.4);noise(S,t+1,.3,.6,'highpass',3000);chord(S,t+1,[72,79,84,91],1.5,.16,.9,.03)}};
function sfx(n){if(!AC||muted||!SFX[n])return;S=sbus(n);try{SFX[n](AC.currentTime+.01)}catch{}}

/* ===== 배경 음악 =====
   한 마디 = 16칸, 8마디가 한 바퀴. ch = 마디별 화음(맨 앞이 밑음), mel = 마디별 가락 [칸, 음, 길이(칸)] */
const M={
  menu:{bpm:60,ch:[[50,57,62,65],[50,57,62,65],[46,53,58,62],[46,53,58,62],[43,50,55,58],[43,50,55,58],[45,52,57,61],[45,52,57,61]],
    mel:[[[0,81],[4,86],[8,89],[12,88]],[[0,86],[8,81]],[[0,82],[4,86],[8,89],[12,86]],[[0,82],[8,77]],[[0,79],[4,82],[8,86],[12,84]],[[0,82],[8,79]],[[0,81],[4,85],[8,88],[12,85]],[[0,81],[12,76]]]},
  duel:{bpm:104,ch:[[40,52,55,59],[40,52,55,59],[36,48,52,55],[38,50,54,57],[40,52,55,59],[40,52,55,59],[36,48,52,55],[35,47,51,54]],
    mel:[[[0,76,6],[6,79,2],[8,78,4],[12,76,4]],[[0,71,8],[12,74,4]],[[0,76,4],[4,79,4],[8,84,6],[14,83,2]],[[0,81,6],[8,78,8]],[[0,76,6],[6,79,2],[8,78,4],[12,76,4]],[[0,83,8],[10,81,2],[12,79,4]],[[0,76,4],[4,72,4],[8,76,4],[12,79,4]],[[0,78,8],[8,75,8]]]},
  gacha:{bpm:92,ch:[[45,57,60,64],[41,57,60,65],[48,55,60,64],[43,55,59,62],[45,57,60,64],[41,57,60,65],[48,55,60,64],[43,55,59,62]]}};
function step(m,L,k,t,sd){const bar=Math.floor(k/16)%8,s=k%16,cyc=Math.floor(k/128),ch=m.ch[bar],root=ch[0];
  if(m===M.menu){                                   /* 메뉴: 느린 오르골, 낮게 깔리는 화음, 심장 소리 */
    if(s===0){pad(L,t,ch.slice(1),sd*16,.05,520,.5);tone(L,t,'sine',F(root-12),F(root-12),sd*14,.22,.2,.4)}
    for(const[st,n]of m.mel[bar])if(st===s&&Math.random()>.12)bell(L,t+Math.random()*.02,F(n),2.2,.07,.9,3.5,1.2);
    if(s%4===2&&Math.random()<.25)bell(L,t,F(ch[1+(Math.random()*3|0)]+24),1.6,.03,.9,3.5,1);
    if(bar%4===3&&s===8)noise(L,t,sd*8,.035,'bandpass',300,1400,2,.7,sd*6);
    if(bar%2===0&&(s===0||s===3))tone(L,t,'sine',55,38,.25,.16)}
  else if(m===M.duel){                              /* 대결: 낮은 줄 소리가 끌고 가고, 두 바퀴째마다 가락이 얹힘 */
    if(s===0)pad(L,t,ch.slice(1),sd*16,.04,900,.4);
    if(s%2===0)pluck(L,t,F(root+[0,0,12,0,0,7,12,0][s/2]),sd*1.9,.2,0,'sawtooth');
    if(s%8===0||(s===10&&bar%2))tone(L,t,'sine',130,40,.2,.5);
    if(s===4||s===12){noise(L,t,.12,.1,'bandpass',1800,900,1,.3);tone(L,t,'triangle',180,120,.1,.08)}
    if(s%2===1||s%4===2)noise(L,t,.03,s%4===2?.05:.025,'highpass',7000);
    if((cyc||bar>1)&&(s%2===0||Math.random()<.4))pluck(L,t,F(ch[1+(s%3)]+12+(s%8>4?12:0)),sd*1.5,.045,.5);
    if(cyc%2===1)for(const[st,n,ln]of m.mel[bar])if(st===s){tone(L,t,'triangle',F(n),F(n),ln*sd*1.1,.09,.6,.02);bell(L,t,F(n),ln*sd,.03,.6,2,1)}}
  else{                                             /* 뽑기: 반짝이는 종소리가 오르내림 */
    if(s===0){pad(L,t,ch.slice(1),sd*16,.045,1200,.5);tone(L,t,'sine',F(root),F(root),sd*12,.2,.2,.05)}
    bell(L,t,F(ch[[1,2,3,2,1,3,2,3][s%8]]+12+(s>=8?12:0)),.6,.05,.8,2,1);
    if(s%8===0)tone(L,t,'sine',110,45,.18,.3);if(s%4===2)noise(L,t,.03,.03,'highpass',7000);
    if(s===0&&bar%2===0)bell(L,t,F(ch[3]+24),2.5,.06,.9,3.5,2)}}
function advance(until){while(cur&&cur.next<until){const sd=60/cur.m.bpm/4;step(cur.m,cur.L,cur.k,cur.next,sd);cur.k++;cur.next+=sd}}
function bgm(name){if(!AC||(cur?cur.name:null)===(name||null))return;
  if(cur){const L=cur.L,t=AC.currentTime;for(const g of[L.d,L.r]){g.gain.cancelScheduledValues(t);g.gain.setValueAtTime(g.gain.value,t);g.gain.linearRampToValueAtTime(.0001,t+1.2)}setTimeout(()=>{L.d.disconnect();L.r.disconnect()},4000)}
  cur=name&&M[name]?{name,m:M[name],L:layer(),k:0,next:AC.currentTime+.2}:null}

/* 지금 화면에 맞는 음악을 고르고, 조금 앞까지 미리 연주해 둠 */
function tick(){if(!AC||AC.state!=='running')return;const mt=!!(window.DUEL&&DUEL.mute);if(mt!==muted){muted=mt;B.master.gain.setTargetAtTime(mt?0:1,AC.currentTime,.05)}
  const meta=document.getElementById('meta'),g=window.DUEL&&DUEL.g;
  bgm(!musicOn||muted?null:meta&&!meta.hidden?(['gacha','fuse'].includes(meta.dataset.view)?'gacha':'menu'):g&&g.win===null?'duel':null);
  if(cur){if(cur.next<AC.currentTime-.2)cur.next=AC.currentTime+.05;advance(AC.currentTime+.4)}}
function init(){if(AC){if(AC.state==='suspended'&&!document.hidden)AC.resume();return}
  try{AC=new(window.AudioContext||window.webkitAudioContext)();B=build(AC);timer=setInterval(tick,120)}catch{AC=null}}
addEventListener('pointerdown',init,true);addEventListener('keydown',init,true);
document.addEventListener('visibilitychange',()=>{if(!AC)return;document.hidden?AC.suspend():AC.resume()});

/* 시험용: 소리를 틀지 않고 만들어서 크기만 잼 */
async function render(name,sec,isBgm){const keep=[AC,B,cur,S],on=musicOn;musicOn=true;const ctx=new OfflineAudioContext(2,Math.floor(44100*sec),44100);AC=ctx;B=build(ctx);
  try{if(isBgm){cur={name,m:M[name],L:layer(),k:0,next:.05};advance(sec)}else{S=sbus(name);SFX[name](.01)}}finally{[AC,B,cur,S]=keep;musicOn=on}
  const d=(await ctx.startRendering()).getChannelData(0);let pk=0,sq=0;for(let i=0;i<d.length;i++){const v=Math.abs(d[i]);if(v>pk)pk=v;sq+=v*v}return{peak:+pk.toFixed(3),rms:+Math.sqrt(sq/d.length).toFixed(4)}}

window.SND={init,sfx,names:Object.keys(SFX),moods:Object.keys(M),render,get music(){return musicOn},get mood(){return cur&&cur.name},get state(){return AC&&AC.state},
  toggleMusic(){musicOn=!musicOn;try{localStorage.duelSnd=JSON.stringify({music:musicOn})}catch{}if(AC){const t=AC.currentTime;for(const g of[B.bgm,B.bgmR])g.gain.setTargetAtTime(musicOn?VOL.bgm:0,t,.1)}return musicOn}};
})();
