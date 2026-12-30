/* 카드 대전 규칙 + 컴퓨터 AI. 화면 없이 동작 (브라우저·node 공용) */
(function(root){
/* v0.5 테마: 속성마다 3개. reso = 같은 테마 유니트가 필드에 RESO장 이상일 때 그 유니트들이 얻는 것 */
const THEMES={'용암 돌격대':{el:'불',reso:'ap',d:'속공으로 몰아쳐 라이프를 깎음'},'재의 주술단':{el:'불',reso:'ap',d:'마법을 쓸 때마다 불이 번짐'},'봉화 수비대':{el:'불',reso:'dp',d:'쓰러지며 터지고 상대 코스트를 묶음'},
 '빙하 수비대':{el:'물',reso:'dp',d:'얼리고 약하게 만들어 버팀'},'조류 학파':{el:'물',reso:'dp',d:'카드를 뽑고 손패를 갈아 치움'},'심해 사냥단':{el:'물',reso:'ap',d:'상대 유니트를 덱으로 돌려보냄'},
 '늑대 무리':{el:'숲',reso:'ap',d:'분신을 불려 수로 밀어붙임'},'뿌리 수도회':{el:'숲',reso:'dp',d:'최대 코스트를 늘리고 회복함'},'가시 덩굴':{el:'숲',reso:'ap',d:'맹독으로 큰 유니트도 쓰러뜨림'},
 '황야 유랑단':{el:'대지',reso:'ap',d:'코인에 걸고 모두 함께 강해짐'},'거석 수호대':{el:'대지',reso:'dp',d:'수호와 방어로 단단히 막음'},'광산 조합':{el:'대지',reso:'ap',d:'코스트를 벌고 상대 코스트를 깎음'},
 '제국 포병대':{el:'금속',reso:'ap',d:'관통과 포격으로 직접 피해'},'철벽 기사단':{el:'금속',reso:'dp',d:'수호와 장비로 벽을 세움'},'태엽 공방':{el:'금속',reso:'ap',d:'분신을 찍어내고 싸게 냄'},
 '여명 성가대':{el:'빛',reso:'dp',d:'끊임없이 회복하며 버팀'},'맹세 기사단':{el:'빛',reso:'ap',d:'보호막과 수호로 함께 싸움'},'별빛 심판소':{el:'빛',reso:'ap',d:'상대 유니트의 능력을 지움'},
 '묘지 일족':{el:'암흑',reso:'ap',d:'쓰러져도 되살아나고 남김'},'흡혈 귀족':{el:'암흑',reso:'ap',d:'피를 빨며 라이프를 깎음'},'망각 교단':{el:'암흑',reso:'dp',d:'상대 덱과 코스트를 갉아먹음'}};
/* v0.6 영웅: 덱의 속성이 영웅을 정함. 영웅 능력은 내 턴마다 한 번, 코스트를 내고 씀 */
const HEROES={불:{name:'잿불의 마녀',pow:'불씨',cost:2,a:'dmg',n:1,d:'상대 유니트 하나에 피해 1 (유니트가 없으면 상대 라이프 -1)'},물:{name:'서리 항해사',pow:'서리 닻',cost:2,a:'freeze',n:1,d:'상대 유니트 하나 빙결'},
 숲:{name:'숲지기',pow:'묘목 심기',cost:2,a:'sprout',n:1,d:'수호 묘목(0/2) 1장 소환'},대지:{name:'황야의 길잡이',pow:'단단한 땅',cost:2,a:'fort',n:2,d:'내 유니트 하나 HP +2'},
 금속:{name:'제국 포술장',pow:'일제 포격',cost:3,a:'dmgAll',n:1,d:'상대 모든 유니트에 피해 1'},빛:{name:'여명의 사제',pow:'기도',cost:2,a:'heal',n:3,d:'내 라이프 +3'},
 암흑:{name:'밤의 계약자',pow:'피의 계약',cost:2,a:'pact',n:1,d:'내 라이프 -2, 카드 1장 뽑기'}};
const heroOf=d=>{const n={};for(const c of d)if(c.el&&c.el!=='무')n[c.el]=(n[c.el]||0)+1;return Object.keys(n).sort((a,b)=>n[b]-n[a])[0]||null};
const RESO=3, MAXF=5, MAXCOST=10, MAXHAND=10, LIFE=25, FACE=.8;   /* FACE: 컴퓨터가 유니트 교환 대신 라이프를 치는 정도 */
const TXT={dmg:n=>`상대 유니트 하나에 피해 ${n}`,dmgAll:n=>`상대 모든 유니트에 피해 ${n}`,face:n=>`상대 라이프 -${n}`,heal:n=>`내 라이프 +${n}`,
 draw:n=>`카드 ${n}장 뽑기`,buffAll:n=>`다른 내 유니트 전부 AP +${n}`,guardAll:n=>`다른 내 유니트 전부 DP +${n}`,healAll:n=>`내 유니트 전부 HP ${n} 회복`,
 weaken:n=>`상대 유니트 하나 AP -${n}`,freeze:()=>`상대 유니트 하나 빙결`,mill:n=>`상대 덱 위 ${n}장 버리기`,revive:()=>`버린 더미의 유니트 1장을 손으로`,
 destroy:()=>`상대 유니트 하나 파괴`,cost:n=>`이번 턴 코스트 +${n}`,loss:n=>`내 라이프 -${n}`,buff:n=>`내 유니트 하나 AP +${n}`,
 ramp:n=>`내 최대 코스트 +${n}`,tax:n=>`상대의 다음 턴 코스트 -${n}`,cycle:n=>`내 손패를 덱에 섞고 그만큼 다시 뽑은 뒤 ${n}장 더 뽑기`,bounce:()=>`상대 유니트 하나를 주인의 덱에 섞어 넣기`,summon:n=>`분신(1/1) ${n}장 소환`,silence:()=>`상대 유니트 하나 침묵`,token:n=>`분신(1/1) ${n}장 소환`,
 discard:n=>`상대 손패 ${n}장 무작위로 버리기`,toss:n=>`내 손패 ${n}장 무작위로 버리기`,raise:n=>`내 버린 더미의 코스트 ${n} 이하 유니트 1장을 필드로 소환`,gravedmg:n=>`상대 유니트 하나에 내 버린 더미의 유니트 수만큼 피해 (최대 ${n})`,gravepow:n=>`내 버린 더미의 유니트 3장마다 AP +1 (최대 +${n})`};   /* v0.9 버리기·묘지 */   /* v0.4 */
/* 함정: 뒤집어 깔아 두면 상대가 카드를 쓸 때 발동. trap U = 상대가 유니트를 낼 때, S = 상대가 유니트가 아닌 카드를 쓸 때 */
const TRAPTXT={dmg:n=>`그 유니트에 피해 ${n}`,freeze:()=>`그 유니트 빙결`,weaken:n=>`그 유니트 AP -${n}`,destroy:()=>`그 유니트 파괴`,counter:()=>`그 카드를 무효로 함`,bounce:()=>`그 유니트를 주인의 덱에 섞어 넣음`,silence:()=>`그 유니트 침묵`,buffAll:n=>`내 유니트 전부 AP +${n}`},MAXTRAP=2;
const TRG={S:'소환할 때',D:'죽을 때',A:'공격할 때',T:'내 턴 시작마다',M:'내가 마법을 쓸 때',G:'버려질 때'};   /* G: 손패나 덱에서 버린 더미로 갈 때 */
function text(c){
  if(c.kind==='함정')return(c.trap==='U'?'상대가 유니트를 낼 때: ':'상대가 유니트가 아닌 카드를 쓸 때: ')+c.fx.map(e=>((c.trap==='U'&&TRAPTXT[e.a])||(e.a==='counter'&&TRAPTXT.counter)||TXT[e.a])(e.n)).join(', ')+'.';
  const o=[]; if(c.k&&c.k.length)o.push(c.k.join(', '));
  if(c.coin){const p=[];if(c.coin.ap)p.push(`AP ${c.coin.ap>0?'+':''}${c.coin.ap}`);if(c.coin.dp)p.push(`DP ${c.coin.dp>0?'+':''}${c.coin.dp}`);if(c.coin.self)p.push(`자신에게 피해 ${c.coin.self}`);
    o.push(`코인 ${c.coin.n}개: 앞면마다 ${p.join(', ')}`);}
  if(c.up){const p=[];for(const s of['ap','dp','hp'])if(c.up[s])p.push(`${s.toUpperCase()} +${c.up[s]}`);if(c.up.k)p.push(...c.up.k);o.push(`장착한 유니트: ${p.join(', ')}`);}
  if(c.aura){const p=[];for(const s of['ap','dp'])if(c.aura[s])p.push(`${s.toUpperCase()} ${c.aura[s]>0?'+':''}${c.aura[s]}`);
    o.push(`${c.kind==='지형'?`양쪽의 ${c.el} 유니트`:c.aura.foe?'상대 유니트 전부':c.aura.el?`내 ${c.el} 유니트`:'내 유니트 전부'}: ${p.join(', ')}`);}
  if(c.off)o.push(`양쪽의 ${c.el} 속성이 아닌 유니트: AP ${c.off.ap}`);   /* v1.3 지형: off = 그 속성이 아닌 유니트, tfx = 자기 턴 시작마다 */
  if(c.tfx)o.push(c.tfx[0].a==='scorch'?`양쪽 모두 자기 턴 시작마다: ${c.el} 속성이 아닌 자기 유니트 전부에 피해 ${c.tfx[0].n}`:`양쪽 모두 자기 턴 시작마다, 자기 필드에 ${c.el} 유니트가 있으면: ${c.tfx.map(e=>TXT[e.a](e.n)).join(', ')}`);
  for(const e of c.fx||[])o.push((c.kind==='유니트'||e.t==='T'||e.t==='G'?TRG[e.t]+' ':'')+TXT[e.a](e.n));
  return o.join('. ')+(o.length?'.':'');
}
function rng(seed){let s=seed>>>0;return()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
/* v0.7: 지금 열어 둔 테마 (속성마다 1개). 나머지는 잠김 — 뽑기·시작 덱·상대 덱에 안 나옴. 여기에 이름을 더하면 열림 */
const OPEN=['용암 돌격대','빙하 수비대','늑대 무리','거석 수호대','제국 포병대','맹세 기사단','묘지 일족'];
const BON=(typeof process!=="undefined"&&process.env.BON||"2,4").split(",").map(Number),SL=typeof process!=="undefined"&&+process.env.SL||0,SC=typeof process!=="undefined"&&process.env.SC?+process.env.SC:6;
const has=(u,k)=>u.c.k&&u.c.k.includes(k)||u.items.some(i=>i.up.k&&i.up.k.includes(k));
class Game{
  constructor(d0,d1,seed,log,heroes){this.r=rng(seed);this.log=log||(()=>{});this.p=[d0,d1].map(d=>({life:LIFE,deck:this.shuffle(d.slice()),hand:[],field:[],ench:[],traps:[],grave:[],max:0,cost:0}));this.fired=[];this.p.forEach((p,i)=>{const e=heroes?heroes[i]:heroOf(i?d1:d0);p.hero=e&&HEROES[e]?{el:e,...HEROES[e]}:null;p.used=false});
    this.terrain=null;this.turn=0;this.cur=0;this.win=null;this.uid=0;for(let i=0;i<2;i++)for(let k=0;k<(i?SC:5);k++)this.draw(i);if(SL){this.p[1].life+=SL;this.p[1].maxLife=LIFE+SL}}
  shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(this.r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
  draw(i){const p=this.p[i];if(!p.deck.length){this.end(1-i,'덱');return}const c=p.deck.pop();if(p.hand.length<MAXHAND)p.hand.push(c);else p.grave.push(c)}
  dump(i,c){this.p[i].grave.push(c);this.log(i,'dump',c);for(const f of c.fx||[])if(f.t==='G'&&this.win===null)this.fx(f,i)}   /* 손패·덱에서 버려짐 → '버려질 때' 효과 */
  gu(i){return this.p[i].grave.filter(c=>c.kind==='유니트').length}
  end(w,why){if(this.win===null){this.win=w;this.why=why}}
  life(i,n){const p=this.p[i];p.life=Math.min(p.maxLife||LIFE,p.life+n);if(p.life<=0)this.end(1-i,'라이프')}
  aura(u,i,s){let v=0;if(u.c.th&&THEMES[u.c.th]&&THEMES[u.c.th].reso===s){let n=0;for(const x of this.p[i].field)if(x.c.th===u.c.th)n++;if(n>=RESO)v++}   /* 공명: 같은 속성 유니트 RESO장 이상이면 그 유니트들 AP +1 */
    if(this.terrain){const T=this.terrain,a=T.el===u.c.el?T.aura:T.off;if(a)v+=a[s]||0}
    for(const e of this.p[i].ench)if(e.aura&&!e.aura.foe&&(!e.aura.el||e.el===u.c.el))v+=e.aura[s]||0;
    for(const e of this.p[1-i].ench)if(e.aura&&e.aura.foe)v+=e.aura[s]||0;return v}
  ap(u,i){let v=u.c.ap+u.ap+this.aura(u,i,'ap');for(const t of u.items)v+=t.up.ap||0;if(u.items.length&&has(u,'장비숙련'))v++;
    if(has(u,'무리'))v+=Math.min(3,this.p[i].field.filter(x=>x!==u&&x.c.el===u.c.el).length);return Math.max(0,v)}
  dp(u,i){let v=u.c.dp+u.dp+this.aura(u,i,'dp');for(const t of u.items)v+=t.up.dp||0;if(u.items.length&&has(u,'장비숙련'))v++;return Math.max(0,v)}
  start(){const i=this.cur,p=this.p[i];this.turn++;p.max=Math.min(MAXCOST,p.max+1);p.cost=Math.max(0,p.max+(BON.includes(this.turn)?1:0)-(p.tax||0));p.tax=0;p.used=false;
    for(const u of p.field){u.ready=true;u.hits=0;if(u.frozen>0){u.ready=false;u.frozen--}if(has(u,'재생'))u.hp=Math.min(u.max,u.hp+1)}
    this.draw(i);if(this.win!==null)return;
    for(const e of p.ench)for(const f of e.fx||[])if(f.t==='T')this.fx(f,i);
    const T=this.terrain;if(T&&T.tfx&&this.win===null){   /* v1.3 지형의 턴 효과: 양쪽 모두 자기 턴에 */
      if(T.tfx[0].a==='scorch'){const l=p.field.filter(u=>u.c.el!==T.el);if(l.length){this.fired.push({i,c:T,terrain:1});for(const u of l)this.hurt(u,i,T.tfx[0].n)}}
      else if(p.field.some(u=>u.c.el===T.el)){this.fired.push({i,c:T,terrain:1});for(const f of T.tfx)if(this.win===null)this.fx(f,i)}}
    for(const u of p.field.slice())for(const f of u.c.fx||[])if(f.t==='T'&&this.win===null)this.fx(f,i,u)}
  best(i,score){let b=null,s=-1e9;for(const u of this.p[i].field){const v=score(u);if(v>s){s=v;b=u}}return b}
  mute(u){const c=u.c;return(c.k||[]).length*2+(c.fx||[]).length*2.5+(c.coin?1.5:0)+Math.max(0,u.ap)+u.dp+(u.shield?1:0)}   /* 침묵으로 없어지는 값 */
  worth(u,i){return this.ap(u,i)*1.2+this.dp(u,i)*1.5+u.hp+(u.c.fx||[]).length}
  auto(a,n,i){const o=1-i;                                      /* 대상을 안 고르면 가장 좋은 대상 */
    if(a==='gravedmg'){a='dmg';n=Math.min(n,this.gu(i))}
    if(a==='dmg')return this.best(o,u=>u.hp<=n&&!u.shield?100+this.worth(u,o):this.worth(u,o)*.3-u.hp-(u.shield?5:0));
    if(a==='weaken'||a==='freeze')return this.best(o,u=>this.ap(u,o)-(a==='freeze'?u.frozen*9:0));
    if(a==='destroy')return this.best(o,u=>this.worth(u,o));if(a==='bounce')return this.best(o,u=>this.worth(u,o)+u.c.cost+u.items.length*3);if(a==='silence')return this.best(o,u=>this.mute(u));if(a==='buff')return this.best(i,u=>this.worth(u,i)+(u.ready?3:0));return null}
  fx(f,i,self,tg){const p=this.p[i],o=1-i,n=f.n,t=TARGET.includes(f.a)?(tg&&this.p[f.a==='buff'?i:o].field.includes(tg)?tg:this.auto(f.a,n,i)):null;
    if(TARGET.includes(f.a)&&!t)return;
    switch(f.a){
      case'dmg':this.hurt(t,o,n);break;case'dmgAll':for(const u of this.p[o].field.slice())this.hurt(u,o,n);break;
      case'face':this.life(o,-n);break;case'heal':this.life(i,n);break;case'loss':this.life(i,-n);break;
      case'draw':for(let k=0;k<n&&this.win===null;k++)this.draw(i);break;
      case'buffAll':for(const u of p.field)if(u!==self)u.ap+=n;break;case'guardAll':for(const u of p.field)if(u!==self)u.dp+=n;break;
      case'healAll':for(const u of p.field)u.hp=Math.min(u.max,u.hp+n);break;case'weaken':t.ap-=n;break;
      case'freeze':t.frozen=Math.max(t.frozen,1);t.ready=false;break;case'mill':for(const c of this.p[o].deck.splice(-n))this.dump(o,c);break;
      case'discard':case'toss':{const j=f.a==='toss'?i:o,q=this.p[j];for(let x=0;x<n&&q.hand.length&&this.win===null;x++)this.dump(j,q.hand.splice(Math.floor(this.r()*q.hand.length),1)[0]);break}
      case'raise':{let b=-1;p.grave.forEach((c,k)=>{if(c.kind==='유니트'&&c.cost<=n&&(b<0||c.cost>p.grave[b].cost))b=k});if(b>=0&&p.field.length<MAXF){const c=p.grave.splice(b,1)[0];p.field.push({c,uid:++this.uid,hp:c.hp,max:c.hp,ap:0,dp:0,items:[],frozen:0,hits:0,ready:false,shield:!!(c.k&&c.k.includes('보호막'))})}break}
      case'gravedmg':this.hurt(t,o,Math.min(n,this.gu(i)));break;case'gravepow':if(self)self.ap+=Math.min(n,Math.floor(this.gu(i)/3));break;
      case'revive':{let b=-1;p.grave.forEach((c,k)=>{if(c.kind==='유니트'&&(b<0||c.cost>p.grave[b].cost))b=k});if(b>=0&&p.hand.length<MAXHAND)p.hand.push(p.grave.splice(b,1)[0]);break}
      case'destroy':this.kill(t,o);break;
      case'ramp':p.max=Math.min(MAXCOST,p.max+n);break;case'tax':this.p[o].tax=(this.p[o].tax||0)+n;break;
      case'cycle':{const k=p.hand.length;p.deck.push(...p.hand);p.hand=[];this.shuffle(p.deck);for(let x=Math.min(k+n,p.deck.length-1);x>0;x--)this.draw(i);break}
      case'bounce':{const q=this.p[o],k=q.field.indexOf(t);if(k>=0){q.field.splice(k,1);t.dead=true;t.gone='되돌림';q.grave.push(...t.items);if(!t.c.token){q.deck.push(t.c0||t.c);this.shuffle(q.deck)}}break}
      case'summon':if(self)for(let x=0;x<n&&p.field.length<MAXF;x++){const b=self.c0||self.c;p.field.push({c:{id:b.id,kind:'유니트',el:b.el,grade:'커먼',name:'분신',cost:0,ap:1,dp:0,hp:1,k:[],fx:[],img:b.img,pic:b.pic,token:1,text:'분신. 죽으면 사라집니다.'},uid:++this.uid,hp:1,max:1,ap:0,dp:0,items:[],frozen:0,hits:0,ready:false,shield:false})}break;
      case'token':for(let x=0;x<n&&p.field.length<MAXF;x++)p.field.push({c:{id:'token',kind:'유니트',el:(p.hero&&p.hero.el)||'무',grade:'커먼',name:'분신',cost:0,ap:1,dp:0,hp:1,k:[],fx:[],pic:0,token:1,text:'분신. 죽으면 사라집니다.'},uid:++this.uid,hp:1,max:1,ap:0,dp:0,items:[],frozen:0,hits:0,ready:false,shield:false});break;
      case'silence':t.c0=t.c0||t.c;t.c={...t.c,k:[],fx:[],coin:undefined,text:'침묵: 능력과 효과가 없습니다.'};t.ap=Math.min(t.ap,0);t.dp=Math.min(t.dp,0);t.shield=false;break;case'cost':p.cost+=n;break;case'buff':t.ap+=n;break}
  }
  hurt(u,i,n){if(u.dead||n<=0)return 0;if(u.shield){u.shield=false;return 0}u.hp-=n;if(u.hp<=0)this.kill(u,i);return n}
  kill(u,i){if(u.dead)return;u.dead=true;const p=this.p[i],k=p.field.indexOf(u);if(k>=0)p.field.splice(k,1);if(!u.c.token)p.grave.push(u.c0||u.c);p.grave.push(...u.items);for(const f of u.c.fx||[])if(f.t==='D')this.fx(f,i,u)}
  /* 영웅 능력 */
  canHero(i){const p=this.p[i],H=p.hero,o=1-i;if(!H||i!==this.cur||this.win!==null||p.used||p.cost<H.cost)return false;
    if(H.a==='freeze'||H.a==='dmgAll')return this.p[o].field.length>0;if(H.a==='sprout')return p.field.length<MAXF;if(H.a==='fort')return p.field.length>0;return true}
  hero(i,tg){if(!this.canHero(i))return false;const p=this.p[i],H=p.hero,o=1-i;p.cost-=H.cost;p.used=true;this.log(i,'hero',H);
    if(H.a==='dmg'){if(this.p[o].field.length)this.fx({a:'dmg',n:H.n},i,null,tg);else this.life(o,-H.n)}
    else if(H.a==='sprout')p.field.push({c:{id:'sprout',kind:'유니트',el:'숲',grade:'커먼',name:'수호 묘목',cost:0,ap:0,dp:0,hp:2,k:['수호'],fx:[],pic:0,token:1,text:'수호. 죽으면 사라집니다.'},uid:++this.uid,hp:2,max:2,ap:0,dp:0,items:[],frozen:0,hits:0,ready:false,shield:false});
    else if(H.a==='fort'){const t=tg&&p.field.includes(tg)?tg:this.best(i,u=>this.worth(u,i)-u.hp*.5);if(t){t.hp+=H.n;t.max+=H.n}}
    else if(H.a==='pact'){this.life(i,-2);if(this.win===null)this.draw(i)}
    else this.fx({a:H.a,n:H.n},i,null,tg);return true}
  can(i,c){const p=this.p[i];if(i!==this.cur||this.win!==null||c.cost>p.cost)return false;
    if(c.kind==='유니트')return p.field.length<MAXF;if(c.kind==='아이템')return p.field.some(u=>u.items.length<2);if(c.kind==='인첸트')return p.ench.length<3&&!p.ench.some(e=>e.id===c.id);
    if(c.kind==='지형')return!this.terrain||this.terrain.id!==c.id;if(c.kind==='함정')return p.traps.length<MAXTRAP&&!p.traps.some(t=>t.id===c.id);return true}
  /* i가 카드를 썼을 때 상대의 함정 하나를 발동. 무효 효과가 있으면 true */
  spring(i,type,u){const o=1-i,q=this.p[o],k=q.traps.findIndex(t=>t.trap===type);if(k<0||this.win!==null)return false;const t=q.traps.splice(k,1)[0];q.grave.push(t);this.fired.push({i:o,c:t});this.log(o,'trap',t);
    let no=false;for(const f of t.fx){if(f.a==='counter')no=true;else if(this.win===null)this.fx(f,o,null,u)}return no}
  play(i,h,tg){const p=this.p[i],c=p.hand[h];if(!c||!this.can(i,c))return false;
    if(c.kind==='아이템'&&(!tg||!p.field.includes(tg)||tg.items.length>1)){tg=null;let b=-1;for(const u of p.field)if(u.items.length<2){const v=this.worth(u,i)+(u.ready?3:0);if(v>b){b=v;tg=u}}}
    p.hand.splice(h,1);p.cost-=c.cost;this.log(i,'play',c);
    if(c.kind==='함정'){p.traps.push(c);return true}
    if(c.kind!=='유니트'&&(this.spring(i,'S')||(c.kind==='아이템'&&!p.field.includes(tg)))){p.grave.push(c);return true}
    if(c.kind==='유니트'){const u={c,uid:++this.uid,hp:c.hp,max:c.hp,ap:0,dp:0,items:[],frozen:0,hits:0,ready:!!(c.k&&c.k.includes('속공')),shield:!!(c.k&&c.k.includes('보호막'))};p.field.push(u);
      for(const f of c.fx||[])if(f.t==='S'&&this.win===null)this.fx(f,i,u,tg);if(!u.dead)this.spring(i,'U',u)}
    else if(c.kind==='아이템'){tg.items.push(c);if(c.up.hp){tg.hp+=c.up.hp;tg.max+=c.up.hp}if(c.up.k){if(c.up.k.includes('보호막'))tg.shield=true;if(c.up.k.includes('속공')&&!tg.frozen&&!tg.hits)tg.ready=true}}
    else if(c.kind==='마법'){for(const f of c.fx)if(f.t!=='G'&&this.win===null)this.fx(f,i,null,tg);p.grave.push(c);for(const u of p.field.slice())for(const f of u.c.fx||[])if(f.t==='M'&&this.win===null&&!u.dead)this.fx(f,i,u)}
    else if(c.kind==='인첸트')p.ench.push(c);else{if(this.terrain)this.p[this.terrainBy].grave.push(this.terrain);this.terrain=c;this.terrainBy=i}
    return true}
  targets(i){const f=this.p[1-i].field,g=f.filter(u=>has(u,'수호'));return g.length?g:f}
  mulligan(i,idx){const p=this.p[i],out=idx.map(k=>p.hand[k]).filter(Boolean);p.hand=p.hand.filter((c,k)=>!idx.includes(k));p.deck.push(...out);this.shuffle(p.deck);for(let k=0;k<out.length;k++)this.draw(i);return out.length}   /* 시작 손패 교체: start() 전에 한 번 */
  canFace(i){return!this.p[1-i].field.some(u=>has(u,'수호'))}                     /* 상대에 수호가 없으면 라이프를 바로 공격할 수 있음 (v0.2) */
  flip(u){const c=u.c.coin;let h=0;if(c)for(let k=0;k<c.n;k++)if(this.r()<.5)h++;return h}
  attack(i,u,t){if(this.win!==null||i!==this.cur||!u.ready||u.dead)return false;const o=1-i,l=this.targets(i);if(t?!l.includes(t):!this.canFace(i))return false;
    u.hits++;u.ready=has(u,'연격')&&u.hits<2;for(const f of u.c.fx||[])if(f.t==='A'&&this.win===null)this.fx(f,i,u);if(u.dead||this.win!==null)return true;
    const c=u.c.coin||{},h=this.flip(u);let a=Math.max(0,this.ap(u,i)+h*(c.ap||0));const d=Math.max(0,this.dp(u,i)+h*(c.dp||0));let deal=0;u.heads=h;
    if(!t){deal=a;this.life(o,-a);this.log(i,'face',u,a)}
    else if(!t.dead){const c2=t.c.coin||{},h2=this.flip(t),a2=Math.max(0,this.ap(t,o)+h2*(c2.ap||0)),d2=has(u,'관통')?0:Math.max(0,this.dp(t,o)+h2*(c2.dp||0));t.heads=h2;
      deal=a?Math.max(1,a-d2):0;const side=has(u,'휩쓸기')&&a?this.sides(t,o):[];const back=a2?Math.max(1,a2-(has(t,'관통')?0:d)):0,was=t.dead;this.log(i,'fight',u,t,deal,back);
      deal=this.hurt(t,o,deal);const got=this.hurt(u,i,back);if(deal>0&&has(u,'맹독')&&!t.dead)this.kill(t,o);if(got>0&&has(t,'맹독')&&!u.dead)this.kill(u,i);if(has(t,'흡혈'))this.life(o,got);if(c2.self&&h2)this.hurt(t,o,h2*c2.self);for(const x of side)if(!x.dead&&this.win===null){const n=this.hurt(x,o,Math.max(1,Math.ceil(a/2)-(has(u,'관통')?0:this.dp(x,o))));this.log(i,'side',u,x,n)}}
    if(has(u,'흡혈'))this.life(i,deal);if(c.self&&h)this.hurt(u,i,h*c.self);return true}
  sides(t,o){const f=this.p[o].field,k=f.indexOf(t);return k<0?[]:[f[k-1],f[k+1]].filter(Boolean)}   /* 휩쓸기: 대상의 양옆 */
  next(){this.cur=1-this.cur;this.start()}
}
const TARGET=['dmg','weaken','freeze','destroy','buff','bounce','silence','gravedmg'];
/* ---------- 컴퓨터 ---------- 0 쉬움 · 1 보통 · 2 어려움 */
function evalState(g,i){if(g.win!==null)return g.win===i?1e4:-1e4;const s=j=>{const p=g.p[j];let v=p.life*.55+p.max*.8-(p.tax||0)+p.hand.length*1.6+Math.min(p.deck.length,10)*.4+p.ench.length*2+p.traps.length*2.5;for(const u of p.field)v+=g.worth(u,j)+(u.shield?2:0)+(u.frozen?-2:0);return v};return s(i)-s(1-i)}
function clone(g,seed){const n=Object.create(Game.prototype);n.r=rng(seed);n.log=()=>{};n.p=g.p.map(p=>({...p,deck:p.deck.slice(),hand:p.hand.slice(),ench:p.ench.slice(),traps:p.traps.slice(),grave:p.grave.slice(),field:p.field.map(u=>({...u,items:u.items.slice()}))}));
  for(const k of['terrain','terrainBy','turn','cur','win','uid'])n[k]=g[k];n.fired=[];return n}
function expect(g,i,u,t){const o=1-i,A=(x,j)=>g.ap(x,j)+(x.c.coin?x.c.coin.n*.5*(x.c.coin.ap||0):0),D=(x,j)=>g.dp(x,j)+(x.c.coin?x.c.coin.n*.5*(x.c.coin.dp||0):0);
  const a=t.shield?0:has(u,'맹독')&&A(u,i)?t.hp:Math.max(1,A(u,i)-(has(u,'관통')?0:D(t,o))),b=u.shield||!A(t,o)?0:has(t,'맹독')?u.hp:Math.max(1,A(t,o)-(has(t,'관통')?0:D(u,i)));
  const wt=g.worth(t,o),wu=g.worth(u,i);let sw=0;if(has(u,'휩쓸기')&&A(u,i))for(const x of g.sides(t,o)){if(x.shield){sw+=1;continue}const n=Math.max(1,Math.ceil(A(u,i)/2)-D(x,o));sw+=n>=x.hp?g.worth(x,o)+2:g.worth(x,o)*.5*n/x.hp}return sw+(a>=t.hp?wt+2:wt*.5*a/t.hp)-(b>=u.hp?wu:wu*.4*b/u.hp)+(t.shield?1:0)}
function cardScore(g,i,c){const o=1-i,f=g.p[o].field,m=g.p[i].field;
  if(c.kind==='유니트')return 3+c.cost*2;if(c.kind==='함정')return 2.5+c.cost*1.5;if(c.kind==='아이템')return 2+c.cost*1.6;if(c.kind==='인첸트')return m.length>1||c.fx?3+c.cost*1.5:1;
  if(c.kind==='지형'){const a=m.filter(u=>u.c.el===c.el).length,b=f.filter(u=>u.c.el===c.el).length;let s;
    if(c.aura){const n=a-b;s=n>0?3+n*2:-1}else if(c.off||c.tfx[0].a==='scorch'){const n=(f.length-b)-(m.length-a);s=n>0?3+n*2:-1}else s=a&&!b?6:a&&b?1.5:-1;
    if(g.terrain&&g.terrainBy===i&&g.terrain.el===c.el)s-=4;return s}   /* 내가 깐 내 속성 지형은 웬만하면 덮지 않음 */
  let s=0;for(const e of c.fx){if(e.t==='G')continue;let n=e.n||1;const t=TARGET.includes(e.a)?g.auto(e.a,n,i):null;if(e.a==='gravedmg'){n=Math.min(n,g.gu(i));s+=t&&n?(t.hp<=n&&!t.shield?g.worth(t,o)+2:Math.min(n,t.hp)*.8-1):-4;continue}
    if(e.a==='discard'){s+=g.p[o].hand.length?n*2.2:-3;continue}if(e.a==='toss'){s-=g.p[i].hand.length>n?n*1.6:6;continue}if(e.a==='raise'){s+=m.length<MAXF&&g.p[i].grave.some(x=>x.kind==='유니트'&&x.cost<=n)?5+n*.8:-6;continue}
    if(e.a==='dmg')s+=t?(t.hp<=n&&!t.shield?g.worth(t,o)+2:Math.min(n,t.hp)*.8-1):-3;else if(e.a==='dmgAll')s+=f.reduce((x,u)=>x+(u.hp<=n?g.worth(u,o):n*.8),0)-3;
    else if(e.a==='destroy')s+=t?g.worth(t,o)-3:-9;else if(e.a==='freeze'||e.a==='weaken')s+=t?g.ap(t,o)*.9:-4;else if(e.a==='buffAll'||e.a==='guardAll')s+=m.length*2.2*n-2;else if(e.a==='buff')s+=t?n*1.5:-4;
    else if(e.a==='heal')s+=Math.min(n,LIFE-g.p[i].life)*.6;else if(e.a==='face')s+=g.p[o].life<=n?999:n*.7;else if(e.a==='healAll')s+=m.reduce((x,u)=>x+Math.min(n,u.max-u.hp),0)-1;
    else if(e.a==='draw')s+=n*2+1;else if(e.a==='revive')s+=g.p[i].grave.some(x=>x.kind==='유니트')?4:-3;else if(e.a==='mill')s+=n*.6;else if(e.a==='cost')s+=g.p[i].hand.some(x=>x.cost>g.p[i].cost&&x.cost<=g.p[i].cost-c.cost+n)?5:-3;else if(e.a==='loss')s-=n*.4
    else if(e.a==='ramp')s+=g.p[i].max<MAXCOST?3+(MAXCOST-g.p[i].max)*.5:-6;else if(e.a==='tax')s+=n*1.6;else if(e.a==='cycle')s+=n*2+(g.p[i].hand.length>3?-2:1.5);else if(e.a==='bounce')s+=t?g.worth(t,o)+t.c.cost*.4-2:-9;else if(e.a==='silence')s+=t?g.mute(t)-2.5:-6;else if(e.a==='token')s+=Math.min(n,MAXF-m.length)*2.4-(m.length>=MAXF?4:0)}
  return s}
/* 할 일 하나를 돌려줌: {play:손번호} · {atk:유니트, to:대상|null} · null=턴 끝 */
function think(g,i,level){level=level??1;const p=g.p[i],acts=[];
  p.hand.forEach((c,h)=>{if(g.can(i,c)){const s=cardScore(g,i,c);if(s>0)acts.push({play:h,s})}});
  const tl=g.targets(i);for(const u of p.field)if(u.ready){const a=g.ap(u,i);if(g.canFace(i)&&a>0)acts.push({atk:u,to:null,s:!tl.length?8+a:g.p[1-i].life<=a?999:a*FACE});for(const t of tl){const s=expect(g,i,u,t);if(s>.3)acts.push({atk:u,to:t,s})}}
  if(g.canHero(i)){const H=p.hero,o=1-i,f=g.p[o].field;let s=0;
    if(H.a==='dmg'){const t=g.auto('dmg',H.n,i);s=t?(t.hp<=H.n&&!t.shield?g.worth(t,o)+2:t.shield?1.5:.7):g.p[o].life<=H.n?999:.8}
    else if(H.a==='freeze'){const t=g.auto('freeze',1,i);s=t&&!t.frozen?g.ap(t,o)*.9-.4:0}
    else if(H.a==='sprout')s=1.6+(f.length?1.6:0)+(p.life<10?1.5:0);else if(H.a==='fort')s=1.8;
    else if(H.a==='dmgAll')s=f.reduce((x,u)=>x+(u.shield?.8:u.hp<=H.n?g.worth(u,o)+1:.7),0)-1.2;
    else if(H.a==='heal')s=Math.min(H.n,LIFE-p.life)*.9;else if(H.a==='pact')s=p.life>7?1.6+(p.hand.length<4?1.6:0):-1;
    if(s>0)acts.push({hero:1,s})}
  if(!acts.length)return null;
  if(level===0){if(g.r()<.12)return null;return acts[Math.floor(g.r()*acts.length)]}
  acts.sort((a,b)=>b.s-a.s);if(level===1)return acts[0].s>0?acts[0]:null;
  const now=evalState(g,i);let best=null,bv=now+.05;                        /* 어려움: 후보를 가상으로 두고, 이어지는 내 턴까지 본 뒤 고름 */
  for(const a of acts.slice(0,7)){let v=0;for(let k=0;k<2;k++){const c=clone(g,(g.r()*1e9)|0);c.p[i].deck=c.shuffle(c.p[i].deck);doAct(c,i,toClone(g,c,i,a));for(let m=0;m<14&&c.win===null;m++){const b=think(c,i,1);if(!b)break;doAct(c,i,b)}v+=evalState(c,i)/2}if(v>bv){bv=v;best=a}}
  return best}
function toClone(g,c,i,a){return a.play!==undefined||a.hero?a:{atk:c.p[i].field[g.p[i].field.indexOf(a.atk)],to:a.to?c.p[1-i].field[g.p[1-i].field.indexOf(a.to)]:null}}
function doAct(g,i,a){return a.hero?g.hero(i,a.tg):a.play!==undefined?g.play(i,a.play,a.tg):g.attack(i,a.atk,a.to)}
function aiTurn(g,level){const i=g.cur;for(let k=0;k<40&&g.win===null;k++){const a=think(g,i,level);if(!a||!doAct(g,i,a))break}}
const api={Game,text,think,doAct,aiTurn,has,rng,TXT,LIFE,MAXCOST,MAXF,TARGET,RESO,THEMES,OPEN,HEROES,heroOf};if(typeof module!=='undefined')module.exports=api;else root.Engine=api;
})(this);
