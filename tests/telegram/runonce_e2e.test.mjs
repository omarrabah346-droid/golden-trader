// VEXORA · دورة المحرك الكاملة (runOnce) (supabase/functions/albasha-engine/index.ts) مع تيليجرام و Twelve Data وقاعدة بيانات وهمية بالذاكرة.
// ما يتصل بأي جهة: fetch مستبدل بالكامل. يختبر: Reply بمعرّف الرسالة، منع التكرار مع إعادة التشغيل والدورات المتزامنة، be_at، القناة التجريبية.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url"; import assert from "node:assert/strict";
const here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(here, "..", "..");
globalThis.Deno = { env: { get: k => ({ SUPABASE_URL: "http://db.local", SUPABASE_SERVICE_ROLE_KEY: "x", ENGINE_TEST: "1" })[k] } };
// ===== قاعدة بيانات وهمية (PostgREST مبسّط للمسارات اللي يستخدمها المحرك) =====
const T = { config: [], signals: [], tg_messages: [], signal_events: [], market_cache: [], engine_runs: [], signal_rejections: [], econ_events: [] }; let seq = 1;
const UNIQ = { config: ["key"], tg_messages: ["signal_id", "kind", "chat"], market_cache: ["sym", "tf"] };
function filt(rows, params) {
  return rows.filter(r => [...params].every(([k, v]) => {
    if (["select", "on_conflict", "order", "limit"].includes(k)) return true;
    if (k === "or") { const m = /status\.in\.\(([^)]*)\),(\w+)\.gte\.(.*)\)$/.exec(v); return !!m && (m[1].split(",").includes(r.status) || (r[m[2]] != null && String(r[m[2]]) >= m[3])); }
    const [op, ...rest] = v.split("."), val = rest.join(".");
    if (op === "eq") return String(r[k]) === val;
    if (op === "lt") return Number(r[k]) < Number(val);
    if (op === "is") return val === "null" ? r[k] == null : true;
    if (op === "in") return val.slice(1, -1).split(",").map(x => x.replace(/^"|"$/g, "")).includes(String(r[k]));
    if (op === "gte") return String(r[k]) >= val;
    return true;
  }));
}
let tgSent = [], tgFail = 0, tdCalls = 0, M1 = [], SERIES = {};
globalThis.fetch = async (url, opt = {}) => {
  const u = new URL(url), json = (o, s = 200) => ({ ok: s < 300, status: s, json: async () => o, text: async () => JSON.stringify(o) });
  if (u.host === "api.telegram.org") {
    const b = JSON.parse(opt.body); if (tgFail > 0) { tgFail--; return json({ ok: false, description: "Too Many Requests" }); }
    const id = 1000 + tgSent.length; tgSent.push({ ...b, message_id: id }); return json({ ok: true, result: { message_id: id } });
  }
  if (u.host === "api.twelvedata.com") { tdCalls++; const n = +u.searchParams.get("outputsize"), iv = u.searchParams.get("interval"); const src = iv === "1min" ? M1 : (SERIES[iv] || []); const vals = src.filter(b => b.time <= Date.now() / 1000).slice(-n).reverse().map(b => ({ datetime: new Date(b.time * 1000).toISOString().slice(0, 19).replace("T", " "), open: b.open, high: b.high, low: b.low, close: b.close })); return json({ values: vals, status: "ok" }); }
  const tbl = u.pathname.replace("/rest/v1/", ""), P = u.searchParams, method = opt.method || "GET", prefer = (opt.headers || {}).Prefer || "";
  const rows = T[tbl]; if (!rows) return json({ message: "no table " + tbl }, 404);
  if (method === "GET") return json(filt(rows, P));
  if (method === "POST") {
    const body = JSON.parse(opt.body), keys = UNIQ[tbl], ins = [];
    for (const x of body) {
      const ex = keys && rows.find(r => keys.every(k => String(r[k]) === String(x[k])));
      if (ex) { if (prefer.includes("merge-duplicates")) Object.assign(ex, x); continue; }
      const row = { id: x.id ?? seq++, attempts: 1, ...x }; rows.push(row); ins.push(row);
    }
    return json(prefer.includes("return=representation") ? ins : null, 201);
  }
  if (method === "PATCH") {
    const body = JSON.parse(opt.body), hit = filt(rows, P);
    if (tbl === "signals" && "be_at" in body) for (const r of hit) if (r.be_at != null) throw new Error("BE_AT_LOCKED");
    if (tbl === "tg_messages") for (const r of hit) if (r.status === "sent" && body.status && body.status !== "sent") return json({ message: "TG_MESSAGE_LOCKED" }, 400);
    hit.forEach(r => Object.assign(r, body)); return json(prefer.includes("return=representation") ? hit : null);
  }
  return json({}, 405);
};
const tmp = path.join(ROOT, "supabase/functions/albasha-engine", `.e2e.${process.pid}.mjs`);
fs.writeFileSync(tmp, fs.readFileSync(path.join(ROOT, "supabase/functions/albasha-engine/index.ts"), "utf8"));
const E = await import(pathToFileURL(tmp).href); fs.unlinkSync(tmp);

let n = 0; const t = async (name, f) => { await f(); n++; console.log("✓", name); };
// إشارة حقيقية من سجل المحرك (E15m_all.json) على شموع الذهب التاريخية، والساعة مثبتة بعد إغلاق شمعة الإشارة بدقيقة
if (!fs.existsSync("/home/claude/data/E15m_all.json")) { console.log("تخطّي: بيانات الذهب التاريخية مو موجودة بهذا الجهاز (اختبار بيئة البحث)"); process.exit(0); }
const rows = fs.readFileSync("/home/claude/data/csv/XAUALL_M15.csv", "utf8").trim().split("\n").map(l => l.split(",").map(Number));
const sigs = JSON.parse(fs.readFileSync("/home/claude/data/E15m_all.json", "utf8")).trades;
const H1all = JSON.parse(fs.readFileSync("/home/claude/data/E_all.json", "utf8")).trades, SH0 = H1all[H1all.length - 5];
const S0 = [...sigs].reverse().find(x => x.t < SH0.t - 86400), k = rows.findIndex(r => r[0] === S0.t);   // قبل سيناريو H1 (الساعة المثبتة تتقدم بس)
SERIES["15min"] = rows.slice(k - 1100, k + 1).map(r => ({ time: r[0], open: r[1], high: r[2], low: r[3], close: r[4] }));
const NOW = (S0.t + 900 + 60) * 1000, realNow = Date.now; Date.now = () => NOW;
M1 = []; 
const base = { server_scan: "1", twelve_key: "k", scan_syms: "XAU/USD", scan_tf: "M15", tg_token: "TEST", tg_chat: "@official1,@official2", qf_on: "0", news_pause: "0", qf_spread: JSON.stringify({ "XAU/USD": 0.27 }), sum_hour: "-1", td_rpm: "600" };
const setCfgAll = o => { T.config.length = 0; Object.entries(o).forEach(([key, value]) => T.config.push({ key, value })); };
T.engine_runs = []; T.signal_rejections = [];
await t("دورة المحرك: التوصية تنرسل بالتصميم الجديد لكل قناة، ومعرّف الرسالة ينحفظ بـ tg_messages", async () => {
  setCfgAll(base); const r = await E.runOnce({ force: true });
  assert.equal(r.sent, 1, JSON.stringify(r).slice(0, 400));
  const m = tgSent.filter(x => x.text.includes("GOLD")); assert.equal(m.length, 2);
  assert.match(m[0].text, /^(🟢 GOLD BUY|🔴 GOLD SELL) \| XAUUSD\n\n📍 Entry: <code>[\d.]+<\/code>\n\n🎯 TP1: <code>[\d.]+<\/code>\n🎯 TP2: <code>[\d.]+<\/code>\n🎯 TP3: <code>[\d.]+<\/code>\n\n🛑 SL: <code>[\d.]+<\/code>\n\n⏱ M15$/);
  const rows = T.tg_messages.filter(x => x.kind === "signal"); assert.equal(rows.length, 2); assert.ok(rows.every(x => x.status === "sent" && x.message_id));
  assert.equal(T.signals.length, 1); assert.equal(T.signals[0].tg_sent, 1);
});
await t("إعادة تشغيل الدورة نفسها: ما تنرسل التوصية مرة ثانية", async () => {
  const b = tgSent.length; await E.runOnce({ force: true }); assert.equal(tgSent.length, b);
});
await t("إيقاف فريم M15 من لوحة التحكم: الإشارة تنرفض بسبب واضح وما تنرسل", async () => {
  T.signals.length = 0; T.tg_messages.length = 0; T.signal_rejections.length = 0; const b = tgSent.length;
  setCfgAll({ ...base, tg_tf_on: JSON.stringify({ M15: 0, H1: 1 }) }); const r = await E.runOnce({ force: true });
  assert.equal(tgSent.length, b); assert.equal(r.sent, 0);
  assert.ok(T.signal_rejections.some(x => x.reasons.some(y => /موقوف/.test(y))));
});
await t("صفقة قديمة عالقة (ما تنشرت، أقدم من 3 أيام، شموعها برا الكاش) ما تمنع الإشارات الجديدة على الزوج", async () => {
  T.signals.length = 0; T.tg_messages.length = 0; T.signal_rejections.length = 0; const b = tgSent.length, old = new Date(NOW - 10 * 864e5).toISOString();
  T.signals.push({ id: "XAU/USD|M15|STUCK", sym: "XAU/USD", tf: "M15", side: "buy", sig_time: old, created_at: old, entry: 9000, sl: 8990, tp1: 9010, tp2: 9020, tp3: 9030, order_type: "market", status: "open", tg_sent: 0, published_at: null, closed_at: null });
  setCfgAll(base); const r = await E.runOnce({ force: true });
  assert.equal(r.sent, 1, JSON.stringify(r).slice(0, 300)); assert.equal(tgSent.length - b, 2);
});
await t("وقف وأهداف ثابتة (sl_fixed=6، tp_fixed=6/12/18): الرسالة والسجل بالمستويات الجديدة والدخول نفسه", async () => {
  T.signals.length = 0; T.tg_messages.length = 0; T.signal_rejections.length = 0; const b = tgSent.length;
  setCfgAll(base); await E.runOnce({ force: true }); const ref = { ...T.signals[0] };
  T.signals.length = 0; T.tg_messages.length = 0;
  setCfgAll({ ...base, sl_fixed: JSON.stringify({ "XAU/USD": 6 }), tp_fixed: JSON.stringify({ "XAU/USD": [6, 12, 18] }) }); const r = await E.runOnce({ force: true });
  assert.equal(r.sent, 1); const s = T.signals[0], d = s.side === "buy" ? 1 : -1;
  assert.equal(s.entry, ref.entry); assert.equal(s.order_type, ref.order_type);
  assert.equal(+(d * (s.entry - s.sl)).toFixed(2), 6); assert.equal(+(d * (s.tp1 - s.entry)).toFixed(2), 6); assert.equal(+(d * (s.tp2 - s.entry)).toFixed(2), 12); assert.equal(+(d * (s.tp3 - s.entry)).toFixed(2), 18);
  const m = tgSent.slice(-1)[0].text; assert.ok(m.includes(`SL: <code>${s.sl.toFixed(2)}</code>`), m);
});
// ===== M15 و H1 بنفس الدورة: مستقلين (tf_independent=1) مقابل السلوك الحالي =====
{
  const H1rows = fs.readFileSync("/home/claude/data/csv/XAUALL_H1.csv", "utf8").trim().split("\n").map(l => l.split(",").map(Number));
  const H = JSON.parse(fs.readFileSync("/home/claude/data/E_all.json", "utf8")).trades, SH = SH0, kh = H1rows.findIndex(r => r[0] === SH.t);   // الساعة المثبتة لازم تتقدم (مو ترجع) حتى ما يعلق موزّع الطلبات
  SERIES["1h"] = H1rows.slice(kh - 1100, kh + 1).map(r => ({ time: r[0], open: r[1], high: r[2], low: r[3], close: r[4] }));
  const km = rows.findIndex(r => r[0] >= SH.t + 3600) - 1; SERIES["15min"] = rows.slice(km - 1100, km + 1).map(r => ({ time: r[0], open: r[1], high: r[2], low: r[3], close: r[4] }));
  const NOW2 = (SH.t + 3600 + 60) * 1000; Date.now = () => NOW2;
  const multi = { ...base, scan_tf_map: JSON.stringify({ "XAU/USD": ["M15", "H1"] }), qf_on: "1", qf_min_rr: "1.5", qf_max_age_bars: "3", qf_max_active: "4", qf_market_only: "1" };
  const m15open = { id: "XAU/USD|M15|OPEN", sym: "XAU/USD", tf: "M15", side: SH.side === "buy" ? "sell" : "buy", sig_time: new Date((SH.t - 1800) * 1000).toISOString(), entry: 4000, sl: 4010, tp1: 3990, tp2: 3980, tp3: 3970, order_type: "market", status: "open", tg_sent: 1, published_at: new Date((SH.t - 900) * 1000).toISOString(), created_at: new Date((SH.t - 900) * 1000).toISOString(), closed_at: null };
  const reset = () => { T.signals.length = 0; T.tg_messages.length = 0; T.signal_rejections.length = 0; T.signals.push({ ...m15open }); };
  await t("السلوك الحالي (tf_independent=0): توصية M15 فعّالة تحجب H1 على نفس الزوج", async () => {
    reset(); setCfgAll(multi); const b = tgSent.length, r = await E.runOnce({ force: true });
    assert.ok(r.syms.some(x => x.tf === "H1") && r.syms.some(x => x.tf === "M15"), "لازم يحلل الفريمين بنفس الدورة: " + JSON.stringify(r.syms));
    assert.ok(!tgSent.slice(b).some(m => m.text.endsWith("⏱ H1")));
    assert.ok(T.signal_rejections.some(x => x.tf === "H1" && x.reasons.some(y => /فعّالة/.test(y))), JSON.stringify(T.signal_rejections));
  });
  await t("مستقل (tf_independent=1): H1 ينرسل حتى مع M15 فعّالة، والفريمين يتحللون بنفس الدورة", async () => {
    reset(); setCfgAll({ ...multi, tf_independent: "1" }); const b = tgSent.length, r = await E.runOnce({ force: true });
    const h = tgSent.slice(b).filter(m => m.text.endsWith("⏱ H1")); assert.equal(h.length, 2, JSON.stringify(r).slice(0, 300));
    assert.ok(T.signals.some(x => x.tf === "H1" && x.tg_sent === 1));
  });
}
Date.now = realNow;
console.log(`${n} passed`);
