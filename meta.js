/* 대결 밖의 화면: 홈 · 일반 듀얼 · 대전장(무한 모드) · 덱 편성 · 뽑기 · 상점
   저장은 이 기기 안(localStorage). 실제 결제는 연결하지 않음 (상점은 가격 표시만) */
(function(){
/* ===== 조절하는 숫자 ===== */
const M={
  start:{gold:300,gem:100},                                   // 처음 받는 재화
  win:[30,50,80], lose:10,                                    // 일반 듀얼 골드 (쉬움·보통·어려움 / 패배)
  foeLife:[25,25,30],                                         // 일반 듀얼 상대 라이프
  coinCard:10,                                                // 코인 몇 개에 카드 1장
  drop:{언커먼:[.10,10],레어:[.05,20],에픽:[.02,40],전설:[.01,60]},          // [통째로 나올 확률, 확정까지 조각 수]
  shardGem:{언커먼:5,레어:10,에픽:20,전설:30},                         // 조각 1개 값(보석)
  pack:{gold:60,gem:20,n:1,ten:10,pity:150,rate:{커먼:.60,언커먼:.25,레어:.10,에픽:.04,전설:.01}},
  cap:{커먼:3,언커먼:3,레어:3,에픽:2,전설:1},                          // 같은 카드를 덱에 넣는 한도 (보유는 제한 없음). 전설은 종류와 상관없이 덱에 1장
  fuse:{커먼:3,언커먼:3,레어:4,에픽:5},                                 // 합성: 같은 등급 카드 몇 장 → 한 등급 위 1장
  dup:{커먼:5,언커먼:15,레어:40,에픽:100,전설:300},                      // 한도를 넘은 카드가 바뀌는 골드
  ticket:{max:10,min:30,gem:30,n:5},                          // 입장권: 최대, 회복(분), 충전 값·장수
  daily:[['gold',100],['gold',150],['gem',30],['gold',200],['coin',5],['gold',300],['gem',100]],
  arena:{life:f=>25+f*2,level:f=>Math.min(2,Math.floor(f/3)),gold:f=>20+f*10},   // f = 0부터 세는 층
  deckN:30, deckMin:24, legend:1, slots:9, page:40};
const HERO=Engine.HEROES,TH=Engine.THEMES, OPEN=Engine.OPEN, THN=Object.keys(DECKS).filter(t=>OPEN.includes(t)), LOCKED=e=>Object.keys(TH).filter(t=>TH[t].el===e&&!OPEN.includes(t)), OPENC=c=>!c.lock&&(!c.th||OPEN.includes(c.th)),   /* v0.7: 열어 둔 테마만 씀. 잠긴 테마 카드는 뽑기·드롭에 안 나옴 */
  EL=[...new Set(THN.map(t=>TH[t].el))], THOF=e=>THN.filter(t=>TH[t].el===e), BY=Object.fromEntries(CARDS.map(c=>[c.id,c])), GR=['커먼','언커먼','레어','에픽','전설'], KIND=['유니트','아이템','마법','인첸트','지형','함정'];
const LV=['쉬움','보통','어려움'], NAME={gold:'골드',gem:'보석',coin:'코인'}, KEY='duelSave5';
const $=document.createElement('div');$.id='meta';$.hidden=true;document.body.appendChild($);
const pop=document.createElement('div');pop.id='pop';pop.hidden=true;document.body.appendChild(pop);
const toastEl=document.createElement('div');toastEl.id='toast';document.body.appendChild(toastEl);
let S, view='home', cur=null, ui={slot:0,fEl:'전체',fKind:'전체',fGr:'전체',own:true,page:0,packEl:EL[0],duelEl:EL[0],packTh:THN[0],duelTh:THN[0],fTh:'전체',wipe:false};

/* ===== 저장 ===== */
function fresh(){return{v:1,gold:0,gem:0,coin:0,tk:M.ticket.max,tkAt:Date.now(),cards:{},shards:{},decks:Array.from({length:M.slots},(_,i)=>({name:'덱 '+(i+1),ids:[]})),cur:0,pity:0,day:'',dayN:0,arena:{floor:0,best:0,on:false},started:false}}
function loadS(){try{S=Object.assign(fresh(),JSON.parse(localStorage[KEY]||'{}'))}catch{S=fresh()}}
const save=()=>{try{localStorage[KEY]=JSON.stringify(S)}catch{}};
const today=()=>new Date().toLocaleDateString('sv');
function tickets(){const step=M.ticket.min*60000,t=Date.now();if(S.tk>=M.ticket.max){S.tkAt=t;return S.tk}while(S.tk<M.ticket.max&&t-S.tkAt>=step){S.tk++;S.tkAt+=step}return S.tk}
const own=id=>S.cards[id]||0;
/* 카드 1장 얻기. 한도를 넘으면 골드로 바뀜 → 바뀐 골드를 돌려줌 (0이면 새로 얻음) */
function gain(id){S.cards[id]=own(id)+1;return 0}   /* v1.0: 보유 한도 없음. 남는 카드는 합성 재료 */

/* ===== 작은 도구 ===== */
function h(tag,a,...kids){const e=document.createElement(tag);if(typeof a==='string')e.className=a;else if(a)for(const k in a){const v=a[k];if(k==='on')e.onclick=v;else if(k==='cls')e.className=v;else if(k==='css')e.style.cssText=v;else if(k==='off'){if(v)e.disabled=true}else e.setAttribute(k,v)}
  for(const c of kids.flat(3))if(c!=null&&c!==false)e.append(c);return e}
const btn=(label,on,cls='',off=false)=>h('button',{cls:'b '+cls,on:()=>{DUEL.sfx('click');on()},off},label);
let toastT=0;function toast(s){toastEl.textContent=s;toastEl.className='on';clearTimeout(toastT);toastT=setTimeout(()=>toastEl.className='',1900)}
function hash(s){let x=2166136261;for(let i=0;i<s.length;i++)x=Math.imul(x^s.charCodeAt(i),16777619);return x>>>0}
const pickOne=a=>a[Math.floor(Math.random()*a.length)];
function cardEl(c,o={}){const e=h('div',{cls:'card'+(o.dim?' dim':'')+(o.cls?' '+o.cls:''),on:o.on},DUEL.cardCanvas(c,o.z||.62));
  if(o.badge)e.append(h('span','badge',o.badge));if(o.minus)e.append(h('button',{cls:'minus','aria-label':c.name+' 덱에서 빼기',on:ev=>{ev.stopPropagation();o.minus()}},'−'));if(o.info!==false)e.append(h('button',{cls:'info','aria-label':c.name+' 크게 보기',on:ev=>{ev.stopPropagation();big(c)}},'보기'));return e}
/* 다른 창(뽑기 결과) 위에 겹쳐서 크게 보기 */
function zoom(c){const z=h('div',{cls:'zoom',on:()=>z.remove()},DUEL.cardCanvas(c,1.6),h('p','hint',`${c.grade} · ${c.kind}${c.th?' · '+c.th:''} — 화면을 누르면 닫힙니다`));document.body.append(z);DUEL.sfx('click')}
function big(c){openPop(h('div',{cls:'bigcard',on:closePop},DUEL.cardCanvas(c,1.6),h('p','hint','화면을 누르면 닫힙니다')),true)}
function openPop(node,bare){pop.replaceChildren(bare?node:h('div','panel',node));pop.hidden=false;pop.onclick=bare?closePop:null}
function closePop(){pop.hidden=true;pop.replaceChildren()}
const thChips=(el,cur,on)=>h('div','chips',THOF(el).map(t=>h('button',{cls:'chip'+(cur===t?' on':''),css:`--c:${DUEL.COL[el][0]}`,on:()=>{DUEL.sfx('click');on(t)}},t)),LOCKED(el).map(t=>h('button',{cls:'chip lock',on:()=>toast(t+' — 아직 잠겨 있습니다. 곧 열립니다')},'잠김 · '+t)));
const elChip=(e,on,cur)=>h('button',{cls:'chip'+(cur===e?' on':''),css:DUEL.COL[e]?`--c:${DUEL.COL[e][0]}`:'',on:()=>{DUEL.sfx('click');on(e)}},e);

/* ===== 덱 ===== */
function deckEl(ids){const n={};for(const i of ids){const e=BY[i].el;if(e!=='무')n[e]=(n[e]||0)+1}return Object.keys(n).sort((a,b)=>n[b]-n[a])[0]||null}
function deckCheck(d){const el=deckEl(d.ids),cnt={};for(const i of d.ids)cnt[i]=(cnt[i]||0)+1;
  if(d.ids.length<M.deckMin||d.ids.length>M.deckN)return{el,ok:false,msg:`${d.ids.length}장 — 덱은 ${M.deckMin}~${M.deckN}장입니다 (${d.ids.length<M.deckMin?M.deckMin-d.ids.length+'장 모자랍니다':'장수가 넘습니다'})`};
  for(const i in cnt){if(cnt[i]>own(i))return{el,ok:false,msg:`${BY[i].name}: 가진 것보다 많이 넣었습니다`}}
  for(const u of[true,false]){const nl=d.ids.filter(i=>BY[i].grade==='전설'&&(BY[i].kind==='유니트')===u).length;if(nl>M.legend)return{el,ok:false,msg:`전설 ${u?'유니트':'카드(유니트 아님)'}는 덱에 ${M.legend}장만 넣을 수 있습니다 (지금 ${nl}장)`}}
  const tn={};for(const i of d.ids){const c=BY[i];if(c.kind==='유니트'&&c.th)tn[c.th]=(tn[c.th]||0)+1}const th=Object.keys(tn).sort((a,b)=>tn[b]-tn[a])[0],mix=Object.keys(tn).length;return{el,ok:true,msg:`${th||el} 중심${mix>1?' · 테마 '+mix+'개':''} · ${d.ids.length}장`}}
/* 덱에 한 장 더 넣을 수 있는지. 안 되면 이유 */
function canAdd(d,c){const n=d.ids.filter(i=>i===c.id).length,el=deckEl(d.ids);
  if(d.ids.length>=M.deckN)return`덱이 ${M.deckN}장으로 찼습니다. 뺄 카드의 − 를 먼저 누르세요`;if(n>=own(c.id))return own(c.id)?'가진 카드를 모두 넣었습니다':'아직 없는 카드입니다';
  if(c.grade==='전설'&&d.ids.filter(i=>BY[i].grade==='전설'&&(BY[i].kind==='유니트')===(c.kind==='유니트')).length>=M.legend)return`전설은 덱에 유니트 1장, 그 밖의 카드 1장만 넣을 수 있습니다. 넣어 둔 전설을 먼저 빼세요`;
  if(n>=M.cap[c.grade])return`${c.grade} 카드는 ${M.cap[c.grade]}장까지 넣을 수 있습니다`;return''}
function autoFill(d){const el=deckEl(d.ids)||EL.slice().sort((a,b)=>cnt(b)-cnt(a))[0];function cnt(e){return CARDS.reduce((s,c)=>s+(c.el===e?own(c.id):0),0)}
  const tn={};for(const i of d.ids){const t=BY[i].th;if(t)tn[t]=(tn[t]||0)+1}for(const c of CARDS)if(c.th&&TH[c.th].el===el&&own(c.id))tn[c.th]=(tn[c.th]||0)+own(c.id)*.01;const th=Object.keys(tn).sort((a,b)=>tn[b]-tn[a])[0];   /* 덱에 가장 많은 테마(없으면 가장 많이 가진 테마)부터 채움 */
  const pool=CARDS.filter(c=>own(c.id)).sort((a,b)=>(b.th===th)-(a.th===th)||(b.el===el||b.el==='무')-(a.el===el||a.el==='무')||GR.indexOf(b.grade)-GR.indexOf(a.grade)||a.cost-b.cost);
  for(let round=0;round<3;round++)for(const c of pool){if(d.ids.length>=M.deckN)return;if(!canAdd(d,c))d.ids.push(c.id)}}

/* ===== 드롭·뽑기 ===== */
/* 오늘 그 상대·난이도에서 나오는 카드 (날마다 바뀜) */
function dropCard(th,lv){let gr=['언커먼','레어','에픽'][lv],pool=CARDS.filter(c=>c.th===th&&c.grade===gr&&!c.lock);if(!pool.length){gr='레어';pool=CARDS.filter(c=>c.th===th&&c.grade===gr&&!c.lock)}return pool[hash(today()+th+lv)%pool.length]}
function rollGrade(min){const r=M.pack.rate,list=GR.slice(min);let t=list.reduce((s,k)=>s+r[k],0)*Math.random();for(const k of list){t-=r[k];if(t<0)return k}return list[list.length-1]}
/* 테마 팩: 그 테마 카드 + 그 속성의 테마 없는 카드(지형). 전설은 테마가 없어 어느 팩에서나 나옴 */
function rollCard(grade,th){let pool=CARDS.filter(c=>c.grade===grade&&OPENC(c)&&(!th||c.th===th||(!c.th&&(c.el===TH[th].el||c.el==='무'))));if(!pool.length)pool=CARDS.filter(c=>c.grade===grade&&OPENC(c));return pickOne(pool)}
/* 뽑기: n장(1 또는 10). 10장 뽑기는 레어 이상 1장 보장. pity장 동안 전설이 없으면 다음 장이 전설 */
function openPack(th,n=M.pack.n){const out=[];for(let i=0;i<n;i++){S.pity++;let g=S.pity>=M.pack.pity?'전설':rollGrade(0);if(g==='전설')S.pity=0;out.push(g)}
  if(n>=10&&!out.some(g=>GR.indexOf(g)>1))out[n-1]=rollGrade(2);
  return out.map(gr=>{const c=rollCard(gr,th);gain(c.id);return{c,n:own(c.id)}})}
/* 뽑기 연출: 팩이 떨리다 터짐(빛 색 = 가장 높은 등급) → 뒷면으로 깔림(레어 이상은 뒷면이 그 등급 색으로 빛남) → 눌러서 뒤집기. 에픽·전설은 화면이 번쩍이고 흔들림 */
function showPulls(list,title,color){let left=list.length;const best=Math.max(...list.map(p=>GR.indexOf(p.c.grade))),GC=g=>DUEL.GRADE[GR[g]];
  const ok=btn('확인',()=>{closePop();render()},'gold wide',true),all=btn('모두 열기',()=>{all.disabled=true;let t=0;slots.forEach((s,i)=>{if(s.classList.contains('open'))return;setTimeout(()=>s.onclick(),t);t+=GR.indexOf(list[i].c.grade)>2?650:130})},'wide');
  const fx=h('div','flash');
  const slots=list.map((p,i)=>{const gi=GR.indexOf(p.c.grade),e=h('button',{cls:'slot'+(gi>1?' hint':''),css:`--g:${GC(gi)}`,'aria-label':'카드 열기'},DUEL.backCanvas(.8));e.style.animationDelay=i*.07+'s';
    e.onclick=ev=>{if(e.classList.contains('open')){if(ev)zoom(p.c);return}e.classList.remove('hint');e.classList.add('open','g'+gi);e.replaceChildren(...(gi>2?[h('i','rays')]:[]),DUEL.cardCanvas(p.c,.8),h('span','badge',p.n>1?`보유 ${p.n}장`:'새 카드'));
      DUEL.sfx('rev'+gi);if(gi>2){fx.style.setProperty('--g',GC(gi));fx.className='flash';void fx.offsetWidth;fx.className='flash on'+(gi>3?' leg':'');box.classList.remove('shake');void box.offsetWidth;box.classList.add('shake');if(navigator.vibrate)try{navigator.vibrate(gi>3?[60,40,120]:50)}catch{}}
      if(--left<1){ok.disabled=false;all.hidden=true}};return e});
  const box=h('div','pullbox',h('h2',null,title),h('p','hint',list.length>1?'카드를 눌러 한 장씩 여세요. 빛나는 뒷면은 레어 이상 · 연 카드를 다시 누르면 크게 봅니다':'카드를 눌러 여세요 · 연 카드를 다시 누르면 크게 봅니다'),h('div','pulls'+(list.length>5?' ten':list.length<2?' one':''),slots),all,ok);if(list.length<2)all.hidden=true;
  const intro=h('div',{cls:'summon',css:`--g:${GC(best)};--c:${color||'#ffd76a'}`},h('div','ring'),h('div','ring r2'),h('div','sp',packArt(color||'#ffd76a')),h('div','burst'));
  save();openPop(intro,true);pop.onclick=null;DUEL.sfx('pack');
  setTimeout(()=>{if(pop.firstChild!==intro)return;openPop([box,fx]);box.parentNode.classList.add('pullpanel')},1500)}

/* ===== 화면 ===== */
function wallet(){tickets();return h('div','wallet',h('span','g',`골드 ${S.gold}`),h('span','m',`보석 ${S.gem}`),h('span','c',`코인 ${S.coin}`),h('span','t',`입장권 ${S.tk}/${M.ticket.max}`))}
function head(title,back){return h('header',null,back?btn('‹ 뒤로',()=>go(back),'ghost'):h('span'),h('h1',null,title),wallet())}
function go(v){view=v;ui.page=0;ui.wipe=false;render()}
const TAB={home:'home',duel:'home',arena:'home',decks:'decks',deck:'decks',gacha:'gacha',fuse:'gacha',shop:'shop'};
const ICON={home:'M4 11 12 4l8 7v9h-5v-6H9v6H4z',decks:'M7 3h11v15H7zM4 7v14h11',gacha:'M12 2l2.9 6.6 7.1.7-5.4 4.8 1.6 7L12 17.4 5.8 21.1l1.6-7L2 9.3l7.1-.7z',shop:'M5 8h14l-1 13H6zM9 8V6a3 3 0 0 1 6 0v2'};
function nav(){return h('nav',null,[['home','홈'],['decks','덱'],['gacha','뽑기'],['shop','상점']].map(([v,t])=>{const i=h('i');i.innerHTML=`<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="${ICON[v]}"/></svg>`;
  return h('button',{cls:TAB[view]===v?'on':'',on:()=>{DUEL.sfx('click');go(v)}},i,t)}))}
let titled=false;
function titleView(){const fan=h('div','fan');CARDS.filter(c=>c.grade==='전설'&&c.kind==='유니트').slice(3,8).forEach(c=>fan.append(DUEL.cardCanvas(c,.7)));
  return h('section',{cls:'titlev',on:()=>{titled=true;DUEL.sfx('turn');render()}},h('p','over','카드 듀얼'),h('h1','title','일곱 번째 밤'),fan,h('p','tap','화면을 눌러 시작'),h('p','ver','시제품 v1.2'))}
function render(){$.dataset.view=titled?view:'title';if(!titled)return $.replaceChildren(titleView());if(!S.started)return $.replaceChildren(firstView());const f={home:homeView,duel:duelView,arena:arenaView,decks:decksView,deck:deckView,gacha:gachaView,fuse:fuseView,shop:shopView}[view]||homeView;$.replaceChildren(f(),nav());$.scrollTop=0}
const top=ids=>ids.slice().sort((a,b)=>(BY[b].kind==='유니트')-(BY[a].kind==='유니트')||GR.indexOf(BY[b].grade)-GR.indexOf(BY[a].grade))[0];
const cover=d=>{const id=top(d.ids);return id?DUEL.cardCanvas(BY[id],.62):h('div','empty','빈 덱')};

function firstView(){return h('section','first',h('h1','title','일곱 번째 밤'),h('p','sub','시작 덱을 하나 고르세요. 속성마다 영웅이 다릅니다. 지금은 속성마다 테마 덱이 1개씩 열려 있고, 나머지 14개 테마는 차례로 열립니다. 카드는 속성 공통 카드와 테마 전용 카드로 나뉩니다. 고른 덱의 카드 30장으로 시작하고, 나머지는 대결과 뽑기로 모읍니다.'),
  EL.map(e=>[h('h3',{css:`color:${DUEL.COL[e][0]}`},e,h('small','heroof',` 영웅 ${HERO[e].name} · ${HERO[e].pow}: ${HERO[e].d}`)),h('div','starters',THOF(e).map(t=>h('button',{cls:'starter',css:`--c:${DUEL.COL[e][0]};--d:${DUEL.COL[e][1]}`,on:()=>{DUEL.sfx('play');for(const i of DECKS[t])S.cards[i]=own(i)+1;S.decks[0]={name:t+' 시작 덱',ids:DECKS[t].slice()};S.cur=0;Object.assign(S,M.start);S.started=true;save();render()}},
    DUEL.cardCanvas(BY[top(DECKS[t])],.62),h('b',null,t),h('small',null,TH[t].d))),LOCKED(e).map(t=>h('div','starter lock',h('b',null,t),h('small',null,'잠김 · '+TH[t].d))))]))}

function homeView(){const d=S.decks[S.cur],ck=deckCheck(d),box=h('section','home',h('div','top',wallet()),h('h1','title','일곱 번째 밤'),
  h('button',{cls:'mydeck'+(ck.ok?'':' bad'),on:()=>{DUEL.sfx('click');ui.slot=S.cur;go('deck')}},cover(d),h('div',null,h('small',null,'출전 덱'),h('b',null,d.name),h('span',null,ck.msg),h('em',null,'덱 꾸미기 ›'))),
  h('div','modes',
    h('button',{cls:'mode main',on:()=>{DUEL.sfx('click');go('duel')}},h('b',null,'일반 듀얼'),h('small',null,'상대와 난이도를 골라 한 판 · 카드와 조각을 얻음')),
    h('button',{cls:'mode',on:()=>{DUEL.sfx('click');go('arena')}},h('b',null,'대전장'),h('small',null,`갈수록 강해지는 상대와 연속 대결 · 최고 ${S.arena.best}층`)),
    h('button',{cls:'mode',off:true},h('b',null,'스토리'),h('small',null,'준비 중'))),
  h('div','foot',btn(DUEL.mute?'소리 켜기':'소리 끄기',()=>{DUEL.toggleMute();render()},'ghost'),btn(SND.music?'음악 끄기':'음악 켜기',()=>{SND.toggleMusic();render()},'ghost')));
  if(S.day!==today())setTimeout(dailyPop,50);return box}
function decksView(){return h('section',null,head('덱'),h('p','hint',`덱은 ${M.slots}개까지 만들 수 있습니다. 출전 덱 하나로 대결합니다. 덱은 ${M.deckMin}~${M.deckN}장. 전설은 덱마다 유니트 1장 + 그 밖의 카드 1장까지 넣을 수 있습니다.`),
  h('div','decks',S.decks.map((d,i)=>{const ck=deckCheck(d),on=S.cur===i;return h('div','deckcard'+(on?' on':''),cover(d),h('b',null,d.name),h('span',{cls:ck.ok?'':'bad'},d.ids.length?ck.msg:'비어 있음'),on&&h('em',null,'출전 중'),
    h('div','two',btn('꾸미기',()=>{ui.slot=i;go('deck')},'gold'),btn('출전',()=>{S.cur=i;save();render()},'',on||!ck.ok)))})))}
function dailyPop(){if(S.day===today()||!pop.hidden)return;const n=S.dayN%7,[k,v]=M.daily[n];
  openPop([h('h2',null,'접속 보상'),h('div','days',M.daily.map(([a,b],i)=>h('div','day'+(i<n?' done':i===n?' now':''),h('small',null,`${i+1}일`),h('b',null,NAME[a]),h('span',null,b)))),
    btn(`${NAME[k]} ${v} 받기`,()=>{S[k]+=v;S.day=today();S.dayN++;save();DUEL.sfx('win');closePop();render()},'gold wide')])}

function dropRow(th,lv){const c=dropCard(th,lv),[p,need]=M.drop[c.grade],have=S.shards[c.id]||0,full=false,cost=(need-have)*M.shardGem[c.grade];
  return h('div','stage',cardEl(c,{z:.5}),h('div','info2',h('b',null,`${LV[lv]} · 상대 라이프 ${M.foeLife[lv]}`),h('span',null,`승리 골드 ${M.win[lv]} · 코인 1`),
      h('span','drop',`오늘의 카드: ${c.name} (${c.grade})`),h('span',null,full?'이미 한도까지 가졌습니다 (나오면 골드로 바뀜)':`나올 확률 ${Math.round(p*100)}% · 조각 ${have}/${need}`),
      !full&&h('div','bar',h('i',{css:`width:${have/need*100}%`})),
      !full&&h('button',{cls:'link',on:()=>{if(S.gem<cost)return toast(`보석이 ${cost-S.gem}개 모자랍니다`);S.gem-=cost;S.shards[c.id]=0;gain(c.id);save();DUEL.sfx('win');toast(`${c.name}을(를) 얻었습니다`);render()}},`남은 조각 ${need-have}개를 보석 ${cost}개로 받기`)),
    btn('도전',()=>startDuel({mode:'duel',th,lv}),'gold'))}
function duelView(){const d=S.decks[S.cur],ck=deckCheck(d),el=ui.duelEl;if(TH[ui.duelTh].el!==el)ui.duelTh=THOF(el)[0];const th=ui.duelTh;return h('section',null,head('일반 듀얼','home'),
  h('p','deckline'+(ck.ok?'':' bad'),`내 덱: ${d.name} — ${ck.msg} `,h('button',{cls:'link',on:()=>{ui.slot=S.cur;go('deck')}},'덱 꾸미기')),
  h('h3',null,'상대 고르기'),h('div','chips',EL.map(e=>elChip(e,v=>{ui.duelEl=v;render()},el))),thChips(el,th,t=>{ui.duelTh=t;render()}),h('p','hint',`${th} — ${TH[th].d} · 상대 영웅 ${HERO[el].name}(${HERO[el].pow}: ${HERO[el].d}) · 한 판에 입장권 1장`),
  [0,1,2].map(lv=>dropRow(th,lv)))}
function arenaView(){const a=S.arena,f=a.floor;return h('section',null,head('대전장','home'),h('div','arena',h('p','big',a.on?`${f+1}층`:'도전 전'),h('p',null,`최고 기록 ${a.best}층`),
  h('p','hint','이기면 다음 층으로 올라가고, 한 번 지면 처음부터 다시 시작합니다. 층이 오를수록 상대 라이프가 늘고 판단이 좋아집니다.'),
  h('p',null,`다음 상대: 라이프 ${M.arena.life(f)} · ${LV[M.arena.level(f)]} · 승리 골드 ${M.arena.gold(f)}`),
  btn(a.on?`${f+1}층 도전`:'도전 시작 (입장권 1장)',()=>startDuel({mode:'arena'}),'gold wide')))}

function startDuel(c){const d=S.decks[S.cur],ck=deckCheck(d);if(!ck.ok){toast('덱을 먼저 완성해 주세요: '+ck.msg);return}
  const free=c.mode==='arena'&&S.arena.on;if(!free){if(tickets()<1){toast('입장권이 없습니다. 30분에 1장씩 회복됩니다');return}if(S.tk>=M.ticket.max)S.tkAt=Date.now();S.tk--}
  if(c.mode==='arena'){const f=S.arena.floor;S.arena.on=true;c.th=pickOne(THN);c.lv=M.arena.level(f);c.life=M.arena.life(f)}else c.life=M.foeLife[c.lv];
  cur=c;save();DUEL.begin({mine:d.ids,myEl:ck.el,foe:DECKS[c.th],foeEl:TH[c.th].el,level:c.lv,foeLife:c.life})}
/* 대결이 끝났을 때 game.js가 부름 → 끝 화면에 보일 보상 줄 */
function result(win,quit){const c=cur,out=[];cur=null;if(!c)return out;
  if(c.mode==='arena'){const a=S.arena;if(win){const gold=M.arena.gold(a.floor);a.floor++;a.best=Math.max(a.best,a.floor);S.gold+=gold;S.coin++;out.push(`${a.floor}층 돌파 · 골드 +${gold} · 코인 +1`)}else{out.push(`${a.floor}층에서 끝났습니다 · 최고 ${a.best}층`);a.floor=0;a.on=false}}
  else if(win){S.gold+=M.win[c.lv];S.coin++;out.push(`골드 +${M.win[c.lv]} · 코인 +1`);const d=dropCard(c.th,c.lv),[p,need]=M.drop[d.grade];
    if(Math.random()<p){const dup=gain(d.id);out.push(dup?`${d.name} 드롭 → 한도 초과, 골드 +${dup}`:`카드 드롭! ${d.name}`)}
    else{const n=S.shards[d.id]=(S.shards[d.id]||0)+1;if(n>=need){S.shards[d.id]=0;gain(d.id);out.push(`조각 ${need}개 완성! ${d.name}`)}else out.push(`${d.name} 조각 +1 (${n}/${need})`)}}
  else if(!quit){S.gold+=M.lose;out.push(`골드 +${M.lose}`)}
  save();return out}

function deckView(){const d=S.decks[ui.slot],ck=deckCheck(d),cnt={};for(const i of d.ids)cnt[i]=(cnt[i]||0)+1;
  const uniq=Object.keys(cnt).map(i=>BY[i]).sort((a,b)=>a.cost-b.cost||a.id.localeCompare(b.id)),curve=Array(8).fill(0);for(const i of d.ids)curve[Math.min(8,Math.max(1,BY[i].cost))-1]++;const top=Math.max(1,...curve);
  if(ui.fTh!=='전체'&&TH[ui.fTh].el!==ui.fEl)ui.fTh='전체';
  let list=CARDS.filter(c=>(ui.fEl==='전체'||c.el===ui.fEl)&&(ui.fTh==='전체'||c.th===ui.fTh)&&(ui.fKind==='전체'||c.kind===ui.fKind)&&(ui.fGr==='전체'||c.grade===ui.fGr)&&(OPENC(c)||own(c.id))&&(!ui.own||own(c.id))&&(!ui.inDeck||cnt[c.id])).sort((a,b)=>GR.indexOf(b.grade)-GR.indexOf(a.grade)||a.cost-b.cost||a.id.localeCompare(b.id));
  const pages=Math.max(1,Math.ceil(list.length/M.page));ui.page=Math.min(ui.page,pages-1);const total=list.length;list=list.slice(ui.page*M.page,(ui.page+1)*M.page);
  const re=()=>{save();const y=$.scrollTop;render();$.scrollTop=y};
  return h('section','deckv',head(d.name,'decks'),h('div','sticky',
    h('p','deckline'+(ck.ok?'':' bad'),ck.msg+(S.cur===ui.slot?' · 출전 덱':'')),
    HERO[ck.el]&&h('p','heroline',h('b',null,`영웅 ${HERO[ck.el].name}`),` ${HERO[ck.el].pow}(코스트 ${HERO[ck.el].cost}) — ${HERO[ck.el].d}`),
    h('div','row3',btn('출전 덱으로',()=>{S.cur=ui.slot;re();toast('이 덱으로 출전합니다')},'',S.cur===ui.slot),btn('자동으로 채우기',()=>{autoFill(d);re()},'',d.ids.length>=M.deckN),btn(ui.wipe?'정말 비울까요?':'비우기',()=>{if(ui.wipe){d.ids=[];ui.wipe=false}else ui.wipe=true;re()},ui.wipe?'warn':'',!d.ids.length)),
    h('div','curve',curve.map((n,i)=>h('div',null,h('i',{css:`height:${n/top*100}%`}),h('small',null,i===7?'8+':i+1)))),
    h('div','mine',uniq.length?uniq.map(c=>h('button',{cls:'pill',css:`--c:${(DUEL.COL[c.el]||['#aaa'])[0]}`,on:()=>{d.ids.splice(d.ids.indexOf(c.id),1);DUEL.sfx('remove');re()}},h('i',null,c.cost),c.name,h('b',null,'×'+cnt[c.id]))):h('p','hint','아래 카드를 누르면 덱에 들어가고, 카드의 − 를 누르면 빠집니다.'))),
    h('h3',null,`카드 (${total})`),
    h('div','chips',['전체',...EL,'무'].map(e=>elChip(e,v=>{ui.fEl=v;ui.page=0;re()},ui.fEl))),
    TH&&EL.includes(ui.fEl)&&h('div','chips',['전체',...THOF(ui.fEl)].map(e=>h('button',{cls:'chip'+(ui.fTh===e?' on':''),css:`--c:${DUEL.COL[ui.fEl][0]}`,on:()=>{DUEL.sfx('click');ui.fTh=e;ui.page=0;re()}},e==='전체'?'테마 전체':e))),
    h('div','chips',['전체',...GR].map(e=>h('button',{cls:'chip'+(ui.fGr===e?' on':''),css:DUEL.GRADE[e]?`--c:${DUEL.GRADE[e]}`:'',on:()=>{DUEL.sfx('click');ui.fGr=e;ui.page=0;re()}},e))),
    h('div','chips',['전체',...KIND].map(e=>elChip(e,v=>{ui.fKind=v;ui.page=0;re()},ui.fKind)),h('button',{cls:'chip'+(ui.own?' on':''),on:()=>{ui.own=!ui.own;ui.page=0;re()}},'가진 카드만'),h('button',{cls:'chip'+(ui.inDeck?' on':''),on:()=>{ui.inDeck=!ui.inDeck;ui.page=0;re()}},'덱에 든 카드만')),
    h('div','grid',list.length?list.map(c=>{const why=canAdd(d,c);return cardEl(c,{dim:!!why&&!cnt[c.id],cls:cnt[c.id]?'in':'',badge:`덱 ${cnt[c.id]||0} · 보유 ${own(c.id)}`,minus:cnt[c.id]?()=>{d.ids.splice(d.ids.indexOf(c.id),1);DUEL.sfx('remove');re()}:null,on:()=>{if(why){toast(why);DUEL.sfx('no');return}d.ids.push(c.id);DUEL.sfx('add');re()}})}):h('p','hint','조건에 맞는 카드가 없습니다.')),
    pages>1&&h('div','pager',btn('‹',()=>{ui.page--;re()},'',ui.page<1),h('span',null,`${ui.page+1} / ${pages}`),btn('›',()=>{ui.page++;re()},'',ui.page>=pages-1)))}

const packImg=new Image();packImg.src='img/pack.webp';
function packArt(color){const a=h('div',{cls:'packart'+(packImg.naturalWidth?' img':''),css:`--c:${color}`});for(let i=0;i<3;i++)a.append(DUEL.backCanvas(.4));return a}
function gachaView(){if(TH[ui.packTh].el!==ui.packEl)ui.packTh=THOF(ui.packEl)[0];const P=M.pack,r=P.rate,el=ui.packEl,th=ui.packTh,nT=CARDS.filter(c=>c.th===th&&!c.lock).length,nC=CARDS.filter(c=>!c.th&&c.el===el&&!c.lock).length,
  ban=(color,title,sub,mid,...btns)=>h('div',{cls:'banner',css:`--c:${color}`},packArt(color),h('div','btxt',h('b',null,title),h('small',null,sub),mid,h('div','two',btns))),
  buy=(k,n,th2,title,color)=>btn(`${n}장 · ${NAME[k]} ${P[k]*n}`,()=>{const cost=P[k]*n;if(S[k]<cost)return toast(`${NAME[k]}${k==='gold'?'가':'이'} ${cost-S[k]} 모자랍니다`);S[k]-=cost;showPulls(openPack(th2,n),title+' '+n+'장',color)},n>1?'gold':'');
  return h('section','gachav',head('뽑기'),
  ban(DUEL.COL[el][0],`${th} 팩`,`${TH[th].d} · 테마 전용 ${nT}종 + ${el} 공통 ${nC}종에서 나옴`,[h('div','chips',EL.map(e=>elChip(e,v=>{ui.packEl=v;render()},el))),thChips(el,th,t=>{ui.packTh=t;render()})],buy('gem',1,th,th+' 팩',DUEL.COL[el][0]),buy('gem',P.ten,th,th+' 팩',DUEL.COL[el][0])),
  ban('#ffd76a','전체 팩','열려 있는 모든 테마에서 나옴',null,buy('gold',1,null,'전체 팩','#ffd76a'),buy('gold',P.ten,null,'전체 팩','#ffd76a')),
  ban('#b58cff','카드 합성',`같은 등급 카드 ${M.fuse.커먼}~${M.fuse.에픽}장을 모아 한 등급 위 카드 1장으로`,null,btn('합성하러 가기',()=>go('fuse'),'gold')),
  ban('#ffb27a','코인 교환',`대결에서 이겨 모은 코인 ${M.coinCard}개에 카드 1장 · 지금 ${S.coin}개`,null,btn(`1장 · 코인 ${M.coinCard}`,()=>{if(S.coin<M.coinCard)return toast(`코인이 ${M.coinCard-S.coin}개 모자랍니다`);S.coin-=M.coinCard;showPulls(openPack(null,1),'코인 교환','#ffb27a')},'gold')),
  h('h3',null,'확률'),h('p','hint',`${GR.map(k=>k+" "+Math.round(r[k]*100)+"%").join(" · ")} · 10장 뽑기는 레어 이상 1장 보장`),
  h('p','hint','전설은 속성마다 2장(유니트 1 · 그 밖 1)입니다. 테마 팩에서는 그 속성의 전설이, 전체 팩에서는 모든 전설이 나옵니다.'),h('p','hint',`전설 확정까지 ${P.pity-S.pity}장 · 같은 카드를 몇 장이든 모을 수 있고, 남는 카드는 합성 재료로 씁니다`),h('p','hint',`덱에는 같은 카드를 커먼·언커먼·레어 3장, 에픽 2장까지. 전설은 유니트 1장 + 그 밖의 카드 1장`))}

/* 합성: 같은 등급 카드 M.fuse장 → 한 등급 위(열린 카드 중 무작위) 1장. 전설은 재료로 못 씀 */
function fuseView(){const g=ui.fuGr||(ui.fuGr='커먼'),need=M.fuse[g],up=GR[GR.indexOf(g)+1],mat=ui.mat||(ui.mat={}),tot=Object.values(mat).reduce((s,n)=>s+n,0);
  const used={};for(const d of S.decks){const n={};for(const i of d.ids)n[i]=(n[i]||0)+1;for(const i in n)used[i]=Math.max(used[i]||0,n[i])}
  const spare=c=>own(c.id)-(mat[c.id]||0)-Math.max(used[c.id]||0,0),list=CARDS.filter(c=>c.grade===g&&own(c.id)).sort((a,b)=>(own(b.id)-(used[b.id]||0))-(own(a.id)-(used[a.id]||0))||a.cost-b.cost);
  const re=()=>{const y=$.scrollTop;render();$.scrollTop=y},pickG=v=>{ui.fuGr=v;ui.mat={};re()};
  const auto=()=>{let k=tot;for(const c of list)while(k<need&&spare(c)>0){mat[c.id]=(mat[c.id]||0)+1;k++}if(k<need)toast('덱에 안 쓰는 '+g+' 카드가 '+(need-k)+'장 모자랍니다');re()};
  const go2=()=>{for(const i in mat){S.cards[i]=own(i)-mat[i];if(S.cards[i]<1)delete S.cards[i]}for(const d of S.decks){const n={};d.ids=d.ids.filter(i=>(n[i]=(n[i]||0)+1)<=own(i))}ui.mat={};const c=rollCard(up,null);gain(c.id);showPulls([{c,n:own(c.id)}],'합성 결과 — '+up,DUEL.GRADE[up])};
  return h('section','fusev',head('카드 합성','gacha'),h('p','hint',`같은 등급 카드 ${need}장을 재료로 넣으면 ${up} 카드 1장이 나옵니다 (열린 카드 중 무작위). 재료는 사라집니다.`),
    h('div','chips',GR.slice(0,4).map(e=>h('button',{cls:'chip'+(g===e?' on':''),css:`--c:${DUEL.GRADE[e]}`,on:()=>{DUEL.sfx('click');pickG(e)}},`${e} ${M.fuse[e]}장 → ${GR[GR.indexOf(e)+1]}`))),
    h('div','sticky',h('p','deckline'+(tot===need?'':' bad'),`재료 ${tot}/${need}장`),h('div','row3',btn('남는 카드로 채우기',auto,'',tot>=need),btn('재료 비우기',()=>{ui.mat={};re()},'',!tot),btn('합성',go2,'gold',tot!==need))),
    h('div','grid',list.length?list.map(c=>{const m=mat[c.id]||0,left=own(c.id)-m;return cardEl(c,{dim:left<1||tot>=need,cls:m?'in':'',badge:`보유 ${own(c.id)}${used[c.id]?' · 덱 '+used[c.id]:''}${m?' · 재료 '+m:''}`,minus:m?()=>{if(--mat[c.id]<1)delete mat[c.id];DUEL.sfx('draw');re()}:null,
      on:()=>{if(tot>=need)return toast('재료가 다 찼습니다. 합성을 누르세요');if(left<1)return toast('가진 카드를 모두 넣었습니다');if(left<=(used[c.id]||0))toast('덱에 넣어 둔 카드입니다. 합성하면 덱에서 빠집니다');mat[c.id]=m+1;DUEL.sfx('draw');re()}})}):h('p','hint',g+' 카드가 없습니다.')))}

function shopView(){const T=M.ticket,soon=()=>toast('실제 결제는 아직 연결하지 않았습니다'),item=(a,b,p)=>h('div','pack',h('b',null,a),h('small',null,b),btn(p,soon));return h('section',null,head('상점'),
  h('h3',null,'보석으로 사는 것'),h('div','packs',h('div','pack',h('b',null,`입장권 ${T.n}장`),h('small',null,`${T.min}분에 1장씩 저절로 회복됩니다`),btn(`보석 ${T.gem}`,()=>{if(S.gem<T.gem)return toast(`보석이 ${T.gem-S.gem}개 모자랍니다`);S.gem-=T.gem;S.tk+=T.n;save();render()},'gold'))),
  h('h3',null,'결제 상품 (가격 표시만 · 결제 연결 전)'),h('div','packs',item('보석 300','첫 구매 2배','3,300원'),item('보석 1,000','','9,900원'),item('시작 패키지','속성 팩 10개 + 에픽 1장 선택 · 한 번만','5,500원'),item('속성 덱 패키지','고른 속성의 완성 덱 30장 · 내용 공개','11,000원'),item('월 이용권','30일 동안 매일 보석 30','5,500원')),
  h('h3',null,'시험용'),h('div','packs',h('div','pack',h('b',null,'골드·보석 99999로 채우기'),h('small',null,'만드는 동안 뽑기·조각 구매를 해 보기 위한 버튼입니다. 출시 때 없앱니다'),btn('채우기',()=>{S.gold=S.gem=99999;save();render();toast('골드와 보석을 99999로 채웠습니다')})),
    h('div','pack',h('b',null,'처음부터 다시'),h('small',null,'이 기기에 저장된 카드·덱·재화를 모두 지웁니다'),btn(ui.wipe?'정말 지울까요?':'저장 지우기',()=>{if(ui.wipe){S=fresh();save();view='home';ui.wipe=false}else ui.wipe=true;render()},'warn'))))}

/* ===== game.js와 주고받는 것 ===== */
loadS();
window.META={show(){$.hidden=false;tickets();render()},hide(){$.hidden=true;closePop()},result,M,get S(){return S},go,gain,openPack,deckCheck};
})();
