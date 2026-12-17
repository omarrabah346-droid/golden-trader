// @ts-nocheck
// الباشا: محرك التوصيات على السيرفر (يشتغل 24 ساعة بدون ما تفتح الصفحة)
// التحليل (analyze/decide/planFor) نفس كود المنصة حرفياً. التوليد والمتابعة والنتيجة من engine-core/vx-signal-core.mjs (نفس الملف بالمنصة والاختبارات).
// إصلاح 2026-12-15: شموع مكتملة فقط · التوصية تنكتب مرة وحدة وما تتعدّل · متابعة مستمرة بدون حد يومي · منع التكرار والبيانات القديمة · المفتوحة ما تنحسب ربح.
import * as C from "./vx-signal-core.mjs";
import * as TGM from "./tg-messages.mjs";
const ENGINE_VER = "engine-2026-12-17.2+" + C.CORE_VERSION;   // منطق توليد التوصيات (analyze/planFor) نفسه بدون تغيير منذ نسخة الإنتاج الحالية
const TZ_DEFAULT = "Asia/Baghdad";
let TZ = TZ_DEFAULT;
let S = { sym: null, tf: "H1", key: "" };
const SC = { day: {} };
const SYMS=[
  {s:"XAU/USD",n:"الذهب",pip:.1,dec:2,lot:100,p:4088,vol:.0022,q:"usd"},
  {s:"EUR/USD",n:"يورو/دولار",pip:.0001,dec:5,lot:1e5,p:1.158,vol:.0011,q:"usd"},
  {s:"GBP/USD",n:"باوند/دولار",pip:.0001,dec:5,lot:1e5,p:1.312,vol:.0013,q:"usd"},
  {s:"USD/JPY",n:"دولار/ين",pip:.01,dec:3,lot:1e5,p:153.4,vol:.0013,q:"base"},
  {s:"AUD/USD",n:"أسترالي/دولار",pip:.0001,dec:5,lot:1e5,p:.6555,vol:.0014,q:"usd"},
  {s:"USD/CAD",n:"دولار/كندي",pip:.0001,dec:5,lot:1e5,p:1.402,vol:.0009,q:"base"},
  {s:"USD/CHF",n:"دولار/فرنك",pip:.0001,dec:5,lot:1e5,p:.805,vol:.0011,q:"base"},
  {s:"GBP/JPY",n:"باوند/ين",pip:.01,dec:3,lot:1e5,p:201.3,vol:.0017,q:"jpy"},
  {s:"XAG/USD",n:"الفضة",pip:.01,dec:3,lot:5000,p:48.6,vol:.0035,q:"usd"},
  {s:"BTC/USD",n:"بيتكوين",pip:1,dec:2,lot:1,p:95000,vol:.006,q:"usd"},
  {s:"ETH/USD",n:"إيثريوم",pip:.1,dec:2,lot:1,p:3200,vol:.008,q:"usd"}
];
const TFS={M1:{td:"1min",bn:"1m",s:60,w:.1},M5:{td:"5min",bn:"5m",s:300,w:.3},M15:{td:"15min",bn:"15m",s:900,w:.5},M30:{td:"30min",bn:"30m",s:1800,w:.75},H1:{td:"1h",bn:"1h",s:3600,w:1},H4:{td:"4h",bn:"4h",s:14400,w:1.5},D1:{td:"1day",bn:"1d",s:86400,w:2}};
const TFK=Object.keys(TFS);
const MTFK=["M15","H1","H4","D1"];
const W={tech:.30,cls:.20,smc:.15,wav:.15,tim:.10,num:.10};
const TH=30, ZZ=2.2;
const NAMES={smc:"Smart Money",tech:"التحليل الفني",cls:"التحليل الكلاسيكي",wav:"التحليل الموجي",tim:"التحليل الزمني",num:"التحليل الرقمي"};
const clamp=(x,a=-100,b=100)=>Math.max(a,Math.min(b,x));
const F=(v,d=S.sym.dec)=>v==null||!isFinite(v)?"—":v.toLocaleString("en-US",{minimumFractionDigits:d,maximumFractionDigits:d});
const PIPS=(d)=>Math.round(Math.abs(d)/S.sym.pip);
function rng(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function gauss(r){let u=0,v=0;while(!u)u=r();while(!v)v=r();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v)}
function simulate(sym,tf){
  const T=TFS[tf],seed=[...sym.s].reduce((a,c)=>a*31+c.charCodeAt(0),7)+T.s;
  const r=rng(seed),n=1000,vol=sym.vol*Math.sqrt(T.s/3600);
  let p=sym.p,drift=0,out=[];const now=Math.floor(Date.now()/1000/T.s)*T.s;
  for(let i=0;i<n;i++){
    if(r()<.025)drift=(r()-.5)*vol*.7;
    const o=p,c=o*(1+drift+gauss(r)*vol);
    const h=Math.max(o,c)*(1+Math.abs(gauss(r))*vol*.45),l=Math.min(o,c)*(1-Math.abs(gauss(r))*vol*.45);
    out.push({time:now-(n-1-i)*T.s,open:o,high:h,low:l,close:c});p=c;
  }
  const k=sym.p/out[n-1].close;out.forEach(c=>{c.open*=k;c.high*=k;c.low*=k;c.close*=k});
  return out;
}
function ema(v,p){const o=Array(v.length).fill(null),k=2/(p+1);const i0=v.findIndex(x=>x!=null);if(i0<0||v.length-i0<p)return o;
  let s=0;for(let i=i0;i<i0+p;i++)s+=v[i];o[i0+p-1]=s/p;for(let i=i0+p;i<v.length;i++)o[i]=v[i]*k+o[i-1]*(1-k);return o}
function sma(v,p){const o=Array(v.length).fill(null);let s=0,c=0;for(let i=0;i<v.length;i++){if(v[i]==null){s=0;c=0;continue}s+=v[i];c++;if(c>p){s-=v[i-p];c=p}if(c===p)o[i]=s/p}return o}
function stdev(v,p,m){return v.map((_,i)=>{if(m[i]==null)return null;let s=0;for(let j=i-p+1;j<=i;j++)s+=(v[j]-m[i])**2;return Math.sqrt(s/p)})}
function rsi(c,p=14){const o=Array(c.length).fill(null);if(c.length<=p)return o;let g=0,l=0;
  for(let i=1;i<=p;i++){const d=c[i]-c[i-1];d>0?g+=d:l-=d}g/=p;l/=p;o[p]=l===0?100:100-100/(1+g/l);
  for(let i=p+1;i<c.length;i++){const d=c[i]-c[i-1];g=(g*(p-1)+Math.max(d,0))/p;l=(l*(p-1)+Math.max(-d,0))/p;o[i]=l===0?100:100-100/(1+g/l)}return o}
function indicators(cs){
  const n=cs.length,c=cs.map(x=>x.close),h=cs.map(x=>x.high),l=cs.map(x=>x.low);
  const tr=cs.map((x,i)=>i?Math.max(x.high-x.low,Math.abs(x.high-cs[i-1].close),Math.abs(x.low-cs[i-1].close)):x.high-x.low);
  const atr=Array(n).fill(null);if(n>15){let s=0;for(let i=1;i<=14;i++)s+=tr[i];atr[14]=s/14;for(let i=15;i<n;i++)atr[i]=(atr[i-1]*13+tr[i])/14}
  const e12=ema(c,12),e26=ema(c,26),macd=c.map((_,i)=>e12[i]!=null&&e26[i]!=null?e12[i]-e26[i]:null),sig=ema(macd,9);
  const hist=macd.map((m,i)=>m!=null&&sig[i]!=null?m-sig[i]:null);
  const raw=c.map((x,i)=>{if(i<13)return null;let hh=-Infinity,ll=Infinity;for(let j=i-13;j<=i;j++){hh=Math.max(hh,h[j]);ll=Math.min(ll,l[j])}return hh===ll?50:(x-ll)/(hh-ll)*100});
  const K=sma(raw,3),D=sma(K,3);
  const A=Array(n).fill(null),PD=Array(n).fill(null),MD=Array(n).fill(null),dx=Array(n).fill(null);
  let st=0,sp=0,sm=0;
  for(let i=1;i<n;i++){const up=h[i]-h[i-1],dn=l[i-1]-l[i],p_=up>dn&&up>0?up:0,m_=dn>up&&dn>0?dn:0;
    if(i<=14){st+=tr[i];sp+=p_;sm+=m_;if(i<14)continue}else{st=st-st/14+tr[i];sp=sp-sp/14+p_;sm=sm-sm/14+m_}
    PD[i]=st?100*sp/st:0;MD[i]=st?100*sm/st:0;dx[i]=PD[i]+MD[i]?100*Math.abs(PD[i]-MD[i])/(PD[i]+MD[i]):0}
  let cnt=0,acc=0;for(let i=14;i<n;i++){if(dx[i]==null)continue;if(cnt<14){acc+=dx[i];cnt++;if(cnt===14)A[i]=acc/14}else A[i]=(A[i-1]*13+dx[i])/14}
  const bm=sma(c,20),bs=stdev(c,20,bm),m50=sma(c,50),s50=stdev(c,50,m50);
  return{c,atr,macd,sig,e20:ema(c,20),e50:ema(c,50),e200:ema(c,200),rsi:rsi(c),hist,K,D,adx:A,pdi:PD,mdi:MD,bm,bs,m50,s50};
}
 
/* ================= zigzag ================= */
function zigzag(cs,atr,end){
  const piv=[];let dir=0,ei=0,ep=0,hiI=0,hiP=cs[0].high,loI=0,loP=cs[0].low;
  for(let i=1;i<=end;i++){const b=cs[i],th=(atr[i]||b.high-b.low)*ZZ;
    if(dir===0){if(b.high>hiP){hiP=b.high;hiI=i}if(b.low<loP){loP=b.low;loI=i}
      if(hiP-loP>=th){if(hiI>loI){piv.push({i:loI,p:loP,t:"L"});dir=1;ei=hiI;ep=hiP}else{piv.push({i:hiI,p:hiP,t:"H"});dir=-1;ei=loI;ep=loP}}continue}
    if(dir===1){if(b.high>=ep){ep=b.high;ei=i}else if(ep-b.low>=th){piv.push({i:ei,p:ep,t:"H"});dir=-1;ei=i;ep=b.low}}
    else{if(b.low<=ep){ep=b.low;ei=i}else if(b.high-ep>=th){piv.push({i:ei,p:ep,t:"L"});dir=1;ei=i;ep=b.high}}
  }
  return{piv,cur:dir?{i:ei,p:ep,t:dir===1?"H":"L",tent:true}:null};
}
 
/* ================= modules ================= */
function techA(I,e,px){
  const it=[],add=(v,t)=>it.push({v,t});
  const {e20,e50,e200,rsi:R,hist,K,D,adx,pdi,mdi,bm,bs}=I;
  if(e20[e]>e50[e]&&e50[e]>e200[e])add(30,"المتوسطات مرتبة صعوداً (EMA20 > 50 > 200)");
  else if(e20[e]<e50[e]&&e50[e]<e200[e])add(-30,"المتوسطات مرتبة هبوطاً (EMA20 < 50 < 200)");
  else add(px>e200[e]?10:-10,px>e200[e]?"السعر فوق EMA200 لكن المتوسطات متداخلة":"السعر تحت EMA200 لكن المتوسطات متداخلة");
  add(hist[e]>0?15:-15,hist[e]>0?"هيستوجرام MACD موجب":"هيستوجرام MACD سالب");
  if(hist[e]>0&&Math.min(hist[e-1],hist[e-2],hist[e-3])<=0)add(10,"تقاطع MACD صاعد حديث");
  if(hist[e]<0&&Math.max(hist[e-1],hist[e-2],hist[e-3])>=0)add(-10,"تقاطع MACD هابط حديث");
  const r=R[e];
  if(r>70)add(-15,`RSI عند ${r.toFixed(1)}: تشبّع شرائي`);else if(r<30)add(15,`RSI عند ${r.toFixed(1)}: تشبّع بيعي`);
  else if(r>55)add(10,`RSI ${r.toFixed(1)} فوق 55، زخم شرائي`);else if(r<45)add(-10,`RSI ${r.toFixed(1)} تحت 45، زخم بيعي`);
  else add(0,`RSI ${r.toFixed(1)} في منطقة حياد`);
  if(K[e]!=null&&D[e]!=null){if(K[e]>80&&K[e]<D[e])add(-10,`ستوكاستك ${K[e].toFixed(0)}: تقاطع هابط في منطقة التشبّع`);
    else if(K[e]<20&&K[e]>D[e])add(10,`ستوكاستك ${K[e].toFixed(0)}: تقاطع صاعد في منطقة التشبّع`)}
  if(adx[e]!=null){const a=adx[e];if(a>=25)add(pdi[e]>mdi[e]?15:-15,`ADX ${a.toFixed(0)}: ترند قوي ${pdi[e]>mdi[e]?"صاعد (+DI أعلى)":"هابط (−DI أعلى)"}`);
    else if(a<20)add(0,`ADX ${a.toFixed(0)}: لا يوجد ترند واضح`)}
  if(bm[e]!=null){const u=bm[e]+2*bs[e],l=bm[e]-2*bs[e];
    if(px>u)add(-10,"السعر خارج بولنجر العلوي، تمدد");else if(px<l)add(10,"السعر خارج بولنجر السفلي، تمدد")}
  return{s:clamp(it.reduce((a,x)=>a+x.v,0)),items:it,kv:[["RSI",r.toFixed(1)],["ADX",adx[e]?.toFixed(1)??"—"],["Stoch",K[e]?.toFixed(0)??"—"]]};
}
function zonesFrom(piv,atr){
  const pts=piv.slice(-40).map(x=>x.p).sort((a,b)=>a-b),tol=atr*.6,cl=[];
  for(const p of pts){const z=cl[cl.length-1];if(z&&p-z.b<=tol){z.b=p;z.n++;z.s+=p}else cl.push({a:p,b:p,n:1,s:p})}
  return cl.map(z=>({lo:z.a-atr*.15,hi:z.b+atr*.15,mid:z.s/z.n,n:z.n}));
}
function clsA(cs,I,e,zz,px,atr){
  const it=[],add=(v,t)=>it.push({v,t});const P=zz.piv,H=P.filter(x=>x.t==="H"),L=P.filter(x=>x.t==="L");
  let struct="غير محدد";
  if(H.length>=2&&L.length>=2){const hh=H.at(-1).p>H.at(-2).p,hl=L.at(-1).p>L.at(-2).p;
    if(hh&&hl){struct="صاعد";add(35,"هيكل صاعد: قمم وقيعان أعلى (HH / HL)")}
    else if(!hh&&!hl){struct="هابط";add(-35,"هيكل هابط: قمم وقيعان أدنى (LH / LL)")}
    else{struct="متذبذب";add(0,"هيكل متذبذب: لا توجد قمم وقيعان متتالية بنفس الاتجاه")}}
  const lh=H.at(-1),ll=L.at(-1);
  // double top/bottom
  if(H.length>=2&&L.length>=1){const a=H.at(-2),b=H.at(-1),mid=L.filter(x=>x.i>a.i&&x.i<b.i).at(-1);
    if(mid&&Math.abs(a.p-b.p)<=.5*atr){if(px<mid.p)add(-30,`قمة مزدوجة مؤكدة عند ${F(b.p)} وكسر خط العنق ${F(mid.p)}`);else if(px<b.p-atr)add(-10,`قمة مزدوجة محتملة عند ${F(b.p)}`)}}
  if(L.length>=2&&H.length>=1){const a=L.at(-2),b=L.at(-1),mid=H.filter(x=>x.i>a.i&&x.i<b.i).at(-1);
    if(mid&&Math.abs(a.p-b.p)<=.5*atr){if(px>mid.p)add(30,`قاع مزدوج مؤكد عند ${F(b.p)} وكسر خط العنق ${F(mid.p)}`);else if(px>b.p+atr)add(10,`قاع مزدوج محتمل عند ${F(b.p)}`)}}
  // head & shoulders
  if(P.length>=5){const q=P.slice(-5);
    if(q[0].t==="H"&&q[2].p>q[0].p&&q[2].p>q[4].p&&Math.abs(q[0].p-q[4].p)<=1.2*atr){const neck=Math.min(q[1].p,q[3].p);
      add(px<neck?-30:-12,px<neck?`رأس وكتفين مكتمل، كسر خط العنق ${F(neck)}`:`رأس وكتفين قيد التكوين، خط العنق ${F(neck)}`)}
    if(q[0].t==="L"&&q[2].p<q[0].p&&q[2].p<q[4].p&&Math.abs(q[0].p-q[4].p)<=1.2*atr){const neck=Math.max(q[1].p,q[3].p);
      add(px>neck?30:12,px>neck?`رأس وكتفين مقلوب مكتمل، اختراق خط العنق ${F(neck)}`:`رأس وكتفين مقلوب قيد التكوين، خط العنق ${F(neck)}`)}}
  const Z=zonesFrom(P,atr),sup=Z.filter(z=>z.mid<px).sort((a,b)=>b.mid-a.mid),res=Z.filter(z=>z.mid>=px).sort((a,b)=>a.mid-b.mid);
  const inS=sup.find(z=>px<=z.hi+.2*atr&&px-z.hi<.4*atr),inR=res.find(z=>px>=z.lo-.2*atr&&z.lo-px<.4*atr);
  if(inS)add(15,`السعر على منطقة دعم ${F(inS.lo)} – ${F(inS.hi)} (${inS.n} لمسات)`);
  if(inR)add(-15,`السعر تحت منطقة مقاومة ${F(inR.lo)} – ${F(inR.hi)} (${inR.n} لمسات)`);
  let s=it.reduce((a,x)=>a+x.v,0);if(I.adx[e]!=null&&I.adx[e]<20)s*=.7;
  return{s:clamp(Math.round(s)),items:it,struct,zones:Z,sup,res,kv:[["الهيكل",struct],["أقرب دعم",sup[0]?F(sup[0].mid):"—"],["أقرب مقاومة",res[0]?F(res[0].mid):"—"]]};
}
function smcA(cs,e,zz,px,atr){
  const it=[],add=(v,t)=>it.push({v,t});const P=zz.piv,H=P.filter(x=>x.t==="H"),L=P.filter(x=>x.t==="L");
  let trend=0;
  if(H.length>=2&&L.length>=2){const hh=H.at(-1).p>H.at(-2).p,hl=L.at(-1).p>L.at(-2).p;trend=hh&&hl?1:!hh&&!hl?-1:0}
  const lh=H.at(-1),ll=L.at(-1);
  if(lh&&px>lh.p){if(trend<0)add(30,`CHOCH صاعد: أول كسر لقمة ${F(lh.p)} عكس الاتجاه الهابط`);else add(20,`BOS صاعد: كسر قمة ${F(lh.p)} مع الاتجاه`)}
  else if(ll&&px<ll.p){if(trend>0)add(-30,`CHOCH هابط: أول كسر لقاع ${F(ll.p)} عكس الاتجاه الصاعد`);else add(-20,`BOS هابط: كسر قاع ${F(ll.p)} مع الاتجاه`)}
  else add(0,`لا يوجد كسر جديد. السعر بين قمة ${lh?F(lh.p):"—"} وقاع ${ll?F(ll.p):"—"}`);
  let bull=null,bear=null;
  for(let i=e;i>=Math.max(2,e-60)&&!(bull&&bear);i--){
    const a=cs[i-2],c=cs[i];
    if(!bull&&c.low>a.high&&c.low-a.high>=.1*atr){const lo=a.high,hi=c.low;let f=false;for(let j=i+1;j<=e;j++)if(cs[j].low<=lo){f=true;break}if(!f)bull={lo,hi}}
    if(!bear&&c.high<a.low&&a.low-c.high>=.1*atr){const lo=c.high,hi=a.low;let f=false;for(let j=i+1;j<=e;j++)if(cs[j].high>=hi){f=true;break}if(!f)bear={lo,hi}}
  }
  if(bull&&px>=bull.lo&&px-bull.hi<=1.5*atr)add(15,`فجوة سعرية صاعدة FVG غير ممتلئة ${F(bull.lo)} – ${F(bull.hi)}: منطقة طلب قريبة`);
  else if(bull)add(0,`FVG صاعدة غير ممتلئة عند ${F(bull.lo)} – ${F(bull.hi)}`);
  if(bear&&px<=bear.hi&&bear.lo-px<=1.5*atr)add(-15,`فجوة سعرية هابطة FVG غير ممتلئة ${F(bear.lo)} – ${F(bear.hi)}: منطقة عرض قريبة`);
  else if(bear)add(0,`FVG هابطة غير ممتلئة عند ${F(bear.lo)} – ${F(bear.hi)}`);
  let zoneLbl="—";
  if(lh&&ll&&lh.p>ll.p&&px<=lh.p&&px>=ll.p){const pos=(px-ll.p)/(lh.p-ll.p);
    if(pos>.5){zoneLbl="Premium";add(-10,`السعر في منطقة Premium (${(pos*100).toFixed(0)}% من آخر مدى): الأفضلية للبيع`)}
    else{zoneLbl="Discount";add(10,`السعر في منطقة Discount (${(pos*100).toFixed(0)}% من آخر مدى): الأفضلية للشراء`)}}
  return{s:clamp(it.reduce((a,x)=>a+x.v,0)),items:it,fvg:{bull,bear},
    kv:[["الاتجاه",trend>0?"صاعد":trend<0?"هابط":"متذبذب"],["FVG",bull&&bear?"الاثنين":bull?"صاعدة":bear?"هابطة":"لا يوجد"],["المنطقة",zoneLbl]]};
}
function imp(a){return a[0]<a[1]&&a[2]>a[0]&&a[2]<a[1]&&a[3]>a[1]&&a[4]>a[1]&&a[4]<a[3]&&a[5]>a[3]&&!((a[3]-a[2])<(a[1]-a[0])&&(a[3]-a[2])<(a[5]-a[4]))}
function wavA(zz,px,atr){
  const pts=[...zz.piv,...(zz.cur?[zz.cur]:[])],n=pts.length;
  const out={s:0,items:[],labels:[],zone:null,tg:[],inval:null,name:"لا يوجد عدّ موجي واضح",dir:0};
  if(n<4){out.items.push({v:0,t:"عدد القمم والقيعان غير كافٍ للعدّ"});return out}
  const cands=[];
  for(const d of[1,-1]){
    const v=pts.map(p=>p.p*d),B=x=>x*d,Z=(a,b)=>d>0?[Math.min(a,b),Math.max(a,b)]:[Math.min(-a,-b),Math.max(-a,-b)];
    const lab=(st,txt)=>txt.map((t,k)=>({i:pts[st+k].i,p:pts[st+k].p,t,top:pts[st+k].t==="H"}));
    if(n>=7){const a=v.slice(n-7,n-1);if(imp(a)){const len=a[5]-a[0];
      cands.push({pri:1,d,s:-50*d,name:"اكتملت 5 موجات، تصحيح ABC جارٍ",labels:lab(n-7,["0","1","2","3","4","5"]),
        tg:[B(a[5]-.382*len),B(a[5]-.618*len)],zone:Z(a[5]-.236*len,a[5]),inval:B(a[5]+.1*len),dir:-d,
        txt:`تصحيح متوقع نحو ${F(B(a[5]-.382*len))} ثم ${F(B(a[5]-.618*len))} (38.2% و61.8% من الدفعة)`});continue}}
    if(n>=6){const a=v.slice(n-6);if(imp(a)){const w1=a[1]-a[0];
      cands.push({pri:2,d,s:15*d,name:"الموجة 5 جارية، مرحلة متأخرة",labels:lab(n-6,["0","1","2","3","4","5?"]),
        tg:[B(a[4]+w1)],zone:null,inval:B(a[4]),dir:d,txt:`هدف الموجة 5 بالتساوي مع الموجة 1: ${F(B(a[4]+w1))}. الدخول متأخر، والانعكاس قريب`});continue}}
    if(n>=4){const a=v.slice(n-4),w1=a[1]-a[0],r=(a[1]-a[2])/w1;
      if(w1>0&&r>=.382&&r<=.886&&a[3]>a[1]){
        cands.push({pri:3,d,s:60*d,name:"الموجة 3 جارية",labels:lab(n-4,["0","1","2","3?"]),
          tg:[B(a[2]+1.618*w1),B(a[2]+2.618*w1)],zone:Z(a[1]-.3*atr*1,a[1]+.3*atr),inval:B(a[2]),dir:d,
          txt:`الموجة 2 صحّحت ${(r*100).toFixed(0)}% من الموجة 1. هدف الموجة 3 عند امتداد 161.8%: ${F(B(a[2]+1.618*w1))}`});continue}}
    if(n>=5){const a=v.slice(n-5),w1=a[1]-a[0],w3=a[3]-a[2];
      if(a[0]<a[1]&&a[2]>a[0]&&a[2]<a[1]&&a[3]>a[1]&&a[4]<a[3]&&a[4]>a[1]&&w3>=.9*w1){
        const zn=Z(a[3]-.5*w3,a[3]-.236*w3),mid=a[3]-.382*w3;
        cands.push({pri:4,d,s:45*d,name:"تصحيح الموجة 4 جارٍ، متوقع موجة 5",labels:lab(n-5,["0","1","2","3","4?"]),
          tg:[B(a[3]),B(mid+w1)],zone:zn,inval:B(a[1]),dir:d,
          txt:`منطقة نهاية الموجة 4 بين 23.6% و50% من الموجة 3. الإلغاء إذا دخل السعر منطقة الموجة 1 تحت ${F(B(a[1]))}`});continue}}
    if(n>=3){const a=v.slice(n-3),w1=a[1]-a[0],r=(a[1]-a[2])/w1;
      if(w1>=3*atr&&r>=.3&&r<=.886){
        cands.push({pri:5,d,s:35*d,name:"تصحيح موجة 2 محتمل",labels:lab(n-3,["0","1","2?"]),
          tg:[B(a[1]),B(a[1]-.55*w1+1.618*w1)],zone:Z(a[1]-.618*w1,a[1]-.5*w1),inval:B(a[0]),dir:d,
          txt:`السعر صحّح ${(r*100).toFixed(0)}% من الدفعة. أفضل منطقة لبداية الموجة 3 بين 50% و61.8%`});}}
  }
  cands.sort((a,b)=>a.pri-b.pri);const c=cands[0];
  if(c){Object.assign(out,c);out.items.push({v:c.s,t:c.name},{v:0,t:c.txt})}
  else out.items.push({v:0,t:"الحركة الحالية لا تطابق قواعد إليوت الدافعة، غالباً تصحيح أو تذبذب"});
  const prev=pts[n-2],cur=pts[n-1],len=Math.abs(cur.p-prev.p);
  if(len>0){const rt=Math.abs(cur.p-px)/len*100,up=cur.t==="H";
    out.fib={start:prev.p,end:cur.p,up};
    out.items.push({v:0,t:`الموجة الحالية ${up?"صاعدة":"هابطة"} من ${F(prev.p)} إلى ${F(cur.p)}، والسعر صحّح ${rt.toFixed(1)}% منها`});
    out.kv=[["المرحلة",c?c.labels.at(-1).t:"—"],["تصحيح الموجة",rt.toFixed(0)+"%"],["الإلغاء",c?F(c.inval):"—"]];}
  else out.kv=[["المرحلة","—"],["تصحيح الموجة","—"],["الإلغاء","—"]];
  return out;
}
function session(h){return h<7?"آسيا":h<12?"لندن":h<16?"تداخل لندن ونيويورك":h<21?"نيويورك":"ما بعد نيويورك"}
function timA(cs,e,zz,tf){
  const it=[],add=(v,t)=>it.push({v,t});const P=zz.piv,cur=zz.cur;
  let kv=[["الجلسة","—"],["مدة الموجة","—"],["متوسط الموجة","—"]];
  if(P.length>=4&&cur){
    const d=[];for(let k=Math.max(1,P.length-10);k<P.length;k++)d.push(P[k].i-P[k-1].i);
    const avg=d.reduce((a,b)=>a+b,0)/d.length,sd=Math.sqrt(d.reduce((a,b)=>a+(b-avg)**2,0)/d.length);
    const last=P.at(-1),bars=e-last.i,ratio=bars/avg,legDir=cur.t==="H"?1:-1;
    if(ratio>1.3)add(-25*legDir,`الحركة ${legDir>0?"الصاعدة":"الهابطة"} الحالية عمرها ${bars} شمعة، أطول من المتوسط (${avg.toFixed(0)}) بـ ${ratio.toFixed(1)}×، احتمال إرهاق زمني`);
    else if(ratio<.5)add(15*legDir,`الحركة ${legDir>0?"الصاعدة":"الهابطة"} في بدايتها زمنياً (${bars} من ${avg.toFixed(0)} شمعة بالمتوسط)`);
    else add(0,`عمر الحركة الحالية ${bars} شمعة مقابل متوسط ${avg.toFixed(0)} شمعة`);
    const fib=[8,13,21,34,55,89,144].find(f=>Math.abs(bars-f)<=1&&bars>=7);
    if(fib)add(-15*legDir,`مرّت ${bars} شمعة على آخر ${last.t==="H"?"قمة":"قاع"}، قريب من رقم فيبوناتشي ${fib}: نافذة انعكاس زمنية`);
    const t0=cs[last.i].time+(avg-sd/2)*TFS[tf].s,t1=cs[last.i].time+(avg+sd/2)*TFS[tf].s;
    const fmt=t=>new Date(t*1000).toLocaleString("ar",{weekday:"short",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
    add(0,`النافذة المتوقعة للقمة/القاع القادم: ${fmt(Math.max(t0,cs[e].time))} إلى ${fmt(Math.max(t1,cs[e].time+TFS[tf].s))}`);
    kv=[["الجلسة","—"],["مدة الموجة",bars+" شمعة"],["متوسط الموجة",avg.toFixed(0)+" شمعة"]];
  }
  const nowT=cs[e].time,h=new Date(nowT*1000).getUTCHours(),dow=new Date(nowT*1000).getUTCDay();
  kv[0][1]=session(h);
  if(TFS[tf].s<=3600){const byH=Array(24).fill(0),cn=Array(24).fill(0);let all=0;
    for(let i=Math.max(0,e-700);i<=e;i++){const hh=new Date(cs[i].time*1000).getUTCHours(),r=cs[i].high-cs[i].low;byH[hh]+=r;cn[hh]++;all+=r}
    const avgAll=all/Math.min(e+1,701),hv=cn[h]?byH[h]/cn[h]:avgAll,rel=hv/avgAll;
    add(0,`جلسة ${session(h)}: تذبذب هذه الساعة ${rel>=1?"أعلى":"أقل"} من المتوسط بنسبة ${Math.abs((rel-1)*100).toFixed(0)}%`);}
  else add(0,`الجلسة الحالية: ${session(h)}`);
  if(dow===5&&h>=18)add(0,"قرب الإغلاق الأسبوعي: الفجوات واردة، والأفضل تقليل الحجم");
  return{s:clamp(it.reduce((a,x)=>a+x.v,0)),items:it,kv};
}
function numA(cs,I,e){
  const it=[],add=(v,t)=>it.push({v,t});const c=I.c,px=c[e];
  const z=I.s50[e]?(px-I.m50[e])/I.s50[e]:0;
  if(z>2)add(-25,`السعر أعلى من متوسطه بـ ${z.toFixed(1)} انحراف معياري: تمدد إحصائي`);
  else if(z<-2)add(25,`السعر أدنى من متوسطه بـ ${Math.abs(z).toFixed(1)} انحراف معياري: تمدد إحصائي`);
  else add(0,`Z-Score = ${z.toFixed(2)} (السعر ضمن نطاقه الطبيعي)`);
  const N=50;let sx=0,sy=0,sxy=0,sxx=0,syy=0;for(let k=0;k<N;k++){const y=c[e-N+1+k];sx+=k;sy+=y;sxy+=k*y;sxx+=k*k;syy+=y*y}
  const slope=(N*sxy-sx*sy)/(N*sxx-sx*sx),r=(N*sxy-sx*sy)/Math.sqrt((N*sxx-sx*sx)*(N*syy-sy*sy)),r2=r*r;
  add(Math.round(Math.sign(slope)*r2*50),`انحدار آخر 50 شمعة: ميل ${slope>=0?"+":""}${(slope/S.sym.pip).toFixed(1)} نقطة/شمعة، R² = ${r2.toFixed(2)} (${r2>.6?"ترند منتظم":r2>.3?"ترند ضعيف":"بدون ترند"})`);
  let lo=Infinity,hi=-Infinity;for(let i=e-99;i<=e;i++){lo=Math.min(lo,cs[i].low);hi=Math.max(hi,cs[i].high)}
  const pct=(px-lo)/(hi-lo)*100;add(0,`موقع السعر في مدى آخر 100 شمعة: ${pct.toFixed(0)}%`);
  let aa=0,ac=0;for(let i=e-99;i<=e;i++)if(I.atr[i]!=null){aa+=I.atr[i];ac++}
  const vr=I.atr[e]/(aa/ac);add(0,`التذبذب (ATR) ${vr>1.15?"يتوسع":vr<.85?"ينكمش":"مستقر"}: ${(vr*100).toFixed(0)}% من متوسطه، ${PIPS(I.atr[e])} نقطة للشمعة`);
  const roc=(px/c[e-10]-1)*100;add(roc>0?5:-5,`زخم آخر 10 شموع: ${roc>=0?"+":""}${roc.toFixed(2)}%`);
  const days={};for(let i=Math.max(0,e-800);i<=e;i++){const k=Math.floor(cs[i].time/86400);const d=days[k]||(days[k]={h:-Infinity,l:Infinity});d.h=Math.max(d.h,cs[i].high);d.l=Math.min(d.l,cs[i].low)}
  const ks=Object.keys(days).map(Number).sort((a,b)=>a-b),today=days[ks.at(-1)],prevD=ks.slice(-15,-1).map(k=>days[k].h-days[k].l);
  let adr=null,used=null;if(prevD.length>=3){adr=prevD.reduce((a,b)=>a+b,0)/prevD.length;used=(today.h-today.l)/adr*100;
    add(0,`المدى اليومي المتوسط ${PIPS(adr)} نقطة، واستُهلك اليوم ${used.toFixed(0)}% منه${used>90?"، الحركة المتبقية محدودة":""}`)}
  return{s:clamp(it.reduce((a,x)=>a+x.v,0)),items:it,kv:[["Z-Score",z.toFixed(2)],["R²",r2.toFixed(2)],["ADR",adr?PIPS(adr)+" نقطة":"—"]]};
}
 
/* ================= engine ================= */
function analyze(cs,I,e,tf){
  const px=cs[e].close,atr=I.atr[e];
  if(atr==null||I.e200[e]==null||I.adx[e]==null||e<110)return null;
  const zz=zigzag(cs,I.atr,e);
  const M={tech:techA(I,e,px),cls:clsA(cs,I,e,zz,px,atr),smc:smcA(cs,e,zz,px,atr),wav:wavA(zz,px,atr),tim:timA(cs,e,zz,tf),num:numA(cs,I,e)};
  let t=0;for(const k in W)t+=W[k]*M[k].s;
  return{e,px,atr,zz,M,base:Math.round(t),total:Math.round(t),I};
}
function planFor(A,d){
  // work in mirrored space so the logic is written once for buys
  const m=x=>x*d,px=m(A.px),atr=A.atr,I=A.I,e=A.e;
  const C=[];
  const zones=A.M.cls.zones.map(z=>d>0?{lo:z.lo,hi:z.hi,n:z.n,mid:z.mid}:{lo:-z.hi,hi:-z.lo,n:z.n,mid:-z.mid});
  zones.filter(z=>z.mid<px+.2*atr&&z.mid>px-3*atr).forEach(z=>C.push({lo:z.lo,hi:z.hi,w:Math.min(z.n,4),src:`${d>0?"دعم":"مقاومة"} (${z.n} لمسات)`}));
  const fb=A.M.wav.fib;if(fb&&((fb.up&&d>0)||(!fb.up&&d<0))){const s=m(fb.start),en=m(fb.end),L=en-s;
    C.push({lo:en-.618*L,hi:en-.382*L,w:1.5,src:"تصحيح فيبوناتشي 38.2%–61.8%"})}
  if(A.M.wav.zone&&A.M.wav.dir===d){const z=A.M.wav.zone.map(m).sort((a,b)=>a-b);C.push({lo:z[0],hi:z[1],w:2,src:"منطقة الموجة"})}
  [["EMA20",I.e20[e]],["EMA50",I.e50[e]]].forEach(([n,v])=>{v=m(v);if(v<px+.1*atr&&v>px-3*atr)C.push({lo:v-.25*atr,hi:v+.25*atr,w:1,src:n})});
  const fv=d>0?A.M.smc.fvg.bull:A.M.smc.fvg.bear;
  if(fv){const z=d>0?[fv.lo,fv.hi]:[-fv.hi,-fv.lo];if(z[1]<px+.2*atr&&z[1]>px-3*atr)C.push({lo:z[0],hi:z[1],w:1.5,src:"فجوة FVG"})}
  const ov=(a,b)=>a.lo<=b.hi&&b.lo<=a.hi;
  C.forEach(c=>{c.sc=c.w+C.filter(o=>o!==c&&ov(o,c)).reduce((s,o)=>s+o.w*.8,0)-Math.max(0,(px-c.hi)/atr)*.4;
    c.with=[c.src,...C.filter(o=>o!==c&&ov(o,c)).map(o=>o.src)]});
  C.sort((a,b)=>b.sc-a.sc);
  let lo,hi,type,srcs;const best=C[0];
  if(!best||best.hi>=px-.3*atr){lo=px-.25*atr;hi=px;type="market";srcs=best?[...new Set(best.with)]:["السعر الحالي"]}
  else{lo=best.lo;hi=Math.min(best.hi,px-.1*atr);type="limit";srcs=[...new Set(best.with)]}
  if(hi<lo)hi=lo+.2*atr;
  const entry=(lo+hi)/2;
  const lows=A.zz.piv.filter(p=>p.t===(d>0?"L":"H")).map(p=>m(p.p)).filter(p=>p<lo&&p>lo-2.5*atr);
  let sl=Math.min(lo,...lows)-.4*atr;
  const risk0=entry-sl;if(risk0<1*atr)sl=entry-1*atr;if(risk0>3.5*atr)sl=entry-3.5*atr;
  const risk=entry-sl;
  const T=[];
  zones.filter(z=>z.lo>entry).forEach(z=>T.push({p:z.lo-.1*atr,src:`${d>0?"مقاومة":"دعم"} (${z.n} لمسات)`}));
  if(fb){const s=m(fb.start),en=m(fb.end);if(en>s){const L=en-s;T.push({p:s+1.272*L,src:"امتداد فيبوناتشي 127.2%"},{p:s+1.618*L,src:"امتداد فيبوناتشي 161.8%"})}}
  if(A.M.wav.dir===d)A.M.wav.tg.forEach(t=>T.push({p:m(t),src:"هدف موجي"}));
  const cand=T.filter(t=>t.p>=entry+risk).sort((a,b)=>a.p-b.p);
  const tps=[];let last=entry;
  const pick=(minR,fb_)=>{const c=cand.find(t=>t.p>=entry+minR*risk&&t.p>=last+.5*risk);const fp=Math.max(entry+fb_*risk,last+risk);const r=c||{p:fp,src:`مضاعف ${((fp-entry)/risk).toFixed(1)}R`};last=r.p;tps.push(r)};
  pick(1,1.5);pick(1.8,2.5);pick(2.8,4);
  const back=v=>v*d,bz=d>0?[lo,hi]:[-hi,-lo];
  return{d,type,lo:bz[0],hi:bz[1],entry:back(entry),sl:back(sl),risk,
    tps:tps.map(t=>({p:back(t.p),src:t.src,r:(t.p-entry)/risk})),srcs};
}
function decide(A,mtfAdj){
  const t=clamp(A.base+mtfAdj);A.total=t;
  return t>=TH?1:t<=-TH?-1:0;
}
 
/* ================= backtest ================= */
function backtest(cs,I,tf){
  const out=[];let prevDir=0,pend=null,pos=null;
  for(let i=220;i<cs.length;i++){
    const b=cs[i];
    if(pend&&!pos){
      const hit=pend.d>0?b.low<=pend.entry:b.high>=pend.entry;
      if(hit){pos={...pend,fillT:b.time};pend=null}
      else if(i-pend.i>12)pend=null;
    }
    if(pos){
      const sl=pos.d>0?b.low<=pos.sl:b.high>=pos.sl,tp=pos.d>0?b.high>=pos.tp:b.low<=pos.tp;
      if(sl||tp){pos.res=sl?-1:pos.rr;out.push(pos);pos=null}
    }
    if(i>=cs.length-1)break;
    const A=analyze(cs,I,i,tf);if(!A){prevDir=0;continue}
    const dir=decide(A,0);
    if(dir&&dir!==prevDir&&!pos&&!pend){const p=planFor(A,dir);
      if(p.type==="market"){pos={d:dir,entry:cs[i+1].open,sl:p.sl,tp:p.tps[1].p,i,fillT:cs[i+1].time};
        const rk=Math.abs(pos.entry-pos.sl);pos.rr=rk?Math.abs(pos.tp-pos.entry)/rk:0;
        if((dir>0&&pos.entry<=pos.sl)||(dir<0&&pos.entry>=pos.sl)||pos.rr<.8)pos=null}
      else pend={d:dir,entry:p.entry,sl:p.sl,tp:p.tps[1].p,i,rr:Math.abs(p.tps[1].p-p.entry)/Math.abs(p.entry-p.sl)}}
    prevDir=dir;
  }
  if(pos){pos.res=null;out.push(pos)}
  return out;
}
 
 
/* ================= helpers ================= */
S.tab="tech";
const signed=v=>(v>0?"+":"")+v;
const esc=t=>String(t).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
const pctOf=t=>Math.min(100,Math.abs(Math.round(t)));
const fx=(v,dec)=>v==null||!isFinite(v)?"—":v.toLocaleString("en-US",{minimumFractionDigits:dec,maximumFractionDigits:dec});
function trackPlan(cs,i,p){
  const d=p.d,n=cs.length;let st="pending",fill=null,entry=p.entry,best=0,endT=null;
  if(p.type==="market"){if(i+1>=n)return{st:"open",entry,best:0,fill:null,endT:null};fill=i+1;entry=cs[i+1].open;st="open"}
  for(let j=i+1;j<n;j++){
    const b=cs[j];
    if(fill==null){if(j-i>12){st="expired";break}if(!(d>0?b.low<=p.entry:b.high>=p.entry))continue;fill=j;st="open"}
    if(d>0?b.low<=p.sl:b.high>=p.sl){st=best?"tp"+best+"_sl":"sl";endT=b.time;break}
    while(best<3&&(d>0?b.high>=p.tps[best].p:b.low<=p.tps[best].p))best++;
    if(best===3){st="tp3";endT=b.time;break}
  }
  if(st==="open"&&best)st="tp"+best+"_open";
  return{st,entry,best,fill,endT};
}
function stInfo(g){
  const t=g.tr,p=g.plan,pp=x=>Math.round(Math.abs(x)/g.sym.pip),tpP=t.best?pp(p.tps[t.best-1].p-t.entry):0;
  if(t.st==="pending")return{k:"pending",l:"بانتظار التفعيل",c:"acc",pips:null};
  if(t.st==="expired")return{k:"expired",l:"انتهت بدون تفعيل",c:"",pips:null};
  if(t.st==="sl")return{k:"loss",l:"ضربت الوقف",c:"sell",pips:-pp(t.entry-p.sl)};
  if(t.st==="tp3")return{k:"win",l:"الهدف 3 ✓",c:"buy",pips:tpP};
  if(t.st.endsWith("_sl"))return{k:"win",l:`الهدف ${t.best} ✓ ثم الوقف`,c:"buy",pips:tpP};
  if(t.best)return{k:"win",l:`الهدف ${t.best} ✓ مفتوحة`,c:"buy",pips:tpP};
  return{k:"open",l:"مفتوحة",c:"acc",pips:null};
}
function scanSym(sym,cs,tf){
  const keep=S.sym;S.sym=sym;
  try{
    const I=indicators(cs),n=cs.length,e=n-1,A=analyze(cs,I,e,tf);
    const back=Math.max(0,e-Math.round(86400/TFS[tf].s));
    const row={px:cs[e].close,chg:(cs[e].close/cs[back].close-1)*100,d:0,pct:0};
    if(A){row.d=decide(A,0);row.pct=pctOf(A.total);if(row.d)row.plan=planFor(A,row.d)}
    const ds=dayStart(),first=cs.findIndex(c=>c.time>=ds),sigs=[];
    if(first>=0){let prev=0,until=-1;
      for(let i=Math.max(220,first-30);i<n;i++){
        const a=analyze(cs,I,i,tf);if(!a){prev=0;continue}
        const d=decide(a,0);
        if(d&&d!==prev&&cs[i].time>=ds&&cs[i].time>until){
          const p=planFor(a,d),tr=trackPlan(cs,i,p);
          until=tr.endT!=null?tr.endT:tr.st==="expired"?cs[Math.min(n-1,i+13)].time:Infinity;
          sigs.push({id:`${sym.s}|${tf}|${cs[i].time}`,sym,tf,time:cs[i].time,d,plan:p,tr,pct:pctOf(a.total),A:a,age:cs[e].time-cs[i].time});
        }
        prev=d;
      }}
    return{row,sigs};
  }finally{S.sym=keep}
}
 
function reasonsOf(A,d,n){const all=[];for(const k in A.M)A.M[k].items.forEach(x=>{if(x.v&&Math.sign(x.v)===d)all.push({t:x.t,w:Math.abs(x.v)*W[k]})});return all.sort((a,b)=>b.w-a.w).slice(0,n).map(x=>x.t)}
const RLM="‏",SEP="━━━━━━━━━━━━━━━",BRAND="👑 <b>فيكسورا</b>  |  VEXORA SIGNALS",FOOT="● 👑 <b>فيكسورا</b> 💎";
function sigText(r){
  const f=v=>fx(v,r.sym.dec),p=r.plan,buy=r.d>0,pp=x=>Math.round(Math.abs(x)/r.sym.pip);
  const sim=r.src==="sim"?"  (محاكاة)":"";
  if(!p)return[BRAND,SEP,`${RLM}⏸ <b>${r.sym.s}</b> · ${r.tf} · لا توجد صفقة الآن`,`${RLM}📊 نسبة الدخول: <b>${r.pct}/100</b>`].join("\n");
  const L=[BRAND,SEP,
    `${RLM}${buy?"🟢":"🔴"} <b>${buy?"شراء":"بيع"}  ${r.sym.s}</b>  ·  ${buy?"Buy":"Sell"} ${p.type==="market"?"Market":"Limit"}${sim}`,
    `${RLM}⏱ الفريم: <b>${r.tf}</b>   |   📊 نسبة الدخول: <b>${r.pct}/100</b>`,
    SEP,"",
    `${RLM}📍 منطقة الدخول:  <b>${f(p.lo)} – ${f(p.hi)}</b>`,"",
    `${RLM}⛔ وقف الخسارة:  <b>${f(p.sl)}</b>   (−${pp(p.entry-p.sl)} نقطة)`,""];
  p.tps.forEach((t,k)=>L.push(`${RLM}🎯 الهدف ${k+1}:  <b>${f(t.p)}</b>   (+${pp(t.p-p.entry)} نقطة · 1:${t.r.toFixed(1)})`));
  const rs=reasonsOf(r.A,r.d,4);
  if(rs.length)L.push("",`<blockquote expandable>${RLM}💡 <b>أسباب الدخول</b>\n${rs.map(t=>RLM+"◆ "+esc(t)).join("\n")}</blockquote>`);
  L.push("",`${RLM}⚠️ <i>التزم بإدارة رأس المال · تحليل آلي وليس نصيحة استثمارية</i>`,FOOT);
  return L.join("\n");
}
function updText(g,info){
  const loss=info.k==="loss",pips=info.pips;
  return[BRAND,SEP,
    `${RLM}${loss?"❌":"✅"} <b>${esc(info.l)}</b>`,
    `${RLM}${g.d>0?"🟢 شراء":"🔴 بيع"} <b>${g.sym.s}</b> · ${g.tf} · من ${hm(g.time)}`,
    pips!=null?`${RLM}💰 النتيجة: <b>${pips>0?"+":""}${pips} نقطة</b>`:"",
    "",FOOT].filter((x,i,a)=>x!==""||a[i-1]!=="").join("\n");
}
function todayAll(){return Object.values(SC.day).flatMap(x=>x.sigs).sort((a,b)=>b.time-a.time)}
function tally(list){
  const r={win:0,loss:0,open:0,pending:0,pips:0};
  list.forEach(g=>{const i=stInfo(g);if(i.k in r)r[i.k]++;if(i.pips!=null)r.pips+=i.pips});
  r.rate=r.win+r.loss?Math.round(r.win/(r.win+r.loss)*100):null;return r;
}
function sumText(){
  const list=todayAll(),t=tally(list),day=new Date().toLocaleDateString("ar",{weekday:"long",day:"numeric",month:"long"});
  const L=[BRAND,SEP,`${RLM}📅 <b>ملخص اليوم</b> · ${day} · ${S.tf}`,SEP,"",
    `${RLM}✅ صفقات رابحة:  <b>${t.win}</b>`,`${RLM}❌ صفقات خاسرة:  <b>${t.loss}</b>`,`${RLM}⏳ مفتوحة: <b>${t.open}</b> · بانتظار التفعيل: <b>${t.pending}</b>`,"",
    `${RLM}🎯 نسبة النجاح:  <b>${t.rate==null?"—":t.rate+"%"}</b>`,`${RLM}💰 صافي اليوم:  <b>${t.pips>0?"+":""}${t.pips} نقطة</b>`];
  const rows=[];
  list.slice().reverse().forEach(g=>{const i=stInfo(g);if(i.k==="expired")return;
    rows.push(`${RLM}${i.k==="win"?"✅":i.k==="loss"?"❌":"⏳"} ${hm(g.time)} · <b>${g.sym.s}</b> ${g.d>0?"شراء":"بيع"} · ${esc(i.l)}${i.pips!=null?` (<b>${i.pips>0?"+":""}${i.pips}</b>)`:""}`)});
  if(rows.length)L.push("",`<blockquote expandable>${RLM}📋 <b>تفاصيل الصفقات</b>\n${rows.join("\n")}</blockquote>`);
  L.push("",`${RLM}⚠️ <i>تحليل آلي، وليس نصيحة استثمارية</i>`,FOOT);
  return L.join("\n");
}
 
/* ===== وقت محلي (بغداد) بدل وقت السيرفر ===== */
function tzOffset(t) { // ثواني فرق المنطقة عن UTC بلحظة t
  const d = new Date(t * 1000);
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(d).map(x => [x.type, x.value]));
  return (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - d.getTime()) / 1000;
}
const hm = t => new Date(t * 1000).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
const localNow = () => { const t = Date.now() / 1000, o = tzOffset(t), d = new Date((t + o) * 1000); return { hour: d.getUTCHours(), key: d.toISOString().slice(0, 10), off: o, t }; };
const dayStart = () => { const n = localNow(); return Math.floor((Date.parse(n.key + "T00:00:00Z") / 1000) - n.off); };
// ملخص اليوم: نفس نص المنصة بس التاريخ بتوقيت بغداد
const _toLD = Date.prototype.toLocaleDateString;
Date.prototype.toLocaleDateString = function (l, o) { return _toLD.call(this, l, { timeZone: TZ, ...(o || {}) }); };
 
/* ===== قاعدة البيانات (REST بمفتاح السيرفر) ===== */
const SB = Deno.env.get("SUPABASE_URL"), SK = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const H = { apikey: SK, Authorization: "Bearer " + SK, "Content-Type": "application/json" };
async function db(path, opt = {}) {
  const r = await fetch(SB + "/rest/v1/" + path, { ...opt, headers: { ...H, ...(opt.headers || {}) } });
  if (!r.ok) throw new Error("DB " + r.status + ": " + (await r.text()).slice(0, 200));
  const t = await r.text(); return t ? JSON.parse(t) : null;
}
async function getCfg() { const rows = await db("config?select=key,value"); const o = {}; rows.forEach(r => o[r.key] = r.value); return o; }
const setCfg = (key, value) => db("config?on_conflict=key", { method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: JSON.stringify([{ key, value: String(value) }]) });
 
/* ===== بيانات الأسعار ===== */
let nextSlot = 0, GAP = 7600;
async function slot() { const now = Date.now(), at = Math.max(now, nextSlot); nextSlot = at + GAP; if (at > now) await new Promise(r => setTimeout(r, at - now)); }
async function fetchTD(sym, tf, n = 1000) {
  await slot();
  const u = `https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(sym.s)}&interval=${TFS[tf].td}&outputsize=${Math.max(10, Math.min(5000, n))}&timezone=UTC&apikey=${encodeURIComponent(S.key)}`;
  const r = await fetch(u); const j = await r.json();
  if (j.status === "error" || !j.values) throw new Error(j.message || "خطأ من مزوّد البيانات");
  return j.values.slice().reverse().map(v => ({ time: Math.floor(Date.parse(v.datetime.length <= 10 ? v.datetime + "T00:00:00Z" : v.datetime.replace(" ", "T") + "Z") / 1000), open: +v.open, high: +v.high, low: +v.low, close: +v.close }));
}
 
const pack = cs => cs.map(c => [c.time, +c.open.toPrecision(8), +c.high.toPrecision(8), +c.low.toPrecision(8), +c.close.toPrecision(8)]);
 
/* ===== تيليجرام ===== */
let TG = { token: "", chats: [] }, tgErr = "";
async function tgSend(text) {
  if (!TG.token || !TG.chats.length) throw new Error("ما في توكن بوت أو قناة بالإعدادات");
  let ok = 0; const errs = [];
  for (const chat of TG.chats) {
    try { await tgOne(chat, text); ok++; } catch (e) { errs.push(`${chat}: ${e.message}`); }
  }
  if (!ok) throw new Error(errs.join(" · ") || "تيليجرام رفض الرسالة");
  if (errs.length) tgErr = errs.join(" · ");
}
/** رسالة وحدة لقناة وحدة. replyTo = message_id لرسالة الصفقة الأصلية. يرجّع message_id */
async function tgOne(chat, text, replyTo = null) {
  const body = { chat_id: chat, text, parse_mode: "HTML", disable_web_page_preview: true };
  if (replyTo) body.reply_parameters = { message_id: Number(replyTo), allow_sending_without_reply: true };
  let r; try { r = await fetch(`https://api.telegram.org/bot${TG.token}/sendMessage`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); }
  catch (_) { throw new Error("فشل الاتصال"); }
  const j = await r.json(); if (!j.ok) throw new Error(j.description || "رُفضت"); return j.result.message_id;
}
/* ===== تسليم مضمون بدون تكرار: نحجز صف (التوصية، النوع، القناة) قبل الإرسال. الحجز فريد بالقاعدة، فإعادة التشغيل أو دورتين بنفس الوقت ما يكررون. =====
   فشل الإرسال = نعيد المحاولة لحد 3 مرات ما دام الحدث جديد. إذا انقطع التشغيل بين الإرسال وحفظ المعرّف، الصف يبقى «claimed» وما ينعاد (نفضّل رسالة ناقصة على مكررة). */
async function tgDeliver(signalId, kind, text, eventAt, legacy = null) {
  const rows = TG.chats.map(chat => ({ signal_id: signalId, kind, chat: String(chat), status: "claimed", text, event_at: new Date(eventAt * 1000).toISOString(), attempts: 1 }));
  let mine = [];
  try { mine = await db("tg_messages?on_conflict=signal_id,kind,chat&select=id,chat", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=representation" }, body: JSON.stringify(rows) }) || []; }
  catch (e) { throw new Error("tg_messages: " + e.message); }
  const retry = await db(`tg_messages?signal_id=eq.${encodeURIComponent(signalId)}&kind=eq.${kind}&status=eq.failed&attempts=lt.3&select=id,chat,attempts`).catch(() => []) || [];
  for (const f of retry) {
    const got = await db(`tg_messages?id=eq.${f.id}&status=eq.failed&select=id,chat`, { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ status: "claimed", attempts: f.attempts + 1 }) }).catch(() => []);
    if (got && got.length) mine.push(got[0]);
  }
  if (!mine.length) return 0;
  const parents = kind === "signal" ? [] : await db(`tg_messages?signal_id=eq.${encodeURIComponent(signalId)}&kind=eq.signal&status=eq.sent&select=chat,message_id`).catch(() => []) || [];
  let ok = 0;
  for (const m of mine) {
    const parent = parents.find(x => x.chat === m.chat);
    // صفقة منشورة قبل النظام الجديد (ولا قناة عندها رسالة أصلية محفوظة): نرسل التحديث كرسالة عادية وفوقه سطر يعرّف الصفقة
    if (kind !== "signal" && !parent && legacy && !parents.length) {
      try { const mid = await tgOne(m.chat, legacy + "\n\n" + text, null); await db(`tg_messages?id=eq.${m.id}`, { method: "PATCH", body: JSON.stringify({ status: "sent", message_id: mid, sent_at: new Date().toISOString(), err: "legacy: بدون Reply (الصفقة انرسلت قبل حفظ المعرّفات)" }) }); ok++; }
      catch (e) { tgErr = `${m.chat}: ${e.message}`; await db(`tg_messages?id=eq.${m.id}`, { method: "PATCH", body: JSON.stringify({ status: "failed", err: String(e.message).slice(0, 300) }) }).catch(() => {}); }
      continue;
    }
    if (kind !== "signal" && !parent) { await db(`tg_messages?id=eq.${m.id}`, { method: "PATCH", body: JSON.stringify({ status: "skipped", err: "رسالة الصفقة الأصلية مو موجودة بهذي القناة" }) }).catch(() => {}); continue; }
    try {
      const mid = await tgOne(m.chat, text, parent ? parent.message_id : null);
      await db(`tg_messages?id=eq.${m.id}`, { method: "PATCH", body: JSON.stringify({ status: "sent", message_id: mid, reply_to: parent ? parent.message_id : null, sent_at: new Date().toISOString() }) }); ok++;
    } catch (e) { tgErr = `${m.chat}: ${e.message}`; await db(`tg_messages?id=eq.${m.id}`, { method: "PATCH", body: JSON.stringify({ status: "failed", err: String(e.message).slice(0, 300) }) }).catch(() => {}); }
  }
  return ok;
}
 
/* ===== فلتر الجودة: التوصية ما تنرسل إلا إذا عبرت كل الشروط ===== */
/** هل الكاش صالح للمتابعة؟ آخر شمعة مكتملة لازم تكون ضمن شمعتين من الآن. بعطلة نهاية الأسبوع (السوق مسكّر) ما نحكم بشي أصلاً */
function trackable(cs, tfSec, nowS) {
  if (!cs || !cs.length) return false;
  const lag = Math.floor((nowS - (cs[cs.length - 1].time + tfSec)) / tfSec);
  return lag <= 2;
}
function qualityCheck(g, sym, cs, tf, cfg, active) {
  const why = [], p = g.plan, T = TFS[tf].s, num = (k, d) => { const v = parseFloat(cfg[k]); return isFinite(v) ? v : d; };
  const risk = Math.abs(p.entry - p.sl), side = g.d > 0 ? "buy" : "sell";
  const rr = risk ? Math.abs(p.tps[1].p - p.entry) / risk : 0;
  if (rr < num("qf_min_rr", 1.5)) why.push(`العائد للمخاطرة ${rr.toFixed(2)} أقل من ${num("qf_min_rr", 1.5)}`);
  // فرع التحقيق 2026-12-15: الطلبات المعلّقة (limit) خاسرة بكل الاختبارات. الافتراضي مطفي (بدون أي تغيير سلوك) لحد موافقة المالك
  if (cfg.qf_market_only === "1" && p.type !== "market") why.push("طلب معلّق (limit) متوقف: qf_market_only");
  const last = cs[cs.length - 1];
  if (last && Date.now() / 1000 - last.time > T * num("qf_max_age_bars", 3)) why.push("السعر قديم (السوق مسكّر أو البيانات متأخرة)");
  if (active.some(a => a.sym === sym.s && a.side !== side)) why.push("أكو توصية فعّالة معاكسة على نفس الزوج");
  else if (active.some(a => a.sym === sym.s && a.side === side)) why.push("أكو توصية فعّالة بنفس الاتجاه على نفس الزوج");
  if (active.length >= num("qf_max_active", 4)) why.push(`وصلنا الحد الأعلى للتوصيات الفعّالة (${active.length})`);
  let sp = {}; try { sp = JSON.parse(cfg.qf_spread || "{}"); } catch (_) {}
  if (sp[sym.s] && risk && sp[sym.s] / risk > 0.15) why.push(`السبريد التقديري كبير مقارنة بالوقف (${Math.round(sp[sym.s] / risk * 100)}%)`);
  const rg = cs.slice(-21, -1).map(c => c.high - c.low), avg = rg.reduce((a, b) => a + b, 0) / (rg.length || 1);
  if (last && avg && (last.high - last.low) > 3 * avg) why.push("تذبذب مفاجئ (شمعة أكبر من 3 أضعاف المعدل)");
  return { ok: !why.length, why, rr };
}
 
/* ===== تقييم جودة التوصية من 100 (يطلع للطالب بتفاصيل التوصية) ===== */
function qScore(g, cs, news) {
  const p = g.plan, d = g.d, risk = Math.abs(p.entry - p.sl), rr = risk ? Math.abs(p.tps[1].p - p.entry) / risk : 0;
  const ks = Object.keys(g.A.M), agree = ks.filter(k => g.A.M[k].s * d >= 20).length;
  const i = Math.max(0, cs.findIndex(c => c.time === g.time)), rg = cs.slice(Math.max(0, i - 20), i).map(c => c.high - c.low);
  const avg = rg.reduce((a, b) => a + b, 0) / (rg.length || 1), vr = avg ? (cs[i].high - cs[i].low) / avg : 1;
  const parts = [["قوة الإشارة", Math.round(Math.min(100, g.pct) / 100 * 30), 30], ["العائد للمخاطرة", Math.round(Math.min(1, rr / 3) * 25), 25],
    ["اتفاق المدارس", Math.round(agree / (ks.length || 1) * 20), 20], ["هدوء التذبذب", vr <= 1.5 ? 15 : vr <= 3 ? 8 : 0, 15], ["بعيدة عن الأخبار", news ? 0 : 10, 10]];
  return { score: parts.reduce((s, x) => s + x[1], 0), parts };
}
 
/* ===== وقف وأهداف ثابتة بمسافة سعرية (طلب المالك 2026-12-17) =====
   sl_fixed = {"XAU/USD":6}  → الوقف يبعد 6.00 عن الدخول.  tp_fixed = {"XAU/USD":[6,12,18]} → الأهداف تبعد 6 و12 و18.
   الدخول ونوع الطلب ما يتغيرون. إذا الزوج مو موجود بالإعدادات تبقى مستويات المحرك الأصلية. */
function fixLevels(cfg, sym, p, d) {
  const sl = parseFloat(jcfg(cfg.sl_fixed || "{}", {})[sym.s]), tp = jcfg(cfg.tp_fixed || "{}", {})[sym.s];
  const r = x => +x.toFixed(sym.dec);
  if (isFinite(sl) && sl > 0) p.sl = r(p.entry - d * sl);
  if (Array.isArray(tp) && tp.length === 3 && tp.every(x => isFinite(+x) && +x > 0)) tp.forEach((x, i) => { p.tps[i].p = r(p.entry + d * +x); });
  return p;
}

/* ===== الصف بقاعدة البيانات: ينكتب مرة وحدة بس (ما يتعدّل بعد النشر) ===== */
function mkRow(g, sym, tf, cs, t, cl, sent, newsFor, spread) {
  const p = g.plan, qs = qScore(g, cs, !!newsFor(sym)), risk = Math.abs(p.entry - p.sl);
  return { qscore: qs.score, qparts: qs.parts, id: g.id, sym: sym.s, tf, side: g.d > 0 ? "buy" : "sell", sig_time: new Date(g.time * 1000).toISOString(), pct: g.pct,
    entry: p.entry, lo: p.lo, hi: p.hi, sl: p.sl, tp1: p.tps[0].p, tp2: p.tps[1].p, tp3: p.tps[2].p, order_type: p.type,
    status: cl.status, status_label: cl.label, pips: t.r == null ? null : Math.round(t.r * risk / sym.pip), best: t.best, tg_sent: sent, dec: sym.dec,
    r_net: t.r, r_open: t.rOpen ?? null, mgmt: C.MGMT.id, track_ver: ENGINE_VER, track_tf: tf, published_at: sent === 1 ? new Date().toISOString() : null,
    closed_at: t.exitTime && cl.status !== "pending" && cl.status !== "open" ? new Date(t.exitTime * 1000).toISOString() : null, updated_at: new Date().toISOString() };
}

/* ===== رسائل النتيجة: نفس قاعدة السجل (ثلث عند كل هدف والوقف للدخول بعد الهدف 1، بعد السبريد) ===== */
function updText2(row, sym, cl, t) {
  const loss = cl.status === "loss", open = cl.status === "open";
  const pips = t.r != null ? Math.round(t.r * Math.abs(row.entry - row.sl) / sym.pip) : null;
  return [BRAND, SEP,
    `${RLM}${open ? "🎯" : loss ? "❌" : "✅"} <b>${esc(cl.label)}</b>${open && t.best ? " · الوقف صار على الدخول" : ""}`,
    `${RLM}${row.side === "buy" ? "🟢 شراء" : "🔴 بيع"} <b>${sym.s}</b> · ${row.tf} · من ${hm(Date.parse(row.sig_time) / 1000)}`,
    t.r != null ? `${RLM}💰 النتيجة: <b>${t.r > 0 ? "+" : ""}${t.r.toFixed(2)}R</b> (${pips > 0 ? "+" : ""}${pips} نقطة بعد السبريد)` : "",
    "", FOOT].filter((x, i, a) => x !== "" || a[i - 1] !== "").join("\n");
}
// ملخص اليوم: من السجل نفسه، وكل سوق بروحه (ما نجمع نقاط أسواق مختلفة)
function sumText2(list) {
  const day = new Date().toLocaleDateString("ar", { weekday: "long", day: "numeric", month: "long" });
  const by = {}; for (const r of list) (by[r.sym] = by[r.sym] || []).push(r);
  const L = [BRAND, SEP, `${RLM}📅 <b>ملخص اليوم</b> · ${day}`, SEP];
  for (const s of Object.keys(by)) {
    const a = by[s], sym = SYMS.find(x => x.s === s), cl = a.filter(r => r.r_net != null), m = C.metrics(cl.map(r => Number(r.r_net)));
    const pips = cl.reduce((x, r) => x + (r.pips || 0), 0), op = a.filter(r => r.status === "open" || r.status === "pending").length;
    L.push("", `${RLM}<b>${sym ? sym.n : s}</b> · ${s}`,
      `${RLM}✅ ${m.win || 0}  ❌ ${m.loss || 0}  ⏳ ${op}`,
      cl.length ? `${RLM}💰 الصافي: <b>${m.total > 0 ? "+" : ""}${m.total}R</b> (${pips > 0 ? "+" : ""}${pips} نقطة بعد السبريد)` : `${RLM}💰 لا توجد صفقات مسكّرة اليوم`);
  }
  if (!list.length) L.push("", `${RLM}ما انرسلت توصيات اليوم.`);
  L.push("", `${RLM}ℹ️ <i>النتيجة بقاعدة ثابتة: ثلث عند كل هدف والوقف للدخول بعد الهدف 1. المفتوحة ما تنحسب.</i>`, `${RLM}⚠️ <i>تحليل آلي، وليس نصيحة استثمارية</i>`, FOOT);
  return L.join("\n");
}

/* ===== توليد التوصيات: على الشموع المكتملة بس، ومرة وحدة لكل شمعة ===== */
function newSignals(sym, cs, tf) {
  // cs = شموع مكتملة فقط. نفحص آخر 3 شموع (إذا فاتت دورة)، والإشارة لازم تكون انقلاب عن الشمعة اللي قبلها
  const keep = S.sym; S.sym = sym;
  try {
    const I = indicators(cs), n = cs.length, out = [];
    for (let i = Math.max(221, n - 3); i < n; i++) {
      const a = analyze(cs, I, i, tf), b = analyze(cs, I, i - 1, tf);
      if (!a) continue;
      const d = decide(a, 0), pd = b ? decide(b, 0) : 0;
      if (!d || d === pd) continue;
      out.push({ id: `${sym.s}|${tf}|${cs[i].time}`, sym, tf, time: cs[i].time, d, plan: planFor(a, d), pct: pctOf(a.total), A: a, age: cs[n - 1].time - cs[i].time });
    }
    return out;
  } finally { S.sym = keep; }
}
const planOf = r => ({ side: r.side, order_type: r.order_type || "market", entry: +r.entry, sl: +r.sl, tp1: +r.tp1, tp2: +r.tp2, tp3: +r.tp3, sig_time: Date.parse(r.sig_time) / 1000, tfSec: TFS[r.tf].s });
const spreadOf = (cfg, s) => { try { return +(JSON.parse(cfg.qf_spread || "{}")[s]) || 0; } catch (_) { return 0; } };

/* ===== دورة الفحص ===== */
export async function runOnce(opts = {}) {
  const cfg = await getCfg();
  TZ = cfg.scan_tz || TZ_DEFAULT;
  if (!opts.force && cfg.server_scan !== "1") return { skipped: "server_scan off" };
  S.key = cfg.twelve_key || "";
  if (!S.key) { await setCfg("engine_err", "ما في مفتاح Twelve Data"); return { error: "no twelve_key" }; }
  TG = { token: cfg.tg_token || "", chats: String(cfg.tg_chat || "").split(/[\s,]+/).filter(Boolean) };
  const tf = TFS[cfg.scan_tf] ? cfg.scan_tf : "H1";
  // فريم خاص لكل زوج (اختياري): scan_tf_map = {"XAU/USD":"M5","BTC/USD":"H1"}
  let tfMap = {}; try { tfMap = JSON.parse(cfg.scan_tf_map || "{}") || {}; } catch (_) { tfMap = {}; }
  const tfOf = s => TFS[tfMap[s]] ? tfMap[s] : tf;
  // عدة فريمات لنفس الزوج (اختياري): scan_tf_map = {"XAU/USD":["M15","H1"]}. كل فريم يتحلل بشموعه ويصدر توصياته بشكل مستقل.
  const tfsOf = s => Array.isArray(tfMap[s]) ? tfMap[s].filter(x => TFS[x]) : [tfOf(s)];
  // tf_independent = "1": شروط «توصية فعّالة على نفس الزوج» والتكرار والحد الأعلى تنطبق داخل نفس الفريم فقط (M15 و H1 ما يحجبون بعض). الافتراضي = السلوك الحالي.
  const indep = cfg.tf_independent === "1";
  const slotOn = Math.floor(new Date().getUTCMinutes() / 5) % 3 === 0;
  // فرع التحقيق: scan_cadence = "bar" يجيب الأسعار بس لما تسكر شمعة جديدة للفريم (فرصتين بعد كل إغلاق، لو فشلت الأولى).
  // الذهب والبيتكوين على H1 = ~130 طلب باليوم بدل ~460 (حد Twelve Data المجاني 800). الافتراضي بدون تغيير.
  const mNow = new Date().getUTCMinutes(), hNow = new Date().getUTCHours();
  const onBar = t => t === "M5" || (t === "M15" && mNow % 15 < 10) || (t === "H1" && mNow < 10) || (t === "H4" && hNow % 4 === 0 && mNow < 10) || (t === "D1" && hNow === 0 && mNow < 10);
  const due = t => opts.force || (cfg.scan_cadence === "bar" ? onBar(t) : (t === "M5" || slotOn));
  const RPM = Math.max(8, Math.min(600, parseInt(cfg.td_rpm) || 8));
  GAP = Math.ceil(60000 / RPM) + 150;
  const allSyms = String(cfg.scan_syms || "XAU/USD,EUR/USD,GBP/USD,USD/JPY").split(/[\s,]+/).map(s => SYMS.find(x => x.s === s)).filter(Boolean);
  const anyM5 = allSyms.some(x => tfsOf(x.s).includes("M5"));
  const MAXS = Math.max(1, Math.min(11, parseInt(cfg.scan_max) || (RPM > 8 ? 11 : anyM5 ? 2 : 4)));
  if (!allSyms.slice(0, MAXS).some(x => tfsOf(x.s).some(due))) return { skipped: "slot" };
  if (cfg.td_block_until && Date.now() < Date.parse(cfg.td_block_until)) return { skipped: "credits", until: cfg.td_block_until };
  const syms = allSyms.slice(0, MAXS);
  if (cfg.engine_lock && Date.now() - Date.parse(cfg.engine_lock) < 4 * 6e4) return { skipped: "locked" };
  await setCfg("engine_lock", new Date().toISOString());
  try {
  const t0 = Date.now(), nowS = Math.floor(Date.now() / 1000), maxAge = parseFloat(cfg.qf_max_age_bars) || 3;
  // (2)(7) كل التوصيات الفعّالة (أي عمر) + آخر 3 أيام حتى نعرف المعرّفات الموجودة
  const since = new Date(Date.now() - 3 * 864e5).toISOString();
  const cols = "id,sym,tf,side,sig_time,entry,sl,tp1,tp2,tp3,order_type,status,status_label,best,tg_sent,created_at,published_at,closed_at,r_net,be_alert_at";
  const known = {};
  (await db(`signals?select=${cols}&or=(status.in.(pending,open),created_at.gte.${since})`)).forEach(r => known[r.id] = r);
  const active = Object.values(known).filter(r => r.tg_sent === 1 && (r.status === "open" || r.status === "pending")).map(r => ({ id: r.id, sym: r.sym, tf: r.tf, side: r.side, status: r.status, entry: +r.entry, sl: +r.sl }));
  const rejects = [];
  let news = [];
  if (cfg.news_pause !== "0") { try { news = await db(`econ_events?select=country,title,at&impact=eq.High&at=gte.${new Date(Date.now() - 15 * 6e4).toISOString()}&at=lte.${new Date(Date.now() + 30 * 6e4).toISOString()}`) || []; } catch (_) { news = []; } }
  const newsFor = sym => news.find(n => sym.s.split("/").includes(n.country));
  tgErr = ""; SC.day = {};
  const out = { ver: ENGINE_VER, tf, syms: [], sent: 0, updates: 0, tracked: 0, errors: [] };
  const cache = [], series = {}, credit = m => /API credits|run out of/i.test(m), daily = m => /for the day|per day|daily/i.test(m);
  let blocked = false, minuteFull = false;
  for (const [sym, tf] of syms.flatMap(sy => tfsOf(sy.s).map(f => [sy, f]))) {
    if (blocked || minuteFull) break;
    const T = TFS[tf].s;
    if (!due(tf)) continue;
    const act = indep ? active.filter(a => a.tf === tf) : active;
    try {
      const raw = await fetchTD(sym, tf);
      cache.push({ sym: sym.s, tf, data: pack(raw), updated_at: new Date().toISOString() });
      const cs = C.closedOnly(raw, T, nowS);                       // (3) الشموع المكتملة فقط
      series[sym.s + "|" + tf] = cs;
      const fr = C.freshness(cs, T, nowS, maxAge);                 // (5) بيانات قديمة = ما نولّد شي
      out.syms.push({ s: sym.s, tf, px: raw.at(-1)?.close, bars: cs.length, lagBars: fr.lagBars, fresh: fr.ok });
      if (!fr.ok) { out.errors.push(`${sym.s}: الأسعار قديمة (${fr.lagBars} شمعة)`); continue; }
      const spread = spreadOf(cfg, sym.s);
      for (const g of newSignals(sym, cs, tf)) {
        if (known[g.id]) continue;                                // (1) الموجودة ما ننكتب عليها أبداً
        // نفس سلوك المحرك القديم (until): ما نولّد إشارة جديدة على نفس الزوج والفريم ما دام أكو إشارة قبلها لسه فعّالة (منشورة أو لا)
        // (تشمل اللي انسكرت بعد شمعة الإشارة: إذا الإشارة لشمعة قديمة شوية، نتأكد إن السابقة ما كانت فعّالة وقتها)
        // إصلاح 2026-12-17: صفقة قديمة عالقة (ما تنشرت ومحد يتابعها لأن شموعها طلعت برا الكاش) كانت تمنع كل إشارة جديدة على الزوج للأبد.
        // المحرك القديم كان يشوف بس آخر 3 أيام، فنرجع لنفس الحد: اللي أقدم من 3 أيام وما انرسلت ما تمنع.
        if (Object.values(known).some(r => r.sym === sym.s && r.tf === tf && Date.parse(r.sig_time) / 1000 < g.time &&
            (r.tg_sent === 1 || Date.parse(r.created_at) >= Date.parse(since)) &&
            ((r.status === "pending" || r.status === "open") || (r.closed_at && Date.parse(r.closed_at) / 1000 + T > g.time)))) continue;
        const side = g.d > 0 ? "buy" : "sell", p = g.plan;
        fixLevels(cfg, sym, p, g.d);   // طلب المالك 2026-12-17: وقف وأهداف ثابتة بالدولار (من الإعدادات sl_fixed / tp_fixed)
        const plan = { side, order_type: p.type, entry: p.entry, sl: p.sl, tp1: p.tps[0].p, tp2: p.tps[1].p, tp3: p.tps[2].p, sig_time: g.time, tfSec: T };
        const t = C.track(plan, cs, { spread }), cl = C.classify(t);
        const nw = newsFor(sym), fresh = g.age <= 2 * T && (cl.status === "pending" || cl.status === "open");
        const q = cfg.qf_on === "0" ? { ok: true, why: [] } : qualityCheck(g, sym, cs, tf, cfg, act);
        const dup = C.findDuplicate({ sym: sym.s, side, entry: p.entry, sl: p.sl }, act);   // (4)
        let sent = 0;
        if (nw && fresh) { out.paused = (out.paused || 0) + 1; rejects.push({ signal_id: g.id, sym: sym.s, side, tf, reasons: ["خبر قوي قريب: " + nw.title] }); }
        else if (fresh && (dup || !q.ok)) rejects.push({ signal_id: g.id, sym: sym.s, side, tf, reasons: dup ? ["تكرار لتوصية فعّالة " + dup.id, ...q.why] : q.why });
        else if (fresh && tfOff(cfg, tf)) rejects.push({ signal_id: g.id, sym: sym.s, side, tf, reasons: [`فريم ${tf} موقوف للنشر من لوحة التحكم`] });
        else if (fresh) {
          const txt = TGM.msgSignal({ sym: sym.s, side, entry: p.entry, tp1: p.tps[0].p, tp2: p.tps[1].p, tp3: p.tps[2].p, sl: p.sl, tf, dec: sym.dec });
          try { if (!TG.token || !TG.chats.length) throw new Error("ما في توكن بوت أو قناة بالإعدادات"); if (!(await tgDeliver(g.id, "signal", txt, nowS))) throw new Error("ما انرسلت لأي قناة"); sent = 1; out.sent++; }
          catch (e) { tgErr = e.message; continue; }   // فشل الإرسال: الحجز الفاشل ينعاد لحد 3 مرات بالدورات الجاية
        }
        const row = mkRow(g, sym, tf, cs, t, cl, sent, newsFor, spread);
        try { await db("signals?on_conflict=id", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates" }, body: JSON.stringify([row]) }); }
        catch (e) { out.errors.push("save: " + e.message); }
        known[g.id] = row;
        if (sent === 1) { const a = { id: g.id, sym: sym.s, tf, side, status: cl.status, entry: p.entry, sl: p.sl }; active.push(a); if (act !== active) act.push(a); }
      }
    } catch (e) { if (credit(e.message)) { if (daily(e.message)) blocked = true; else { minuteFull = true; break; } } out.errors.push(`${sym.s}: ${e.message}`); }
  }
  // (2)(6)(7) متابعة مستمرة لكل توصية فعّالة لحد ما تسكر، بدون حد يومي. المستويات ما تتغير، بس الحالة والنتيجة
  const open = Object.values(known).filter(r => r.status === "pending" || r.status === "open");
  const need = new Set(open.map(r => r.sym + "|" + r.tf).filter(k => !series[k]));
  for (const k of [...need]) { const [s, f] = k.split("|"); need.add(s + "|H1"); }
  for (const k of need) { if (series[k]) continue; const [s, f] = k.split("|");
    try { const m = await db(`market_cache?select=data&sym=eq.${encodeURIComponent(s)}&tf=eq.${f}`); if (m && m[0] && Array.isArray(m[0].data)) series[k] = C.closedOnly(m[0].data.map(x => ({ time: +x[0], open: +x[1], high: +x[2], low: +x[3], close: +x[4] })), TFS[f].s, nowS); } catch (_) {} }
  const staleKeys = new Set();
  for (const r of open) {
    const sym = SYMS.find(x => x.s === r.sym); if (!sym || !TFS[r.tf]) continue;
    const sigT = Date.parse(r.sig_time) / 1000, covers = k => series[k] && series[k].length && series[k][0].time <= sigT;
    let k = covers(r.sym + "|" + r.tf) ? r.sym + "|" + r.tf : covers(r.sym + "|H1") ? r.sym + "|H1" : null;
    if (!k) continue;
    // فرع التحقيق: ما نعتمد على كاش قديم. إذا آخر شمعة أقدم من شمعتين (والسوق مفتوح) نأجل المتابعة ونسجّل السبب بدل ما نحكم على أسعار ناقصة
    if (!trackable(series[k], TFS[k.split("|")[1]].s, nowS)) { staleKeys.add(k); continue; }
    const pub = Date.parse(r.published_at || r.created_at) / 1000, run = kk => { const bf = kk.split("|")[1];
      return C.track(planOf(r), series[kk], { spread: spreadOf(cfg, r.sym), publishTime: pub, barSec: TFS[bf].s, fallback: bf !== r.tf }); };   // السجل الرسمي ما يفترض تنفيذ تنبيه التأمين
    let t = run(k);
    // شموع الفريم الأصلي خلصت قبل ما تسكر: نكمل على H1 إذا يغطي البداية ويمتد أبعد (نفس قاعدة signal_track)
    const h = r.sym + "|H1";
    if ((t.state === "open" || t.state === "pending") && k !== h && covers(h) && series[h].at(-1).time > series[k].at(-1).time) { k = h; t = run(k); }
    const bf = k.split("|")[1], cl = C.classify(t);
    // للعرض فقط: النتيجة لو المشترك نفّذ التأمين المبكر لحظة التنبيه (منفصلة عن السجل الرسمي وعن تأكيد التنفيذ الفعلي)
    const rSec = r.be_alert_at ? C.track(planOf(r), series[k], { spread: spreadOf(cfg, r.sym), publishTime: pub, barSec: TFS[bf].s, fallback: bf !== r.tf, beAt: Date.parse(r.be_alert_at) / 1000 }).r : null;
    const label = cl.label + (bf !== r.tf ? ` (تحقق على ${bf})` : "");
    if (cl.status === r.status && label === r.status_label && t.best === (r.best || 0)) continue;
    const risk = Math.abs(r.entry - r.sl);
    const patch = { status: cl.status, status_label: label, best: t.best, r_net: t.r, r_open: t.rOpen ?? null, ...(r.be_alert_at ? { r_secured: rSec } : {}),
      pips: t.r == null ? null : Math.round(t.r * risk / sym.pip), mgmt: C.MGMT.id, track_ver: ENGINE_VER, track_tf: bf,
      closed_at: t.exitTime && cl.status !== "open" && cl.status !== "pending" ? new Date(t.exitTime * 1000).toISOString() : null, updated_at: new Date().toISOString() };
    try { await db("signals?id=eq." + encodeURIComponent(r.id), { method: "PATCH", body: JSON.stringify(patch) }); out.tracked++; } catch (e) { out.errors.push("track: " + e.message); continue; }
    // رسالة للقناة (للمنشورة بس) مرتين كحد أقصى لكل توصية: أول هدف يتحقق (الوقف للدخول)، والإغلاق النهائي.
    // ما نرسل للهدف الثاني الوسطي ولا للانتهاء بدون تفعيل ولا للتفعيل. إذا صار الهدف والإغلاق بنفس الدورة: رسالة وحدة.
    const done = s => s === "win" || s === "loss" || s === "breakeven";
    const closedNow = done(cl.status) && !done(r.status), firstTp = !closedNow && t.best >= 1 && !((r.best || 0) >= 1);
    // رسائل التحديث صارت من watchOnce (دقة دقيقة، Reply، بدون تكرار). هنا بس نحدّث السجل.
  }
  // السوق مسكّر (عطلة نهاية الأسبوع) = الكاش طبيعي يكون قديم، فما نعتبره خطأ
  const wd = new Date().getUTCDay(), weekend = wd === 6 || (wd === 0 && new Date().getUTCHours() < 22) || (wd === 5 && new Date().getUTCHours() >= 22);
  // تنبيه معلوماتي (مو خطأ): صفقات قديمة على أزواج/فريمات ما عاد تنفحص. ما يوقف ملخص اليوم ولا يعلّم الدورة كفاشلة.
  out.warn = staleKeys.size && !weekend ? ["متابعة مؤجلة (أسعار قديمة بالكاش): " + [...staleKeys].join(", ")] : [];
  try { const w = await watchOnce({ fromRun: true, cfg }); out.updates += w.sent || 0; } catch (e) { out.errors.push("watch: " + e.message); }
  // فريمات إضافية للمنصة (التحليل متعدد الفريمات): فريم وحدة بكل دورة حتى نوفر الرصيد
  const now = new Date(), mi = now.getUTCMinutes(), hr = now.getUTCHours();
  const extra = mi < 5 ? "H1" : mi >= 15 && mi < 20 && hr % 2 === 0 ? "H4" : mi >= 30 && mi < 35 && hr % 6 === 0 ? "D1" : "";
  if (extra && !blocked && !minuteFull && !opts.force) {
    for (const sym of syms) {
      if (tfsOf(sym.s).includes(extra)) continue;
      try { const cs = await fetchTD(sym, extra); cache.push({ sym: sym.s, tf: extra, data: pack(cs), updated_at: new Date().toISOString() }); }
      catch (e) { if (credit(e.message)) { if (daily(e.message)) blocked = true; break; } }
    }
  }
  if (cache.length) { try { await db("market_cache?on_conflict=sym,tf", { method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: JSON.stringify(cache) }); } catch (e) { out.errors.push("cache: " + e.message); } }
  if (blocked) {
    const until = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 3)).toISOString();
    await setCfg("td_block_until", until);
    out.errors = [`خلص رصيد Twelve Data لليوم (800 طلب). السيرفر يرجع يشتغل لحاله بعد ${new Date(until).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: TZ })} بتوقيت بغداد`];
  }
  // ملخص اليوم مرة وحدة بعد الساعة المحددة: من السجل نفسه
  const n = localNow(), sumHour = cfg.sum_hour === "" || cfg.sum_hour == null ? 23 : +cfg.sum_hour;
  if (sumHour >= 0 && n.hour >= sumHour && cfg.sum_day !== n.key && !out.errors.length) {
    try {
      const today = await db(`signals?select=sym,status,r_net,pips&tg_sent=eq.1&sig_time=gte.${new Date(dayStart() * 1000).toISOString()}`) || [];
      await tgSend(sumText2(today)); await setCfg("sum_day", n.key); out.summary = true;
    } catch (e) { tgErr = e.message; }
  }
  out.rejected = rejects.length;
  if (rejects.length) { try { await db("signal_rejections", { method: "POST", body: JSON.stringify(rejects) }); } catch (_) {} }
  try { await db("engine_runs", { method: "POST", body: JSON.stringify([{ ok: !out.errors.length, tf, syms: out.syms.length, sent: out.sent, updates: out.updates, rejected: rejects.length, ms: Date.now() - t0, note: [...out.errors, ...(out.warn || [])].join(" · ").slice(0, 300) }]) }); } catch (_) {}
  await setCfg("engine_last", new Date().toISOString());
  await setCfg("engine_err", [tgErr && "تيليجرام: " + tgErr, ...out.errors].filter(Boolean).join(" · "));
  await setCfg("engine_note", (out.warn || []).join(" · ")).catch(() => {});
  return out;
  } finally { await setCfg("engine_lock", "").catch(() => {}); }
}
 

/* ===== مراقب الصفقات المنشورة (رسائل التأمين والأهداف والإغلاق) =====
   دقة دقيقة: شموع M1 من Twelve Data بضمنها الشمعة الحالية (اللمسات صارت فعلاً، ما ننتظر إغلاق M15/H1).
   طلب وحد لكل رمز عنده صفقة منشورة مفتوحة، وبس لما أكو صفقة. سقف يومي للطلبات (tg_watch_budget) حتى ما ياكل رصيد المحرك. */
const jcfg = (v, d) => { try { const x = JSON.parse(v); return x ?? d; } catch (_) { return d; } };
function tfOff(cfg, tf) { const m = jcfg(cfg.tg_tf_on || "{}", {}); return m[tf] === 0 || m[tf] === "0" || m[tf] === false; }
function atr14(cs) { if (cs.length < 16) return 0; let a = 0; for (let i = cs.length - 14; i < cs.length; i++) a += Math.max(cs[i].high - cs[i].low, Math.abs(cs[i].high - cs[i - 1].close), Math.abs(cs[i].low - cs[i - 1].close)); return a / 14; }
export async function watchOnce(opts = {}) {
  const cfg = opts.cfg || await getCfg(), out = { checked: 0, sent: 0, skipped: 0, requests: 0, errors: [] };
  if (!opts.fromRun && cfg.tg_watch !== "1") return { skipped: "tg_watch off" };
  TG = { token: cfg.tg_token || "", chats: String(cfg.tg_chat || "").split(/[\s,]+/).filter(Boolean) };
  if (!TG.token || !TG.chats.length) return { skipped: "no telegram" };
  S.key = S.key || cfg.twelve_key || "";
  const nowS = Math.floor(Date.now() / 1000), since = new Date((nowS - 1800) * 1000).toISOString();
  const wd = new Date(nowS * 1000).getUTCDay(), hr = new Date(nowS * 1000).getUTCHours();
  if (!opts.ignoreClosed && (wd === 6 || (wd === 0 && hr < 22) || (wd === 5 && hr >= 21))) return { skipped: "market closed" };   // الذهب مسكّر: ما نصرف طلبات
  const rows = await db(`signals?select=id,sym,tf,side,sig_time,entry,sl,tp1,tp2,tp3,order_type,status,published_at,created_at,be_alert_at,closed_at&tg_sent=eq.1&or=(status.in.(pending,open),closed_at.gte.${since})`) || [];
  if (!rows.length) return out;
  const ids = rows.map(r => `"${r.id}"`).join(",");
  const done = await db(`tg_messages?select=signal_id,kind,status,attempts&signal_id=in.(${encodeURIComponent(ids)})`) || [];
  // النوع «انتهى» إلا إذا أكو قناة فشلت وبعدها عندها محاولات (حتى نعيد للقناة الفاشلة بس، والقنوات اللي وصلتها ما تتكرر — الحجز الفريد يمنعها)
  const handled = {}, retry = {};
  for (const m of done) if (m.status === "failed" && m.attempts < 3) (retry[m.signal_id] = retry[m.signal_id] || new Set()).add(m.kind);
  for (const m of done) if (!(retry[m.signal_id] && retry[m.signal_id].has(m.kind))) (handled[m.signal_id] = handled[m.signal_id] || new Set()).add(m.kind);
  const day = new Date().toISOString().slice(0, 10), used = jcfg(cfg.tg_watch_used || "{}", {}), budget = Number.isFinite(parseInt(cfg.tg_watch_budget)) ? parseInt(cfg.tg_watch_budget) : 300;
  let n = used.d === day ? used.n || 0 : 0;
  const bySym = {}; for (const r of rows) (bySym[r.sym] = bySym[r.sym] || []).push(r);
  const maxLagSec = 60 * (parseFloat(cfg.tg_max_lag_min) || 15), beOn = cfg.tg_be_on === "1", dists = jcfg(cfg.tg_be_dist || "{}", {}), tpMsgs = cfg.tg_tp_msgs !== "0";
  for (const [s, all] of Object.entries(bySym)) {
    const sym = SYMS.find(x => x.s === s); if (!sym) continue;
    // شموع M1 من Twelve Data تغطي آخر 5000 دقيقة (~3.4 أيام). صفقة أقدم ما تنفع وياها المتابعة بالدقيقة (يتابعها المحرك على فريمها)،
    // فما نصرف طلب عليها أصلاً — قبل كان كل دورة يطلب ويفشل.
    const list = opts.feed ? all : all.filter(r => nowS - Date.parse(r.published_at || r.created_at) / 1000 < 4900 * 60);
    if (!list.length) continue;
    const from = Math.min(...list.map(r => Date.parse(r.published_at || r.created_at) / 1000));
    let m1;
    if (opts.feed && opts.feed[s]) m1 = opts.feed[s];                 // من MT5 (بدون أي رصيد Twelve Data)
    else {
      if (opts.feed) continue;                                        // نداء المصدر يخص رموزه فقط
      if (n >= budget) { out.errors.push(`سقف طلبات المراقبة اليومي (${budget}) — المتابعة ترجع لدورة المحرك`); break; }
      try { m1 = await fetchTD(sym, "M1", Math.ceil((nowS - from) / 60) + 10); n++; out.requests++; } catch (e) { out.errors.push(`${s}: ${e.message}`); continue; }
    }
    let tfBars = {}; for (const tf of new Set(list.map(r => r.tf))) { try { const m = await db(`market_cache?select=data&sym=eq.${encodeURIComponent(s)}&tf=eq.${tf}`); tfBars[tf] = (m && m[0] && m[0].data || []).map(x => ({ time: +x[0], open: +x[1], high: +x[2], low: +x[3], close: +x[4] })); } catch (_) { tfBars[tf] = []; } }
    for (const r of list) {
      out.checked++;
      const pub = Date.parse(r.published_at || r.created_at) / 1000, sigT = Date.parse(r.sig_time) / 1000, tfSec = TFS[r.tf]?.s || 3600;
      if (!m1.length || m1[0].time > pub) { out.errors.push(`${r.id}: شموع M1 ما تغطي من لحظة النشر`); continue; }
      const tb = tfBars[r.tf].filter(b => b.time + tfSec <= sigT + tfSec);
      const sig = { sym: s, side: r.side, entry: +r.entry, sl: +r.sl, tp1: +r.tp1, tp2: +r.tp2, tp3: +r.tp3, order_type: r.order_type, sig_time: sigT, tfSec, published_at: pub, be_alert_at: r.be_alert_at ? Date.parse(r.be_alert_at) / 1000 : null };
      const plan = TGM.planUpdates(sig, m1, { spread: spreadOf(cfg, s), nowS, beDist: beOn ? dists[r.tf] : 0, atr: atr14(tb), tpMsgs, maxLagSec, sent: handled[r.id] || new Set() });
      for (const k of plan.skipped) {
        if ((handled[r.id] || new Set()).has(k.kind)) continue;
        await db("tg_messages?on_conflict=signal_id,kind,chat", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates" }, body: JSON.stringify([{ signal_id: r.id, kind: k.kind, chat: "*", status: "skipped", err: k.why, event_at: new Date(k.at * 1000).toISOString() }]) }).catch(() => {});
        await db("signal_events", { method: "POST", body: JSON.stringify([{ signal_id: r.id, kind: "tg_skip_" + k.kind, changes: { at: k.at }, reason: k.why }]) }).catch(() => {});
        out.skipped++;
      }
      for (const a of plan.actions) {
        if (a.kind === "be_alert") {
          // تسجيل لحظة إرسال التنبيه فقط (مرة وحدة، شرط be_alert_at is null). ما يغيّر السجل الرسمي، وما يعني إن المشترك نفّذ.
          const upd = await db(`signals?id=eq.${encodeURIComponent(r.id)}&be_alert_at=is.null&select=id`, { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ be_alert_at: new Date(plan.beAt * 1000).toISOString() }) }).catch(() => []);
          if (!upd || !upd.length) continue;
        }
        const legacy = TGM.legacyHeader({ sym: s, side: r.side, tf: r.tf, entry: +r.entry, dec: sym.dec });
        try { const k = await tgDeliver(r.id, a.kind, a.text, a.at, legacy); out.sent += k; } catch (e) { out.errors.push(e.message); continue; }
        await db("signal_events", { method: "POST", body: JSON.stringify([{ signal_id: r.id, kind: "tg_" + a.kind, changes: { at: a.at, sent_at: nowS, ...(a.kind === "tp1" ? { with_secure: !!a.secured } : {}), src: opts.feed ? "mt5" : "twelve" }, reason: a.reason || null }]) }).catch(() => {});
      }
    }
  }
  if (out.requests) await setCfg("tg_watch_used", JSON.stringify({ d: day, n }));
  return out;
}

/* ===== مصدر أسعار MT5 (اختياري، مجاني) =====
   سكربت محلي على جهاز المالك يقرأ شموع M1 من MetaTrader 5 (قراءة فقط، ما ينفّذ أي صفقة) ويرسلها هنا كل بضع ثواني لما أكو صفقة منشورة مفتوحة.
   مفتاح منفصل (tg_feed_key) عن سر المحرك. فحوص: ترتيب زمني، حداثة (آخر شمعة خلال 120 ثانية)، والسعر قريب من كاش Twelve Data (انحراف < 0.5%).
   أسعار MT5 = Bid؛ نحوّلها لوسطية (Bid + ½ سبريد الشمعة) حتى نفس منطق Bid/Ask بالمخطِّط. إذا المصدر توقف، المراقب العادي (Twelve Data) يكمل. */
export async function feedOnce(body, key) {
  const cfg = await getCfg();
  if (!cfg.tg_feed_key || key !== cfg.tg_feed_key) throw new Error("forbidden");
  if (cfg.tg_feed_on !== "1") return { skipped: "tg_feed_on off" };
  const sym = SYMS.find(x => x.s === body.sym); if (!sym) throw new Error("رمز غير معروف");
  const nowS = Math.floor(Date.now() / 1000), raw = Array.isArray(body.bars) ? body.bars : [];
  const bars = raw.map(b => ({ time: +b[0], open: +b[1] + (+b[5] || 0) / 2, high: +b[2] + (+b[5] || 0) / 2, low: +b[3] + (+b[5] || 0) / 2, close: +b[4] + (+b[5] || 0) / 2 }));
  if (!bars.length || bars.some((b, i) => !(b.time % 60 === 0 && b.low <= b.open && b.low <= b.close && b.high >= b.open && b.high >= b.close && (i === 0 || b.time > bars[i - 1].time)))) throw new Error("شموع غير صالحة");
  if (nowS - bars.at(-1).time > 120) return { skipped: "stale feed", lag: nowS - bars.at(-1).time };
  try { const m = await db(`market_cache?select=data&sym=eq.${encodeURIComponent(sym.s)}&tf=eq.M15`); const ref = +m[0].data.at(-1)[4];
    if (ref && Math.abs(bars.at(-1).close - ref) / ref > 0.005) return { skipped: "price deviates from Twelve Data cache", mt5: bars.at(-1).close, td: ref }; } catch (_) {}
  const w = await watchOnce({ cfg: { ...cfg, tg_watch: "1" }, feed: { [sym.s]: bars }, ignoreClosed: true });   // الحداثة مفحوصة فوق
  const open = await db(`signals?select=id,published_at,created_at&sym=eq.${encodeURIComponent(sym.s)}&tg_sent=eq.1&status=in.(pending,open)`).catch(() => []) || [];
  return { ...w, open: open.map(r => ({ id: r.id, from: Math.floor(Date.parse(r.published_at || r.created_at) / 1000) })) };
}
/** رسائل اختبار لقناة تجريبية خاصة فقط (tg_test_chat). يرفض إذا القناة التجريبية فارغة أو هي نفسها قناة رسمية. */
export async function tgTest() {
  const cfg = await getCfg(), test = String(cfg.tg_test_chat || "").trim();
  if (!test) throw new Error("ما في قناة تجريبية (tg_test_chat)");
  if (String(cfg.tg_chat || "").split(/[\s,]+/).includes(test)) throw new Error("القناة التجريبية هي نفسها قناة رسمية — مرفوض");
  TG = { token: cfg.tg_token || "", chats: [test] };
  let px = 3300; try { const m = await db("market_cache?select=data&sym=eq.XAU%2FUSD&tf=eq.H1"); px = +m[0].data.at(-1)[4]; } catch (_) {}
  const e = Math.round(px * 100) / 100, sample = { sym: "XAU/USD", side: "buy", entry: e, tp1: e + 5, tp2: e + 10, tp3: e + 15, sl: e - 5, tf: "M15", dec: 2 };
  const S2 = (side, tf) => { const d = side === "buy" ? 1 : -1; return { ...sample, side, tf, tp1: e + d * 5, tp2: e + d * 10, tp3: e + d * 15, sl: e - d * 5 }; };
  const flows = [["buy", "M15", ["tp1_secure", "tp2", "tp3"]], ["sell", "H1", ["tp1_secure", "be_hit"]], ["buy", "M15", ["sl"]], ["sell", "M15", ["be_alert", "tp1", "tp2", "tp3"]], ["buy", "H1", ["cancel"]]];
  const ids = [];
  for (const [side, tf, ks] of flows) { const id = await tgOne(test, TGM.msgSignal(S2(side, tf))); ids.push(id); for (const k of ks) ids.push(await tgOne(test, TGM.MSG[k](), id)); }
  return { ok: true, chat: test, messages: ids.length };
}

export { trackable, simulate, SYMS, TFS, sigText, updText, updText2, sumText2, scanSym, newSignals, qualityCheck };
 
if (typeof Deno !== "undefined" && Deno.serve && !Deno.env.get("ENGINE_TEST")) {
  Deno.serve(async req => {
    try {
      const fk = req.headers.get("x-feed-key");
      if (fk) { const b = await req.json().catch(() => ({})); const r = await feedOnce(b, fk); return new Response(JSON.stringify(r), { headers: { "Content-Type": "application/json" } }); }
      const cfg = await getCfg(), secret = req.headers.get("x-engine-secret") || "";
      if (!cfg.engine_secret || secret !== cfg.engine_secret) return new Response(JSON.stringify({ error: "forbidden" }), { status: 403 });
      const body = await req.json().catch(() => ({}));
      const r = body.tgtest ? await tgTest() : body.watch ? await watchOnce() : await runOnce({ force: !!body.force });
      return new Response(JSON.stringify(r), { headers: { "Content-Type": "application/json" } });
    } catch (e) {
      try { await setCfg("engine_err", String(e.message || e)); } catch (_) { }
      return new Response(JSON.stringify({ error: String(e.message || e) }), { status: 500 });
    }
  });
}
