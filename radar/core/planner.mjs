// VEXORA · رادار السوق · النشر التلقائي والتفاعل: الجدول اليومي، الجلسات، حركة الذهب، الأحداث، الحصيلة، الأسئلة، الاستطلاعات، منع الإفراط
// كل دالة بناء ترجع {kind, template, data, html, poll?} أو {skip: سبب}. ما نخترع أرقام: إذا البيانات ناقصة نتخطى ونكتب السبب.
import { baghdadTime, DEFAULT_SCHEDULE, BRAND } from "./posts.mjs";

const RLM = "\u200F", esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const f2 = (v, d = 2) => (+v).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const sign = v => (v > 0 ? "+" : v < 0 ? "−" : "") + f2(Math.abs(v));
const foot = ch => RLM + (ch ? `<a href="${esc(ch)}">${BRAND}</a>` : BRAND);
export const bgdKey = (iso) => new Date(Date.parse(iso) + 3 * 3600e3).toISOString().slice(0, 10);   // يوم بغداد (UTC+3 ثابت)
export const bgdDow = (iso) => new Date(Date.parse(iso) + 3 * 3600e3).getUTCDay();                   // 0 = الأحد … 5 = الجمعة

/* ===== الجدول: الأساسي + افتتاح لندن ونيويورك (يتبع التوقيت الصيفي) + حصيلة الأسبوع يوم الجمعة ===== */
export function sessionOpens(dateIso) {
  const at = (tz, hh) => { const d = new Date(dateIso), y = d.getUTCFullYear(), mo = d.getUTCMonth(), da = d.getUTCDate();
    for (let off = -12; off <= 14; off++) { const t = new Date(Date.UTC(y, mo, da, hh - off, 0)); if (+new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", hour12: false }).format(t) === hh) return baghdadTime(t.toISOString()); } return null; };
  return { london: at("Europe/London", 8), ny: at("America/New_York", 9) };   // 08:00 لندن، 09:00 نيويورك (قبل افتتاح الأسهم بنص ساعة)
}
export function buildSchedule(nowIso, base = DEFAULT_SCHEDULE) {
  const s = [...base], o = sessionOpens(nowIso), dow = bgdDow(nowIso);
  if (o.london) s.push({ at: o.london, kind: "london_open", ar: "افتتاح لندن" });
  if (o.ny) s.push({ at: o.ny, kind: "ny_open", ar: "افتتاح نيويورك" });
  if (dow === 5) s.push({ at: "22:30", kind: "weekly_wrap", ar: "حصيلة الأسبوع" });
  if (dow === 6) s.push({ at: "12:00", kind: "whales", ar: "تحركات الأموال الكبيرة (COT)" });
  const weekend = dow === 6 || (dow === 0 && false);
  return s.filter(x => !weekend || ["daily_wrap", "whales", "challenge", "quiz"].includes(x.kind)).sort((a, b) => a.at.localeCompare(b.at));
}
/** الفتحة المستحقة الحين (±tol دقيقة) */
export function slotNow(nowIso, schedule, tol = 4) {
  const [h, m] = baghdadTime(nowIso).split(":").map(Number), cur = h * 60 + m;
  return schedule.find(s => { const [a, b] = s.at.split(":").map(Number); return Math.abs(a * 60 + b - cur) <= tol; }) || null;
}

/* ===== منع الإفراط ===== */
/** state: {sentToday, lastSentAt, lastKindAt:{kind: iso}}. cfg: daily_max, min_gap_min, gold_cooldown_min */
export function canPost({ kind, level }, state, cfg, nowMs) {
  const crit = level === "critical", max = +cfg.daily_max || 12, gap = (+cfg.min_gap_min || 25) * 6e4;
  if (state.sentToday >= max + (crit ? 3 : 0)) return { ok: false, why: `وصل الحد اليومي (${state.sentToday})` };
  if (!crit && state.lastSentAt && nowMs - Date.parse(state.lastSentAt) < gap) return { ok: false, why: "أقل من الفاصل بين منشورين" };
  if (kind === "gold_move" && state.lastKindAt?.gold_move && nowMs - Date.parse(state.lastKindAt.gold_move) < (+cfg.gold_cooldown_min || 90) * 6e4) return { ok: false, why: "حركة ذهب انرسلت قبل شوية" };
  return { ok: true };
}

/* ===== حركة الذهب خلال 15 دقيقة (شموع M5 حقيقية من محرك المنصة) ===== */
/** bars: [[t, o, h, l, c] …] تصاعدي. يرجع null إذا الحركة أقل من الحد أو البيانات قديمة */
export function goldMove(bars, { usd = 12, nowS = Date.now() / 1000, maxLagMin = 12 } = {}) {
  if (!bars || bars.length < 4) return null;
  const last = bars[bars.length - 1], closeT = +last[0] + 300;
  if (nowS - closeT > maxLagMin * 60) return { stale: true };
  const ref = bars[bars.length - 4], d = +last[4] - +ref[4];
  if (Math.abs(d) < usd) return null;
  const win = bars.slice(-25);
  return { prev: +ref[4], now: +last[4], from: new Date((+ref[0] + 300) * 1000).toISOString(), to: new Date(closeT * 1000).toISOString(), delta: d, pct: d / +ref[4] * 100,
    series: win.map(b => +b[4]), hi: Math.max(...win.map(b => +b[2])), lo: Math.min(...win.map(b => +b[3])) };
}
/** مستويات تستحق المراقبة: أعلى وأدنى آخر 24 ساعة (حقائق، مو توصية) */
export function levels24h(h1bars) {
  const xs = (h1bars || []).slice(-24); if (!xs.length) return [];
  return [{ p: Math.max(...xs.map(b => +b[2])), why: "أعلى سعر آخر 24 ساعة" }, { p: Math.min(...xs.map(b => +b[3])), why: "أدنى سعر آخر 24 ساعة" }];
}
/** خبر متزامن مع الحركة (آخر 30 دقيقة) */
export function nearEvent(items, toIso, min = 30) {
  const t = Date.parse(toIso), rank = { critical: 4, high: 3, medium: 2, analysis: 1, general: 0 };
  return (items || []).filter(x => x.title_ar && Math.abs(Date.parse(x.date) - t) <= min * 6e4 && (x.markets || []).some(m => ["gold", "usd"].includes(m)))
    .sort((a, b) => (rank[b.level] || 0) - (rank[a.level] || 0))[0] || null;
}
export function goldMovePlan(mv, { items = [], h1 = [], ch } = {}) {
  if (!mv || mv.stale) return { skip: mv?.stale ? "أسعار الذهب قديمة" : "الحركة أقل من الحد" };
  const up = mv.delta > 0, ev = nearEvent(items, mv.to), lv = levels24h(h1);
  const html = [`${RLM}<b>🚨 ماذا حدث للذهب خلال آخر 15 دقيقة؟</b>`, "",
    `${RLM}🥇 السعر السابق: <code>${f2(mv.prev)}</code> (${baghdadTime(mv.from)})`, `${RLM}${up ? "📈" : "📉"} السعر الحالي: <code>${f2(mv.now)}</code> (${baghdadTime(mv.to)})`,
    `${RLM}⚡ مقدار الحركة: <b>${sign(mv.delta)}$ (${sign(mv.pct)}%)</b>`, `${RLM}📰 الحدث المتزامن: ${ev ? esc(ev.title_ar) : "ما رصدنا خبر مؤكد بنفس التوقيت"}`,
    ...(lv.length ? ["", `${RLM}👁 <b>مستويات تستحق المراقبة</b>`, ...lv.map(l => `${RLM}• <code>${f2(l.p)}</code> ${l.why}`)] : []), "", foot(ch)].join("\n");
  return { kind: "gold_move", template: up ? "gold_up" : "gold_down", level: "high", html, campaign: "radar-gold",
    data: { time: baghdadTime(mv.to, { withDate: true }) + " بتوقيت بغداد", window: `من ${baghdadTime(mv.from)} إلى ${baghdadTime(mv.to)}`, prev: mv.prev, now: mv.now, series: mv.series, levels: lv.map(l => ({ v: l.p, label: l.why })), event: ev?.title_ar || "", source: "أسعار XAU/USD من محرك فيكسورا" } };
}

/* ===== الأحداث والأجندة ===== */
const CUR = { USD: "🇺🇸", EUR: "🇪🇺", GBP: "🇬🇧", JPY: "🇯🇵", CNY: "🇨🇳", CAD: "🇨🇦", AUD: "🇦🇺", NZD: "🇳🇿", CHF: "🇨🇭" };
export function eventsBetween(events, aIso, bIso, { high = true } = {}) {
  const a = Date.parse(aIso), b = Date.parse(bIso);
  return (events || []).filter(e => { const t = Date.parse(e.at); return t >= a && t < b && (!high || e.impact === "High"); }).sort((x, y) => Date.parse(x.at) - Date.parse(y.at));
}
function eventsPlan(kind, title, evs, { ch, empty }) {
  if (!evs.length) return { skip: empty };
  const html = [`${RLM}<b>${title}</b>`, "", ...evs.slice(0, 10).map(e => `${RLM}${CUR[e.country] || "🌍"} <code>${baghdadTime(e.at)}</code> ${esc(e.title_ar || e.title)}${e.forecast ? ` · المتوقع <code>${esc(e.forecast)}</code>` : ""}${e.previous ? ` · السابق <code>${esc(e.previous)}</code>` : ""}`),
    "", `${RLM}🕐 الأوقات بتوقيت بغداد`, "", foot(ch)].join("\n");
  return { kind, template: "week_ahead", level: "medium", html, campaign: "radar-news",
    data: { kicker: { agenda: "أجندة اليوم", next_day: "استعدادات الغد", upcoming: "الساعات الجاية" }[kind] || "الأجندة", title, time: "الأوقات بتوقيت بغداد", range: "", events: evs.slice(0, 8).map(e => ({ name: e.title_ar || e.title, when: baghdadTime(e.at), high: e.impact === "High" })), source: "التقويم الاقتصادي" } };
}
export const agendaPlan = (events, nowIso, o = {}) => { const d0 = bgdKey(nowIso); return eventsPlan("agenda", "📅 أجندة الأسواق اليوم", eventsBetween(events, nowIso, new Date(Date.parse(d0 + "T21:00:00Z")).toISOString()), { ...o, empty: "ماكو أحداث مهمة باقي اليوم" }); };
export const nextDayPlan = (events, nowIso, o = {}) => { const d0 = bgdKey(nowIso), a = new Date(Date.parse(d0 + "T21:00:00Z")), b = new Date(+a + 864e5); return eventsPlan("next_day", "🌙 استعدادات اليوم التالي", eventsBetween(events, a.toISOString(), b.toISOString()), { ...o, empty: "ماكو أحداث مهمة باجر" }); };
export const upcomingPlan = (events, nowIso, o = {}) => eventsPlan("upcoming", "⏳ أهم الأحداث خلال الساعات الجاية", eventsBetween(events, nowIso, new Date(Date.parse(nowIso) + 6 * 3600e3).toISOString()), { ...o, empty: "ماكو أحداث مهمة خلال 6 ساعات" });

/* ===== البيانات الأمريكية: «الفعلي مقابل المتوقع» من عناوين البيانات نفسها ===== */
const VS = /(.+?)\s+([+−-]?\d[\d.,]*\s?[%KkMmBb]?)\s+vs\.?\s+([+−-]?\d[\d.,]*\s?[%KkMmBb]?)\s*(estimate|expected|exp|prior)?/i;
export function parseVs(title) { const m = VS.exec(String(title || "")); return m ? { name: m[1].replace(/^(US|U\.S\.)\s+/i, "").trim(), actual: m[2].replace(/\s/g, ""), forecast: m[3].replace(/\s/g, "") } : null; }
export function usDataPlan(items, events, nowIso, { ch } = {}) {
  const t = Date.parse(nowIso), rows = (items || []).filter(x => x.region === "us" && t - Date.parse(x.date) < 8 * 3600e3).map(x => ({ x, v: parseVs(x.title) })).filter(z => z.v).slice(0, 5);
  const up = eventsBetween((events || []).filter(e => e.country === "USD"), nowIso, new Date(t + 8 * 3600e3).toISOString());
  if (!rows.length && !up.length) return { skip: "ماكو بيانات أمريكية اليوم" };
  const html = [`${RLM}<b>🇺🇸 الأخبار الاقتصادية الأمريكية</b>`, "",
    ...rows.map(({ x, v }) => `${RLM}📊 ${esc(x.title_ar || v.name)}: <b>${esc(v.actual)}</b> مقابل المتوقع <code>${esc(v.forecast)}</code>`),
    ...(up.length ? ["", `${RLM}⏳ <b>الجاي اليوم</b>`, ...up.slice(0, 5).map(e => `${RLM}• <code>${baghdadTime(e.at)}</code> ${esc(e.title_ar || e.title)}`)] : []), "", foot(ch)].join("\n");
  return { kind: "us_data", template: rows.length ? "economy" : "week_ahead", level: "medium", html, campaign: "radar-news",
    data: rows.length ? { title: "بيانات أمريكية: الفعلي مقابل المتوقع", time: baghdadTime(nowIso, { withDate: true }) + " بتوقيت بغداد", rows: rows.map(({ x, v }) => ({ name: x.title_ar || v.name, country: "الولايات المتحدة", actual: v.actual, forecast: v.forecast, beat: 0 })), source: "المصادر: بيانات رسمية وعناوين الوكالات" }
      : { title: "الأخبار الأمريكية الجاية", time: "بتوقيت بغداد", events: up.map(e => ({ name: e.title_ar || e.title, when: baghdadTime(e.at), high: true })) } };
}

/* ===== لقطة الأسواق (من أسعار المنصة الحقيقية) ===== */
/** prices: {sym: {last, ref, name}} ref = سعر قبل 24 ساعة. extra: {effr, y2, y10} من المصادر الرسمية */
export function marketsPlan(kind, title, prices, extra = {}, { ch, nowIso } = {}) {
  const ps = Object.entries(prices || {}).filter(([, p]) => isFinite(p.last) && isFinite(p.ref));
  if (!ps.length) return { skip: "ماكو أسعار محدّثة" };
  const L = ps.map(([s, p]) => { const ch2 = (p.last - p.ref) / p.ref * 100; return { s, name: p.name || s, last: p.last, pct: ch2, dec: p.dec ?? 2 }; });
  const html = [`${RLM}<b>${title}</b>`, "", ...L.map(x => `${RLM}${x.pct >= 0 ? "🟢" : "🔴"} ${esc(x.name)}: <code>${f2(x.last, x.dec)}</code> (${sign(x.pct)}%)`),
    ...(extra.effr ? [`${RLM}🏦 الفائدة الفعلية بالفيدرالي (EFFR): <code>${f2(extra.effr)}%</code>`] : []),
    ...(extra.y10 ? [`${RLM}📜 عائد سندات 10 سنوات: <code>${f2(extra.y10)}%</code>${extra.y2 ? ` · سنتين <code>${f2(extra.y2)}%</code>` : ""}`] : []),
    "", `${RLM}<i>التغيّر مقارنة بنفس الوقت أمس.</i>`, "", foot(ch)].join("\n");
  return { kind, template: "daily_wrap", level: "medium", html, campaign: "radar-wrap",
    data: { kicker: { london_open: "افتتاح لندن", ny_open: "افتتاح نيويورك" }[kind] || "الأسواق", title: title.replace(/^\S+\s/, ""), time: nowIso ? baghdadTime(nowIso, { withDate: true }) + " بتوقيت بغداد" : "", date: "", items: L.map(x => ({ t: x.name, v: `${sign(x.pct)}%`, col: x.pct >= 0 ? "#22C687" : "#F0606F" })), source: "أسعار المنصة · مصادر رسمية" } };
}

/* ===== الحصيلة اليومية والأسبوعية ===== */
const RANK = { critical: 4, high: 3, medium: 2, analysis: 1, general: 0 };
export function wrapPlan(kind, items, prices, { ch, nowIso, days = 1 } = {}) {
  const t = Date.parse(nowIso), top = (items || []).filter(x => x.title_ar && t - Date.parse(x.date) < days * 864e5 && x.level !== "general" && x.level !== "analysis")
    .sort((a, b) => (RANK[b.level] - RANK[a.level]) || (Date.parse(b.date) - Date.parse(a.date)));
  const seen = new Set(), pick = []; for (const x of top) { const k = x.tab + (x.markets || [])[0]; if (pick.length >= 6) break; if (seen.has(x.title_ar)) continue; seen.add(x.title_ar); pick.push(x); }
  const g = prices?.["XAU/USD"];
  if (pick.length < 2 && !g) return { skip: "ماكو أخبار كافية للحصيلة" };
  const title = days > 1 ? "📆 حصيلة الأسبوع" : "🌙 حصيلة اليوم";
  const html = [`${RLM}<b>${title}</b>`, "", ...pick.map(x => `${RLM}${x.level === "critical" ? "🔴" : x.level === "high" ? "🟠" : "🟡"} ${esc(x.title_ar)}`),
    ...(g ? ["", `${RLM}🥇 الذهب: <code>${f2(g.last)}</code> (${sign((g.last - g.ref) / g.ref * 100)}% ${days > 1 ? "خلال الأسبوع" : "خلال اليوم"})`] : []), "", foot(ch)].join("\n");
  return { kind, template: "daily_wrap", level: "medium", html, campaign: "radar-wrap",
    data: { kicker: days > 1 ? "حصيلة الأسبوع" : "حصيلة اليوم", title: title.replace(/^\S+\s/, ""), time: baghdadTime(nowIso, { withDate: true }) + " بتوقيت بغداد", items: pick.slice(0, 5).map(x => ({ t: x.title_ar, v: "", col: x.level === "critical" ? "#F0606F" : x.level === "high" ? "#F0A040" : "#E9BF4F" })), source: "مصادر الرادار" } };
}

/* ===== التفاعل: سؤال اليوم (اختبار بالإجابة)، تحدي الذهب، نتائجه ===== */
export const QUIZ = [
  ["شنو يعني «السبريد»؟", ["الفرق بين سعر الشراء والبيع", "عمولة شهرية ثابتة", "حجم الصفقة", "الربح المتوقع"], 0, "السبريد هو الفرق بين سعر الشراء (Ask) وسعر البيع (Bid)، وهو كلفة تدفعها مع كل صفقة."],
  ["إذا طلع التضخم الأمريكي أعلى من المتوقع، شنو التأثير الأقرب على الدولار عادة؟", ["يقوى غالباً", "يضعف دائماً", "ما يتأثر", "يتوقف التداول"], 0, "تضخم أعلى يرفع احتمال فائدة أعلى لفترة أطول، وهذا عادة يدعم الدولار. مو قاعدة ثابتة لكل مرة."],
  ["شنو وظيفة «وقف الخسارة»؟", ["يسكّر الصفقة عند حد خسارة محدد", "يزيد الرافعة", "يفتح صفقة عكسية", "يضاعف الربح"], 0, "وقف الخسارة يحدد أقصى خسارة تقبلها بالصفقة ويسكّرها تلقائياً."],
  ["إذا تخاطر بـ 1% من حسابك بكل صفقة، وحسابك 1000$، كم الخسارة القصوى بالصفقة؟", ["10$", "100$", "1$", "50$"], 0, "1% من 1000$ = 10$. إدارة المخاطرة تحميك من سلسلة خسائر."],
  ["شنو يعني «نسبة العائد للمخاطرة 1:2»؟", ["الهدف ضعف مسافة الوقف", "الوقف ضعف الهدف", "تربح مرتين من ثلاث", "رافعة 1:200"], 0, "إذا الوقف 10$ والهدف 20$ فالنسبة 1:2."],
  ["تقرير الوظائف الأمريكي (NFP) يطلع عادة بأي يوم؟", ["أول جمعة من الشهر", "كل اثنين", "آخر خميس", "كل يوم"], 0, "يصدر عادة أول جمعة من الشهر، وهو من أكثر البيانات تحريكاً للذهب والدولار."],
  ["شنو تقيس «طلبات إعانة البطالة الأسبوعية»؟", ["عدد المتقدمين الجدد للإعانة", "نسبة التضخم", "ميزان التجارة", "الناتج المحلي"], 0, "تصدر كل خميس من وزارة العمل الأمريكية، وانخفاضها يعني سوق عمل أقوى."],
  ["رفع الفائدة الأمريكية عادة شنو يسوي بالذهب؟", ["يضغط عليه غالباً", "يرفعه دائماً", "ما إله علاقة", "يوقف تداوله"], 0, "الفائدة الأعلى ترفع كلفة الاحتفاظ بالذهب (ما يعطي عائد)، فيضغط عليه غالباً."],
  ["شنو هو «الطلب المعلّق Limit»؟", ["أمر يتنفذ عند سعر تحدده أنت", "صفقة تتنفذ فوراً بسعر السوق", "إلغاء الصفقة", "تقرير يومي"], 0, "الأمر المعلّق ينتظر وصول السعر للمستوى اللي حددته."],
  ["الرافعة المالية العالية شنو تسوي؟", ["تكبّر الربح والخسارة", "تقلل المخاطرة", "تضمن الربح", "تلغي السبريد"], 0, "الرافعة سلاح ذو حدين: نفس الحركة تكبّر الربح وتكبّر الخسارة."],
  ["شنو يعني «الدعم» بالتحليل الفني؟", ["مستوى يرتد منه السعر للأعلى عادة", "قمة سابقة", "خبر اقتصادي", "حجم التداول"], 0, "الدعم منطقة يكثر فيها الطلب فيرتد السعر منها غالباً، مو دائماً."],
  ["تقرير COT من CFTC يكشف شنو؟", ["مراكز المتداولين الكبار بالعقود الآجلة", "أرباح الشركات", "أسعار الفائدة", "عدد الوظائف"], 0, "يصدر كل جمعة ويوضح صافي مراكز المضاربين الكبار للأسبوع السابق."],
  ["شنو أفضل تصرف بعد ثلاث خسائر متتالية؟", ["تراجع الخطة وتلتزم بحجم المخاطرة", "تضاعف الحجم للتعويض", "تشيل وقف الخسارة", "تفتح صفقات أكثر"], 0, "مضاعفة الحجم للتعويض أسرع طريق لخسارة الحساب. الالتزام بالخطة أهم."],
  ["أي جلسة يكون فيها تداول الذهب عادة أنشط؟", ["تداخل لندن ونيويورك", "منتصف ليل آسيا", "عطلة نهاية الأسبوع", "قبل افتتاح سيدني"], 0, "تداخل جلستي لندن ونيويورك فيه أعلى سيولة وحركة."],
];
export function quizPlan(dateKey, { ch } = {}) {
  const n = [...dateKey].reduce((s, c) => s + c.charCodeAt(0), 0), [q, opts, ok, ex] = QUIZ[n % QUIZ.length];
  const rot = n % 4, order = [0, 1, 2, 3].map(i => (i + rot) % 4), options = order.map(i => opts[i]), correct = order.indexOf(ok);
  const html = [`${RLM}<b>❓ سؤال اليوم</b>`, "", `${RLM}${esc(q)}`, "", `${RLM}جاوب بالاختبار تحت 👇 والإجابة تطلع أول ما تختار.`, "", foot(ch)].join("\n");
  return { kind: "quiz", template: "challenge", level: "general", html, campaign: "radar-quiz",
    poll: { kind: "quiz", question: q.slice(0, 300), options, correct_option: correct, explanation: ex.slice(0, 200), close_h: 24 },
    data: { kicker: "سؤال اليوم", title: "سؤال اليوم", time: "اختبر معلوماتك", question: q, options, source: "مسابقة تعليمية" } };
}
/** تحدي اتجاه الذهب: 3 خيارات حول السعر الحالي (مقرّبة لـ 25$)، يسكّر الساعة 23:00 بغداد */
export function challengePlan(goldLast, nowIso, { ch, step = 25 } = {}) {
  if (!isFinite(goldLast)) return { skip: "ما أكو سعر ذهب محدّث" };
  const lo = Math.floor(goldLast / step) * step, hi = lo + step * 2, d0 = bgdKey(nowIso), closes = new Date(Date.parse(d0 + "T20:00:00Z")).toISOString();   // 23:00 بغداد
  if (Date.parse(closes) - Date.parse(nowIso) < 3600e3) return { skip: "الوقت قريب من الإغلاق" };
  const options = [`فوق ${hi}`, `بين ${lo} و${hi}`, `تحت ${lo}`];
  const html = [`${RLM}<b>🎯 تحدي الذهب</b>`, "", `${RLM}الذهب الحين <code>${f2(goldLast)}</code>. وين تتوقع يكون الساعة 23:00 بتوقيت بغداد؟`, "", `${RLM}صوّت تحت 👇 والنتيجة تنزل بوقتها ويّا نسبة اللي توقعوا صح.`, "", foot(ch)].join("\n");
  return { kind: "challenge", template: "challenge", level: "general", html, campaign: "radar-challenge",
    poll: { kind: "gold_challenge", question: "وين يكون الذهب الساعة 23:00 بتوقيت بغداد؟", options, bounds: [lo, hi], ref_price: goldLast, closes_at: closes },
    data: { title: "تحدي الذهب", time: baghdadTime(nowIso, { withDate: true }) + " بتوقيت بغداد", question: `الذهب الحين ${f2(goldLast)}. وين يكون الساعة 23:00؟`, options, deadline: "الساعة 23:00 بتوقيت بغداد", source: "تحدي المتابعين" } };
}
/** نتيجة التحدي: السعر الفعلي + توزيع الأصوات (من stopPoll) */
export function challengeResultPlan(poll, closePrice, { ch } = {}) {
  if (!isFinite(closePrice)) return { skip: "ما أكو سعر إغلاق" };
  const [lo, hi] = poll.bounds || poll.outcome?.bounds || [], correct = closePrice > hi ? 0 : closePrice >= lo ? 1 : 2;
  const res = poll.results || [], tot = res.reduce((s, r) => s + (r.voter_count || 0), 0), pct = i => tot ? Math.round((res[i]?.voter_count || 0) / tot * 100) : 0;
  const html = [`${RLM}<b>🏁 نتيجة تحدي الذهب</b>`, "", `${RLM}السعر الساعة 23:00: <code>${f2(closePrice)}</code>`, `${RLM}الجواب الصحيح: <b>${esc(poll.options[correct])}</b>`, "",
    ...poll.options.map((o, i) => `${RLM}${i === correct ? "✅" : "▫️"} ${esc(o)}: <b>${pct(i)}%</b>`), "", `${RLM}👥 عدد المشاركين: <b>${tot}</b>`, "", `${RLM}تحدي جديد باجر الساعة 19:00 🔁`, "", foot(ch)].join("\n");
  return { kind: "challenge_result", template: "results", level: "general", html, campaign: "radar-challenge", correct, total: tot,
    data: { kicker: "نتيجة التحدي", title: "نتيجة تحدي الذهب", time: "", period: `السعر ${f2(closePrice)} · المشاركين ${tot}`, n: tot, wins: tot ? Math.round(pct(correct) * tot / 100) : 0, losses: tot - (tot ? Math.round(pct(correct) * tot / 100) : 0), net: null, labels: ["المشاركين", "توقعوا صح", "توقعوا غلط"], rows: poll.options.map((o, i) => ({ sym: o, side: "", label: i === correct ? "الصحيح" : "", r: null })) } };
}
/** توافق المحللين: ما ننشر تحت 3 محللين */
export function analystsPlan(c, { ch } = {}) {
  if (!c || c.n < 3) return { skip: `عينة المحللين ${c?.n || 0} (أقل من 3)` };
  const html = [`${RLM}<b>🌍 ماذا يتوقع المحللون للذهب؟</b>`, "", `${RLM}🟢 يتوقعون الصعود: <b>${c.up}</b>`, `${RLM}🔴 يتوقعون الهبوط: <b>${c.down}</b>`, `${RLM}🟡 بانتظار التأكيد: <b>${c.wait}</b>`, "",
    `${RLM}📊 نسبة توافق الآراء: <b>${c.agreement}%</b> من <b>${c.n}</b> محللين`, `${RLM}<i>التوافق ما يضمن نجاح الصفقة.</i>`, "", `${RLM}إنت شنو تتوقع؟ 👇`, "", foot(ch)].join("\n");
  return { kind: "analysts", template: "analysts_vs", level: "general", html, campaign: "radar-gold",
    poll: { kind: "opinion", question: "شنو تتوقع للذهب لنهاية اليوم؟", options: ["👍 صعود", "🔥 هبوط", "👀 انتظار"], close_h: 10 },
    data: { title: "ماذا يتوقع المحللون للذهب؟", time: "", n: c.n, up: c.up, down: c.down, wait: c.wait, agreement: c.agreement } };
}
