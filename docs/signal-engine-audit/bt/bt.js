global.window={LANG:"ar"};
const E=require('./engine.js'),fs=require('fs');
const M=JSON.parse(fs.readFileSync('/home/claude/sig/mc.json','utf8'));
const SPREAD={"BTC/USD":25,"XAU/USD":0.27};
function sim(cs,i,p,mode){ // returns R gross or null if unresolved/expired
  const d=p.d,n=cs.length;let fill=null,entry=p.entry;
  if(p.type==="market"){if(i+1>=n)return null;fill=i+1;entry=cs[i+1].open}
  const risk=Math.abs(entry-p.sl);if(!(risk>0))return null;
  const tp=p.tps.map(t=>t.p),R=x=>(x-entry)*d/risk;
  let sl=p.sl,best=0,closed=0,acc=0;const w=mode==='B'?[1/3,1/3,1/3]:null;
  for(let j=(fill??i+1);j<n;j++){const b=cs[j];
    if(fill==null){if(j-i>12)return {exp:true};if(!(d>0?b.low<=p.entry:b.high>=p.entry))continue;fill=j}
    // stop first (pessimistic)
    if(d>0?b.low<=sl:b.high>=sl){const rem=mode==='B'?1-closed:1;acc+=rem*R(sl);return {R:acc,risk,entry}}
    if(mode==='A'){if(d>0?b.high>=tp[0]:b.low<=tp[0])return {R:R(tp[0]),risk,entry};continue}
    if(mode==='C'){if(d>0?b.high>=tp[2]:b.low<=tp[2])return {R:R(tp[2]),risk,entry};continue}
    if(mode==='B'){while(best<3&&(d>0?b.high>=tp[best]:b.low<=tp[best])){acc+=w[best]*R(tp[best]);closed+=w[best];best++;if(best===1)sl=entry}
      if(best===3)return {R:acc,risk,entry};continue}
    if(mode==='REC'){while(best<3&&(d>0?b.high>=tp[best]:b.low<=tp[best]))best++;if(best===3)return {R:R(tp[2]),risk,entry}}
  }
  if(mode==='REC'&&best)return {R:R(tp[best-1]),risk,entry,open:true}; // how the platform records 'TPx ✓ open'
  return null;
}
function run(key,cs,tf,sym){
  E.setSym(sym);const I=E.indicators(cs),n=cs.length,out=[];let prev=0,until=-1;
  for(let i=220;i<n-1;i++){const a=E.analyze(cs,I,i,tf);if(!a){prev=0;continue}
    const d=E.decide(a,0);
    if(d&&d!==prev&&i>until){const p=E.planFor(a,d),tr=E.trackPlan(cs,i,p);
      until=tr.endT!=null?cs.findIndex(c=>c.time===tr.endT):tr.st==="expired"?i+13:n;
      const e200=I.e200[i],slope=I.e200[i]-I.e200[i-10];
      const rec={key,sym,tf,i,t:cs[i].time,d,type:p.type,total:a.total,withTrend:(d>0?cs[i].close>e200&&slope>0:cs[i].close<e200&&slope<0),
        tp1R:p.tps[0].r,risk0:Math.abs(p.entry-p.sl)};
      for(const m of ['REC','A','B','C']){const r=sim(cs,i,p,m);rec[m]=r&&r.R!=null?r.R:null;if(r&&r.exp)rec.expired=true;if(m==='A'&&r&&r.risk)rec.risk=r.risk;if(m==='REC'&&r&&r.open)rec.recOpen=true}
      rec.costR=rec.risk?SPREAD[sym]/rec.risk:null;
      out.push(rec)}
    prev=d}
  return out;
}
const all=[];
for(const m of M){const cs=m.data.map(x=>({time:x[0],open:+x[1],high:+x[2],low:+x[3],close:+x[4]})).sort((a,b)=>a.time-b.time);
  if(cs.length<400)continue;const r=run(m.sym+' '+m.tf,cs,m.tf,m.sym);
  r.forEach(x=>{x.from=cs[0].time;x.to=cs[cs.length-1].time;x.split=x.t<cs[Math.floor(cs.length*0.6)].time?'dev':'test'});all.push(...r);
  console.error(m.sym,m.tf,cs.length,'bars',new Date(cs[0].time*1e3).toISOString().slice(0,10),'→',new Date(cs.at(-1).time*1e3).toISOString().slice(0,10),'signals',r.length)}
fs.writeFileSync('bt_signals.json',JSON.stringify(all));
