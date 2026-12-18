// @ts-nocheck
// VEXORA · رادار السوق · دالة الخادم (Supabase Edge Function: market-radar)
// دورة واحدة (tick): جلب المصادر المفعّلة → قراءة → (ترجمة إذا مفعّلة) → تصنيف ومنع تكرار → حفظ → مسودات منشورات → إرسال الموافق عليها (بس إذا radar_publish = 1).
// ما تلمس المحرك ولا الصفقات ولا الناسخ ولا نظام الأخبار الحالي. كل شي مطفي افتراضياً.
// الملفات *.mjs بهذا المجلد نسخ مطابقة لـ radar/core و radar/studio (يتحقق منها tests/radar/edge_parity.test.mjs).
import * as R from "./radar-core.mjs";
import { renderSVG } from "./studio.mjs";
const { pickBackground, BG_BASE } = R;
export const RADAR_FN_VER = "market-radar-2026-12-18.3";

const SB = Deno.env.get("SUPABASE_URL"), SK = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const H = { apikey: SK, Authorization: "Bearer " + SK, "Content-Type": "application/json" };
export async function db(path, opt = {}) {
  const r = await fetch(SB + "/rest/v1/" + path, { ...opt, headers: { ...H, ...(opt.headers || {}) } });
  if (!r.ok) throw new Error("DB " + r.status + ": " + (await r.text()).slice(0, 200));
  const t = await r.text(); return t ? JSON.parse(t) : null;
}
async function getCfg() { const rows = await db("config?select=key,value&or=(key.like.radar_*,key.in.(engine_secret,tg_token,anthropic_key,ai_model,ai_price_in,ai_price_out,cf_account,cf_ai_token))"); const o = {}; (rows || []).forEach(r => o[r.key] = r.value); return o; }
const J = (v, d) => { try { return JSON.parse(v); } catch (_) { return d; } };
const num = (v, d) => { const x = parseFloat(v); return isFinite(x) ? x : d; };   // "0" لازم يبقى صفر (مو الافتراضي)
const now = () => Date.now();

/* ===== الجلب ===== */
// الترويسات حسب المصدر: legacy = نفس نظام الأخبار القديم (BLS و DOL و RBA تقبلها)، none = بدون (BEA و EIA ترفض أي User-Agent مخصص)
const HDR = { legacy: { "User-Agent": "Mozilla/5.0 (GoldenAITrader news bot)", Accept: "application/rss+xml, application/xml, text/xml" }, none: {} };
const urlFor = (s, T = now()) => s.url.replace("{YYYYMM}", new Date(T).toISOString().slice(0, 7).replace("-", ""));
async function fetchText(url, ms = 15000, hdr = "legacy") {
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), ms), t0 = now();
  try {
    const r = await fetch(url, { signal: ac.signal, headers: HDR[hdr] || HDR.legacy });
    const body = await r.text(); return { ok: r.ok, status: r.status, body: body.slice(0, 700000), ms: now() - t0 };
  } catch (e) { return { ok: false, status: 0, body: "", ms: now() - t0, err: e.name === "AbortError" ? "مهلة الاتصال" : String(e.message || e) }; }
  finally { clearTimeout(to); }
}

/* ===== الترجمة (Claude عبر مفتاح Anthropic الموجود) — دفعة وحدة لكل مصدر، بحد يومي وشهري ===== */
const TR_SYS = `أنت محرر أخبار اقتصادية عربي. لكل خبر: ترجم العنوان للعربية الفصحى المبسطة (أقل من 90 حرف)، واكتب ملخص من جملتين بحد أقصى 220 حرف بكلماتك (لا تنسخ النص)، وترجم العنوان للإنجليزية.
قواعد: لا تضف أي معلومة غير موجودة. حافظ على الأرقام والنسب والأسماء كما هي. إذا الخبر غير مؤكد قل ذلك. لا تتوقع اتجاه السعر. لا تستخدم كلمة «عاجل».
أرجع JSON فقط: مصفوفة بنفس الترتيب، كل عنصر {"title_ar":"","summary_ar":"","title_en":""}.`;
const rpc = (fn, args) => db("rpc/" + fn, { method: "POST", body: JSON.stringify(args) });
/** المترجم: يحجز الحصة قبل كل طلب (عدد الأخبار الفعلي، يوم بغداد، قفل ضد التشغيل المتزامن). إذا ماكو حصة ما يطلب أصلاً. provider: anthropic | cloudflare */
export function makeTranslator(cfg, usage) {
  const provider = cfg.radar_tr_provider || "anthropic";
  return async items => {
    const est = provider === "anthropic" ? costOf(cfg, { in: 450 * items.length, out: 140 * items.length }) : 0;
    const rid = await rpc("radar_tr_reserve", { p_n: items.length, p_est_usd: est });
    if (!rid) throw new Error("خلصت حصة الترجمة (اليوم أو الشهر)");
    const t0 = now(), u0 = { in: usage.in, out: usage.out };
    try {
      const out = provider === "cloudflare" ? await trCloudflare(cfg, items, usage) : await trAnthropic(cfg, items, usage);
      await rpc("radar_tr_settle", { p_id: rid, p_ok: true, p_n: items.length, p_in: usage.in - u0.in, p_out: usage.out - u0.out, p_usd: provider === "anthropic" ? costOf(cfg, { in: usage.in - u0.in, out: usage.out - u0.out }) : 0, p_ms: now() - t0, p_err: null });
      return out;
    } catch (e) {
      await rpc("radar_tr_settle", { p_id: rid, p_ok: false, p_n: items.length, p_in: 0, p_out: 0, p_usd: 0, p_ms: now() - t0, p_err: String(e.message || e) }).catch(() => {});
      throw e;
    }
  };
}
async function trAnthropic(cfg, items, usage) {
  const key = cfg.anthropic_key; if (!key) throw new Error("ما في مفتاح Anthropic");
  const input = items.map((x, i) => `${i + 1}. [${x.lang}] ${x.title}\n${(x.desc || "").slice(0, 600)}`).join("\n\n");
  const r = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: cfg.ai_model || "claude-haiku-5-5", max_tokens: 220 * items.length + 200, system: TR_SYS, messages: [{ role: "user", content: input }] }) });
  const j = await r.json(); if (!r.ok) throw new Error("Anthropic " + r.status + ": " + (j.error?.message || "").slice(0, 120));
  usage.in += j.usage?.input_tokens || 0; usage.out += j.usage?.output_tokens || 0; usage.calls++;
  const txt = (j.content || []).map(c => c.text || "").join(""), m = txt.match(/\[[\s\S]*\]/);
  const arr = m ? J(m[0], []) : []; if (arr.length !== items.length) throw new Error("رد الترجمة ناقص");
  return arr.map(a => ({ title_ar: String(a.title_ar || "").slice(0, 140), summary_ar: String(a.summary_ar || "").slice(0, 300), title_en: String(a.title_en || "").slice(0, 200) }));
}
/** Cloudflare Workers AI (m2m100) بالحصة المجانية اليومية: ترجمة بس (العنوان وأول جملتين)، بدون تلخيص ذكي */
async function trCloudflare(cfg, items, usage) {
  if (!cfg.cf_account || !cfg.cf_ai_token) throw new Error("ما في حساب Cloudflare");
  const LANG = { en: "english", ru: "russian", zh: "chinese", ja: "japanese" };
  const one = async (text, src) => {
    const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${cfg.cf_account}/ai/run/@cf/meta/m2m100-1.2b`, { method: "POST", headers: { Authorization: "Bearer " + cfg.cf_ai_token, "Content-Type": "application/json" }, body: JSON.stringify({ text, source_lang: LANG[src] || "english", target_lang: "arabic" }) });
    const j = await r.json(); if (!j.success) throw new Error("Cloudflare: " + (j.errors?.[0]?.message || r.status)); usage.calls++; return String(j.result?.translated_text || "");
  };
  const out = [];
  for (const x of items) { const lead = R.shortSummary((x.desc || "").split(/(?<=[.!?])\s/).slice(0, 2).join(" ")); out.push({ title_ar: (await one(x.title, x.lang)).slice(0, 140), summary_ar: lead ? (await one(lead, x.lang)).slice(0, 300) : "", title_en: x.lang === "en" ? x.title : "" }); }
  return out;
}
const costOf = (cfg, u) => +((u.in * num(cfg.ai_price_in, 1) + u.out * num(cfg.ai_price_out, 5)) / 1e6).toFixed(5);

/* ===== الصور (resvg-wasm + خط Cairo من الموقع) — تنولّد بالذاكرة وتنرسل مباشرة لتيليجرام، ما تنخزن ===== */
let RV = null;
async function resvg() {
  if (RV) return RV;
  const m = await import("npm:@resvg/resvg-wasm@2.6.2");
  const env = k => (typeof Deno !== "undefined" && Deno.env.get(k)) || "";
  await m.initWasm(fetch(env("RADAR_WASM_URL") || "https://cdn.jsdelivr.net/npm/@resvg/resvg-wasm@2.6.2/index_bg.wasm"));
  const base = env("RADAR_FONT_BASE") || "https://albashafx.com/media/fonts/";
  const fonts = await Promise.all(["Cairo_400Regular", "Cairo_700Bold", "Cairo_800ExtraBold", "Cairo_900Black"].map(f => fetch(base + f + ".ttf").then(r => { if (!r.ok) throw new Error("خط " + f + ": " + r.status); return r.arrayBuffer(); }).then(b => new Uint8Array(b))));
  const opts = { font: { fontBuffers: fonts, loadSystemFonts: false, defaultFontFamily: "Cairo" } };
  RV = { m, opts, measure: (t, { size, weight }) => { const b = new m.Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="4000" height="${size * 3}"><text x="10" y="${size * 2}" font-family="Cairo" font-weight="${weight}" font-size="${size}">${String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;")}</text></svg>`, opts).getBBox(); return b ? b.width : 0; },
    bbox: svg => { const b = new m.Resvg(svg, opts).getBBox(); return b ? { x: b.x, y: b.y, width: b.width, height: b.height } : null; } };
  return RV;
}
/* خلفية فوتوغرافية مرخّصة حسب موضوع الخبر (مكتبة media/radar/bg بالموقع) — تتحمّل مرة وتنحفظ بالذاكرة */
const BG_MEM = new Map(), LAST_BG = { id: null };
async function bgData(template, data) {
  const b = pickBackground({ template, text: data.bgText || [data.head, data.title, data.summary, data.bank, data.quote].filter(Boolean).join(" "), up: data.up ?? null, key: data.bgKey || data.title || data.head || template, avoid: data.bgAvoid || [] });
  const base = (typeof Deno !== "undefined" && Deno.env.get("RADAR_BG_BASE")) || BG_BASE;
  if (!BG_MEM.has(b.file)) {
    const r = await fetch(base + b.file); if (!r.ok) throw new Error("خلفية " + b.file + ": " + r.status);
    const u8 = new Uint8Array(await r.arrayBuffer()); let bin = ""; for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode(...u8.subarray(i, i + 0x8000));
    BG_MEM.set(b.file, "data:image/jpeg;base64," + btoa(bin));
  }
  LAST_BG.id = b.id;
  return { href: BG_MEM.get(b.file), credit: b.credit, id: b.id, cat: b.cat };
}
export let renderImage = async (template, data, size = "square", channel) => {
  const v = await resvg(); let bg = null;
  try { bg = await bgData(template, data); } catch (e) { console.error("radar bg", String(e)); }   // بدون خلفية يرسم الخلفية المتجهة، وما يوقف النشر
  const svg = renderSVG(template, data, size, { measure: v.measure, bbox: v.bbox, channel, bg });
  return new v.m.Resvg(svg, v.opts).render().asPng();
};
export function setRenderer(f) { renderImage = f; }   // للاختبارات

/* ===== تيليجرام ===== */
/* حارس أخير على مستوى الإرسال: أي رسالة لقناة الرادار تنفحص قبل ما تطلع، حتى لو جت من مسار ثاني بالغلط */
const SEND_METHODS = new Set(["sendMessage", "sendPhoto", "sendPoll", "editMessageText", "editMessageCaption", "copyMessage", "forwardMessage"]);
async function tg(cfg, method, body, file) {
  if (SEND_METHODS.has(method) && cfg.radar_chat && String(body.chat_id).trim().toLowerCase() === String(cfg.radar_chat).trim().toLowerCase()) {
    if (method === "copyMessage" || method === "forwardMessage") throw new Error("حارس الرادار: النسخ/التحويل لقناة الأخبار ممنوع");
    const g = R.contentGuard([body.text, body.caption, body.question, ...(body.options || []).map(o => o.text || o), body.explanation, JSON.stringify(body.reply_markup || "")].filter(Boolean).join("\n"));
    if (!g.ok) throw new Error("حارس الرادار: محتوى صفقات ممنوع (" + g.why.join("، ") + ")");
  }
  let r;
  if (file) { const fd = new FormData(); for (const [k, v] of Object.entries(body)) fd.append(k, typeof v === "string" ? v : JSON.stringify(v)); fd.append(file.field, new Blob([file.data], { type: "image/png" }), file.name); r = await fetch(`https://api.telegram.org/bot${cfg.tg_token}/${method}`, { method: "POST", body: fd }); }
  else r = await fetch(`https://api.telegram.org/bot${cfg.tg_token}/${method}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({})); if (!j.ok) throw new Error("Telegram: " + (j.description || r.status)); return j.result;
}
const inQuiet = (q, nowIso) => { const m = /^(\d\d):(\d\d)-(\d\d):(\d\d)$/.exec(q || ""); if (!m) return false; const [h, mi] = R.baghdadTime(nowIso).split(":").map(Number), c = h * 60 + mi, a = +m[1] * 60 + +m[2], b = +m[3] * 60 + +m[4]; return a <= b ? c >= a && c < b : c >= a || c < b; };

/* ===== فصل المسارات: قناة الرادار ما تكون قناة توصيات (يفشل مغلقاً إذا ما قدرنا نتحقق) ===== */
async function signalChats(cfg) {
  const xs = await db("rpc/tg_signal_chats", { method: "POST", body: "{}" });
  if (!Array.isArray(xs)) throw new Error("تعذر قراءة قنوات التوصيات للتحقق");
  return [...xs, ...[cfg.tg_chat, cfg.vip_chat, cfg.tg_vip_chat, cfg.copier_chat].filter(Boolean).flatMap(v => String(v).split(","))].map(x => String(x).trim()).filter(Boolean);
}
export async function destinationOk(cfg) {
  try { return R.destinationGuard(cfg.radar_chat, await signalChats(cfg)); } catch (e) { return { ok: false, why: String(e.message || e) }; }
}

/* ===== منشور من خبر ===== */
const TPL = { breaking: "breaking", trump: "trump" };
/** رابط الموقع بكود حملة (?c=) حتى نظام الحملات الموجود يحسب الزيارات والتسجيلات (camp_visits + signup_campaign) */
const siteFor = code => `https://albashafx.com/app.html?c=${code}#radar`;
function postFor(x, cfg) {
  const ch = cfg.radar_channel_link || "https://t.me/vexoranews123";
  const kind = x.group === "trump" ? "trump" : x.level === "critical" ? "breaking" : null;
  if (!kind) return null;
  if (kind === "trump" && !(x.market_relevant && x.title_ar)) return null;
  if (!x.title_ar) return null;   // ما ننشر بدون ترجمة
  const body_html = kind === "trump" ? R.trumpPost(x, { channelLink: ch }) : R.newsPost(x, { channelLink: ch });
  const kb = R.buttons({ shareText: x.title_ar, channelLink: ch, siteUrl: siteFor(kind === "trump" ? "radar-trump" : "radar-news"), campaign: kind });
  const data = kind === "trump" ? { time: R.baghdadTime(x.date, { withDate: true }) + " بتوقيت بغداد", topics: (x.trump_topics || []).map(k => R.TRUMP_AR[k]).filter(Boolean), quote: x.title_ar, source: "المصدر: " + x.source_name }
    : { level: x.level, time: R.baghdadTime(x.date, { withDate: true }) + " بتوقيت بغداد", title: x.title_ar, summary: x.summary_ar || "", markets: (x.markets || []).map(m => R.MARKET_AR[m].replace(/^\S+\s/, "")), source: "المصدر: " + x.source_name };
  return { kind, template: TPL[kind], body_html, kb, data };
}

/* ===== بيانات رسمية للبطاقات ===== */
export function parseData(key, body) {
  try {
    if (key === "nyfed_effr") { const r = JSON.parse(body).refRates || []; return r.length ? { effr: +r[0].percentRate, date: r[0].effectiveDate, series: r.map(x => +x.percentRate).reverse() } : null; }
    if (key === "ust_yield") { const es = [...body.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(m => m[1]); const L = es[es.length - 1]; if (!L) return null;
      const g = k => +(new RegExp(`<d:${k}[^>]*>([\\d.]+)<`).exec(L)?.[1]); const d = /<d:NEW_DATE[^>]*>([^<]+)</.exec(L)?.[1]; return { y2: g("BC_2YEAR"), y10: g("BC_10YEAR"), date: d?.slice(0, 10) }; }
    if (key === "bls_api") { const s = JSON.parse(body).Results?.series?.[0]?.data || []; return s.length ? { cpi: +s[0].value, period: s[0].periodName + " " + s[0].year, prev: +s[1]?.value } : null; }
  } catch (_) { }
  return null;
}

/* ===== الدورة ===== */
export async function tick({ only = null, cfgOverride = null } = {}) {
  const cfg = cfgOverride || await getCfg(), out = { ver: RADAR_FN_VER, fetched: [], new: 0, dups: 0, rejected: 0, drafts: 0, sent: 0, errors: [] };
  if (cfg.radar_on !== "1") return { ...out, skipped: "radar_on=0" };
  const T = now(), iso = new Date(T).toISOString();
  // 1) المصادر المستحقة
  const srcs = (await db("radar_sources?select=*&enabled=eq.true&use_mode=neq.blocked") || [])
    .filter(s => !only || only.includes(s.key)).filter(s => only || !s.last_try_at || T - Date.parse(s.last_try_at) >= s.every_min * 6e4).slice(0, 10);
  const recent = (await db(`radar_items?select=id,guid,source,sources,link,title,title_en,title_ar,date,fp,tier:source,verify,level&date=gte.${new Date(T - 36 * 3600e3).toISOString()}&order=date.desc&limit=600`) || []);
  const usage = { in: 0, out: 0, calls: 0 };
  const translate = cfg.radar_tr_on === "1" && cfg.radar_tr_provider !== "none" ? makeTranslator(cfg, usage) : null;   // الحصة تنفحص قبل كل طلب (radar_tr_reserve)
  const all = [];
  await Promise.all(srcs.map(async s => {
    const f = await fetchText(urlFor(s, T), 15000, s.hdr), meta = { key: s.key, name: s.name, group: s.grp, tier: s.tier, region: s.region, kind: s.kind, lang: s.lang, maxAgeH: s.grp === "ru" ? 48 : 36, confirmOnly: !!s.confirm_only };
    const health = { last_try_at: iso, last_ms: f.ms, http: f.status, updated_at: iso };
    if (!f.ok) { out.errors.push(`${s.key}: ${f.err || "HTTP " + f.status}`); await db(`radar_sources?key=eq.${s.key}`, { method: "PATCH", body: JSON.stringify({ ...health, status: "error", last_err: (f.err || "HTTP " + f.status).slice(0, 200), fail_count: (s.fail_count || 0) + 1 }) }); await logRun({ action: "fetch", source: s.key, ms: f.ms, err: f.err || "HTTP " + f.status }); return; }
    if (s.kind === "data") { const d = parseData(s.key, f.body); if (d) await db("radar_data?on_conflict=key", { method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: JSON.stringify([{ key: s.key, data: d, source: s.name, updated_at: iso }]) });
      await db(`radar_sources?key=eq.${s.key}`, { method: "PATCH", body: JSON.stringify({ ...health, status: d ? "ok" : "error", last_ok_at: d ? iso : s.last_ok_at, last_err: d ? null : "تنسيق غير متوقع" }) }); return; }
    const u0 = { ...usage };
    const r = await R.processSource(meta, f.body, { now: T, translate, seenLookup: fp => { const m = recent.find(x => x.fp === fp); return m ? { at: m.date } : null; } });
    await db(`radar_sources?key=eq.${s.key}`, { method: "PATCH", body: JSON.stringify({ ...health, status: "ok", last_ok_at: iso, last_err: null, fail_count: 0, items_24h: r.items.filter(x => T - Date.parse(x.date) < 864e5).length }) });
    const tr = usage.calls > (u0.calls || 0) ? r.items.filter(x => x.title_ar && x.lang !== "ar").length : 0;
    await logRun({ action: "fetch", source: s.key, ms: f.ms, parsed: r.stats.parsed, kept: r.stats.kept, stale: r.stats.stale, translated: tr, tr_ms: r.stats.ms_translate });
    out.fetched.push({ key: s.key, ms: f.ms, parsed: r.stats.parsed, kept: r.stats.kept, tr_ms: r.stats.ms_translate });
    all.push(...r.items);
  }));
  // 2) منع التكرار ويّا آخر 36 ساعة + بين المصادر بنفس الدفعة
  const known = new Set(recent.map(x => x.guid));
  const rejected = all.filter(x => x.rejected && !known.has(x.guid));
  const { fresh, dups } = R.dedupe(all.filter(x => !known.has(x.guid)), recent.map(x => ({ ...x, tier: undefined })), { now: T });
  out.dups = dups.length; out.rejected = rejected.length;
  const row = x => ({ guid: x.guid, source: x.source, sources: x.sources || [x.source], link: x.link, lang: x.lang, title: x.title.slice(0, 500), title_ar: x.title_ar || null, title_en: x.title_en || null, summary_ar: x.summary_ar || null,
    descr: (x.desc || "").slice(0, 1500), date: x.date, fp: x.fp, level: x.level, verify: x.verify, tab: x.tab, topics: x.topics || [], markets: x.markets || [], scenarios: x.scenarios || [], trump_topics: x.trump_topics || [], views: x.views,
    status: x.rejected ? "rejected" : x.pending_tr ? "pending_tr" : "ready", rejected_reason: x.rejected || null });
  const toSave = [...fresh, ...rejected];
  let saved = [];
  if (toSave.length) saved = await db("radar_items?on_conflict=guid", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=representation" }, body: JSON.stringify(toSave.map(row)) }) || [];
  out.new = fresh.length;
  for (const d of dups) { const m = recent.find(x => x.guid === d.of) || fresh.find(x => x.guid === d.of); if (m && m.id) await db(`radar_items?id=eq.${m.id}`, { method: "PATCH", body: JSON.stringify({ sources: m.sources, verify: m.verify, level: m.level }) }); }
  // 3) توقعات المحللين (تنحفظ أول ما تنشاف)
  const calls = fresh.filter(x => x.call).map(x => ({ hash: x.call.hash, analyst: x.call.analyst, source: x.call.source, link: x.call.link, asset: x.call.asset, dir: x.call.dir, entry: x.call.entry, targets: x.call.targets, stop: x.call.stop, tf: x.call.tf, at: x.call.at, valid_until: x.call.valid_until, body: x.call.text }));
  if (calls.length) await db("radar_calls?on_conflict=hash", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates" }, body: JSON.stringify(calls) });
  // 4) مسودات المنشورات
  const auto = new Set(J(cfg.radar_auto_kinds, []));
  const byGuid = Object.fromEntries(saved.map(s => [s.guid, s.id]));
  const drafts = fresh.map(x => ({ x, p: postFor(x, cfg) })).filter(z => z.p && byGuid[z.x.guid]).map(({ x, p }) => ({ kind: p.kind, item_id: byGuid[x.guid], template: p.template, data: p.data, body_html: p.body_html, kb: p.kb, status: auto.has(p.kind) ? "approved" : "draft", auto: auto.has(p.kind) }));
  if (drafts.length) { await db("radar_posts?on_conflict=kind,item_id", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates" }, body: JSON.stringify(drafts) }); out.drafts = drafts.length; }
  // 5) النشر التلقائي (الجدول، حركة الذهب) والاستطلاعات المنتهية
  if (cfg.radar_slots_on === "1") { try { out.auto = await planAuto(cfg, T, [...recent, ...fresh]); } catch (e) { out.errors.push("auto: " + e.message); } }
  if (cfg.radar_polls_on === "1") { try { out.polls = await resolvePolls(cfg, T); } catch (e) { out.errors.push("polls: " + e.message); } }
  // 6) الإرسال
  out.sent = await sendApproved(cfg, T, out);
  return out;
}

export async function sendApproved(cfg, T = now(), out = { errors: [] }) {
  if (cfg.radar_publish !== "1") return 0;                                     // زر الإيقاف الفوري
  const chat = (cfg.radar_chat || "").trim(); if (!chat || !cfg.tg_token) return 0;
  const dest = await destinationOk(cfg); if (!dest.ok) { out.errors.push("حارس الوجهة: " + dest.why); return 0; }
  const todayKey = new Date(T + 3 * 3600e3).toISOString().slice(0, 10), startUtc = new Date(Date.parse(todayKey + "T00:00:00Z") - 3 * 3600e3).toISOString();
  const sentToday = ((await db(`radar_posts?select=id&status=eq.sent&sent_at=gte.${startUtc}`)) || []).length;
  let left = num(cfg.radar_daily_max, 12) - sentToday, n = 0;
  if (left <= 0) return 0;
  const queue = (await db("radar_posts?select=*&status=eq.approved&order=created_at.asc&limit=5")) || [];
  const quiet = inQuiet(cfg.radar_quiet, new Date(T).toISOString());
  const last = ((await db(`radar_posts?select=sent_at&status=eq.sent&order=sent_at.desc&limit=1`)) || [])[0];
  let lastAt = last?.sent_at || null;
  for (const p of queue) {
    if (left <= 0) break;
    const crit = p.data?.level === "critical";
    const gd = R.radarGuard(p);
    if (!gd.ok) { await db(`radar_posts?id=eq.${p.id}`, { method: "PATCH", body: JSON.stringify({ status: "blocked", reason: ("حارس الفصل: " + gd.why.join("، ")).slice(0, 200) }) }); out.errors.push(`post ${p.id} blocked: ${gd.why.join("، ")}`); continue; }
    if (quiet && !crit) continue;
    if (!crit && lastAt && T - Date.parse(lastAt) < num(cfg.radar_min_gap_min, 25) * 6e4) continue;   // منع الإفراط: فاصل بين المنشورات
    // حجز قبل الإرسال حتى دورتين متزامنتين ما يرسلون نفس المنشور
    const claim = await db(`radar_posts?id=eq.${p.id}&status=eq.approved`, { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ status: "failed", reason: "قيد الإرسال", attempts: (p.attempts || 0) + 1 }) });
    if (!claim || !claim.length) continue;
    try {
      let res;
      p.body_html = R.withFooter(p.body_html);   // النهاية المعتمدة تحت كل منشور بقناة الأخبار
      const rp = p.data?.reply_to ? { reply_parameters: { message_id: p.data.reply_to, allow_sending_without_reply: true } } : {};
      if (cfg.radar_img !== "0" && p.template) {
        const recent = ((await db(`radar_posts?select=data&status=eq.sent&order=sent_at.desc&limit=8`)) || []).map(r => r.data?.bg_id).filter(Boolean);
        p.data = { ...p.data, bgAvoid: recent };
        const png = await renderImage(p.template, p.data, "square", (cfg.radar_channel_link || "").replace(/^https?:\/\//, ""));
        res = await tg(cfg, "sendPhoto", { chat_id: chat, caption: R.fitCaption(p.body_html), parse_mode: "HTML", reply_markup: p.kb, ...rp }, { field: "photo", data: png, name: "radar.png" });
        if (R.withFooter(p.body_html).length > 1024) await tg(cfg, "sendMessage", { chat_id: chat, text: p.body_html, parse_mode: "HTML", disable_web_page_preview: true, reply_parameters: { message_id: res.message_id } });
      } else res = await tg(cfg, "sendMessage", { chat_id: chat, text: p.body_html, parse_mode: "HTML", disable_web_page_preview: true, reply_markup: p.kb, ...rp });
      if (p.poll) await sendPoll(cfg, chat, p, T);
      await db(`radar_posts?id=eq.${p.id}`, { method: "PATCH", body: JSON.stringify({ status: "sent", sent_at: new Date(T).toISOString(), chat, tg_message_id: res.message_id, reason: null, data: { ...p.data, bgAvoid: undefined, bg_id: LAST_BG.id || p.data?.bg_id || null } }) });
      await db("radar_send_log", { method: "POST", body: JSON.stringify([{ post_id: p.id, kind: p.kind, ok: true }]) }).catch(() => null);
      n++; left--; lastAt = new Date(T).toISOString();
    } catch (e) {
      out.errors.push(`post ${p.id}: ${e.message}`);
      await db("radar_send_log", { method: "POST", body: JSON.stringify([{ post_id: p.id, kind: p.kind, ok: false, err: String(e.message).slice(0, 300) }]) }).catch(() => null);
      await db(`radar_posts?id=eq.${p.id}`, { method: "PATCH", body: JSON.stringify({ status: (p.attempts || 0) + 1 >= 3 ? "failed" : "approved", reason: String(e.message).slice(0, 200) }) });
    }
  }
  return n;
}

/* ===== النشر التلقائي: الجدول اليومي + حركة الذهب ===== */
const bars = d => (d || []).map(x => [+x[0], +x[1], +x[2], +x[3], +x[4]]);
async function prices(T) {
  const mc = (await db(`market_cache?select=sym,tf,data&tf=in.(M5,H1)&sym=in.(XAU/USD,BTC/USD,EUR/USD)`)) || [];
  const out = {}, NAME = { "XAU/USD": ["الذهب", 2], "BTC/USD": ["البيتكوين", 0], "EUR/USD": ["اليورو/دولار", 4] };
  for (const s of Object.keys(NAME)) {
    const h1 = bars(mc.find(m => m.sym === s && m.tf === "H1")?.data), m5 = bars(mc.find(m => m.sym === s && m.tf === "M5")?.data);
    const src = m5.length ? m5 : h1, last = src[src.length - 1];
    if (!last || T / 1000 - last[0] > 6 * 3600) continue;                          // أسعار قديمة = ما نعرضها
    const ref = h1.length >= 25 ? h1[h1.length - 25][4] : null;
    if (ref) out[s] = { last: last[4], ref, name: NAME[s][0], dec: NAME[s][1] };
  }
  return { out, xauM5: bars(mc.find(m => m.sym === "XAU/USD" && m.tf === "M5")?.data), xauH1: bars(mc.find(m => m.sym === "XAU/USD" && m.tf === "H1")?.data) };
}
async function calendar(T) {
  const a = new Date(T - 2 * 3600e3).toISOString(), b = new Date(T + 36 * 3600e3).toISOString();
  return (await db(`econ_events?select=title,title_ar,country,at,impact,forecast,previous&at=gte.${a}&at=lte.${b}&order=at.asc`).catch(() => [])) || [];
}
async function draft(cfg, plan, dayKey, T) {
  if (!plan || plan.skip) return { skipped: plan?.skip || "ماكو محتوى" };
  if (!R.notEmpty(plan)) return { skipped: "محتوى فارغ" };
  const off = new Set(J(cfg.radar_kinds_off, [])); if (off.has(plan.kind)) return { skipped: "النوع موقوف من لوحة المالك" };
  const auto = new Set(J(cfg.radar_auto_kinds, [])), ch = cfg.radar_channel_link || "https://t.me/vexoranews123";
  const recentCta = ((await db(`radar_posts?select=data&order=created_at.desc&limit=5`)) || []).map(r => r.data?.cta).filter(Boolean);
  const cta = R.ctaFor(plan.kind, dayKey, recentCta), html = cta ? plan.html.replace(/(\n\u200F📡 تابع رادار السوق\n[\s\S]*$)/, `\n\u200F<i>${cta}</i>\n$1`) : plan.html;
  const kb = R.buttonsFor(plan.kind, { ch, campaign: plan.campaign || "radar-news", shareText: (plan.data?.head || plan.data?.title || "") + " · رادار السوق" });
  const pre = R.radarGuard({ kind: plan.kind, template: plan.template, body_html: html, kb, poll: plan.poll, data: plan.data });
  if (!pre.ok) return { skipped: "حارس الفصل: " + pre.why.join("، ") };
  const row = { created_at: new Date(T).toISOString(), kind: plan.kind, day_key: dayKey, template: plan.template, data: { ...plan.data, level: plan.level, cta, ...(plan.reply_to ? { reply_to: plan.reply_to } : {}) }, body_html: html, kb, poll: plan.poll || null, campaign: plan.campaign || null,
    status: auto.has(plan.kind) || auto.has("slot:" + plan.kind) ? "approved" : "draft", auto: auto.has(plan.kind) };
  const r = await db("radar_posts?on_conflict=kind,day_key", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=representation" }, body: JSON.stringify([row]) });
  return r && r.length ? { drafted: plan.kind } : { skipped: "انكتب قبل" };
}
export async function planAuto(cfg, T = now(), items = []) {
  const iso = new Date(T).toISOString(), day = R.bgdKey(iso), res = [];
  const P = await prices(T), ch = cfg.radar_channel_link || "https://t.me/vexoranews123";
  // حركة الذهب خلال 15 دقيقة (كل دورة)
  const mv = R.goldMove(P.xauM5, { usd: num(cfg.radar_gold_move_usd, 12), nowS: T / 1000 });
  if (mv && !mv.stale) {
    const lastMv = ((await db(`radar_posts?select=created_at&kind=eq.gold_move&order=created_at.desc&limit=1`)) || [])[0];
    if (!lastMv || T - Date.parse(lastMv.created_at) >= num(cfg.radar_gold_cooldown_min, 90) * 6e4) res.push(await draft(cfg, R.goldMovePlan(mv, { items, h1: P.xauH1, ch }), `${day}-${Math.floor(T / 9e5)}`, T));
  }
  // أحداث التقويم: قبل الخبر بـ30 دقيقة (مع استطلاع التأثير) وبعده برد فعل الذهب — كل حدث مرة وحدة
  const ev = await calendar(T);
  if (cfg.radar_events_on !== "0") {
    const pe = R.preEventPlan(ev, iso, { ch }); if (!pe.skip) res.push({ ev: "pre", ...(await draft(cfg, pe, `${day}-${pe.event_at}`, T)) });
    for (const e of ev.filter(x => x.impact === "High")) { const ago = (T - Date.parse(e.at)) / 6e4; if (ago >= 15 && ago <= 25) res.push({ ev: "post", ...(await draft(cfg, R.reactionPlan(e, P.xauM5, iso, { ch, actual: e.actual || null }), `${day}-${e.at}`, T)) }); }
    const ny = R.sessionOpens(iso).ny; if (ny && cfg.radar_polls_on === "1") { const [h, m] = ny.split(":").map(Number), [ch2, cm] = R.baghdadTime(iso).split(":").map(Number); if (Math.abs((h * 60 + m - 30) - (ch2 * 60 + cm)) <= 4) res.push({ ev: "pre_ny", ...(await draft(cfg, R.preNyPlan(iso, P.out["XAU/USD"]?.last, { ch, nyBgd: ny }), day, T)) }); }
  }
  // فتحة الجدول المستحقة الحين (بتوقيت بغداد) — الجدول الذكي افتراضياً، وقابل للتعديل من الإدارة
  const base = J(cfg.radar_schedule, null) || R.SMART_SCHEDULE, sl = R.slotNow(iso, R.buildSchedule(iso, base));
  if (!sl) return res;
  const _ev = ev, data = Object.fromEntries((((await db(`radar_data?select=key,data`)) || [])).map(r => [r.key, r.data]));
  const extra = { effr: data.nyfed_effr?.effr, y2: data.ust_yield?.y2, y10: data.ust_yield?.y10 };
  const g = P.out["XAU/USD"];
  const B3 = {
    morning: () => R.nowPlan(items, P.out, iso, { ch }), gold_today: () => R.goldTodayPlan(ev, P.xauH1, g?.last, iso, { ch }),
    markets_perf: () => R.marketsPerfPlan(P.out, iso, { ch }), world_map: () => R.worldMapPlan(iso, P.out, { ch }),
    week_top: () => R.weekTopPlan(items, iso, { ch }), vs_actual: () => R.vsActualPlan(items, ev, iso, { ch }),
  };
  const B = { ...B3,
    agenda: () => R.agendaPlan(ev, iso, { ch }), next_day: () => R.nextDayPlan(ev, iso, { ch }),
    london_open: () => R.marketsPlan("london_open", "🇬🇧 افتتاح لندن: وين واقفة الأسواق؟", P.out, extra, { ch, nowIso: iso }),
    ny_open: () => R.marketsPlan("ny_open", "🇺🇸 افتتاح نيويورك: لقطة الأسواق", P.out, extra, { ch, nowIso: iso }),
    gold_radar: () => g ? R.marketsPlan("gold_radar", "🥇 ماذا ينتظر الذهب اليوم؟", { "XAU/USD": g }, extra, { ch, nowIso: iso }) : { skip: "ما أكو سعر ذهب محدّث" },
    us_data: () => R.usDataPlan(items, ev, iso, { ch }), markets_move: () => R.marketsPlan("markets_move", "📊 تحركات الأسواق", P.out, extra, { ch, nowIso: iso }),
    challenge: () => cfg.radar_polls_on === "1" ? R.challenge2Plan(g?.last, iso, { ch, band: num(cfg.radar_challenge_band, 10) }) : R.quizPlan(day, { ch }),
    quiz: () => R.quizPlan(day, { ch }),
    daily_wrap: () => R.wrapPlan("daily_wrap", items, P.out, { ch, nowIso: iso }), weekly_wrap: () => R.wrapPlan("weekly_wrap", items, P.out, { ch, nowIso: iso, days: 7 }),
    analysts: async () => { const c = ((await db(`rpc/radar_analysts`, { method: "POST", body: JSON.stringify({ p_days: 7, p_min: 3 }) }).catch(() => null))?.consensus || []).find(x => x.asset === "XAU/USD"); return R.analystsPlan(c && { ...c, agreement: c.n ? Math.round(Math.max(c.up, c.down, c.wait) / c.n * 100) : 0 }, { ch }); },
  };
  if (B[sl.kind]) res.push({ slot: sl.kind, ...(await draft(cfg, await B[sl.kind](), day, T)) });
  return res;
}

/* ===== الاستطلاعات: إرسال، ثم إيقاف بوقتها وتسجيل النتيجة (stopPoll يرجّع عدد الأصوات لكل خيار) ===== */
async function sendPoll(cfg, chat, p, T) {
  const q = p.poll, closes = q.closes_at || new Date(T + (q.close_h || 24) * 3600e3).toISOString();
  const body = { chat_id: chat, question: q.question, options: q.options.map(text => ({ text })), is_anonymous: true };
  if (q.kind === "quiz") Object.assign(body, { type: "quiz", correct_option_id: q.correct_option, explanation: q.explanation });
  const m = await tg(cfg, "sendPoll", body);
  await db("radar_polls", { method: "POST", body: JSON.stringify([{ post_id: p.id, kind: q.kind, question: q.question, options: q.options, correct_option: q.correct_option ?? null, explanation: q.explanation || null,
    ref_price: q.ref_price ?? null, ref_at: new Date(T).toISOString(), closes_at: closes, chat, tg_message_id: m.message_id, tg_poll_id: m.poll?.id || null, outcome: q.bounds || q.event ? { bounds: q.bounds || null, order: q.order || null, event: q.event || null } : null }]) });
}
export async function resolvePolls(cfg, T = now()) {
  const due = (await db(`radar_polls?select=*&resolved_at=is.null&closes_at=lte.${new Date(T).toISOString()}&limit=5`)) || [];
  let n = 0;
  for (const pl of due) {
    let poll = null; try { poll = await tg(cfg, "stopPoll", { chat_id: pl.chat, message_id: pl.tg_message_id }); } catch (e) { if (!/already closed|not found/i.test(e.message)) throw e; }
    const results = (poll?.options || []).map(o => ({ text: o.text, voter_count: o.voter_count })), total = poll?.total_voter_count ?? results.reduce((s, r) => s + r.voter_count, 0);
    let outcome = pl.outcome || {};
    const P = await prices(T), close = P.xauM5[P.xauM5.length - 1]?.[4];
    let before = null; if (pl.kind === "impact" && outcome.event?.at) before = P.xauM5.filter(b => b[0] < Date.parse(outcome.event.at) / 1000).pop()?.[4] ?? null;
    const correct = R.resolveCorrect({ ...pl, outcome }, { close, before });
    const plan = R.pollResultPlan({ ...pl }, results, { ch: cfg.radar_channel_link, correct, close: ["gold_challenge", "pre_ny", "impact"].includes(pl.kind) ? close : null, explanation: pl.kind === "quiz" ? pl.explanation : null });
    outcome = { ...outcome, close: close ?? null, correct };
    await draft(cfg, plan, `${R.bgdKey(new Date(T).toISOString())}-poll${pl.id}`, T);
    await db(`radar_polls?id=eq.${pl.id}`, { method: "PATCH", body: JSON.stringify({ results, total_voters: total, resolved_at: new Date(T).toISOString(), outcome }) });
    n++;
  }
  return { resolved: n };
}

/* ===== روابط دعوة منفصلة لكل حملة (createChatInviteLink) ===== */
export async function createInvite(name) {
  if (!/^radar-[a-z0-9-]{2,24}$/.test(name)) throw new Error("اسم الرابط لازم يبدي radar- وبحروف إنجليزية صغيرة");
  const cfg = await getCfg(), chat = (cfg.radar_chat || "").trim(); if (!chat) throw new Error("حدد قناة الرادار أول");
  const r = await tg(cfg, "createChatInviteLink", { chat_id: chat, name });
  await db("radar_invites?on_conflict=name", { method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: JSON.stringify([{ name, chat, link: r.invite_link }]) });
  return { name, link: r.invite_link };
}

/** تقييم توقعات المحللين على أسعار الذهب المخزّنة (market_cache)، بدون طلبات أسعار إضافية */
export async function evaluate() {
  const calls = (await db(`radar_calls?select=*&outcome=is.null&asset=eq.XAU/USD&order=at.asc&limit=200`)) || [];
  if (!calls.length) return { evaluated: 0 };
  const mc = (await db(`market_cache?select=data,tf&sym=eq.XAU/USD&tf=in.(M15,H1)`)) || [];
  const bars = (mc.find(m => m.tf === "M15") || mc[0])?.data?.map(x => ({ time: +x[0], open: +x[1], high: +x[2], low: +x[3], close: +x[4] })) || [];
  let n = 0;
  for (const c of calls) {
    const call = { ...c, targets: (c.targets || []).map(Number), entry: c.entry == null ? null : +c.entry, stop: c.stop == null ? null : +c.stop };
    const ev = R.evaluateCall(call, bars);
    if (["win", "loss", "expired", "flat", "not_triggered"].includes(ev.status) && (!c.valid_until || Date.parse(c.valid_until) < now() || ev.status === "win" || ev.status === "loss")) {
      await db(`radar_calls?id=eq.${c.id}`, { method: "PATCH", body: JSON.stringify({ outcome: ev, evaluated_at: new Date().toISOString() }) }); n++;
    }
  }
  return { evaluated: n };
}
async function logRun(r) { try { await db("radar_runs", { method: "POST", body: JSON.stringify([r]) }); } catch (_) { } }

if (typeof Deno !== "undefined" && Deno.serve && !Deno.env.get("RADAR_TEST")) {
  Deno.serve(async req => {
    try {
      const cfg = await db("config?select=value&key=eq.engine_secret"), secret = req.headers.get("x-engine-secret") || "";
      if (!cfg?.[0]?.value || secret !== cfg[0].value) return new Response(JSON.stringify({ error: "forbidden" }), { status: 403 });
      const b = await req.json().catch(() => ({}));
      const r = b.evaluate ? await evaluate() : b.invite ? await createInvite(String(b.invite)) : await tick({ only: Array.isArray(b.only) ? b.only : null });
      return new Response(JSON.stringify(r), { headers: { "Content-Type": "application/json" } });
    } catch (e) { return new Response(JSON.stringify({ error: String(e.message || e) }), { status: 500 }); }
  });
}
export { tg as _tgForTest };   // للاختبارات فقط: يتأكد إن حارس الإرسال يشتغل حتى لو الرسالة ما مرّت بالطابور
