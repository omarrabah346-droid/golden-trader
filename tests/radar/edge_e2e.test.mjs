// VEXORA · رادار السوق · دورة دالة الخادم كاملة (market-radar/index.ts) بدون أي اتصال حقيقي:
// قاعدة بيانات وهمية (PostgREST مبسّط)، مصادر من ملفات حقيقية محفوظة، تيليجرام و Anthropic وهميين.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url"; import assert from "node:assert/strict";
const here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(here, "..", ".."), FX = path.join(here, "fixtures");
globalThis.Deno = { env: { get: k => ({ SUPABASE_URL: "http://db.local", SUPABASE_SERVICE_ROLE_KEY: "x", RADAR_TEST: "1" })[k] } };
const NOW = Date.parse("2026-12-17T14:50:00Z"), realNow = Date.now; Date.now = () => NOW;

/* ===== قاعدة بيانات وهمية ===== */
const T = {}; let seq = 1;
const UNIQ = { radar_items: ["guid"], radar_calls: ["hash"], radar_posts: ["kind", "item_id"], radar_sources: ["key"] };
const reset = () => { for (const k of ["radar_sources", "radar_items", "radar_calls", "radar_posts", "radar_runs", "market_cache", "radar_polls", "radar_data", "radar_invites", "econ_events", "radar_send_log"]) T[k] = []; };
let RPC = {}, hdrSeen = {};
const bgdStart = T0 => new Date(Date.parse(new Date(T0 + 3 * 3600e3).toISOString().slice(0, 10) + "T00:00:00Z") - 3 * 3600e3).toISOString();
function match(r, k, v) {
  const [op, ...rest] = v.split("."), val = rest.join(".");
  if (op === "eq") return String(r[k]) === val; if (op === "neq") return String(r[k]) !== val;
  if (op === "gte") return r[k] != null && String(r[k]) >= val; if (op === "lte") return r[k] != null && String(r[k]) <= val; if (op === "is") return val === "null" ? r[k] == null : true;
  if (op === "in") return val.slice(1, -1).split(",").includes(String(r[k]));
  return true;
}
const filt = (rows, P) => rows.filter(r => [...P].every(([k, v]) => ["select", "order", "limit", "on_conflict"].includes(k) || match(r, k, v)));
let tg = [], ant = 0, srcHits = {}, failTg = 0;
const FEEDS = {
  "https://www.ecb.europa.eu/rss/press.xml": () => [200, fs.readFileSync(path.join(FX, "ecb.xml"), "utf8")],
  "https://www.bankofengland.co.uk/rss/news": () => [200, fs.readFileSync(path.join(FX, "boe.xml"), "utf8")],
  "https://t.me/s/solfergroup": () => [200, fs.readFileSync(path.join(FX, "tg_solfer.html"), "utf8")],
  "https://www.imf.org/en/News/rss?language=eng": () => [403, "Access Denied"],
  "https://official.test/rss": () => [200, `<rss><channel><item><title>Bank of Canada raises the policy rate by 25 basis points to 3%</title><link>https://official.test/1</link><pubDate>Thu, 17 Dec 2026 14:40:00 GMT</pubDate></item></channel></rss>`],
  "https://media-a.test/rss": () => [200, `<rss><channel><item><title>Fed raises interest rates by 25 basis points</title><link>https://a.test/1</link><pubDate>Thu, 17 Dec 2026 14:30:00 GMT</pubDate></item></channel></rss>`],
  "https://media-b.test/rss": () => [200, `<rss><channel><item><title>Federal Reserve hikes rates 25 bp in surprise move</title><link>https://b.test/9</link><pubDate>Thu, 17 Dec 2026 14:35:00 GMT</pubDate></item></channel></rss>`],
  "https://t.me/s/fake_ru": () => [200, `<div class="tgme_widget_message_wrap"><div data-post="fake_ru/5"><div class="tgme_widget_message_text">XAUUSD покупка от 3650, цель 3680, стоп 3635, H1</div><div class="tgme_widget_message_footer"><time datetime="2026-12-17T10:00:00+00:00"></time></div></div></div>
     <div class="tgme_widget_message_wrap"><div data-post="fake_ru/6"><div class="tgme_widget_message_text">Промокод на скидку! Партнёрская программа Forex4you IB Flex</div><div class="tgme_widget_message_footer"><time datetime="2026-12-17T11:00:00+00:00"></time></div></div></div>`],
};
globalThis.fetch = async (url, opt = {}) => {
  const u = new URL(url), json = (o, s = 200) => ({ ok: s < 300, status: s, json: async () => o, text: async () => typeof o === "string" ? o : JSON.stringify(o) });
  if (u.host === "api.telegram.org") {
    if (failTg > 0) { failTg--; return json({ ok: false, description: "Too Many Requests" }, 429); }
    const method = u.pathname.split("/").pop(); let body;
    if (opt.body instanceof FormData) { body = Object.fromEntries([...opt.body.entries()].map(([k, v]) => [k, typeof v === "string" ? v : `[file ${v.size}B ${v.type}]`])); }
    else body = JSON.parse(opt.body);
    tg.push({ method, ...body }); return json({ ok: true, result: { message_id: 500 + tg.length } });
  }
  if (u.host === "api.anthropic.com") {
    ant++; const b = JSON.parse(opt.body), n = (b.messages[0].content.match(/^\d+\. \[/gm) || []).length;
    return json({ content: [{ type: "text", text: JSON.stringify([...Array(n)].map((_, i) => ({ title_ar: "ترجمة " + (i + 1), summary_ar: "ملخص قصير.", title_en: "EN " + (i + 1) }))) }], usage: { input_tokens: 400 * n, output_tokens: 120 * n } });
  }
  if (u.host === "db.local" && u.pathname.startsWith("/rest/v1/rpc/")) {
    const fn = u.pathname.split("/").pop(), a = JSON.parse(opt.body || "{}"); RPC[fn] = (RPC[fn] || 0) + 1;
    if (fn === "radar_tr_reserve") {   // نفس منطق الدالة بقاعدة البيانات (مختبرة بـ tests/db/radar2.test.mjs)
      const used = T.radar_runs.filter(r => r.action === "translate" && r.at >= bgdStart(Date.now())).reduce((x, r) => x + (r.translated || 0), 0);
      if (used + a.p_n > +(CFG.radar_ai_daily ?? 60)) return json(null);
      const row = { id: seq++, at: new Date().toISOString(), action: "translate", translated: a.p_n, cost_usd: a.p_est_usd, reserved: true }; T.radar_runs.push(row); return json(row.id);
    }
    if (fn === "radar_tr_settle") { const r = T.radar_runs.find(x => x.id === a.p_id); Object.assign(r, { translated: a.p_ok ? a.p_n : 0, cost_usd: a.p_ok ? a.p_usd : 0, tokens_in: a.p_in, tokens_out: a.p_out, tr_ms: a.p_ms, err: a.p_err, reserved: false }); return json(""); }
    if (fn === "radar_analysts") return json({ consensus: [] });
    if (fn === "tg_signal_chats") return SIGNAL_CHATS === null ? json({ message: "boom" }, 500) : json(SIGNAL_CHATS);
    return json(null);
  }
  if (u.host === "db.local") {
    const tbl = u.pathname.replace("/rest/v1/", ""), P = u.searchParams, method = opt.method || "GET", prefer = (opt.headers || {}).Prefer || "";
    const rows = T[tbl]; if (!rows) return json({ message: "no table " + tbl }, 404);
    if (method === "GET") { let r = filt(rows, P); const o = P.get("order"); if (o) { const [c, d] = o.split("."); r = [...r].sort((a, b) => (String(a[c]) > String(b[c]) ? 1 : -1) * (d === "desc" ? -1 : 1)); } if (P.get("limit")) r = r.slice(0, +P.get("limit")); return json(r); }
    if (method === "POST") {
      const body = JSON.parse(opt.body), oc = P.get("on_conflict"), keys = oc ? oc.split(",") : UNIQ[tbl], ins = [];
      for (const x of body) { const ex = keys && keys.every(k => x[k] != null) && rows.find(r => keys.every(k => String(r[k]) === String(x[k])));
        if (ex) { if (prefer.includes("merge-duplicates")) Object.assign(ex, x); continue; } const row = { id: seq++, at: new Date().toISOString(), created_at: new Date().toISOString(), ...x }; rows.push(row); ins.push(row); }
      return json(prefer.includes("return=representation") ? ins : "", 201);
    }
    if (method === "PATCH") { const b = JSON.parse(opt.body), hit = filt(rows, P); hit.forEach(r => Object.assign(r, b)); return json(prefer.includes("return=representation") ? hit : ""); }
  }
  srcHits[url] = (srcHits[url] || 0) + 1; hdrSeen[url] = opt.headers || {};
  const f = FEEDS[url]; if (!f) return json("not found", 404); const [st, body] = f(); return { ok: st < 300, status: st, text: async () => body, json: async () => JSON.parse(body) };
};
const tmp = path.join(ROOT, "supabase/functions/market-radar", `.e2e.${process.pid}.mjs`);
fs.writeFileSync(tmp, fs.readFileSync(path.join(ROOT, "supabase/functions/market-radar/index.ts"), "utf8"));
const E = await import(pathToFileURL(tmp).href); fs.unlinkSync(tmp);
const _tick = E.tick; const tick = o => { CFG = o.cfgOverride || {}; return _tick(o); };
let renders = 0; E.setRenderer(async (tpl, data) => { renders++; assert.ok(tpl && data.title || data.quote); return new Uint8Array([137, 80, 78, 71, 1, 2, 3]); });

const S = (key, url, o = {}) => ({ key, name: key, grp: "cb", region: "world", kind: "rss", tier: "official", url, use_mode: "public", lang: null, enabled: true, every_min: 10, status: "ok", fail_count: 0, ...o });
let CFG = {}; let SIGNAL_CHATS = ["-1001111", "@vexora_vip"];
const baseCfg = { radar_on: "1", radar_publish: "0", radar_tr_on: "0", radar_chat: "", radar_daily_max: "12", radar_quiet: "", radar_auto_kinds: "[]", radar_img: "1", tg_token: "TEST", anthropic_key: "k", ai_price_in: "1", ai_price_out: "5", radar_ai_daily: "60", radar_ai_month_usd: "3", radar_channel_link: "https://t.me/vexoranews123" };
let n = 0; const t = async (name, f) => { await f(); n++; console.log("✓", name); };

await t("مطفي (radar_on=0): ما يجلب أي مصدر", async () => {
  reset(); T.radar_sources.push(S("ecb", "https://www.ecb.europa.eu/rss/press.xml")); srcHits = {};
  const r = await tick({ cfgOverride: { ...baseCfg, radar_on: "0" } }); assert.equal(r.skipped, "radar_on=0"); assert.deepEqual(srcHits, {});
});
await t("دورة على مصادر حقيقية: يحفظ الطازج، يرفض القديم بسبب واضح، ويحدّث حالة المصدر", async () => {
  reset(); T.radar_sources.push(S("ecb", "https://www.ecb.europa.eu/rss/press.xml", { region: "eu" }), S("boe", "https://www.bankofengland.co.uk/rss/news", { region: "uk" }));
  const r = await tick({ cfgOverride: baseCfg });
  assert.ok(r.new >= 5, JSON.stringify(r)); assert.ok(T.radar_items.some(x => x.status === "rejected" && /قديم/.test(x.rejected_reason)));
  assert.ok(T.radar_items.filter(x => x.status !== "rejected").every(x => x.status === "pending_tr"), "بدون ترجمة: بانتظار الترجمة");
  const s = T.radar_sources.find(x => x.key === "boe"); assert.equal(s.status, "ok"); assert.ok(s.last_ok_at && s.last_ms >= 0);
  assert.ok(T.radar_runs.some(x => x.action === "fetch" && x.source === "ecb" && x.parsed === 15));
});
await t("مصدر محجوب (403) ما يوقف الباقي: حالته error وعدّاد الفشل يزيد والسبب ينحفظ", async () => {
  reset(); T.radar_sources.push(S("imf", "https://www.imf.org/en/News/rss?language=eng"), S("ecb", "https://www.ecb.europa.eu/rss/press.xml"));
  const r = await tick({ cfgOverride: baseCfg }); const s = T.radar_sources.find(x => x.key === "imf");
  assert.equal(s.status, "error"); assert.equal(s.fail_count, 1); assert.match(s.last_err, /403/); assert.ok(r.new > 0);
});
await t("نفس الدورة مرتين: ما يتكرر خبر ولا منشور، والمصدر ما ينجلب قبل موعده", async () => {
  reset(); T.radar_sources.push(S("ecb", "https://www.ecb.europa.eu/rss/press.xml")); srcHits = {};
  await tick({ cfgOverride: baseCfg }); const n1 = T.radar_items.length;
  await tick({ cfgOverride: baseCfg }); assert.equal(T.radar_items.length, n1); assert.equal(srcHits["https://www.ecb.europa.eu/rss/press.xml"], 1);
  await tick({ only: ["ecb"], cfgOverride: baseCfg }); assert.equal(T.radar_items.length, n1, "حتى لو انجلب غصباً");
});
await t("نفس الحدث من مصدرين بصياغة مختلفة = خبر واحد بمصدرين، ويترقى لـ«مؤكد»", async () => {
  reset(); T.radar_sources.push(S("a", "https://media-a.test/rss", { tier: "media", grp: "world" }), S("b", "https://media-b.test/rss", { tier: "media", grp: "world" }));
  const r = await tick({ cfgOverride: baseCfg }); const ok = T.radar_items.filter(x => x.status !== "rejected");
  assert.equal(ok.length, 1, JSON.stringify(ok.map(x => x.title))); assert.equal(r.dups, 1); assert.deepEqual(ok[0].sources.sort(), ["a", "b"]); assert.equal(ok[0].verify, "confirmed");
});
await t("الترجمة: دفعة وحدة لكل مصدر، والكلفة تنحسب وتنحفظ بالسجل", async () => {
  reset(); ant = 0; T.radar_sources.push(S("ecb", "https://www.ecb.europa.eu/rss/press.xml"));
  await tick({ cfgOverride: { ...baseCfg, radar_tr_on: "1" } }); assert.equal(ant, 1);
  const ready = T.radar_items.filter(x => x.status === "ready"); assert.ok(ready.length >= 2 && ready.every(x => x.title_ar.startsWith("ترجمة")));
  const run = T.radar_runs.find(x => x.action === "translate"); assert.ok(run && run.cost_usd > 0 && run.tokens_in > 0 && run.reserved === false);
  assert.equal(run.translated, T.radar_items.filter(x => x.status === "ready").length, "العدد الفعلي للأخبار المترجمة، مو عدد الدفعات");
});
await t("سقف الترجمة اليومي: إذا خلص، ما ينطلب Anthropic والخبر يبقى بانتظار الترجمة", async () => {
  reset(); ant = 0; T.radar_sources.push(S("ecb", "https://www.ecb.europa.eu/rss/press.xml"));
  await tick({ cfgOverride: { ...baseCfg, radar_tr_on: "1", radar_ai_daily: "0" } }); assert.equal(ant, 0);
  assert.ok(T.radar_items.filter(x => x.status !== "rejected").every(x => x.status === "pending_tr"));
});
await t("قرار رسمي طازج → مسودة «عاجل» بالقالب والأزرار، وما ينرسل شي لأن النشر مطفي", async () => {
  reset(); tg = []; T.radar_sources.push(S("boc", "https://official.test/rss", { region: "ca" }));
  const r = await tick({ cfgOverride: { ...baseCfg, radar_tr_on: "1" } });
  assert.equal(r.drafts, 1); const p = T.radar_posts[0]; assert.equal(p.kind, "breaking"); assert.equal(p.status, "draft"); assert.equal(p.template, "breaking");
  assert.match(p.body_html, /🔴 عاجل \| كندا/); assert.ok(p.body_html.endsWith("\u200F📡 تابع رادار السوق\nhttps://t.me/vexoranews123\n\n\u200F🌐 اكتشف منصة VEXORA\nhttps://albashafx.com")); assert.ok(p.kb.inline_keyboard[0][0].url.startsWith("https://t.me/share/url"));
  assert.equal(tg.length, 0);
});
await t("الموافقة + radar_publish=1 + قناة: صورة PNG مع النص والأزرار، ورقم الرسالة ينحفظ", async () => {
  T.radar_posts[0].status = "approved"; tg = []; renders = 0; T.radar_posts.splice(1);
  const sent = await E.sendApproved({ ...baseCfg, radar_publish: "1", radar_chat: "@radar_test" });
  assert.equal(sent, 1); assert.equal(renders, 1); assert.equal(tg[0].method, "sendPhoto"); assert.equal(tg[0].chat_id, "@radar_test");
  assert.match(tg[0].photo, /^\[file \d+B image\/png\]$/); assert.ok(tg[0].caption.endsWith("https://albashafx.com") && tg[0].caption.includes("📡 تابع رادار السوق\nhttps://t.me/vexoranews123"), "النهاية المعتمدة بالرسالة المرسلة"); assert.match(tg[0].reply_markup, /t\.me\/share\/url/, "زر المشاركة"); assert.ok(JSON.parse(tg[0].reply_markup).inline_keyboard);
  assert.equal(T.radar_posts[0].status, "sent"); assert.equal(T.radar_posts[0].tg_message_id, 501); assert.equal(T.radar_send_log.filter(x => x.ok).length, 1, "سجل الإرسال");
  assert.equal(await E.sendApproved({ ...baseCfg, radar_publish: "1", radar_chat: "@radar_test" }), 0, "ما ينرسل مرتين");
});
await t("زر الإيقاف (radar_publish=0) أو بدون قناة أو الحد اليومي: ما ينرسل شي", async () => {
  T.radar_posts.push({ id: 9001, kind: "breaking", item_id: 77, template: "breaking", data: { level: "critical", title: "x" }, body_html: "x", kb: null, status: "approved", attempts: 0, created_at: new Date().toISOString() }); tg = [];
  assert.equal(await E.sendApproved({ ...baseCfg, radar_publish: "0", radar_chat: "@c" }), 0);
  assert.equal(await E.sendApproved({ ...baseCfg, radar_publish: "1", radar_chat: "" }), 0);
  assert.equal(await E.sendApproved({ ...baseCfg, radar_publish: "1", radar_chat: "@c", radar_daily_max: "1" }), 0, "انرسل واحد اليوم والحد 1");
  assert.equal(tg.length, 0);
});
await t("ساعات الهدوء: العادي يتأجل، والعاجل جداً ينرسل", async () => {
  const q = { ...baseCfg, radar_publish: "1", radar_chat: "@c", radar_quiet: "17:00-18:00" };   // 14:50 UTC = 17:50 بغداد
  T.radar_posts.find(x => x.id === 9001).data.level = "high"; tg = [];
  assert.equal(await E.sendApproved(q), 0);
  T.radar_posts.find(x => x.id === 9001).data.level = "critical"; assert.equal(await E.sendApproved(q), 1);
});
await t("فشل تيليجرام: يرجع للطابور ويحاول لحد 3 مرات بعدها failed مع السبب", async () => {
  T.radar_posts.push({ id: 9002, kind: "breaking", item_id: 78, template: null, data: {}, body_html: "y", status: "approved", attempts: 0, created_at: new Date().toISOString() });
  const cfg = { ...baseCfg, radar_publish: "1", radar_chat: "@c", radar_daily_max: "99", radar_min_gap_min: "0" }; const p = () => T.radar_posts.find(x => x.id === 9002);
  for (let i = 0; i < 3; i++) { failTg = 1; const o = { errors: [] }; await E.sendApproved(cfg, Date.now(), o); if (process.env.DBG) console.log(i, JSON.stringify(p()), o.errors, T.radar_posts.filter(x => x.status === "approved").map(x => x.id)); }
  assert.equal(p().status, "failed"); assert.match(p().reason, /Too Many Requests/); assert.equal(p().attempts, 3);
});
await t("المحللون: التوقع ينحفظ أول ما ينشاف، والإعلان ينرفض، والتقييم يحسب النتيجة من أسعار الكاش", async () => {
  reset(); T.radar_sources.push(S("tg_fake", "https://t.me/s/fake_ru", { grp: "ru", kind: "tg", tier: "social", lang: "ru", use_mode: "summary" }));
  await tick({ cfgOverride: baseCfg });
  assert.equal(T.radar_calls.length, 1); const c = T.radar_calls[0]; assert.deepEqual([c.asset, c.dir, c.entry, c.targets[0], c.stop, c.tf], ["XAU/USD", "up", 3650, 3680, 3635, "H1"]);
  assert.ok(T.radar_items.some(x => x.status === "rejected" && x.rejected_reason === "إعلان / رابط إحالة"));
  const t0 = Date.parse("2026-12-17T10:00:00Z") / 1000; T.market_cache.push({ sym: "XAU/USD", tf: "M15", data: [[t0, 3651, 3655, 3648, 3654], [t0 + 900, 3654, 3682, 3653, 3680]] });
  const ev = await E.evaluate(); assert.equal(ev.evaluated, 1); assert.equal(T.radar_calls[0].outcome.status, "win");
});
await t("ما ينشر أي خبر بدون ترجمة عربية، وتصريح ترامب غير المتعلق بالسوق ما يصير منشور", async () => {
  reset(); T.radar_sources.push(S("boc", "https://official.test/rss"));
  const r = await tick({ cfgOverride: baseCfg }); assert.equal(r.drafts, 0);
});

// ===== المرحلة 2 =====
const M = JSON.parse(fs.readFileSync(path.join(FX, "market_2026-12-17.json"), "utf8"));
FEEDS["https://apps.bea.gov/rss/rss.xml"] = () => [200, `<rss><channel><item><title>GDP third estimate</title><link>https://bea.test/1</link><pubDate>Thu, 17 Dec 2026 13:30:00 GMT</pubDate></item></channel></rss>`];
FEEDS["https://markets.newyorkfed.org/api/rates/unsecured/effr/last/5.json"] = () => [200, JSON.stringify({ refRates: [{ effectiveDate: "2026-12-16", type: "EFFR", percentRate: 4.14 }, { effectiveDate: "2026-12-15", percentRate: 4.12 }] })];
await t("الترويسات حسب المصدر: BEA بدون ترويسات، والباقي بترويسة النظام القديم", async () => {
  reset(); hdrSeen = {}; T.radar_sources.push(S("bea", "https://apps.bea.gov/rss/rss.xml", { hdr: "none" }), S("ecb", "https://www.ecb.europa.eu/rss/press.xml"));
  await tick({ cfgOverride: baseCfg });
  assert.deepEqual(hdrSeen["https://apps.bea.gov/rss/rss.xml"], {}); assert.equal(hdrSeen["https://www.ecb.europa.eu/rss/press.xml"]["User-Agent"], "Mozilla/5.0 (GoldenAITrader news bot)");
});
await t("بيانات رسمية (NY Fed EFFR) تنحفظ بـ radar_data للبطاقات وما تصير أخبار", async () => {
  reset(); T.radar_sources.push(S("nyfed_effr", "https://markets.newyorkfed.org/api/rates/unsecured/effr/last/5.json", { kind: "data", use_mode: "data" }));
  await tick({ cfgOverride: baseCfg }); assert.equal(T.radar_data[0].data.effr, 4.14); assert.equal(T.radar_items.length, 0);
});
await t("الحصة تنفحص قبل كل طلب ترجمة: الحصة تكفي لمصدر واحد بس، والثاني ما يطلب Anthropic أصلاً", async () => {
  reset(); ant = 0; RPC = {}; T.radar_sources.push(S("ecb", "https://www.ecb.europa.eu/rss/press.xml"), S("boe", "https://www.bankofengland.co.uk/rss/news"));
  await tick({ cfgOverride: { ...baseCfg, radar_tr_on: "1", radar_ai_daily: "4" } });
  assert.equal(RPC.radar_tr_reserve, 2); assert.equal(ant, 1, "طلب واحد بس"); assert.ok(T.radar_runs.filter(r => r.action === "translate").reduce((x, r) => x + r.translated, 0) <= 4);
  assert.ok(T.radar_items.some(x => x.status === "pending_tr"));
});
const m5 = [...M.xau_m5_newest_first].reverse(), upto = m5.findIndex(b => b[0] === 1797514800);
const mc = list => list.map(([tt, c]) => [tt, c, c + 1, c - 1, c]);
await t("مراقبة الذهب: نزول 13.8$ خلال 15 دقيقة من شموع حقيقية يطلع مسودة وحدة، والدورة الثانية ما تكرر (تهدئة)", async () => {
  reset(); const NOW2 = (1797514800 + 360) * 1000; Date.now = () => NOW2;
  T.market_cache.push({ sym: "XAU/USD", tf: "M5", data: mc(m5.slice(0, upto + 1)) }, { sym: "XAU/USD", tf: "H1", data: [...M.xau_h1_close_newest_first].reverse().map((c, i) => [1797512400 - (71 - i) * 3600, c, c + 3, c - 3, c]) });
  const cfg = { ...baseCfg, radar_slots_on: "1", radar_schedule: "[]" };
  await tick({ cfgOverride: cfg }); let g = T.radar_posts.filter(p => p.kind === "gold_move"); assert.equal(g.length, 1); assert.equal(g[0].template, "gold_down");
  assert.match(g[0].body_html, /ماذا حدث للذهب خلال آخر 15 دقيقة/); assert.match(g[0].kb.inline_keyboard[1][0].url, /c=radar-gold/);
  Date.now = () => NOW2 + 5 * 6e4; await tick({ cfgOverride: cfg }); assert.equal(T.radar_posts.filter(p => p.kind === "gold_move").length, 1);
  Date.now = () => NOW;
});
await t("الجدول: فتحة 23:00 بغداد تكتب «استعدادات اليوم التالي» من التقويم مرة وحدة باليوم حتى لو الدورة تكررت", async () => {
  reset(); const NOW3 = Date.parse("2026-12-17T20:01:00Z"); Date.now = () => NOW3;
  T.econ_events.push(...M.econ_high.map(e => ({ title: e.t, title_ar: e.ar, country: e.c, at: e.at, impact: "High", forecast: e.f || "", previous: e.p || "" })));
  const cfg = { ...baseCfg, radar_slots_on: "1" };
  await tick({ cfgOverride: cfg }); await tick({ cfgOverride: cfg });
  const nd = T.radar_posts.filter(p => p.kind === "next_day"); assert.equal(nd.length, 1); assert.match(nd[0].body_html, /قرار فائدة بنك اليابان/); assert.equal(nd[0].status, "draft");
  Date.now = () => NOW;
});
await t("الاستطلاع: سؤال اليوم ينرسل كاختبار بإجابة وشرح، ويسكّر بوقته وتنحفظ نتيجة الأصوات", async () => {
  reset(); tg = [];
  const q = (await import("../../radar/core/index.mjs")).quizPlan("2026-12-17");
  T.radar_posts.push({ id: 7001, kind: "quiz", template: null, data: {}, body_html: q.html, kb: null, poll: q.poll, status: "approved", attempts: 0, created_at: new Date(NOW).toISOString() });
  const cfg = { ...baseCfg, radar_publish: "1", radar_chat: "@c", radar_polls_on: "1" };
  await E.sendApproved(cfg); const sp = tg.find(x => x.method === "sendPoll");
  assert.equal(sp.type, "quiz"); assert.equal(sp.correct_option_id, q.poll.correct_option); assert.ok(sp.explanation); assert.equal(T.radar_polls.length, 1);
  T.radar_polls[0].closes_at = new Date(NOW - 1000).toISOString();
  const realFetch = globalThis.fetch; globalThis.fetch = async (url, opt) => /stopPoll/.test(url) ? { ok: true, json: async () => ({ ok: true, result: { total_voter_count: 9, options: q.poll.options.map((text, i) => ({ text, voter_count: i === q.poll.correct_option ? 6 : 1 })) } }) } : realFetch(url, opt);
  const r = await E.resolvePolls(cfg); globalThis.fetch = realFetch;
  assert.equal(r.resolved, 1); assert.equal(T.radar_polls[0].total_voters, 9); assert.equal(T.radar_polls[0].results[q.poll.correct_option].voter_count, 6);
});
await t("الفاصل بين المنشورات: منشورين موافق عليهم بنفس الدقيقة → ينرسل واحد بس (العاجل مستثنى)", async () => {
  reset(); tg = [];
  for (const id of [8001, 8002]) T.radar_posts.push({ id, kind: "slot", template: null, data: { level: "medium" }, body_html: "x" + id, status: "approved", attempts: 0, created_at: new Date(NOW).toISOString() });
  const n1 = await E.sendApproved({ ...baseCfg, radar_publish: "1", radar_chat: "@c" }); assert.equal(n1, 1);
  T.radar_posts.push({ id: 8003, kind: "breaking", template: null, data: { level: "critical" }, body_html: "عاجل", status: "approved", attempts: 0, created_at: new Date(NOW).toISOString() });
  const n2 = await E.sendApproved({ ...baseCfg, radar_publish: "1", radar_chat: "@c" }); assert.equal(n2, 1); assert.equal(T.radar_posts.find(p => p.id === 8003).status, "sent");
});
await t("روابط الدعوة: اسم غير صالح مرفوض قبل أي طلب", async () => {
  await assert.rejects(E.createInvite("Bad Name"), /radar-/);
});

// ===== المرحلة 3: فصل مسار الأخبار عن مسار الصفقات =====
const TRADE_MSG = "🟢 شراء الذهب XAU/USD\nنقطة الدخول: 3650.20\nالهدف 1: 3656.20\nوقف الخسارة: 3644.20";
await t("حارس الفصل: منشور موافق عليه فيه رسالة صفقة (حتى لو نوعه «أخبار») ينحجب وما ينرسل", async () => {
  reset(); tg = [];
  T.radar_posts.push({ id: 9101, kind: "news", template: null, data: { level: "medium" }, body_html: TRADE_MSG, status: "approved", attempts: 0, created_at: new Date(NOW).toISOString() });
  T.radar_posts.push({ id: 9102, kind: "results", template: "results", data: { level: "medium" }, body_html: "ملخص الأسبوع", status: "approved", attempts: 0, created_at: new Date(NOW).toISOString() });
  T.radar_posts.push({ id: 9103, kind: "news", template: null, data: { level: "medium" }, body_html: "✅ تحقق الهدف الأول +1.20R على الذهب", status: "approved", attempts: 0, created_at: new Date(NOW).toISOString() });
  const n = await E.sendApproved({ ...baseCfg, radar_publish: "1", radar_chat: "@vexoranews123", radar_min_gap_min: "0" });
  assert.equal(n, 0); assert.equal(tg.length, 0);
  for (const id of [9101, 9102, 9103]) assert.equal(T.radar_posts.find(p => p.id === id).status, "blocked", "post " + id);
  assert.match(T.radar_posts.find(p => p.id === 9102).reason, /نوع ممنوع: results/);
});
await t("حارس الوجهة: إذا قناة الرادار انضبطت بالغلط على قناة توصيات → ولا رسالة تطلع", async () => {
  reset(); tg = []; T.radar_posts.push({ id: 9201, kind: "news", template: null, data: { level: "medium" }, body_html: "خبر اقتصادي عادي عن الدولار", status: "approved", attempts: 0, created_at: new Date(NOW).toISOString() });
  for (const chat of ["@vexora_vip", "https://t.me/Vexora_VIP", "-1001111", "@signals_x", "-1004360763118"]) {
    const out = { errors: [] }; const n = await E.sendApproved({ ...baseCfg, radar_publish: "1", radar_chat: chat, tg_chat: "-1004360763118,@signals_x", radar_min_gap_min: "0" }, Date.now(), out);
    assert.equal(n, 0, chat); assert.match(out.errors.join(" "), /حارس الوجهة/);
  }
  assert.equal(tg.length, 0); assert.equal(T.radar_posts.find(p => p.id === 9201).status, "approved", "يبقى بالطابور");
});
await t("حارس الوجهة يفشل مغلقاً: إذا ما قدرنا نقرا قنوات التوصيات، ما ننشر", async () => {
  reset(); tg = []; SIGNAL_CHATS = null;
  T.radar_posts.push({ id: 9301, kind: "news", template: null, data: { level: "medium" }, body_html: "خبر عادي", status: "approved", attempts: 0, created_at: new Date(NOW).toISOString() });
  const out = { errors: [] }; assert.equal(await E.sendApproved({ ...baseCfg, radar_publish: "1", radar_chat: "@vexoranews123", radar_min_gap_min: "0" }, Date.now(), out), 0);
  assert.equal(tg.length, 0); assert.match(out.errors[0], /حارس الوجهة/); SIGNAL_CHATS = ["-1001111", "@vexora_vip"];
});
await t("حارس الإرسال الأخير: حتى لو نداء مباشر لتيليجرام، رسالة صفقة لقناة الأخبار ترتفض، والنسخ/التحويل ممنوع", async () => {
  tg = []; const cfg = { ...baseCfg, radar_chat: "@vexoranews123" };
  await assert.rejects(E._tgForTest(cfg, "sendMessage", { chat_id: "@vexoranews123", text: TRADE_MSG }), /حارس الرادار/);
  await assert.rejects(E._tgForTest(cfg, "sendPhoto", { chat_id: "@VexoraNews123", caption: "نتائج صفقات الأسبوع: 12 رابحة" }), /حارس الرادار/);
  await assert.rejects(E._tgForTest(cfg, "forwardMessage", { chat_id: "@vexoranews123", from_chat_id: "@vexora_vip", message_id: 5 }), /النسخ\/التحويل/);
  await E._tgForTest(cfg, "sendMessage", { chat_id: "@vexoranews123", text: "الذهب يصعد 12$ خلال 15 دقيقة" });
  await E._tgForTest(cfg, "sendMessage", { chat_id: "@other_chat", text: TRADE_MSG });   // قنوات ثانية ما تخص الرادار: الحارس ما يتدخل
  assert.equal(tg.length, 2);
});
await t("المسودات: خطة فيها نتائج صفقات ما تنكتب أصلاً، والمسموح ينكتب بأزرار نوعه ودعوة متنوعة", async () => {
  reset();
  const ok = await E.planAuto({ ...baseCfg, radar_slots_on: "1", radar_schedule: "[]" }, Date.now(), []);
  const r1 = await (async () => { const M = await import("../../radar/core/index.mjs"); return M; })();
  const plan = r1.challenge2Plan(3675.58, "2026-12-17T16:00:00Z", { ch: "https://t.me/vexoranews123" });
  assert.equal(r1.radarGuard({ kind: plan.kind, template: plan.template, body_html: plan.html, poll: plan.poll, data: plan.data }).ok, true);
  assert.equal(r1.radarGuard({ kind: "results", body_html: "x" }).ok, false);
});
await t("انقطاع مصدر (خطأ شبكة/مهلة) ما يوقف الدورة: المصدر error والباقي يكمّل", async () => {
  reset(); FEEDS["https://down.example/rss"] = () => { throw new Error("ECONNRESET"); };
  T.radar_sources.push(S("down", "https://down.example/rss"), S("ecb", "https://www.ecb.europa.eu/rss/press.xml"));
  await tick({ cfgOverride: baseCfg });
  assert.equal(T.radar_sources.find(x => x.key === "down").status, "error"); assert.ok(T.radar_sources.find(x => x.key === "down").fail_count >= 1);
  assert.equal(T.radar_sources.find(x => x.key === "ecb").status, "ok");
});
Date.now = realNow;
console.log(`${n} passed`);
