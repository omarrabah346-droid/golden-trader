// @ts-nocheck
// VEXORA · رادار السوق · دالة الخادم (Supabase Edge Function: market-radar)
// دورة واحدة (tick): جلب المصادر المفعّلة → قراءة → (ترجمة إذا مفعّلة) → تصنيف ومنع تكرار → حفظ → مسودات منشورات → إرسال الموافق عليها (بس إذا radar_publish = 1).
// ما تلمس المحرك ولا الصفقات ولا الناسخ ولا نظام الأخبار الحالي. كل شي مطفي افتراضياً.
// الملفات *.mjs بهذا المجلد نسخ مطابقة لـ radar/core و radar/studio (يتحقق منها tests/radar/edge_parity.test.mjs).
import * as R from "./radar-core.mjs";
import { renderSVG } from "./studio.mjs";
export const RADAR_FN_VER = "market-radar-2026-12-17.1";

const SB = Deno.env.get("SUPABASE_URL"), SK = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const H = { apikey: SK, Authorization: "Bearer " + SK, "Content-Type": "application/json" };
export async function db(path, opt = {}) {
  const r = await fetch(SB + "/rest/v1/" + path, { ...opt, headers: { ...H, ...(opt.headers || {}) } });
  if (!r.ok) throw new Error("DB " + r.status + ": " + (await r.text()).slice(0, 200));
  const t = await r.text(); return t ? JSON.parse(t) : null;
}
async function getCfg() { const rows = await db("config?select=key,value&or=(key.like.radar_*,key.in.(engine_secret,tg_token,anthropic_key,ai_model,ai_price_in,ai_price_out))"); const o = {}; (rows || []).forEach(r => o[r.key] = r.value); return o; }
const J = (v, d) => { try { return JSON.parse(v); } catch (_) { return d; } };
const num = (v, d) => { const x = parseFloat(v); return isFinite(x) ? x : d; };   // "0" لازم يبقى صفر (مو الافتراضي)
const now = () => Date.now();

/* ===== الجلب ===== */
async function fetchText(url, ms = 15000) {
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), ms), t0 = now();
  try {
    const r = await fetch(url, { signal: ac.signal, headers: { "User-Agent": "Mozilla/5.0 (compatible; VEXORA-Radar/1.0; +https://albashafx.com)", Accept: "application/rss+xml, application/xml, text/xml, text/html, application/json;q=0.9, */*;q=0.5" } });
    const body = await r.text(); return { ok: r.ok, status: r.status, body: body.slice(0, 700000), ms: now() - t0 };
  } catch (e) { return { ok: false, status: 0, body: "", ms: now() - t0, err: e.name === "AbortError" ? "مهلة الاتصال" : String(e.message || e) }; }
  finally { clearTimeout(to); }
}

/* ===== الترجمة (Claude عبر مفتاح Anthropic الموجود) — دفعة وحدة لكل مصدر، بحد يومي وشهري ===== */
const TR_SYS = `أنت محرر أخبار اقتصادية عربي. لكل خبر: ترجم العنوان للعربية الفصحى المبسطة (أقل من 90 حرف)، واكتب ملخص من جملتين بحد أقصى 220 حرف بكلماتك (لا تنسخ النص)، وترجم العنوان للإنجليزية.
قواعد: لا تضف أي معلومة غير موجودة. حافظ على الأرقام والنسب والأسماء كما هي. إذا الخبر غير مؤكد قل ذلك. لا تتوقع اتجاه السعر. لا تستخدم كلمة «عاجل».
أرجع JSON فقط: مصفوفة بنفس الترتيب، كل عنصر {"title_ar":"","summary_ar":"","title_en":""}.`;
export function makeTranslator(cfg, usage) {
  return async items => {
    const key = cfg.anthropic_key; if (!key) throw new Error("ما في مفتاح Anthropic");
    const input = items.map((x, i) => `${i + 1}. [${x.lang}] ${x.title}\n${(x.desc || "").slice(0, 600)}`).join("\n\n");
    const r = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model: cfg.ai_model || "claude-haiku-5-5", max_tokens: 220 * items.length + 200, system: TR_SYS, messages: [{ role: "user", content: input }] }) });
    const j = await r.json(); if (!r.ok) throw new Error("Anthropic " + r.status + ": " + (j.error?.message || "").slice(0, 120));
    usage.in += j.usage?.input_tokens || 0; usage.out += j.usage?.output_tokens || 0; usage.calls++;
    const txt = (j.content || []).map(c => c.text || "").join(""), m = txt.match(/\[[\s\S]*\]/);
    const arr = m ? J(m[0], []) : []; if (arr.length !== items.length) throw new Error("رد الترجمة ناقص");
    return arr.map(a => ({ title_ar: String(a.title_ar || "").slice(0, 140), summary_ar: String(a.summary_ar || "").slice(0, 300), title_en: String(a.title_en || "").slice(0, 200) }));
  };
}
async function trBudget(cfg) {
  const day = new Date(now() - 3 * 3600e3).toISOString().slice(0, 10);   // اليوم بتوقيت بغداد تقريباً
  const rows = await db(`radar_runs?select=translated,cost_usd,at&action=eq.translate&at=gte.${new Date(Date.parse(day) - 31 * 864e5).toISOString()}`) || [];
  const today = rows.filter(r => r.at >= day + "T00:00:00").reduce((s, r) => s + (r.translated ? 1 : 0), 0);
  const month = rows.filter(r => r.at >= new Date().toISOString().slice(0, 7) + "-01").reduce((s, r) => s + (+r.cost_usd || 0), 0);
  return { ok: today < num(cfg.radar_ai_daily, 60) && month < num(cfg.radar_ai_month_usd, 3), today, month };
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
export let renderImage = async (template, data, size = "square", channel) => {
  const v = await resvg(); const svg = renderSVG(template, data, size, { measure: v.measure, bbox: v.bbox, channel });
  return new v.m.Resvg(svg, v.opts).render().asPng();
};
export function setRenderer(f) { renderImage = f; }   // للاختبارات

/* ===== تيليجرام ===== */
async function tg(cfg, method, body, file) {
  let r;
  if (file) { const fd = new FormData(); for (const [k, v] of Object.entries(body)) fd.append(k, typeof v === "string" ? v : JSON.stringify(v)); fd.append(file.field, new Blob([file.data], { type: "image/png" }), file.name); r = await fetch(`https://api.telegram.org/bot${cfg.tg_token}/${method}`, { method: "POST", body: fd }); }
  else r = await fetch(`https://api.telegram.org/bot${cfg.tg_token}/${method}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({})); if (!j.ok) throw new Error("Telegram: " + (j.description || r.status)); return j.result;
}
const inQuiet = (q, nowIso) => { const m = /^(\d\d):(\d\d)-(\d\d):(\d\d)$/.exec(q || ""); if (!m) return false; const [h, mi] = R.baghdadTime(nowIso).split(":").map(Number), c = h * 60 + mi, a = +m[1] * 60 + +m[2], b = +m[3] * 60 + +m[4]; return a <= b ? c >= a && c < b : c >= a || c < b; };

/* ===== منشور من خبر ===== */
const TPL = { breaking: "breaking", trump: "trump" };
function postFor(x, cfg) {
  const ch = cfg.radar_channel_link || "https://t.me/vexoranews123";
  const kind = x.group === "trump" ? "trump" : x.level === "critical" ? "breaking" : null;
  if (!kind) return null;
  if (kind === "trump" && !(x.market_relevant && x.title_ar)) return null;
  if (!x.title_ar) return null;   // ما ننشر بدون ترجمة
  const body_html = kind === "trump" ? R.trumpPost(x, { channelLink: ch }) : R.newsPost(x, { channelLink: ch });
  const kb = R.buttons({ shareText: x.title_ar, channelLink: ch, siteUrl: "https://albashafx.com/app.html#radar", campaign: "radar_" + kind });
  const data = kind === "trump" ? { time: R.baghdadTime(x.date, { withDate: true }) + " بتوقيت بغداد", topics: (x.trump_topics || []).map(k => R.TRUMP_AR[k]).filter(Boolean), quote: x.title_ar, source: "المصدر: " + x.source_name }
    : { level: x.level, time: R.baghdadTime(x.date, { withDate: true }) + " بتوقيت بغداد", title: x.title_ar, summary: x.summary_ar || "", markets: (x.markets || []).map(m => R.MARKET_AR[m].replace(/^\S+\s/, "")), source: "المصدر: " + x.source_name };
  return { kind, template: TPL[kind], body_html, kb, data };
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
  const budget = cfg.radar_tr_on === "1" ? await trBudget(cfg) : { ok: false };
  const usage = { in: 0, out: 0, calls: 0 };
  const translate = budget.ok ? makeTranslator(cfg, usage) : null;
  const all = [];
  await Promise.all(srcs.map(async s => {
    const f = await fetchText(s.url), meta = { key: s.key, name: s.name, group: s.grp, tier: s.tier, region: s.region, kind: s.kind, lang: s.lang, maxAgeH: s.grp === "ru" ? 48 : 36 };
    const health = { last_try_at: iso, last_ms: f.ms, http: f.status, updated_at: iso };
    if (!f.ok) { out.errors.push(`${s.key}: ${f.err || "HTTP " + f.status}`); await db(`radar_sources?key=eq.${s.key}`, { method: "PATCH", body: JSON.stringify({ ...health, status: "error", last_err: (f.err || "HTTP " + f.status).slice(0, 200), fail_count: (s.fail_count || 0) + 1 }) }); await logRun({ action: "fetch", source: s.key, ms: f.ms, err: f.err || "HTTP " + f.status }); return; }
    const u0 = { ...usage };
    const r = await R.processSource(meta, f.body, { now: T, translate, seenLookup: fp => { const m = recent.find(x => x.fp === fp); return m ? { at: m.date } : null; } });
    await db(`radar_sources?key=eq.${s.key}`, { method: "PATCH", body: JSON.stringify({ ...health, status: "ok", last_ok_at: iso, last_err: null, fail_count: 0, items_24h: r.items.filter(x => T - Date.parse(x.date) < 864e5).length }) });
    const tr = usage.in - u0.in > 0 ? r.items.filter(x => x.title_ar && x.lang !== "ar").length : 0;
    await logRun({ action: "fetch", source: s.key, ms: f.ms, parsed: r.stats.parsed, kept: r.stats.kept, stale: r.stats.stale, translated: tr, tr_ms: r.stats.ms_translate });
    out.fetched.push({ key: s.key, ms: f.ms, parsed: r.stats.parsed, kept: r.stats.kept, tr_ms: r.stats.ms_translate });
    all.push(...r.items);
  }));
  if (usage.calls) await logRun({ action: "translate", translated: usage.calls, tokens_in: usage.in, tokens_out: usage.out, cost_usd: costOf(cfg, usage) });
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
  // 5) الإرسال
  out.sent = await sendApproved(cfg, T, out);
  return out;
}

export async function sendApproved(cfg, T = now(), out = { errors: [] }) {
  if (cfg.radar_publish !== "1") return 0;                                     // زر الإيقاف الفوري
  const chat = (cfg.radar_chat || "").trim(); if (!chat || !cfg.tg_token) return 0;
  const todayKey = new Date(T + 3 * 3600e3).toISOString().slice(0, 10), startUtc = new Date(Date.parse(todayKey + "T00:00:00Z") - 3 * 3600e3).toISOString();
  const sentToday = ((await db(`radar_posts?select=id&status=eq.sent&sent_at=gte.${startUtc}`)) || []).length;
  let left = num(cfg.radar_daily_max, 12) - sentToday, n = 0;
  if (left <= 0) return 0;
  const queue = (await db("radar_posts?select=*&status=eq.approved&order=created_at.asc&limit=5")) || [];
  const quiet = inQuiet(cfg.radar_quiet, new Date(T).toISOString());
  for (const p of queue) {
    if (left <= 0) break;
    if (quiet && p.data?.level !== "critical") continue;
    // حجز قبل الإرسال حتى دورتين متزامنتين ما يرسلون نفس المنشور
    const claim = await db(`radar_posts?id=eq.${p.id}&status=eq.approved`, { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ status: "failed", reason: "قيد الإرسال", attempts: (p.attempts || 0) + 1 }) });
    if (!claim || !claim.length) continue;
    try {
      let res;
      if (cfg.radar_img !== "0" && p.template) {
        const png = await renderImage(p.template, p.data, "square", (cfg.radar_channel_link || "").replace(/^https?:\/\//, ""));
        res = await tg(cfg, "sendPhoto", { chat_id: chat, caption: p.body_html.slice(0, 1024), parse_mode: "HTML", reply_markup: p.kb }, { field: "photo", data: png, name: "radar.png" });
        if (p.body_html.length > 1024) await tg(cfg, "sendMessage", { chat_id: chat, text: p.body_html, parse_mode: "HTML", disable_web_page_preview: true, reply_parameters: { message_id: res.message_id } });
      } else res = await tg(cfg, "sendMessage", { chat_id: chat, text: p.body_html, parse_mode: "HTML", disable_web_page_preview: true, reply_markup: p.kb });
      if (p.poll) await tg(cfg, "sendPoll", { chat_id: chat, ...p.poll });
      await db(`radar_posts?id=eq.${p.id}`, { method: "PATCH", body: JSON.stringify({ status: "sent", sent_at: new Date().toISOString(), chat, tg_message_id: res.message_id, reason: null }) });
      n++; left--;
    } catch (e) {
      out.errors.push(`post ${p.id}: ${e.message}`);
      await db(`radar_posts?id=eq.${p.id}`, { method: "PATCH", body: JSON.stringify({ status: (p.attempts || 0) + 1 >= 3 ? "failed" : "approved", reason: String(e.message).slice(0, 200) }) });
    }
  }
  return n;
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
      const r = b.evaluate ? await evaluate() : await tick({ only: Array.isArray(b.only) ? b.only : null });
      return new Response(JSON.stringify(r), { headers: { "Content-Type": "application/json" } });
    } catch (e) { return new Response(JSON.stringify({ error: String(e.message || e) }), { status: 500 }); }
  });
}
