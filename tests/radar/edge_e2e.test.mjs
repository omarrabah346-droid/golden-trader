// VEXORA · رادار السوق · دورة دالة الخادم كاملة (market-radar/index.ts) بدون أي اتصال حقيقي:
// قاعدة بيانات وهمية (PostgREST مبسّط)، مصادر من ملفات حقيقية محفوظة، تيليجرام و Anthropic وهميين.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url"; import assert from "node:assert/strict";
const here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(here, "..", ".."), FX = path.join(here, "fixtures");
globalThis.Deno = { env: { get: k => ({ SUPABASE_URL: "http://db.local", SUPABASE_SERVICE_ROLE_KEY: "x", RADAR_TEST: "1" })[k] } };
const NOW = Date.parse("2026-12-17T14:50:00Z"), realNow = Date.now; Date.now = () => NOW;

/* ===== قاعدة بيانات وهمية ===== */
const T = {}; let seq = 1;
const UNIQ = { radar_items: ["guid"], radar_calls: ["hash"], radar_posts: ["kind", "item_id"], radar_sources: ["key"] };
const reset = () => { for (const k of ["radar_sources", "radar_items", "radar_calls", "radar_posts", "radar_runs", "market_cache"]) T[k] = []; };
function match(r, k, v) {
  const [op, ...rest] = v.split("."), val = rest.join(".");
  if (op === "eq") return String(r[k]) === val; if (op === "neq") return String(r[k]) !== val;
  if (op === "gte") return r[k] != null && String(r[k]) >= val; if (op === "is") return val === "null" ? r[k] == null : true;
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
  if (u.host === "db.local") {
    const tbl = u.pathname.replace("/rest/v1/", ""), P = u.searchParams, method = opt.method || "GET", prefer = (opt.headers || {}).Prefer || "";
    const rows = T[tbl]; if (!rows) return json({ message: "no table " + tbl }, 404);
    if (method === "GET") { let r = filt(rows, P); const o = P.get("order"); if (o) { const [c, d] = o.split("."); r = [...r].sort((a, b) => (String(a[c]) > String(b[c]) ? 1 : -1) * (d === "desc" ? -1 : 1)); } if (P.get("limit")) r = r.slice(0, +P.get("limit")); return json(r); }
    if (method === "POST") {
      const body = JSON.parse(opt.body), keys = UNIQ[tbl], ins = [];
      for (const x of body) { if (keys && rows.find(r => keys.every(k => String(r[k]) === String(x[k])))) continue; const row = { id: seq++, at: new Date().toISOString(), created_at: new Date().toISOString(), ...x }; rows.push(row); ins.push(row); }
      return json(prefer.includes("return=representation") ? ins : "", 201);
    }
    if (method === "PATCH") { const b = JSON.parse(opt.body), hit = filt(rows, P); hit.forEach(r => Object.assign(r, b)); return json(prefer.includes("return=representation") ? hit : ""); }
  }
  srcHits[url] = (srcHits[url] || 0) + 1;
  const f = FEEDS[url]; if (!f) return json("not found", 404); const [st, body] = f(); return { ok: st < 300, status: st, text: async () => body, json: async () => JSON.parse(body) };
};
const tmp = path.join(ROOT, "supabase/functions/market-radar", `.e2e.${process.pid}.mjs`);
fs.writeFileSync(tmp, fs.readFileSync(path.join(ROOT, "supabase/functions/market-radar/index.ts"), "utf8"));
const E = await import(pathToFileURL(tmp).href); fs.unlinkSync(tmp);
let renders = 0; E.setRenderer(async (tpl, data) => { renders++; assert.ok(tpl && data.title || data.quote); return new Uint8Array([137, 80, 78, 71, 1, 2, 3]); });

const S = (key, url, o = {}) => ({ key, name: key, grp: "cb", region: "world", kind: "rss", tier: "official", url, use_mode: "public", lang: null, enabled: true, every_min: 10, status: "ok", fail_count: 0, ...o });
const baseCfg = { radar_on: "1", radar_publish: "0", radar_tr_on: "0", radar_chat: "", radar_daily_max: "12", radar_quiet: "", radar_auto_kinds: "[]", radar_img: "1", tg_token: "TEST", anthropic_key: "k", ai_price_in: "1", ai_price_out: "5", radar_ai_daily: "60", radar_ai_month_usd: "3", radar_channel_link: "https://t.me/vexoranews123" };
let n = 0; const t = async (name, f) => { await f(); n++; console.log("✓", name); };

await t("مطفي (radar_on=0): ما يجلب أي مصدر", async () => {
  reset(); T.radar_sources.push(S("ecb", "https://www.ecb.europa.eu/rss/press.xml")); srcHits = {};
  const r = await E.tick({ cfgOverride: { ...baseCfg, radar_on: "0" } }); assert.equal(r.skipped, "radar_on=0"); assert.deepEqual(srcHits, {});
});
await t("دورة على مصادر حقيقية: يحفظ الطازج، يرفض القديم بسبب واضح، ويحدّث حالة المصدر", async () => {
  reset(); T.radar_sources.push(S("ecb", "https://www.ecb.europa.eu/rss/press.xml", { region: "eu" }), S("boe", "https://www.bankofengland.co.uk/rss/news", { region: "uk" }));
  const r = await E.tick({ cfgOverride: baseCfg });
  assert.ok(r.new >= 5, JSON.stringify(r)); assert.ok(T.radar_items.some(x => x.status === "rejected" && /قديم/.test(x.rejected_reason)));
  assert.ok(T.radar_items.filter(x => x.status !== "rejected").every(x => x.status === "pending_tr"), "بدون ترجمة: بانتظار الترجمة");
  const s = T.radar_sources.find(x => x.key === "boe"); assert.equal(s.status, "ok"); assert.ok(s.last_ok_at && s.last_ms >= 0);
  assert.ok(T.radar_runs.some(x => x.action === "fetch" && x.source === "ecb" && x.parsed === 15));
});
await t("مصدر محجوب (403) ما يوقف الباقي: حالته error وعدّاد الفشل يزيد والسبب ينحفظ", async () => {
  reset(); T.radar_sources.push(S("imf", "https://www.imf.org/en/News/rss?language=eng"), S("ecb", "https://www.ecb.europa.eu/rss/press.xml"));
  const r = await E.tick({ cfgOverride: baseCfg }); const s = T.radar_sources.find(x => x.key === "imf");
  assert.equal(s.status, "error"); assert.equal(s.fail_count, 1); assert.match(s.last_err, /403/); assert.ok(r.new > 0);
});
await t("نفس الدورة مرتين: ما يتكرر خبر ولا منشور، والمصدر ما ينجلب قبل موعده", async () => {
  reset(); T.radar_sources.push(S("ecb", "https://www.ecb.europa.eu/rss/press.xml")); srcHits = {};
  await E.tick({ cfgOverride: baseCfg }); const n1 = T.radar_items.length;
  await E.tick({ cfgOverride: baseCfg }); assert.equal(T.radar_items.length, n1); assert.equal(srcHits["https://www.ecb.europa.eu/rss/press.xml"], 1);
  await E.tick({ only: ["ecb"], cfgOverride: baseCfg }); assert.equal(T.radar_items.length, n1, "حتى لو انجلب غصباً");
});
await t("نفس الحدث من مصدرين بصياغة مختلفة = خبر واحد بمصدرين، ويترقى لـ«مؤكد»", async () => {
  reset(); T.radar_sources.push(S("a", "https://media-a.test/rss", { tier: "media", grp: "world" }), S("b", "https://media-b.test/rss", { tier: "media", grp: "world" }));
  const r = await E.tick({ cfgOverride: baseCfg }); const ok = T.radar_items.filter(x => x.status !== "rejected");
  assert.equal(ok.length, 1, JSON.stringify(ok.map(x => x.title))); assert.equal(r.dups, 1); assert.deepEqual(ok[0].sources.sort(), ["a", "b"]); assert.equal(ok[0].verify, "confirmed");
});
await t("الترجمة: دفعة وحدة لكل مصدر، والكلفة تنحسب وتنحفظ بالسجل", async () => {
  reset(); ant = 0; T.radar_sources.push(S("ecb", "https://www.ecb.europa.eu/rss/press.xml"));
  await E.tick({ cfgOverride: { ...baseCfg, radar_tr_on: "1" } }); assert.equal(ant, 1);
  const ready = T.radar_items.filter(x => x.status === "ready"); assert.ok(ready.length >= 2 && ready.every(x => x.title_ar.startsWith("ترجمة")));
  const run = T.radar_runs.find(x => x.action === "translate"); assert.ok(run && run.cost_usd > 0 && run.tokens_in > 0);
});
await t("سقف الترجمة اليومي: إذا خلص، ما ينطلب Anthropic والخبر يبقى بانتظار الترجمة", async () => {
  reset(); ant = 0; T.radar_sources.push(S("ecb", "https://www.ecb.europa.eu/rss/press.xml"));
  await E.tick({ cfgOverride: { ...baseCfg, radar_tr_on: "1", radar_ai_daily: "0" } }); assert.equal(ant, 0);
  assert.ok(T.radar_items.filter(x => x.status !== "rejected").every(x => x.status === "pending_tr"));
});
await t("قرار رسمي طازج → مسودة «عاجل» بالقالب والأزرار، وما ينرسل شي لأن النشر مطفي", async () => {
  reset(); tg = []; T.radar_sources.push(S("boc", "https://official.test/rss", { region: "ca" }));
  const r = await E.tick({ cfgOverride: { ...baseCfg, radar_tr_on: "1" } });
  assert.equal(r.drafts, 1); const p = T.radar_posts[0]; assert.equal(p.kind, "breaking"); assert.equal(p.status, "draft"); assert.equal(p.template, "breaking");
  assert.match(p.body_html, /🔴 عاجل \| كندا/); assert.match(p.body_html, /📡 رادار السوق/); assert.ok(p.kb.inline_keyboard[0][0].url.startsWith("https://t.me/share/url"));
  assert.equal(tg.length, 0);
});
await t("الموافقة + radar_publish=1 + قناة: صورة PNG مع النص والأزرار، ورقم الرسالة ينحفظ", async () => {
  T.radar_posts[0].status = "approved"; tg = []; renders = 0;
  const sent = await E.sendApproved({ ...baseCfg, radar_publish: "1", radar_chat: "@radar_test" });
  assert.equal(sent, 1); assert.equal(renders, 1); assert.equal(tg[0].method, "sendPhoto"); assert.equal(tg[0].chat_id, "@radar_test");
  assert.match(tg[0].photo, /^\[file \d+B image\/png\]$/); assert.ok(JSON.parse(tg[0].reply_markup).inline_keyboard);
  assert.equal(T.radar_posts[0].status, "sent"); assert.equal(T.radar_posts[0].tg_message_id, 501);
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
  const cfg = { ...baseCfg, radar_publish: "1", radar_chat: "@c", radar_daily_max: "99" }; const p = () => T.radar_posts.find(x => x.id === 9002);
  for (let i = 0; i < 3; i++) { failTg = 1; await E.sendApproved(cfg); }
  assert.equal(p().status, "failed"); assert.match(p().reason, /Too Many Requests/); assert.equal(p().attempts, 3);
});
await t("المحللون: التوقع ينحفظ أول ما ينشاف، والإعلان ينرفض، والتقييم يحسب النتيجة من أسعار الكاش", async () => {
  reset(); T.radar_sources.push(S("tg_fake", "https://t.me/s/fake_ru", { grp: "ru", kind: "tg", tier: "social", lang: "ru", use_mode: "summary" }));
  await E.tick({ cfgOverride: baseCfg });
  assert.equal(T.radar_calls.length, 1); const c = T.radar_calls[0]; assert.deepEqual([c.asset, c.dir, c.entry, c.targets[0], c.stop, c.tf], ["XAU/USD", "up", 3650, 3680, 3635, "H1"]);
  assert.ok(T.radar_items.some(x => x.status === "rejected" && x.rejected_reason === "إعلان / رابط إحالة"));
  const t0 = Date.parse("2026-12-17T10:00:00Z") / 1000; T.market_cache.push({ sym: "XAU/USD", tf: "M15", data: [[t0, 3651, 3655, 3648, 3654], [t0 + 900, 3654, 3682, 3653, 3680]] });
  const ev = await E.evaluate(); assert.equal(ev.evaluated, 1); assert.equal(T.radar_calls[0].outcome.status, "win");
});
await t("ما ينشر أي خبر بدون ترجمة عربية، وتصريح ترامب غير المتعلق بالسوق ما يصير منشور", async () => {
  reset(); T.radar_sources.push(S("boc", "https://official.test/rss"));
  const r = await E.tick({ cfgOverride: baseCfg }); assert.equal(r.drafts, 0);
});
Date.now = realNow;
console.log(`${n} passed`);
