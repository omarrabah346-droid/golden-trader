// يختبر دوال سجل التوصيات كما هي في app.js الفعلي (مقتطعة من الملف، لا نسخة).
const fs=require("fs"),path=require("path"),assert=require("node:assert/strict");
const src=fs.readFileSync(path.join(__dirname,"../../app.js"),"utf8").replace(/\r\n/g,"\n");
const cut=(a,b)=>{const i=src.indexOf(a);assert.ok(i>=0,"missing "+a);const j=src.indexOf(b,i);assert.ok(j>i,"missing end "+b);return src.slice(i,j+b.length)};
const rec=cut("function vxRecordRow(r){","try{V2.perf(list)}catch(e){console.warn(e)}\n}");
const perf=cut("  perf(list){const el=$(\"v2Perf\")","V2.perf(list)}},");
const spr=cut("const SPR={","};");
const harness=`const nodes={},$=id=>nodes[id]??={querySelectorAll:()=>[]},RC={d:0,rows:[]},esc=String,fx=String;${spr}
const V2={pk:'d',${perf}};${rec};return {nodes,RC,renderRecord,vxRecordRow,rcStats};`;
const mk=()=>new Function(harness)();
let n=0;const t=(name,f)=>{f();n++;console.log("✓",name)};
t("الصفقة المفتوحة بعد هدف لا تُحسب ربحاً",()=>{const {vxRecordRow}=mk();
  const r=vxRecordRow({status:"win",status_label:"الهدف 1 ✓ مفتوحة",pips:90});assert.equal(r.status,"open");assert.equal(r.pips,null)});
t("بانتظار التفعيل تبقى معلّقة",()=>{const {vxRecordRow}=mk();assert.equal(vxRecordRow({status:"pending",status_label:"بانتظار التفعيل",pips:null}).status,"pending")});
t("نقاط نصية تتحول لرقم",()=>{const {vxRecordRow}=mk();assert.equal(vxRecordRow({status:"win",status_label:"الهدف 3 ✓",pips:"12"}).pips,12)});
t("الخسارة تبقى محسوبة",()=>{const {vxRecordRow}=mk();assert.equal(vxRecordRow({status:"loss",status_label:"ضربت الوقف",pips:-50}).pips,-50)});
t("سوق واحد: نسبة ونقاط وPF",()=>{const {nodes,RC,renderRecord}=mk();const row={sym:"XAU/USD",sig_time:"2026-01-01",status:"win",pips:90,status_label:"الهدف 1 ✓ مفتوحة"};
  RC.rows=[row,{...row,status_label:"الهدف 3 ✓",pips:"12"},{...row,status_label:"ضربت الوقف",status:"loss",pips:-5}];renderRecord();
  assert.match(nodes.rcK.innerHTML,/50%/);assert.match(nodes.rcK.innerHTML,/\+7/);assert.doesNotMatch(nodes.rcRows.innerHTML,/\+90/);assert.match(nodes.v2Perf.innerHTML,/2\.40/)});
t("أسواق مختلفة لا تُجمع نقاطها",()=>{const {nodes,RC,renderRecord}=mk();
  RC.rows=[{sym:"XAU/USD",sig_time:"2026-01-01",status:"win",pips:50,status_label:"الهدف 1 ✓"},{sym:"BTC/USD",sig_time:"2026-01-01",status:"loss",pips:-900,status_label:"ضربت الوقف"}];renderRecord();
  assert.match(nodes.rcK.innerHTML,/حسب السوق/);assert.doesNotMatch(nodes.rcK.innerHTML,/-850/);assert.match(nodes.rcCurve.textContent,/اختر/);assert.match(nodes.v2Perf.textContent,/اختر/);
  RC.sym="BTC/USD";renderRecord();assert.match(nodes.rcK.innerHTML,/-900/)});
t("السبريد لا يُخصم بصفر لسوق غير معروف",()=>{const {nodes,RC,renderRecord}=mk();RC.rows=[{sym:"SOL/USD",sig_time:"2026-01-01",status:"win",pips:100,status_label:"الهدف 1 ✓"},{sym:"SOL/USD",sig_time:"2026-01-02",status:"loss",pips:-50,status_label:"ضربت الوقف"}];renderRecord();
  assert.match(nodes.v2Perf.innerHTML,/صافي بعد السبريد \(تقديري\)<\/span><b class="num">—/)});
// على بيانات الإنتاج المصدّرة إن وجدت (لا تُرفع للمستودع)
const live=process.env.VX_SIGNALS_JSON;
if(live&&fs.existsSync(live)){t("بيانات الإنتاج المنشورة",()=>{const {nodes,RC,renderRecord,vxRecordRow,rcStats}=mk();
  RC.rows=JSON.parse(fs.readFileSync(live,"utf8")).filter(r=>r.tg_sent);renderRecord();
  const L=RC.rows.map(vxRecordRow).filter(r=>r.status!=="expired");const s=rcStats(L);console.log("   ",JSON.stringify({n:s.n,win:s.win,loss:s.loss,open:s.open,rate:s.rate}));
  assert.match(nodes.rcK.innerHTML,/حسب السوق/)})}
console.log(n+" passed")
