// VEXORA · رادار السوق · صياغة منشورات تيليجرام، الاستطلاعات، الأزرار، روابط التتبع، جدول النشر بتوقيت بغداد
import { LEVELS, MARKET_AR, TRUMP_AR } from "./classify.mjs";
import { VERIFY_AR } from "./text.mjs";

export const BRAND = "📡 رادار السوق";
export const SITE_HOME = "https://albashafx.com/app.html", CHANNEL_HOME = "https://t.me/vexoranews123";
/** تذييل موحد تحت كل منشور: رابط القناة ورابط الموقع ظاهرين (الموقع بكود حملة حتى تنحسب الزيارات) */
export function footLinks() {
  // نص ثابت حسب طلب المالك (نفسه تحت كل منشور بقناة الأخبار): الروابط ظاهرة كاملة وتيليجرام يحوّلها روابط تلقائياً
  return ["\u200F📡 تابع رادار السوق", CHANNEL_HOME, "", "\u200F🌐 اكتشف منصة VEXORA", "https://albashafx.com"].join("\n");
}
/** يضمن النهاية المعتمدة تحت أي منشور (حتى لو المالك عدّل النص ونسى التذييل) */
export function withFooter(html) {
  const f = footLinks(), t = String(html || "").trimEnd();
  return t.endsWith(f) ? t : (t.includes("\u200F📡 تابع رادار السوق") ? t.slice(0, t.lastIndexOf("\u200F📡 تابع رادار السوق")).trimEnd() : t) + "\n\n" + f;
}
/** تعليق الصورة حده 1024 حرف: نشيل أسطر من آخر المتن (مو من التذييل) بدون ما نقص وسم HTML بالنص */
export function fitCaption(html, max = 1024) {
  const full = withFooter(html); if (full.length <= max) return full;
  const f = footLinks(), body = full.slice(0, full.length - f.length).trimEnd().split("\n");
  while (body.length && (body.join("\n") + "\n…\n\n" + f).length > max) body.pop();
  return body.join("\n") + "\n…\n\n" + f;
}
const RLM = "\u200F";
const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const FLAG = { us: "🇺🇸", eu: "🇪🇺", uk: "🇬🇧", jp: "🇯🇵", cn: "🇨🇳", ru: "🇷🇺", ca: "🇨🇦", ch: "🇨🇭", au: "🇦🇺", world: "🌍" };
const REGION_AR = { us: "الولايات المتحدة", eu: "منطقة اليورو", uk: "بريطانيا", jp: "اليابان", cn: "الصين", ru: "روسيا", ca: "كندا", ch: "سويسرا", au: "أستراليا", world: "العالم" };

/** وقت بغداد (ثابت +03:00 بدون توقيت صيفي) بصيغة 24 ساعة */
export function baghdadTime(iso, { withDate = false } = {}) {
  const d = new Date(iso);
  const f = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Baghdad", hour: "2-digit", minute: "2-digit", ...(withDate ? { day: "2-digit", month: "2-digit" } : {}) });
  return f.format(d).replace(",", "");
}

/** الخبر بالقالب المعتمد. item: {title_ar, summary_ar, region, markets, level, verify, link, date, source_name} */
export function newsPost(item, { channelLink } = {}) {
  const L = LEVELS[item.level] || LEVELS.general, rg = item.region || "world";
  const head = item.level === "critical" ? `${L.icon} عاجل | ${REGION_AR[rg]}` : `${L.icon} ${L.ar} | ${REGION_AR[rg]}`;
  const mk = (item.markets || []).map(m => MARKET_AR[m]).filter(Boolean);
  const lines = [
    `${RLM}<b>${head}</b>`, "",
    `${RLM}${FLAG[rg] || "🌍"} <b>${esc(item.title_ar)}</b>`, "",
    `${RLM}📰 ${esc(item.summary_ar)}`,
  ];
  if (item.verify && item.verify !== "official" && item.verify !== "confirmed") lines.push("", `${RLM}⚠️ ${VERIFY_AR[item.verify]}`);
  if (mk.length) lines.push("", `${RLM}📊 <b>الأسواق التي قد تتأثر</b>`, "", ...mk.map(x => RLM + x));
  if (item.scenarios?.length) lines.push("", `${RLM}🧭 <b>سيناريوهات محتملة</b> (مو توقّع أكيد)`, ...item.scenarios.map(s => `${RLM}• ${esc(s)}`));
  lines.push("", `${RLM}🕐 ${baghdadTime(item.date, { withDate: true })} بتوقيت بغداد`, `${RLM}🔗 <a href="${esc(item.link)}">المصدر الأصلي: ${esc(item.source_name || "")}</a>`, "", footLinks(channelLink || CHANNEL_HOME));
  return lines.join("\n");
}

/** تصريح ترامب: الترجمة + رابط المصدر + وقت النشر + الأثر المحتمل */
export function trumpPost(item, { channelLink } = {}) {
  const tp = (item.trump_topics || []).map(k => TRUMP_AR[k]).filter(Boolean);
  return [`${RLM}<b>🇺🇸 تصريح ترامب</b>${tp.length ? ` · ${tp.join(" · ")}` : ""}`, "",
    `${RLM}🗣 «${esc(item.title_ar)}»`, "",
    item.summary_ar ? `${RLM}📰 ${esc(item.summary_ar)}` : null,
    (item.markets || []).length ? `\n${RLM}📊 <b>قد يتأثر:</b> ${(item.markets || []).map(m => MARKET_AR[m]).filter(Boolean).join(" · ")}` : null,
    "", `${RLM}🕐 ${baghdadTime(item.date, { withDate: true })} بتوقيت بغداد`, `${RLM}🔗 <a href="${esc(item.link)}">النص الأصلي</a>`,
    `${RLM}<i>ترجمة بتصرّف للمعنى. النص الإنجليزي الأصلي هو المرجع.</i>`, "", footLinks(channelLink || CHANNEL_HOME)].filter(x => x !== null).join("\n");
}

/** حركة الذهب خلال آخر 15 دقيقة — من أسعار حقيقية بس */
export function goldMovePost({ prev, now, from, to, event, levels = [], dec = 2 }, { channelLink } = {}) {
  const d = now - prev, pct = d / prev * 100, up = d >= 0;
  return [`${RLM}<b>🚨 ماذا حدث للذهب خلال آخر 15 دقيقة؟</b>`, "",
    `${RLM}🥇 السعر السابق: <code>${prev.toFixed(dec)}</code> <i>(${baghdadTime(from)})</i>`,
    `${RLM}${up ? "📈" : "📉"} السعر الحالي: <code>${now.toFixed(dec)}</code> <i>(${baghdadTime(to)})</i>`,
    `${RLM}⚡ مقدار الحركة: <b>${up ? "+" : "−"}${Math.abs(d).toFixed(dec)}$</b> (${up ? "+" : "−"}${Math.abs(pct).toFixed(2)}%)`,
    `${RLM}📰 الحدث المتزامن: ${event ? esc(event) : "ما رصدنا خبر مؤكد بنفس التوقيت"}`,
    ...(levels.length ? ["", `${RLM}👁 <b>مستويات تستحق المراقبة</b>`, ...levels.map(l => `${RLM}• <code>${(+l.p).toFixed(dec)}</code> ${esc(l.why || "")}`)] : []),
    "", footLinks(channelLink || CHANNEL_HOME)].join("\n");
}

/** توافق المحللين + استطلاع رأي. الأرقام من بيانات حقيقية ويُذكر حجم العينة */
export function consensusPost(c, { assetAr = "الذهب", channelLink, minN = 3 } = {}) {
  if (!c || c.n < minN) return null;   // عينة صغيرة = ما ننشر (ما نجمّل)
  return [`${RLM}<b>🌍 ماذا يتوقع المحللون لـ${assetAr}؟</b>`, "",
    `${RLM}🟢 يتوقعون الصعود: <b>${c.up}</b>`, `${RLM}🔴 يتوقعون الهبوط: <b>${c.down}</b>`, `${RLM}🟡 بانتظار التأكيد: <b>${c.wait}</b>`, "",
    `${RLM}📊 نسبة توافق الآراء: <b>${c.agreement}%</b> من <b>${c.n}</b> محللين`,
    `${RLM}<i>التوافق ما يضمن نجاح الصفقة.</i>`, "", `${RLM}إنت شنو تتوقع؟ 👇`, "", footLinks(channelLink || CHANNEL_HOME)].join("\n");
}
export const consensusPoll = assetAr => ({ question: `شنو تتوقع لـ${assetAr} لنهاية اليوم؟`, options: ["👍 صعود", "🔥 هبوط", "👀 انتظار"], is_anonymous: true });

/** أزرار تحت المنشور: مشاركة، متابعة، التحليل الكامل بالموقع (كلها روابط عادية، ما تحتاج صلاحيات) */
export function buttons({ shareText, channelLink, siteUrl, campaign }) {
  const share = `https://t.me/share/url?url=${encodeURIComponent(channelLink)}&text=${encodeURIComponent(shareText || "")}`;
  const row = [{ text: "📤 شارك الخبر", url: share }, { text: "➕ تابع القناة", url: channelLink }];
  const rows = [row];
  if (siteUrl) rows.push([{ text: "🔎 التحليل الكامل بالموقع", url: trackUrl(siteUrl, { src: "tg", campaign }) }]);
  return { inline_keyboard: rows };
}
/** رابط موقع بمعرّف حملة (يقرأه نظام التتبع الموجود vx-utm.js) */
export function trackUrl(url, { src = "tg", campaign = "radar", content } = {}) {
  const u = new URL(url); u.searchParams.set("utm_source", src); u.searchParams.set("utm_medium", "radar"); u.searchParams.set("utm_campaign", campaign);
  if (content) u.searchParams.set("utm_content", content);
  return u.toString();
}
/** اسم رابط دعوة قابل للتتبع (يُنشأ بـ createChatInviteLink ويحسب المنضمين لكل رابط) */
export const inviteName = (kind, date) => `radar-${kind}-${String(date).slice(0, 10)}`.slice(0, 32);

/* ===== جدول النشر ===== */
export const DEFAULT_SCHEDULE = [
  { at: "09:00", kind: "agenda", ar: "أجندة الأسواق اليوم" },
  { at: "12:00", kind: "gold_radar", ar: "رادار الذهب" },   // كانت 11:00: تتعارض ويّا افتتاح لندن شتاءً,
  { at: "13:00", kind: "analysts", ar: "توقعات المحللين" },
  { at: "15:00", kind: "us_data", ar: "الأخبار الاقتصادية الأمريكية" },
  { at: "18:00", kind: "markets_move", ar: "تحركات الأسواق" }, // كانت 17:00: تتعارض ويّا افتتاح نيويورك شتاءً,
  { at: "19:00", kind: "challenge", ar: "سؤال وتحدي المتابعين" },
  { at: "21:00", kind: "daily_wrap", ar: "حصيلة اليوم" },
  { at: "23:00", kind: "next_day", ar: "استعدادات اليوم التالي" },
];
/** الفتحة الحالية بتوقيت بغداد (±tolMin دقيقة). يرجع null إذا ماكو فتحة */
export function dueSlot(nowIso, schedule = DEFAULT_SCHEDULE, { tolMin = 4 } = {}) {
  const hm = baghdadTime(nowIso), [h, m] = hm.split(":").map(Number), cur = h * 60 + m;
  return schedule.find(s => { const [a, b] = s.at.split(":").map(Number); return Math.abs(a * 60 + b - cur) <= tolMin; }) || null;
}
/** جلسات السوق بتوقيت بغداد (تتغير مع التوقيت الصيفي بلندن ونيويورك) */
export function sessionsBaghdad(dateIso) {
  const at = (tz, hh) => { // الساعة hh بتوقيت tz → وقت بغداد
    const d = new Date(dateIso), y = d.getUTCFullYear(), mo = d.getUTCMonth(), da = d.getUTCDate();
    for (let off = -12; off <= 14; off++) {
      const t = new Date(Date.UTC(y, mo, da, hh - off, 0));
      const loc = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", hour12: false }).format(t);
      if (+loc === hh) return baghdadTime(t.toISOString());
    }
    return null;
  };
  return { london_open: at("Europe/London", 8), ny_open: at("America/New_York", 8), ny_data: at("America/New_York", 8) && at("America/New_York", 8), ny_close: at("America/New_York", 17) };
}
/** «لا تنشر محتوى فارغ لمجرد الالتزام بالموعد» */
export function slotReady(kind, content) {
  if (!content) return { ok: false, why: "ما أكو محتوى" };
  if (kind === "analysts" && (content.n || 0) < 3) return { ok: false, why: "عينة المحللين أقل من 3" };
  if (["agenda", "us_data", "next_day"].includes(kind) && !(content.events || []).length) return { ok: false, why: "ماكو أحداث بالتقويم" };
  if (kind === "daily_wrap" && !(content.items || []).length) return { ok: false, why: "ماكو أخبار اليوم" };
  return { ok: true };
}
