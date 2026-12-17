// VEXORA · اختبار المحرك نفسه (supabase/functions/albasha-engine/index.ts) مع تيليجرام و Twelve Data وقاعدة بيانات وهمية بالذاكرة.
// ما يتصل بأي جهة: fetch مستبدل بالكامل. يختبر: Reply بمعرّف الرسالة، منع التكرار مع إعادة التشغيل والدورات المتزامنة، be_at، القناة التجريبية.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url"; import assert from "node:assert/strict";
const here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(here, "..", "..");
globalThis.Deno = { env: { get: k => ({ SUPABASE_URL: "http://db.local", SUPABASE_SERVICE_ROLE_KEY: "x", ENGINE_TEST: "1" })[k] } };
// ===== قاعدة بيانات وهمية (PostgREST مبسّط للمسارات اللي يستخدمها المحرك) =====
const T = { config: [], signals: [], tg_messages: [], signal_events: [], market_cache: [] }; let seq = 1;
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
let tgSent = [], tgFail = 0, tdCalls = 0, M1 = [];
globalThis.fetch = async (url, opt = {}) => {
  const u = new URL(url), json = (o, s = 200) => ({ ok: s < 300, status: s, json: async () => o, text: async () => JSON.stringify(o) });
  if (u.host === "api.telegram.org") {
    const b = JSON.parse(opt.body); if (tgFail > 0) { tgFail--; return json({ ok: false, description: "Too Many Requests" }); }
    const id = 1000 + tgSent.length; tgSent.push({ ...b, message_id: id }); return json({ ok: true, result: { message_id: id } });
  }
  if (u.host === "api.twelvedata.com") { tdCalls++; const n = +u.searchParams.get("outputsize"); const vals = M1.slice(-n).reverse().map(b => ({ datetime: new Date(b.time * 1000).toISOString().slice(0, 19).replace("T", " "), open: b.open, high: b.high, low: b.low, close: b.close })); return json({ values: vals, status: "ok" }); }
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
    if (tbl === "signals" && "be_alert_at" in body) for (const r of hit) if (r.be_alert_at != null) throw new Error("BE_ALERT_LOCKED");
    if (tbl === "tg_messages") for (const r of hit) if (r.status === "sent" && body.status && body.status !== "sent") return json({ message: "TG_MESSAGE_LOCKED" }, 400);
    hit.forEach(r => Object.assign(r, body)); return json(prefer.includes("return=representation") ? hit : null);
  }
  return json({}, 405);
};
const tmp = path.join(ROOT, "supabase/functions/albasha-engine", `.e2e.${process.pid}.mjs`);
fs.writeFileSync(tmp, fs.readFileSync(path.join(ROOT, "supabase/functions/albasha-engine/index.ts"), "utf8"));
const E = await import(pathToFileURL(tmp).href); fs.unlinkSync(tmp);
let n = 0; const t = async (name, f) => { await f(); n++; console.log("✓", name); };
// ===== السيناريو =====
const now = Math.floor(Date.now() / 1000), pub = now - 20 * 60 - (now % 60), sigT = pub - 900;
const cfg = { tg_watch: "1", tg_token: "TEST", tg_chat: "@official1,@official2", twelve_key: "k", qf_spread: JSON.stringify({ "XAU/USD": 0.3 }), tg_be_on: "1", tg_be_dist: JSON.stringify({ M15: 0.5 }), tg_tp_msgs: "1", tg_max_lag_min: "15", tg_watch_budget: "300", tg_test_chat: "@vx_test" };
Object.entries(cfg).forEach(([key, value]) => T.config.push({ key, value }));
T.signals.push({ id: "XAU/USD|M15|1", sym: "XAU/USD", tf: "M15", side: "buy", sig_time: new Date(sigT * 1000).toISOString(), entry: 3300, sl: 3295, tp1: 3305, tp2: 3310, tp3: 3315, order_type: "market", status: "open", tg_sent: 1, published_at: new Date(pub * 1000).toISOString(), created_at: new Date(pub * 1000).toISOString(), be_alert_at: null, closed_at: null });
T.market_cache.push({ sym: "XAU/USD", tf: "M15", data: Array.from({ length: 30 }, (_, i) => [sigT - (29 - i) * 900, 3300, 3302, 3298, 3300]) });
// رسالة الصفقة الأصلية كأنها انرسلت لقناتين (المحرك يحجزها بنفس الجدول)
for (const [i, ch] of ["@official1", "@official2"].entries()) T.tg_messages.push({ id: seq++, signal_id: "XAU/USD|M15|1", kind: "signal", chat: ch, status: "sent", message_id: 500 + i, attempts: 1 });
const bar = (k, o, h, l, c) => ({ time: pub + k * 60, open: o, high: h, low: l, close: c });
const flat = (k0, k1, px) => Array.from({ length: k1 - k0 }, (_, i) => bar(k0 + i, px, px + 0.2, px - 0.2, px));
M1 = [...flat(-5, 0, 3300), ...flat(0, 12, 3300), bar(12, 3301, 3303.5, 3300.9, 3303.2), ...flat(13, 19, 3303)];   // لمس 0.5R قبل ~8 دقائق، والسعر باقي فوق الدخول

await t("التأمين المبكر ينرسل Reply على رسالة الصفقة بكل قناة، وbe_alert_at ينكتب (تنبيه فقط)", async () => {
  const r = await E.watchOnce({ cfg: Object.fromEntries(T.config.map(x => [x.key, x.value])), ignoreClosed: true });
  if (r.sent !== 2) console.log(JSON.stringify(r), JSON.stringify(T.tg_messages), M1.length, tdCalls); assert.equal(r.sent, 2, JSON.stringify(r));
  const be = tgSent.filter(m => m.text.startsWith("🔒"));
  assert.deepEqual(be.map(m => [m.chat_id, m.reply_parameters.message_id]).sort(), [["@official1", 500], ["@official2", 501]]);
  assert.ok(T.signals[0].be_alert_at); assert.equal(T.signal_events.filter(e => e.kind === "tg_be_alert").length, 1);
});
await t("إعادة تشغيل المحرك: نفس الدورة مرة ثانية ما ترسل شي", async () => {
  const before = tgSent.length; const r = await E.watchOnce({ cfg: Object.fromEntries(T.config.map(x => [x.key, x.value])), ignoreClosed: true });
  assert.equal(r.sent, 0); assert.equal(tgSent.length, before);
});
await t("هدفين بحركة وحدة: TP1 ثم TP2 بالترتيب، Reply، ودورتين متزامنتين ما يكررون", async () => {
  M1.push(bar(19, 3303, 3311, 3302.8, 3310.5));
  const c = Object.fromEntries(T.config.map(x => [x.key, x.value])), before = tgSent.length;
  await Promise.all([E.watchOnce({ cfg: c, ignoreClosed: true }), E.watchOnce({ cfg: c, ignoreClosed: true })]);
  const nw = tgSent.slice(before);
  assert.equal(nw.filter(m => m.text.startsWith("🥇")).length, 2); assert.equal(nw.filter(m => m.text.startsWith("🥈")).length, 2);
  for (const ch of ["@official1", "@official2"]) { const k = nw.filter(m => m.chat_id === ch).map(m => m.text.slice(0, 2)); assert.deepEqual(k, ["🥇", "🥈"]); }
  assert.ok(nw.filter(m => m.text.startsWith("🥇")).every(m => m.text === "🥇 TP1 HIT ✅"), "التأمين المبكر انرسل سابقاً: TP1 بدون تكرار التأمين");
  assert.ok(nw.every(m => m.reply_parameters && [500, 501].includes(m.reply_parameters.message_id)));
});
await t("فشل تيليجرام مؤقت: يعيد المحاولة بالدورة الجاية وبدون تكرار للقناة اللي وصلتها", async () => {
  M1.push(bar(20, 3310.5, 3310.6, 3299.0, 3299.5));                 // رجوع للدخول بعد TP2 → BREAKEVEN HIT
  const c = Object.fromEntries(T.config.map(x => [x.key, x.value])), before = tgSent.length;
  tgFail = 1; await E.watchOnce({ cfg: c, ignoreClosed: true });                         // أول قناة تفشل
  assert.equal(tgSent.length - before, 1);
  const rr = await E.watchOnce({ cfg: c, ignoreClosed: true }); if (tgSent.length - before !== 2) console.log(JSON.stringify(rr), JSON.stringify(T.tg_messages.filter(m => m.kind === "be_hit")));
  const nw = tgSent.slice(before); assert.equal(nw.length, 2); assert.deepEqual(nw.map(m => m.chat_id).sort(), ["@official1", "@official2"]);
  assert.ok(nw.every(m => m.text.startsWith("🔐 BREAKEVEN HIT")));
  await E.watchOnce({ cfg: c, ignoreClosed: true }); assert.equal(tgSent.length - before, 2);
});
await t("رسائل الصفقات ما بيها اسم أو توقيع أو رابط", async () => {
  assert.ok(tgSent.every(m => !/vexora|فيكسورا|كوتش|http|t\.me/i.test(m.text)));
});
await t("رسالة الاختبار: للقناة التجريبية فقط، وترفض إذا القناة التجريبية رسمية", async () => {
  const before = tgSent.length; const r = await E.tgTest();
  const nw = tgSent.slice(before); assert.ok(nw.length >= 10); assert.ok(nw.every(m => m.chat_id === "@vx_test"), "رسالة طلعت لغير التجريبية");
  T.config.find(x => x.key === "tg_test_chat").value = "@official2";
  await assert.rejects(E.tgTest(), /رسمية/);
});
await t("سقف طلبات المراقبة اليومي يحترم (ما يصرف رصيد المحرك)", async () => {
  T.signals[0].status = "open"; T.signals[0].closed_at = null;
  const c = Object.fromEntries(T.config.map(x => [x.key, x.value])); c.tg_watch_budget = "0"; const b = tdCalls;
  const r = await E.watchOnce({ cfg: c, ignoreClosed: true }); assert.equal(tdCalls, b); assert.match(r.errors.join(" "), /سقف/);
});
await t("مصدر MT5: مفتاح خاطئ مرفوض، والمصدر المطفي ما يسوي شي", async () => {
  T.config.push({ key: "tg_feed_key", value: "FEEDKEY" }, { key: "tg_feed_on", value: "0" });
  await assert.rejects(E.feedOnce({ sym: "XAU/USD", bars: [] }, "WRONG"), /forbidden/);
  assert.equal((await E.feedOnce({ sym: "XAU/USD", bars: [] }, "FEEDKEY")).skipped, "tg_feed_on off");
  T.config.find(x => x.key === "tg_feed_on").value = "1";
});
await t("مصدر MT5: شموع قديمة أو سعر بعيد عن Twelve Data = تخطّي (المراقب العادي يكمل)", async () => {
  const nowS = Math.floor(Date.now() / 1000), m = nowS - (nowS % 60);
  assert.equal((await E.feedOnce({ sym: "XAU/USD", bars: [[m - 600, 3300, 3300.5, 3299.5, 3300, 0.3]] }, "FEEDKEY")).skipped, "stale feed");
  T.market_cache[0].data.push([m - 900, 3300, 3302, 3298, 3300]);
  assert.match((await E.feedOnce({ sym: "XAU/USD", bars: [[m, 3400, 3400.5, 3399.5, 3400, 0.3]] }, "FEEDKEY")).skipped, /deviates/);
  await assert.rejects(E.feedOnce({ sym: "XAU/USD", bars: [[m + 7, 3300, 3299, 3301, 3300, 0.3]] }, "FEEDKEY"), /غير صالحة/);
});
await t("مصدر MT5: صفقة جديدة تتابع من شموع MT5 (Bid → وسطي) بدون أي طلب Twelve Data، والرسائل Reply", async () => {
  const nowS = Math.floor(Date.now() / 1000), p2 = nowS - 10 * 60 - (nowS % 60);
  T.signals.push({ id: "XAU/USD|H1|2", sym: "XAU/USD", tf: "H1", side: "sell", sig_time: new Date((p2 - 3600) * 1000).toISOString(), entry: 3300, sl: 3305, tp1: 3295, tp2: 3290, tp3: 3285, order_type: "market", status: "open", tg_sent: 1, published_at: new Date(p2 * 1000).toISOString(), created_at: new Date(p2 * 1000).toISOString(), be_alert_at: null, closed_at: null });
  for (const [i, ch] of ["@official1", "@official2"].entries()) T.tg_messages.push({ id: seq++, signal_id: "XAU/USD|H1|2", kind: "signal", chat: ch, status: "sent", message_id: 700 + i, attempts: 1 });
  T.market_cache.push({ sym: "XAU/USD", tf: "H1", data: Array.from({ length: 30 }, (_, i) => [p2 - 3600 - (29 - i) * 3600, 3300, 3303, 3297, 3300]) });
  const c = Object.fromEntries(T.config.map(x => [x.key, x.value])); c.tg_be_on = "0";
  T.config.find(x => x.key === "tg_be_on").value = "0";
  // Bid: نزول لـ TP1 (Ask = Bid + 0.3 ≤ 3295) والسعر يبقى تحت الدخول
  const bb = [], k0 = p2; for (let k = 0; k < 9; k++) bb.push([k0 + k * 60, 3299.8, 3300, 3299.6, 3299.8, 0.3]);
  bb.push([k0 + 9 * 60, 3299.8, 3299.9, 3294.2, 3294.5, 0.3]); bb.push([k0 + 10 * 60, 3294.5, 3295.5, 3294.0, 3294.4, 0.3]);
  const before = tgSent.length, td = tdCalls;
  const r = await E.feedOnce({ sym: "XAU/USD", bars: bb }, "FEEDKEY");
  assert.equal(tdCalls, td, "ما لازم يصرف رصيد Twelve Data");
  const nw = tgSent.slice(before).filter(m => [700, 701].includes(m.reply_parameters?.message_id));
  assert.equal(nw.length, 2, JSON.stringify(r)); assert.ok(nw.every(m => m.text.startsWith("🥇 TP1 HIT ✅\n\n🔒 SECURE TRADE NOW")), "TP1 + تأمين بنفس الرسالة");
  assert.ok(r.open.some(o => o.id === "XAU/USD|H1|2"));
});
await t("صفقة قديمة (انرسلت قبل النظام الجديد، بدون معرّف محفوظ): التحديث رسالة عادية بسطر يعرّف الصفقة، والأحداث القديمة ما تنرسل", async () => {
  const nowS = Math.floor(Date.now() / 1000), p3 = nowS - 40 * 60 - (nowS % 60);
  T.signals.push({ id: "XAU/USD|M5|LEG", sym: "XAU/USD", tf: "M5", side: "buy", sig_time: new Date((p3 - 300) * 1000).toISOString(), entry: 3300, sl: 3295, tp1: 3305, tp2: 3310, tp3: 3315, order_type: "market", status: "open", tg_sent: 1, published_at: new Date(p3 * 1000).toISOString(), created_at: new Date(p3 * 1000).toISOString(), be_alert_at: null, closed_at: null });
  const nowM = nowS - (nowS % 60), bb = [];
  for (let k = p3; k < nowM - 120; k += 60) bb.push([k, 3299.8, 3300, 3299.6, 3299.8, 0.3]);
  bb.push([nowM - 120, 3299.8, 3306.2, 3299.6, 3305.8, 0.3]); bb.push([nowM - 60, 3305.8, 3306, 3305.5, 3305.7, 0.3]);
  const before = tgSent.length; await E.feedOnce({ sym: "XAU/USD", bars: bb }, "FEEDKEY");
  const nw = tgSent.slice(before).filter(m => m.text.includes("M5"));
  assert.equal(nw.length, 2); assert.ok(nw.every(m => !m.reply_parameters && m.text.startsWith("🟢 GOLD BUY | XAUUSD · ⏱ M5 · Entry: <code>3300.00</code>\n\n🥇 TP1 HIT ✅")), nw.map(m => m.text).join("|"));
  // حدث أقدم من 15 دقيقة لصفقة قديمة ما ينرسل (حتى ما يتكرر شي أرسله المحرك القديم)
  const p4 = nowS - 90 * 60 - (nowS % 60); T.signals.push({ ...T.signals.at(-1), id: "XAU/USD|M5|LEG2", side: "sell", sl: 3305, tp1: 3295, tp2: 3290, tp3: 3285, sig_time: new Date((p4 - 300) * 1000).toISOString(), published_at: new Date(p4 * 1000).toISOString(), created_at: new Date(p4 * 1000).toISOString() });
  const b2 = []; for (let k = p4; k < nowM; k += 60) b2.push(k === p4 + 600 ? [k, 3300, 3300.1, 3294.0, 3294.2, 0.3] : [k, 3296, 3296.2, 3295.6, 3296, 0.3]);
  const c2 = tgSent.length; await E.feedOnce({ sym: "XAU/USD", bars: b2 }, "FEEDKEY");
  assert.equal(tgSent.slice(c2).filter(m => m.text.includes("SELL | XAUUSD · ⏱ M5")).length, 0);
});
await t("صفقة أقدم من تغطية شموع M1 (~3.4 أيام): ما يصرف أي طلب Twelve Data عليها", async () => {
  T.signals.length = 0; const nowS = Math.floor(Date.now() / 1000);
  T.signals.push({ id: "EUR/USD|M15|OLD", sym: "EUR/USD", tf: "M15", side: "sell", sig_time: new Date((nowS - 30 * 86400) * 1000).toISOString(), entry: 1.1, sl: 1.11, tp1: 1.09, tp2: 1.08, tp3: 1.07, order_type: "market", status: "open", tg_sent: 1, published_at: new Date((nowS - 30 * 86400) * 1000).toISOString(), created_at: new Date((nowS - 30 * 86400) * 1000).toISOString(), be_alert_at: null, closed_at: null });
  const c = Object.fromEntries(T.config.map(x => [x.key, x.value])); c.tg_watch_budget = "300"; const b = tdCalls;
  const r = await E.watchOnce({ cfg: c, ignoreClosed: true }); assert.equal(tdCalls, b); assert.equal(r.requests, 0);
});
console.log(`${n} passed`);
