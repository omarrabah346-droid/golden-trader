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
const TFS={M5:{td:"5min",bn:"5m",s:300,w:.3},M15:{td:"15min",bn:"15m",s:900,w:.5},M30:{td:"30min",bn:"30m",s:1800,w:.75},H1:{td:"1h",bn:"1h",s:3600,w:1},H4:{td:"4h",bn:"4h",s:14400,w:1.5},D1:{td:"1day",bn:"1d",s:86400,w:2}};
const W={tech:.30,cls:.20,smc:.15,wav:.15,tim:.10,num:.10};
const TH=30, ZZ=2.2;
const clamp=(x,a=-100,b=100)=>Math.max(a,Math.min(b,x));
let S={sym:SYMS[0],tf:"H1",key:"",candles:[],src:"",A:null,plan:null,alt:null,mtf:{},bt:[],timer:null,tok:0};
const F=(v,d=S.sym.dec)=>v==null||!isFinite(v)?"—":v.toLocaleString("en-US",{minimumFractionDigits:d,maximumFractionDigits:d});
const PIPS=(d)=>Math.round(Math.abs(d)/S.sym.pip);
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
    const fmt=t=>new Date(t*1000).toLocaleString(window.LANG||"ar",{weekday:"short",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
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