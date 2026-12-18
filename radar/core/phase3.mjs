// VEXORA · رادار السوق · المرحلة 3: تصنيف النشر الخماسي، القوالب الإخبارية الجديدة، التفاعل المتقدم، الأزرار والدعوات المتنوعة.
// القاعدة: كل منشور من بيانات متوفرة وموثوقة. ما ننسب حركة السوق لسبب غير مؤكد («تزامنت مع» مو «بسبب»). ما نخترع أصوات أو أرقام.
import { baghdadTime, BRAND, trackUrl } from "./posts.mjs";
import { bgdKey, eventsBetween, levels24h, parseVs } from "./planner.mjs";
import { eventKey, sameStory } from "./text.mjs";

const RLM = "\u200F", esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const f2 = (v, d = 2) => (+v).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const sign = (v, d = 2) => (v > 0 ? "+" : v < 0 ? "−" : "") + f2(Math.abs(v), d);
const foot = ch => RLM + (ch ? `<a href="${esc(ch)}">${BRAND}</a>` : BRAND);
const T_BGD = iso => baghdadTime(iso, { withDate: true }) + " بتوقيت بغداد";

/* ===== 1) التصنيف الخماسي للنشر ===== */
export const PUB = {
  breaking: { icon: "🔴", ar: "عاجل مؤكد" }, high: { icon: "🟠", ar: "خبر عالي التأثير" }, medium: { icon: "🟡", ar: "خبر متوسط التأثير" },
  analysis: { icon: "🔵", ar: "تحليل وتفسير" }, internal: { icon: "⚪", ar: "غير مؤكد — للمراجعة الداخلية فقط" },
};
/** عاجل مؤكد = تأثير عاجل + (مصدر رسمي أو أكثر من مصدر). الشائعة وغير الموثّق ⚪ ما تنشر تلقائياً أبداً */
export function pubClass(x) {
  const v = x.verify;
  if (v === "unverified" || v === "rumor") return "internal";
  if (x.level === "critical") return v === "official" || v === "confirmed" ? "breaking" : "high";
  return { high: "high", medium: "medium", analysis: "analysis" }[x.level] || "internal";
}
/** صالح للنشر التلقائي: مو داخلي، عنده رابط وتوقيت أصلي، والتوقيت مو بالمستقبل ولا قديم */
export function autoPublishable(x, nowMs = Date.now(), { maxAgeH = 6 } = {}) {
  if (pubClass(x) === "internal") return { ok: false, why: "غير مؤكد — مراجعة داخلية" };
  if (!x.link) return { ok: false, why: "بدون رابط المصدر" };
  const t = Date.parse(x.date); if (!isFinite(t)) return { ok: false, why: "بدون توقيت المصدر الأصلي" };
  if (t - nowMs > 10 * 6e4) return { ok: false, why: "توقيت المصدر بالمستقبل" };
  if (nowMs - t > maxAgeH * 3600e3) return { ok: false, why: "الخبر قديم" };
  return { ok: true };
}

/* ===== 2) دعوات متنوعة (ما تتكرر ورا بعض) + أزرار حسب النوع ===== */
export const CTA = {
  share: ["شارك الخبر ويا متداول يهمه الذهب.", "إذا يهمك الذهب، هذا يهم ربعك همين.", "دز الخبر لصديقك اللي يتابع الأسواق."],
  predict: ["شنو توقعك قبل صدور القرار؟", "صوّت قبل الخبر ونشوف منو يطلع توقعه صح.", "سجّل توقعك الحين، والنتيجة تنزل رد على هذا المنشور."],
  save: ["احفظ هذا المنشور حتى نراجع النتيجة.", "خلي المنشور بالمحفوظات ونرجعله بعد الإغلاق."],
  who: ["منو توقع الحركة بشكل صحيح؟", "توقعك طلع صح؟ كلنا بالتعليقات… أو شاركها بالقناة."],
  learn: ["معلومة تفيدك بكل صفقة — شاركها ويا اللي بدأ يتداول.", "اختبر نفسك وشوف الشرح بعد ما تجاوب."],
};
const GROUP = { breaking: "share", news: "share", trump_said: "share", now: "share", why_up: "share", why_down: "share", gold_move: "share", gold_15m: "share", world_map: "share",
  pre_event: "predict", impact_poll: "predict", pre_ny: "predict", challenge: "predict", gold_today: "save", agenda: "save", next_day: "save", week_top: "save",
  reaction: "who", challenge_result: "who", poll_result: "who", vs_actual: "share", fact_check: "share", quiz: "learn", quiz_answer: "learn" };
const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
/** recent = آخر الدعوات المستخدمة: ما نكرر نفس الجملة */
export function ctaFor(kind, seed = "", recent = []) {
  const g = CTA[GROUP[kind] || "share"], start = hash(kind + seed) % g.length;
  for (let i = 0; i < g.length; i++) { const c = g[(start + i) % g.length]; if (!recent.includes(c)) return c; }
  return null;   // كل الجمل انستخدمت مؤخراً: بدون دعوة أحسن من التكرار
}
export const SITE = "https://albashafx.com/app.html", CHANNEL = "https://t.me/vexoranews123";
export function buttonsFor(kind, { ch = CHANNEL, campaign = "radar-news", shareText = "", site = SITE } = {}) {
  const share = (label, text) => ({ text: label, url: `https://t.me/share/url?url=${encodeURIComponent(ch)}&text=${encodeURIComponent(text || "")}` });
  const siteUrl = (frag = "radar") => trackUrl(`${site}?c=${campaign}#${frag}`, { src: "tg", campaign });
  const follow = { text: "➕ تابع رادار السوق", url: ch };
  if (["challenge", "pre_ny", "impact_poll", "pre_event", "quiz"].includes(kind)) return { inline_keyboard: [[share("🎯 تحدّى صديقك", shareText || "شارك بالتحدي على رادار السوق"), follow]] };
  if (["challenge_result", "poll_result", "quiz_answer", "results"].includes(kind)) return { inline_keyboard: [[share("📤 شارك النتيجة", shareText), follow]] };
  if (["gold_move", "gold_15m", "why_up", "why_down", "gold_today", "world_map", "now"].includes(kind)) return { inline_keyboard: [[share("📤 شارك", shareText), follow], [{ text: "📡 افتح رادار السوق بالموقع", url: siteUrl("radar") }]] };
  return { inline_keyboard: [[share("📤 شارك الخبر", shareText), follow], [{ text: "🔎 شاهد التحليل الكامل", url: siteUrl("radar") }]] };
}

/* ===== 3) جلسات الأسواق العالمية (للخريطة) ===== */
const MKTS = [["sydney", "سيدني", "Australia/Sydney", 7, 16], ["tokyo", "طوكيو", "Asia/Tokyo", 9, 18], ["london", "لندن", "Europe/London", 8, 17], ["newyork", "نيويورك", "America/New_York", 8, 17]];
function localHM(iso, tz) { const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", weekday: "short", hour12: false }).formatToParts(new Date(iso)).map(x => [x.type, x.value])); return { h: +p.hour % 24, m: +p.minute, wd: p.weekday }; }
function bgdAt(nowIso, tz, hh) { const d = new Date(nowIso); for (let off = -12; off <= 14; off++) { const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), hh - off, 0)); if (localHM(t.toISOString(), tz).h === hh) return baghdadTime(t.toISOString()); } return ""; }
export function sessionsStatus(nowIso) {
  return MKTS.map(([k, ar, tz, o, c]) => { const L = localHM(nowIso, tz), wk = L.wd === "Sat" || L.wd === "Sun", mins = L.h * 60 + L.m;
    return { k, ar, open: !wk && mins >= o * 60 && mins < c * 60, opens: bgdAt(nowIso, tz, o), closes: bgdAt(nowIso, tz, c) }; });
}

/* ===== 4) القوالب الإخبارية الجديدة (كل وحدة {kind, template, data, html} أو {skip}) ===== */
const RANK = { critical: 4, high: 3, medium: 2, analysis: 1, general: 0 };
// 01 ماذا يحدث الآن؟
export function nowPlan(items, prices, nowIso, { ch } = {}) {
  const t = Date.parse(nowIso), xs = (items || []).filter(x => x.title_ar && autoPublishable(x, t, { maxAgeH: 3 }).ok)
    .sort((a, b) => (RANK[b.level] - RANK[a.level]) || (Date.parse(b.date) - Date.parse(a.date))).slice(0, 4);
  if (xs.length < 2) return { skip: "ماكو أخبار مؤكدة كافية آخر 3 ساعات" };
  const g = prices?.["XAU/USD"];
  const html = [`${RLM}<b>📡 ماذا يحدث الآن؟</b>`, "", ...xs.map(x => `${RLM}${PUB[pubClass(x)].icon} ${esc(x.title_ar)} <i>(${esc(x.source_name || "")} · ${baghdadTime(x.date)})</i>`),
    ...(g ? ["", `${RLM}🥇 الذهب الحين: <code>${f2(g.last)}</code> (${sign((g.last - g.ref) / g.ref * 100)}% خلال 24 ساعة)`] : []), "", foot(ch)].join("\n");
  return { kind: "now", template: "now", level: "medium", campaign: "radar-news", html,
    data: { time: T_BGD(nowIso), items: xs.map(x => ({ t: x.title_ar, v: baghdadTime(x.date), col: { breaking: "#E8434F", high: "#F0A040", medium: "#E9BF4F", analysis: "#6FA8FF" }[pubClass(x)] })), gold: g?.last, gold_pct: g ? (g.last - g.ref) / g.ref * 100 : null, source: "المصادر: " + [...new Set(xs.map(x => x.source_name).filter(Boolean))].slice(0, 3).join(" · ") } };
}
// 02/03 لماذا ارتفع/هبط الذهب؟ — نعرض الأحداث المؤكدة المتزامنة فقط، وبدونها نقول صراحة ما أكو سبب مؤكد
export function whyPlan(mv, items, { ch, windowMin = 60 } = {}) {
  if (!mv || mv.stale) return { skip: "ماكو حركة ذهب حديثة" };
  const up = mv.delta > 0, to = Date.parse(mv.to);
  const rs = (items || []).filter(x => x.title_ar && ["official", "confirmed"].includes(x.verify) && ["critical", "high", "medium"].includes(x.level)
    && (x.markets || []).some(m => ["gold", "usd"].includes(m)) && to - Date.parse(x.date) >= -5 * 6e4 && to - Date.parse(x.date) <= windowMin * 6e4)
    .sort((a, b) => RANK[b.level] - RANK[a.level]).slice(0, 3);
  const head = up ? "لماذا ارتفع الذهب؟" : "لماذا هبط الذهب؟";
  const html = [`${RLM}<b>${up ? "📈" : "📉"} ${head}</b>`, "", `${RLM}الذهب ${up ? "صعد" : "نزل"} <b>${sign(mv.delta)}$</b> (${sign(mv.pct)}%) من <code>${f2(mv.prev)}</code> إلى <code>${f2(mv.now)}</code> بين ${baghdadTime(mv.from)} و${baghdadTime(mv.to)}.`, "",
    ...(rs.length ? [`${RLM}<b>أحداث مؤكدة تزامنت مع الحركة:</b>`, ...rs.map(x => `${RLM}• ${esc(x.title_ar)} <i>(${esc(x.source_name || "")} · ${baghdadTime(x.date)})</i>`), "", `${RLM}<i>التزامن ما يثبت السبب؛ هذي الأحداث المؤكدة الوحيدة بنفس التوقيت.</i>`]
      : [`${RLM}ما رصدنا خبر مؤكد بنفس التوقيت. الحركة ممكن تكون فنية أو من تدفقات ما إلها خبر معلن، وما ننسبها لسبب غير مؤكد.`]), "", foot(ch)].join("\n");
  return { kind: up ? "why_up" : "why_down", template: up ? "why_up" : "why_down", level: "medium", campaign: "radar-gold", html,
    data: { time: T_BGD(mv.to), prev: mv.prev, now: mv.now, delta: mv.delta, pct: mv.pct, window: `${baghdadTime(mv.from)}–${baghdadTime(mv.to)}`, series: mv.series, up,
      reasons: rs.map(x => ({ t: x.title_ar, v: baghdadTime(x.date), src: x.source_name })), source: "أسعار XAU/USD من محرك فيكسورا" + (rs.length ? " · " + [...new Set(rs.map(x => x.source_name))].join(" · ") : "") } };
}
// 04 ماذا قال ترامب؟ — النص الأصلي إلزامي (ما ننشر ترجمة بدون أصل)
export function trumpSaidPlan(p, { ch } = {}) {
  if (!p?.text_en || !p?.title_ar || !p?.link || !p?.date) return { skip: "النص الأصلي أو الرابط ناقص" };
  const html = [`${RLM}<b>🇺🇸 ماذا قال ترامب؟</b>`, "", `${RLM}🗣 «${esc(p.title_ar)}»`, "", `<i>"${esc(p.text_en.slice(0, 400))}"</i>`, "",
    `${RLM}🕐 ${T_BGD(p.date)} · <a href="${esc(p.link)}">النص الأصلي</a>`, `${RLM}<i>الترجمة بتصرّف للمعنى، والنص الإنجليزي هو المرجع.</i>`, "", foot(ch)].join("\n");
  return { kind: "trump_said", template: "trump_said", level: "medium", campaign: "radar-trump", html,
    data: { time: T_BGD(p.date), head: p.head || "ماذا قال ترامب؟", quote: p.title_ar, quote_en: p.text_en, topics: p.topics || [], source: "المصدر: " + (p.source_name || "Truth Social") } };
}
// 05 ماذا ينتظر الذهب اليوم؟
export function goldTodayPlan(events, h1, last, nowIso, { ch } = {}) {
  if (!isFinite(last)) return { skip: "ما أكو سعر ذهب محدّث" };
  const d0 = bgdKey(nowIso), evs = eventsBetween(events, nowIso, new Date(Date.parse(d0 + "T21:00:00Z")).toISOString()), lv = levels24h(h1);
  const html = [`${RLM}<b>🥇 ماذا ينتظر الذهب اليوم؟</b>`, "", `${RLM}السعر الحين: <code>${f2(last)}</code>`, ...lv.map(l => `${RLM}• <code>${f2(l.p)}</code> ${l.why}`), "",
    ...(evs.length ? [`${RLM}<b>أحداث اليوم المهمة (بتوقيت بغداد):</b>`, ...evs.slice(0, 6).map(e => `${RLM}• <code>${baghdadTime(e.at)}</code> ${esc(e.title_ar || e.title)}${e.forecast ? ` · المتوقع <code>${esc(e.forecast)}</code>` : ""}`)] : [`${RLM}ماكو أحداث عالية التأثير باقي اليوم.`]),
    "", foot(ch)].join("\n");
  return { kind: "gold_today", template: "gold_today", level: "medium", campaign: "radar-gold", html,
    data: { time: T_BGD(nowIso), now: last, hi: lv[0]?.p, lo: lv[1]?.p, events: evs.slice(0, 5).map(e => ({ name: e.title_ar || e.title, when: baghdadTime(e.at), high: true })), source: "أسعار فيكسورا · التقويم الاقتصادي" } };
}
// 06 قبل الخبر الاقتصادي بـ30 دقيقة (+ استطلاع توقع التأثير)
export function preEventPlan(events, nowIso, { ch, minBefore = 25, maxBefore = 35 } = {}) {
  const t = Date.parse(nowIso), e = (events || []).filter(x => x.impact === "High").find(x => { const d = (Date.parse(x.at) - t) / 6e4; return d >= minBefore && d <= maxBefore; });
  if (!e) return { skip: "ماكو خبر مهم بعد 30 دقيقة" };
  const mins = Math.round((Date.parse(e.at) - t) / 6e4), name = e.title_ar || e.title;
  const html = [`${RLM}<b>⏳ بعد ${mins} دقيقة: ${esc(name)}</b>`, "", `${RLM}🕐 الموعد: <code>${baghdadTime(e.at)}</code> بتوقيت بغداد`,
    e.forecast ? `${RLM}🎯 المتوقع: <code>${esc(e.forecast)}</code>` : null, e.previous ? `${RLM}↩️ السابق: <code>${esc(e.previous)}</code>` : null, "",
    `${RLM}صوّت تحت: شنو تتوقع تأثيره على الذهب؟ النتيجة تنزل رد على هذا المنشور بعد الخبر.`, "", foot(ch)].filter(x => x !== null).join("\n");
  return { kind: "pre_event", template: "pre_event", level: "high", campaign: "radar-poll", html, event_at: e.at,
    poll: { kind: "impact", question: `${name}: شنو تتوقع تأثيره على الذهب؟`.slice(0, 300), options: ["📈 يرفع الذهب", "📉 ينزل الذهب", "↔️ تأثير محدود (أقل من 5$)"], closes_at: new Date(Date.parse(e.at) + 30 * 6e4).toISOString(), event: { at: e.at, name } },
    data: { time: T_BGD(nowIso), head: `بعد ${mins} دقيقة: ${name}`, mins, when: baghdadTime(e.at), forecast: e.forecast || "—", previous: e.previous || "—", country: e.country, source: "التقويم الاقتصادي" } };
}
// 07 رد فعل الأسواق بعد الخبر — سعر الذهب قبل الخبر مباشرة والحين (شموع M5 حقيقية) + الفعلي مقابل المتوقع إذا صدر
export function reactionPlan(ev, bars, nowIso, { ch, actual = null } = {}) {
  const t0 = Date.parse(ev.at) / 1000, before = (bars || []).filter(b => b[0] < t0).pop(), last = (bars || [])[(bars || []).length - 1];
  if (!before || !last || last[0] < t0) return { skip: "ماكو أسعار بعد الخبر بعد" };
  const d = last[4] - before[4], pct = d / before[4] * 100, name = ev.title_ar || ev.title;
  const html = [`${RLM}<b>⚡ رد فعل الأسواق: ${esc(name)}</b>`, "",
    ...(actual ? [`${RLM}📊 الفعلي <b>${esc(actual)}</b> مقابل المتوقع <code>${esc(ev.forecast || "—")}</code> (السابق <code>${esc(ev.previous || "—")}</code>)`] : []),
    `${RLM}🥇 الذهب قبل الخبر: <code>${f2(before[4])}</code> (${baghdadTime(new Date(before[0] * 1000).toISOString())})`,
    `${RLM}🥇 الذهب الحين: <code>${f2(last[4])}</code> (${baghdadTime(new Date((last[0] + 300) * 1000).toISOString())})`, `${RLM}↕️ التغير: <b>${sign(d)}$ (${sign(pct)}%)</b>`, "",
    `${RLM}<i>رد الفعل الأولي ممكن يتغير خلال الجلسة.</i>`, "", foot(ch)].join("\n");
  return { kind: "reaction", template: "reaction", level: "high", campaign: "radar-news", html,
    data: { time: T_BGD(nowIso), head: `رد فعل الذهب على ${name}`, before: before[4], now: last[4], delta: d, pct, actual, forecast: ev.forecast, previous: ev.previous, series: (bars || []).filter(b => b[0] >= t0 - 1800).map(b => b[4]), source: "أسعار XAU/USD من محرك فيكسورا · التقويم الاقتصادي" } };
}
// 08 خريطة الأسواق العالمية — جلسات مفتوحة/مسكّرة + أسعار المنصة
export function worldMapPlan(nowIso, prices, { ch } = {}) {
  const S = sessionsStatus(nowIso), ps = Object.entries(prices || {}).filter(([, p]) => isFinite(p.last) && isFinite(p.ref));
  const html = [`${RLM}<b>🗺 خريطة الأسواق العالمية</b>`, "", ...S.map(s => `${RLM}${s.open ? "🟢" : "⚫️"} ${s.ar}: ${s.open ? "مفتوحة" : "مسكّرة"} <i>(${s.opens}–${s.closes} بغداد)</i>`),
    ...(ps.length ? ["", ...ps.map(([k, p]) => `${RLM}${p.last >= p.ref ? "🟢" : "🔴"} ${esc(p.name || k)}: <code>${f2(p.last, p.dec ?? 2)}</code> (${sign((p.last - p.ref) / p.ref * 100)}%)`)] : []), "", foot(ch)].join("\n");
  return { kind: "world_map", template: "world_map", level: "medium", campaign: "radar-news", html,
    data: { time: T_BGD(nowIso), sessions: S, markets: ps.map(([k, p]) => ({ name: p.name || k, pct: (p.last - p.ref) / p.ref * 100, last: p.last })), source: "أوقات الجلسات المحلية · أسعار فيكسورا" } };
}
// (بدل «نتائج الصفقات») خريطة أداء الأسواق — تغيّر الأسواق خلال 24 ساعة من أسعار حقيقية فقط
export function marketsPerfPlan(prices, nowIso, { ch, source = "أسعار فيكسورا" } = {}) {
  const ms = Object.entries(prices || {}).filter(([, p]) => isFinite(p.last) && isFinite(p.ref ?? NaN) || isFinite(p.pct)).map(([k, p]) => ({ name: p.name || k, last: p.last, pct: isFinite(p.pct) ? +p.pct : (p.last - p.ref) / p.ref * 100, dec: p.dec ?? 2 }));
  if (ms.length < 3) return { skip: "أقل من 3 أسواق بأسعار محدّثة" };
  const sorted = [...ms].sort((a, b) => b.pct - a.pct);
  const html = [`${RLM}<b>🗺 خريطة أداء الأسواق</b>`, "", ...sorted.map(m => `${RLM}${m.pct >= 0 ? "🟢" : "🔴"} ${esc(m.name)}: <b>${sign(m.pct)}%</b>${isFinite(m.last) ? ` · <code>${f2(m.last, m.dec)}</code>` : ""}`), "",
    `${RLM}<i>الأقوى: ${esc(sorted[0].name)} · الأضعف: ${esc(sorted[sorted.length - 1].name)}</i>`, "", foot(ch)].join("\n");
  return { kind: "markets_perf", template: "markets_perf", level: "medium", campaign: "radar-wrap", html, data: { time: T_BGD(nowIso), markets: sorted.slice(0, 9).map(m => ({ name: m.name, pct: m.pct, last: m.last })), source: "المصدر: " + source } };
}
// 09 أقوى أحداث الأسبوع
export function weekTopPlan(items, nowIso, { ch, n = 5 } = {}) {
  const t = Date.parse(nowIso), xs = (items || []).filter(x => x.title_ar && pubClass(x) !== "internal" && t - Date.parse(x.date) < 7 * 864e5 && RANK[x.level] >= 3)
    .sort((a, b) => (RANK[b.level] - RANK[a.level]) || (Date.parse(b.date) - Date.parse(a.date)));
  const seen = new Set(), pick = []; for (const x of xs) { if (pick.length >= n) break; if ([...seen].some(s => sameStory(s, x).same)) continue; seen.add(x); pick.push(x); }
  if (pick.length < 3) return { skip: "أحداث الأسبوع المؤكدة أقل من 3" };
  const DAY = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"], day = x => DAY[new Date(Date.parse(x.date) + 3 * 3600e3).getUTCDay()];
  const html = [`${RLM}<b>🏆 أقوى أحداث الأسبوع</b>`, "", ...pick.map((x, i) => `${RLM}${i + 1}. ${esc(x.title_ar)} <i>(${day(x)} · ${esc(x.source_name || "")})</i>`), "", foot(ch)].join("\n");
  return { kind: "week_top", template: "week_top", level: "medium", campaign: "radar-wrap", html,
    data: { time: T_BGD(nowIso), items: pick.map(x => ({ t: x.title_ar, v: day(x), col: x.level === "critical" ? "#E8434F" : "#F0A040" })), source: "مصادر الرادار الموثقة" } };
}
// 10 حقيقة أم شائعة؟ — الحكم بس إذا مصدر رسمي يأكد أو ينفي نفس الحدث. بدونه ما ننشر (نخلي الشائعة للمراجعة الداخلية)
export function factCheckVerdict(claim, officials) {
  const kc = eventKey([claim.title, claim.title_en].filter(Boolean).join(" ")); if (!kc) return null;
  const [inst] = kc.split(":");
  for (const o of officials || []) {
    if (o.verify !== "official") continue;
    if (claim.date && o.date && Math.abs(Date.parse(o.date) - Date.parse(claim.date)) > 72 * 3600e3) continue;
    const ko = eventKey([o.title, o.title_en].filter(Boolean).join(" ")); if (!ko) continue;
    if (ko === kc) return { verdict: "true", official: o };
    if (ko.split(":")[0] === inst) return { verdict: "false", official: o };
  }
  return null;
}
export function factCheckPlan(claim, officials, nowIso, { ch } = {}) {
  const v = factCheckVerdict(claim, officials); if (!v) return { skip: "ما أكو مصدر رسمي يحسم الادعاء — يبقى للمراجعة الداخلية" };
  const ok = v.verdict === "true", o = v.official;
  const html = [`${RLM}<b>🔍 حقيقة أم شائعة؟</b>`, "", `${RLM}❔ المتداول: «${esc(claim.title_ar || claim.title)}»`, "", `${RLM}${ok ? "✅ <b>صحيح</b>" : "❌ <b>غير صحيح</b>"}`,
    `${RLM}📌 الرسمي: ${esc(o.title_ar || o.title)} <i>(${esc(o.source_name || "")} · ${T_BGD(o.date)})</i>`, `${RLM}🔗 <a href="${esc(o.link)}">المصدر الرسمي</a>`, "", foot(ch)].join("\n");
  return { kind: "fact_check", template: "fact_check", level: "medium", campaign: "radar-news", html,
    data: { time: T_BGD(nowIso), head: claim.title_ar || claim.title, verdict: v.verdict, truth: o.title_ar || o.title, source: "المصدر الرسمي: " + (o.source_name || ""), bgText: o.title } };
}
// 11 مقارنة التوقعات بالنتائج الفعلية (من عناوين البيانات «X vs Y» + السابق من التقويم)
export function vsActualPlan(items, events, nowIso, { ch } = {}) {
  const t = Date.parse(nowIso), rows = (items || []).filter(x => t - Date.parse(x.date) < 8 * 3600e3).map(x => ({ x, v: parseVs(x.title) })).filter(z => z.v).slice(0, 5);
  if (!rows.length) return { skip: "ماكو بيانات صدرت بأرقام واضحة" };
  const num = s => parseFloat(String(s).replace(/[^\d.+−-]/g, "").replace("−", "-"));
  const prev = x => (events || []).find(e => Math.abs(Date.parse(e.at) - Date.parse(x.date)) < 3600e3 && (e.title_ar === x.title_ar || (e.title || "").split(" ")[0] && (x.title || "").includes((e.title || "").split(" ")[0])))?.previous || x.previous || "—";
  const R = rows.map(({ x, v }) => { const a = num(v.actual), f = num(v.forecast); return { name: x.title_ar || v.name, actual: v.actual, forecast: v.forecast, previous: prev(x), beat: isFinite(a) && isFinite(f) ? Math.sign(a - f) : 0 }; });
  const html = [`${RLM}<b>📊 التوقعات مقابل النتائج الفعلية</b>`, "", ...R.map(r => `${RLM}${r.beat > 0 ? "⬆️" : r.beat < 0 ? "⬇️" : "⏺"} ${esc(r.name)}: الفعلي <b>${esc(r.actual)}</b> · المتوقع <code>${esc(r.forecast)}</code> · السابق <code>${esc(r.previous)}</code>`),
    "", `${RLM}<i>⬆️ أعلى من المتوقع · ⬇️ أقل من المتوقع. «أعلى» مو دائماً إيجابي (مثل طلبات البطالة).</i>`, "", foot(ch)].join("\n");
  return { kind: "vs_actual", template: "vs_actual", level: "high", campaign: "radar-news", html, data: { time: T_BGD(nowIso), rows: R, source: "المصادر: " + [...new Set(rows.map(r => r.x.source_name).filter(Boolean))].join(" · ") } };
}
// 12 الذهب خلال آخر 15 دقيقة — نفس مراقب الحركة بقالب مخصص
export function gold15Plan(mv, { ch } = {}) {
  if (!mv || mv.stale) return { skip: "ماكو حركة" };
  const up = mv.delta > 0;
  const html = [`${RLM}<b>⏱ الذهب خلال آخر 15 دقيقة</b>`, "", `${RLM}${up ? "📈" : "📉"} <code>${f2(mv.prev)}</code> ← <code>${f2(mv.now)}</code>`, `${RLM}⚡ <b>${sign(mv.delta)}$ (${sign(mv.pct)}%)</b> بين ${baghdadTime(mv.from)} و${baghdadTime(mv.to)}`,
    `${RLM}↕️ مدى الحركة: <code>${f2(mv.lo)}</code> – <code>${f2(mv.hi)}</code>`, "", foot(ch)].join("\n");
  return { kind: "gold_15m", template: "gold_15m", level: "high", campaign: "radar-gold", html,
    data: { time: T_BGD(mv.to), prev: mv.prev, now: mv.now, delta: mv.delta, pct: mv.pct, hi: mv.hi, lo: mv.lo, series: mv.series, up, window: `${baghdadTime(mv.from)}–${baghdadTime(mv.to)}`, source: "أسعار XAU/USD من محرك فيكسورا · شموع 5 دقائق" } };
}

/* ===== 5) التفاعل ===== */
/** تحدي الذهب: السعر المرجعي ووقت الإغلاق وحدود الخيارات واضحة قبل التصويت */
export function challenge2Plan(ref, nowIso, { ch, band = 10, closeBgd = "23:00" } = {}) {
  if (!isFinite(ref)) return { skip: "ما أكو سعر مرجعي" };
  const d0 = bgdKey(nowIso), [hh, mm] = closeBgd.split(":").map(Number), closes = new Date(Date.parse(d0 + "T00:00:00Z") + ((hh - 3) * 60 + mm) * 6e4).toISOString();
  if (Date.parse(closes) - Date.parse(nowIso) < 3600e3) return { skip: "الوقت قريب من الإغلاق" };
  const hi = Math.round((ref + band) * 100) / 100, lo = Math.round((ref - band) * 100) / 100;
  const options = [`🟢 أعلى من ${f2(hi)}`, `🔴 أقل من ${f2(lo)}`, `🟡 قريب: بين ${f2(lo)} و${f2(hi)}`];
  const html = [`${RLM}<b>📡 تحدي الذهب اليوم</b>`, "", `${RLM}برأيك وين راح يكون الذهب الساعة <b>${closeBgd}</b> بتوقيت بغداد؟`, "",
    `${RLM}📌 السعر المرجعي: <code>${f2(ref)}</code> (${baghdadTime(nowIso)})`, `${RLM}🟢 أعلى من السعر الحالي: فوق <code>${f2(hi)}</code>`, `${RLM}🔴 أقل من السعر الحالي: تحت <code>${f2(lo)}</code>`, `${RLM}🟡 قريب من السعر الحالي: بين <code>${f2(lo)}</code> و<code>${f2(hi)}</code>`, "",
    `${RLM}النتيجة تنزل رد على هذا المنشور بالسعر الفعلي وعدد الأصوات الحقيقي.`, "", foot(ch)].join("\n");
  return { kind: "challenge", template: "challenge", level: "general", campaign: "radar-challenge", html,
    poll: { kind: "gold_challenge", question: `وين يكون الذهب الساعة ${closeBgd} بغداد؟ (المرجع ${f2(ref)})`, options, bounds: [lo, hi], order: ["above", "below", "near"], ref_price: ref, closes_at: closes },
    data: { title: "تحدي الذهب اليوم", time: T_BGD(nowIso), question: `برأيك وين يكون الذهب الساعة ${closeBgd}؟`, options: [`فوق ${f2(hi, 0)}`, `تحت ${f2(lo, 0)}`, `بين ${f2(lo, 0)} و${f2(hi, 0)}`], ref, deadline: `المرجع ${f2(ref)} · الإغلاق ${closeBgd} بغداد`, source: "تحدي المتابعين" } };
}
/** الجواب الصحيح لتحدي الذهب الجديد */
export function challenge2Correct(bounds, close) { const [lo, hi] = bounds; return close > hi ? 0 : close < lo ? 1 : 2; }
/** سؤال قبل افتتاح نيويورك: الاتجاه بأول ساعة (يتحسم بسعر بعد ساعة من الافتتاح) */
export function preNyPlan(nowIso, ref, { ch, nyBgd } = {}) {
  if (!isFinite(ref) || !nyBgd) return { skip: "ما أكو سعر أو موعد" };
  const d0 = bgdKey(nowIso), [h, m] = nyBgd.split(":").map(Number), open = Date.parse(d0 + "T00:00:00Z") + ((h - 3) * 60 + m) * 6e4;
  const html = [`${RLM}<b>🇺🇸 سؤال قبل افتتاح نيويورك</b>`, "", `${RLM}الافتتاح الساعة <code>${nyBgd}</code> بتوقيت بغداد. شنو تتوقع للذهب بأول ساعة؟`, `${RLM}📌 المرجع: <code>${f2(ref)}</code> · الحسم بسعر الساعة ${baghdadTime(new Date(open + 3600e3).toISOString())}`, "", foot(ch)].join("\n");
  return { kind: "pre_ny", template: "challenge", level: "general", campaign: "radar-poll", html,
    poll: { kind: "pre_ny", question: "الذهب بأول ساعة من افتتاح نيويورك؟", options: ["📈 يصعد أكثر من 5$", "📉 ينزل أكثر من 5$", "↔️ يبقى ضمن ±5$"], ref_price: ref, bounds: [ref - 5, ref + 5], closes_at: new Date(open + 3600e3).toISOString() },
    data: { title: "سؤال قبل افتتاح نيويورك", time: T_BGD(nowIso), question: "شنو تتوقع للذهب بأول ساعة من افتتاح نيويورك؟", options: ["يصعد +5$", "ينزل −5$", "ضمن ±5$"], deadline: `المرجع ${f2(ref)}`, source: "تحدي المتابعين" } };
}
/**
 * نتيجة أي استطلاع، ترد على المنشور الأصلي (reply_to = رسالة الاستطلاع). الأصوات من stopPoll فقط.
 * correct اختياري: للتحدي/الاختبار. ما نعرض «صح/غلط» لاستطلاع رأي بحت.
 */
export function pollResultPlan(poll, results, { ch, correct = null, close = null, explanation = null } = {}) {
  const tot = (results || []).reduce((s, r) => s + (r.voter_count || 0), 0), pct = i => tot ? Math.round((results[i]?.voter_count || 0) / tot * 100) : 0;
  const title = { gold_challenge: "🏁 نتيجة تحدي الذهب", pre_ny: "🏁 نتيجة سؤال افتتاح نيويورك", impact: "🏁 نتيجة توقع تأثير الخبر", quiz: "✅ الإجابة الصحيحة", opinion: "📊 نتيجة التصويت" }[poll.kind] || "📊 نتيجة التصويت";
  const html = [`${RLM}<b>${title}</b>`, "", ...(close != null ? [`${RLM}السعر الفعلي: <code>${f2(close)}</code>`] : []), ...(correct != null ? [`${RLM}الجواب الصحيح: <b>${esc(poll.options[correct])}</b>`] : []),
    ...(explanation ? [`${RLM}💡 ${esc(explanation)}`] : []), "",
    ...(poll.options || []).map((o, i) => `${RLM}${correct === i ? "✅" : "▫️"} ${esc(o)}: <b>${pct(i)}%</b>`), "", `${RLM}👥 عدد المشاركين: <b>${tot}</b>`,
    ...(tot === 0 ? [`${RLM}<i>ما صوّت أحد هالمرة.</i>`] : []), "", foot(ch)].join("\n");
  return { kind: poll.kind === "quiz" ? "quiz_answer" : poll.kind === "gold_challenge" ? "challenge_result" : "poll_result", template: null, level: "general", campaign: "radar-poll", html, reply_to: poll.tg_message_id || null, total: tot, correct };
}
/** حسم استطلاع حسب نوعه من الأسعار الحقيقية. يرجع index الجواب الصحيح أو null */
export function resolveCorrect(poll, { close, before } = {}) {
  if (poll.kind === "quiz") return poll.correct_option ?? null;
  if (poll.kind === "gold_challenge" && isFinite(close)) return poll.outcome?.order ? challenge2Correct(poll.outcome.bounds, close) : (close > poll.outcome.bounds[1] ? 0 : close >= poll.outcome.bounds[0] ? 1 : 2);
  if (poll.kind === "pre_ny" && isFinite(close) && isFinite(poll.ref_price)) { const d = close - poll.ref_price; return d > 5 ? 0 : d < -5 ? 1 : 2; }
  if (poll.kind === "impact" && isFinite(close) && isFinite(before)) { const d = close - before; return d > 5 ? 0 : d < -5 ? 1 : 2; }
  return null;
}

/* ===== 6) الجدول الذكي (توقيت بغداد، 5–7 منشورات، فقرات اختيارية) ===== */
export const SMART_SCHEDULE = [
  { at: "09:00", kind: "morning", ar: "صباح الأسواق" }, { at: "10:00", kind: "gold_today", ar: "أهم أحداث اليوم" },
  { at: "13:00", kind: "quiz", ar: "سؤال أو اختبار تفاعلي" }, { at: "19:00", kind: "challenge", ar: "تحدي الذهب" },
  { at: "22:00", kind: "daily_wrap", ar: "حصيلة الأسواق" }, { at: "23:00", kind: "next_day", ar: "استعدادات الغد" },
];   // + افتتاح لندن/نيويورك من sessionOpens، وقبل الخبر/بعده من التقويم
export const DAILY_DEFAULT = 6;
/** ترتيب الأولوية لما يقترب الحد اليومي: العاجل المؤكد ما يخضع للحد */
export const PRIORITY = { breaking: 100, reaction: 80, pre_event: 75, gold_15m: 70, why_up: 65, why_down: 65, challenge_result: 60, poll_result: 60, quiz_answer: 55, london_open: 50, ny_open: 50, gold_today: 45, challenge: 40, daily_wrap: 40, now: 35, vs_actual: 60, quiz: 30, morning: 30, next_day: 25, world_map: 20, week_top: 20, fact_check: 50, trump_said: 45 };
export function budgetOk(kind, pub, sentToday, cfgMax = DAILY_DEFAULT) {
  if (pub === "breaking") return { ok: true };
  const max = Math.min(7, Math.max(5, +cfgMax || DAILY_DEFAULT));
  if (sentToday >= max) return { ok: false, why: `وصل الحد اليومي (${max})` };
  if (sentToday >= max - 1 && (PRIORITY[kind] || 0) < 50) return { ok: false, why: "آخر منشور باليوم محجوز للأهم" };
  return { ok: true };
}
/** منع المحتوى الفارغ: كل نوع لازم يحمل بيانات */
export function notEmpty(plan) {
  if (!plan || plan.skip) return false;
  const d = plan.data || {}; if (!plan.html || plan.html.replace(/<[^>]+>/g, "").trim().length < 40) return false;
  if (["now", "week_top", "daily_wrap"].includes(plan.kind)) return (d.items || []).length >= 2;
  if (["gold_today"].includes(plan.kind)) return isFinite(d.now);
  if (plan.kind === "vs_actual") return (d.rows || []).length >= 1;
  return true;
}
