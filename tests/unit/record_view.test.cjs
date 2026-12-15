// سجل الأداء من app.js الحقيقي (مقتطع آلياً): R حقيقي/تقديري، فصل الذهب/البيتكوين/العملات، المفتوحة ما تنحسب.
const fs = require("fs"), path = require("path"), assert = require("node:assert/strict");
const ROOT = path.join(__dirname, "../..");
const src = require("./extract.cjs")(path.join(ROOT, "app.js"), ["vxRecordRow", "rcStats", "renderRecord", "rcR", "RC_GROUPS", "rcGroup", "SYMS", "SPR"], ["$", "V2", "RC", "esc", "escA", "fx"]);
const mk = () => new Function(`const nodes={},$=id=>nodes[id]??={querySelectorAll:()=>[],set textContent(v){this._t=v},get textContent(){return this._t}},RC={d:0,rows:[]},esc=String,escA=String,fx=String;
  const V2={pk:"w",perf(list){nodes.perfCalled=list.length}};
  ${src}
  return {nodes,RC,renderRecord,vxRecordRow,rcStats,rcGroup};`)();
let n = 0; const t = (name, f) => { f(); n++; console.log("✓", name); };
const base = { sym: "XAU/USD", tf: "M5", side: "buy", sig_time: "2026-12-01T10:00:00Z", entry: 4000, sl: 3990, tp1: 4010, tp2: 4020, tp3: 4030 };
t("المفتوحة بعد هدف ما تنحسب ربح، ولا R إلها", () => { const { vxRecordRow } = mk();
  const r = vxRecordRow({ ...base, status: "win", status_label: "الهدف 1 ✓ مفتوحة", pips: 90, best: 1 }); assert.equal(r.status, "open"); assert.equal(r.R, null); });
const ENG = { track_ver: "engine-2026-12-15.1+core", track_tf: "M5", published_at: "2026-12-16T10:00:00Z" };
t("النتيجة الحقيقية من المحرك (r_net على نفس الفريم) لها الأولوية", () => { const { vxRecordRow } = mk();
  const r = vxRecordRow({ ...base, ...ENG, status: "win", status_label: "الهدف 1 ✓ ثم الخروج على الدخول", r_net: 0.333, best: 1 }); assert.equal(r.R, 0.333); assert.equal(r.rk, "real"); });
t("المعاد بناؤها (متابع/إعادة تقييم) أو على فريم بديل تبقى «تقديرية» حتى لو بيها r_net", () => { const { vxRecordRow } = mk();
  const w = { ...base, status: "win", status_label: "الهدف 1 ✓", r_net: 0.333, best: 1 };
  assert.equal(vxRecordRow({ ...w, track_ver: "track-2026-12-15.4", track_tf: "M5" }).rk, "est");
  assert.equal(vxRecordRow({ ...w, ...ENG, track_tf: "H1" }).rk, "est");
  assert.equal(vxRecordRow({ ...w, ...ENG, published_at: null }).rk, "est");
  assert.equal(vxRecordRow({ ...w }).rk, "est"); assert.equal(vxRecordRow({ ...w, track_ver: "track-x" }).R, 0.333); });
t("السجل القديم تقديري: خسارة = −1R − السبريد، وربح = أعلى هدف − السبريد", () => { const { vxRecordRow } = mk();
  const l = vxRecordRow({ ...base, status: "loss", status_label: "ضربت الوقف" }), w = vxRecordRow({ ...base, status: "win", status_label: "الهدف 2 ✓", best: 2 });
  assert.equal(l.rk, "est"); assert.ok(Math.abs(l.R - (-1 - 0.27 / 10)) < 1e-9); assert.ok(Math.abs(w.R - (2 - 0.027)) < 1e-9); });
t("فصل الأسواق: الذهب / البيتكوين / العملات", () => { const { rcGroup } = mk();
  assert.equal(rcGroup("XAU/USD"), "gold"); assert.equal(rcGroup("BTC/USD"), "btc"); assert.equal(rcGroup("EUR/USD"), "fx"); assert.equal(rcGroup("USD/JPY"), "fx"); });
t("الصفحة: صافي R يجمع الأسواق (R بلا وحدة)، والنقاط بكل مجموعة بروحها، والتقديري معلّم", () => { const { nodes, RC, renderRecord } = mk();
  RC.rows = [{ ...base, ...ENG, status: "win", status_label: "الهدف 3 ✓", r_net: 2, pips: 200, best: 3 },
             { ...base, sym: "BTC/USD", tf: "H1", entry: 90000, sl: 89000, tp1: 91000, tp2: 92000, tp3: 93000, status: "loss", status_label: "ضربت الوقف", r_net: -1.02, pips: -1020, track_ver: ENG.track_ver, track_tf: "H1", published_at: ENG.published_at },
             { ...base, sym: "EUR/USD", entry: 1.1, sl: 1.099, tp1: 1.101, tp2: 1.102, tp3: 1.103, status: "loss", status_label: "ضربت الوقف", pips: -10 },
             { ...base, sym: "GBP/USD", entry: 1.3, sl: 1.299, tp1: 1.301, tp2: 1.302, tp3: 1.303, status: "win", status_label: "الهدف 1 ✓ مفتوحة", pips: 10, best: 1 }];
  renderRecord();
  assert.match(nodes.rcK.innerHTML, /صافي النتيجة<\/span><b class="down">-0\.14R/);   // 2 − 1.02 − 1.12
  assert.match(nodes.rcBy.innerHTML, /الذهب/); assert.match(nodes.rcBy.innerHTML, /البيتكوين/); assert.match(nodes.rcBy.innerHTML, /العملات/);
  assert.match(nodes.rcBy.innerHTML, /\(1 تقديري\)/);
  assert.doesNotMatch(nodes.rcK.innerHTML, /-820|نقطة/);                             // ما أكو جمع نقاط بين أسواق
  assert.match(nodes.rcRows.innerHTML, /≈/); assert.match(nodes.rcK.innerHTML, /مفتوحة أو معلّقة<\/span><b class="gold">1/);
});
const live = process.env.VX_SIGNALS_JSON, after = process.env.VX_AFTER_JSON;
if (live && fs.existsSync(live)) t("بيانات الإنتاج المصدّرة: قبل الترحيل وبعده: كله تقديري (المعاد بناؤه ما ينحسب حقيقي)", () => {
  const rows = JSON.parse(fs.readFileSync(live, "utf8")).filter(r => r.tg_sent);
  const show = rows2 => { const { RC, vxRecordRow, rcStats, rcGroup } = mk(); const L = rows2.map(vxRecordRow).filter(r => r.status !== "expired");
    const g = {}; for (const r of L) (g[rcGroup(r.sym)] = g[rcGroup(r.sym)] || []).push(r);
    return Object.fromEntries(Object.entries(g).map(([k, a]) => { const s = rcStats(a); return [k, { closed: s.closed, real: s.real, est: s.est, rate: s.rate, R: +s.R.toFixed(2), exp: s.exp == null ? null : +s.exp.toFixed(3), pf: s.pf == null ? null : +s.pf.toFixed(2) }]; })); };
  console.log("    قبل:", JSON.stringify(show(rows)));
  if (after && fs.existsSync(after)) { const A = Object.fromEntries(JSON.parse(fs.readFileSync(after, "utf8")).map(r => [r.id, r]));
    const merged = rows.map(r => A[r.id] ? { ...r, status: A[r.id].status, status_label: A[r.id].status_label, r_net: A[r.id].r_net, track_tf: A[r.id].track_tf, track_ver: A[r.id].track_ver, published_at: A[r.id].published_at } : r);
    const s = show(merged); console.log("    بعد:", JSON.stringify(s)); assert.equal(s.gold.real, 0); assert.ok(s.gold.est > 30); }
});
console.log(n + " passed");
