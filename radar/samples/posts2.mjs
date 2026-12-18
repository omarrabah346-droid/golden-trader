// 20 منشور تليجرام تجريبي بالصيغ «القابلة للانتشار» (المرحلة 2)، كلها مبنية بنفس دوال النواة اللي تستخدمها دالة الخادم،
// ومن بيانات حقيقية ليوم 2026-12-17 (tests/radar/fixtures). الاستثناء الوحيد معلَّم بوضوح: «مواجهة المحللين» و«نتيجة التحدي»
// أرقامهم توضيحية لأن ما أكو تصويت/عينة محللين حقيقية لحد الآن — ما تنشر بالإنتاج بهذي الأرقام.
// الاستخدام: node radar/samples/posts2.mjs <مجلد الإخراج>   → posts.json + صورة لكل منشور (studio v2 + خلفية مرخّصة)
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import * as R from "../core/index.mjs";
const here = path.dirname(fileURLToPath(import.meta.url));
const M = JSON.parse(fs.readFileSync(path.join(here, "../../tests/radar/fixtures/market_2026-12-17.json"), "utf8"));
const CH = "https://t.me/vexoranews123", SITE = c => `https://albashafx.com/app.html?c=${c}#radar`;
const h1c = [...M.xau_h1_close_newest_first].reverse(), m5 = [...M.xau_m5_newest_first].reverse();
const T0 = M.xau_h1_last_time, h1 = h1c.map((c, i) => { const t = T0 - (h1c.length - 1 - i) * 3600, prevC = i ? h1c[i - 1] : c, inH = m5.filter(b => b[0] >= t && b[0] < t + 3600).map(b => b[1]), xs = [prevC, c, ...inH];
  return [t, prevC, Math.max(...xs), Math.min(...xs), c]; });   // الملف فيه إغلاقات فقط: الأعلى/الأدنى تقريبي من الإغلاقات وشموع M5 (بالإنتاج تجي OHLC كاملة)
const hLast = m5[m5.length - 1][0]; if (hLast >= T0 + 3600) h1.push([T0 + 3600, h1c[h1c.length - 1], ...[Math.max, Math.min].map(f => f(...m5.filter(b => b[0] >= T0 + 3600).map(b => b[1]))), m5[m5.length - 1][1]]);
const gold = h1c[h1c.length - 1], gold24 = h1c[h1c.length - 25];
const events = M.econ_high.map(e => ({ title: e.t, title_ar: e.ar, country: e.c, at: e.at, impact: "High", forecast: e.f || "", previous: e.p || "" }));
const it = o => { const x = { tier: "media", region: "world", ...o }; x.topics = R.topicsOf(x); x.markets = o.markets || R.marketsOf(x, x.topics); x.tab = R.tabOf ? R.tabOf(x) : "news"; return x; };
const ITEMS = [
  it({ level: "critical", verify: "official", region: "eu", title: "ECB raises rates", title_ar: "البنك المركزي الأوروبي يرفع الفائدة ويلحق بالفيدرالي", summary_ar: "القرار جاء بعد ساعة من تثبيت بنك إنجلترا للفائدة عند 4% بتصويت متقارب. التوقعات كانت رفع سعر إعادة التمويل من 2.65% إلى 2.90%.", link: "https://www.ecb.europa.eu/press/pr/html/index.en.html", date: "2026-12-17T13:15:00Z", source_name: "ECB · CNBC", markets: ["eur", "usd", "gold"] }),
  it({ level: "high", verify: "official", region: "uk", title: "Bank Rate maintained at 4%", title_ar: "بنك إنجلترا يثبت الفائدة عند 4% بتصويت متقارب", summary_ar: "التثبيت جاء عكس توقعات الرفع إلى 4.25%. تغطية BBC تشير لاحتمال الرفع بشهر شباط.", link: "https://www.bankofengland.co.uk/", date: "2026-12-17T12:00:00Z", source_name: "Bank of England · BBC", markets: ["gbp", "usd"] }),
  it({ level: "high", verify: "reported", region: "us", title: "US initial jobless claims 181K vs 195K estimate", title_ar: "طلبات إعانة البطالة الأسبوعية", link: "https://www.forexlive.com/", date: "2026-12-17T13:30:00Z", source_name: "ForexLive · DOL", markets: ["usd", "gold"] }),
  it({ level: "medium", verify: "reported", region: "us", title: "Philadelphia Fed Business Index 2.3 vs 12.0 estimate", title_ar: "مؤشر فيلادلفيا للأعمال", link: "https://www.forexlive.com/", date: "2026-12-17T13:30:00Z", source_name: "ForexLive", markets: ["usd"] }),
  it({ level: "medium", verify: "reported", region: "us", title: "US November import prices +0.8% vs -0.4% expected", title_ar: "أسعار الاستيراد (شهري)", link: "https://www.forexlive.com/", date: "2026-12-17T13:30:00Z", source_name: "ForexLive · BLS", markets: ["usd"] }),
  it({ level: "medium", verify: "reported", region: "us", title: "US November housing starts 1.191M vs 1.254M expected", title_ar: "المساكن المبدوءة", link: "https://www.forexlive.com/", date: "2026-12-17T13:30:00Z", source_name: "ForexLive · Census", markets: ["usd"] }),
  it({ level: "high", verify: "confirmed", region: "world", title: "Oil prices extend gains as Middle East tanker attacks fan supply concerns", title_ar: "النفط يواصل الصعود بعد هجمات على ناقلات بالشرق الأوسط", summary_ar: "المخاوف على الإمدادات رفعت الأسعار لليوم الثاني حسب Reuters.", link: "https://www.reuters.com/", date: "2026-12-17T10:40:00Z", source_name: "Reuters", markets: ["oil", "usd"] }),
  it({ level: "medium", verify: "reported", region: "world", title: "Dollar retreats from 21-month peak ahead of central bank decisions", title_ar: "الدولار يتراجع عن ذروة 21 شهراً قبيل قرارات البنوك المركزية", summary_ar: "المستثمرون بانتظار قرارات بنك إنجلترا والمركزي الأوروبي.", link: "https://www.investing.com/", date: "2026-12-17T09:10:00Z", source_name: "Investing.com", markets: ["usd", "gold"] }),
];
const P = [];
const add = (label, plan, extra = {}) => {
  if (plan.skip) throw new Error(label + ": " + plan.skip);
  const campaign = plan.campaign || "radar-news";
  const kb = R.buttons({ shareText: extra.share || label, channelLink: CH, siteUrl: SITE(campaign), campaign });
  P.push({ n: P.length + 1, label, kind: plan.kind, template: plan.template || null, data: plan.data ? { ...plan.data, ...(extra.data || {}) } : null, html: plan.html, kb, poll: plan.poll || null, illustrative: !!extra.illustrative, time: extra.time });
};
const news = (x, tpl, data) => ({ kind: "news", template: tpl, campaign: "radar-news", html: tpl === "trump" ? R.trumpPost(x, { channelLink: CH }) : R.newsPost(x, { channelLink: CH }), data });

// 1) ماذا حدث للذهب خلال آخر 15 دقيقة؟ (شموع M5 حقيقية حتى 16:05 بغداد)
const upto = m5.findIndex(b => b[0] === 1797514800), bars = m5.slice(0, upto + 1).map(([t, c]) => [t, c, c + .5, c - .5, c]);
add("ماذا حدث للذهب خلال آخر 15 دقيقة؟", R.goldMovePlan(R.goldMove(bars, { usd: 12, nowS: 1797514800 + 360 }), { items: ITEMS, h1 }), { time: "16:06" });
// 2) ماذا ينتظر الذهب اليوم؟ (أجندة الصباح)
add("ماذا ينتظر الذهب اليوم؟", R.agendaPlan(events, "2026-12-17T05:30:00Z", { ch: CH }), { data: { title: "ماذا ينتظر الذهب اليوم؟", range: "الخميس 17 كانون الأول" }, time: "08:30" });
// 3) افتتاح لندن
add("افتتاح لندن", R.marketsPlan("london_open", "🇬🇧 افتتاح لندن: وين واقف الذهب؟", { "XAU/USD": { name: "الذهب", last: h1c[h1c.length - 6], ref: h1c[h1c.length - 30] } }, {}, { ch: CH, nowIso: "2026-12-17T08:00:00Z" }), { time: "11:00" });
// 4) عاجل: المركزي الأوروبي
add("عاجل: المركزي الأوروبي", news(ITEMS[0], "breaking", { level: "critical", time: "17/12 16:15 بتوقيت بغداد", title: ITEMS[0].title_ar, summary: ITEMS[0].summary_ar, markets: ["اليورو", "الدولار", "الذهب"], source: "المصدر: ECB · CNBC", bgText: "ECB" }), { time: "16:15" });
// 5) بنك إنجلترا
add("بنك إنجلترا", news(ITEMS[1], "fed", { time: "17/12 15:00 بتوقيت بغداد", bank: "بنك إنجلترا", title: "تثبيت الفائدة عند 4% بتصويت متقارب", decision: "4.00%", previous: "4.00%", expected: "4.25%", source: "المصدر: Bank of England · BBC", bgText: "Bank of England" }), { time: "15:00" });
// 6) البيانات الأمريكية: الفعلي مقابل المتوقع
add("البيانات الأمريكية", R.usDataPlan(ITEMS, events, "2026-12-17T13:45:00Z", { ch: CH }), { time: "16:45" });
// 7–8) ماذا قال ترامب؟
const tp = M.trump_posts || [];
add("ماذا قال ترامب؟ (الفيدرالي)", news({ trump_topics: ["fed", "rates"], title_ar: "الفيدرالي نزّل سوق الأسهم 1500 نقطة، يعني 2.3 تريليون دولار. سياستهم بالفائدة جنون!", summary_ar: "طالب بخفض الفائدة وقال إن كل نقطة تخفيض توفر 660 مليار دولار.", markets: ["usd", "us_indices", "gold"], link: "https://trumpstruth.org/", date: "2026-12-10T19:12:15Z" }, "trump",
  { time: "10/12 22:12 بتوقيت بغداد", head: "ترامب يطالب الفيدرالي بخفض الفائدة", quote: "الفيدرالي نزّل سوق الأسهم 1500 نقطة، يعني 2.3 تريليون دولار. سياستهم بالفائدة جنون!", topics: ["الفيدرالي", "أسعار الفائدة"], source: "المصدر: Truth Social عبر trumpstruth.org" }), { time: "22:12" });
add("ماذا قال ترامب؟ (روسيا)", news({ trump_topics: ["russia", "war"], title_ar: "بوتين وافق على هدنة الأعياد من 31 كانون الأول لحد 2 كانون الثاني، ومن 6 لحد 8 كانون الثاني.", summary_ar: "قال إن الاتفاق جاء بعد اتصال مباشر.", markets: ["oil", "gold"], link: "https://trumpstruth.org/", date: "2026-12-11T17:04:58Z" }, "trump",
  { time: "11/12 20:04 بتوقيت بغداد", head: "ترامب: بوتين وافق على هدنة الأعياد", quote: "بوتين وافق على هدنة الأعياد من 31 كانون الأول لحد 2 كانون الثاني، ومن 6 لحد 8 كانون الثاني.", topics: ["روسيا", "الحرب"], source: "المصدر: Truth Social عبر trumpstruth.org", bgKey: "trump-russia-truce-2" }), { time: "00:05" });
// 9) النفط
add("النفط", news(ITEMS[6], "breaking", { level: "high", kicker: "النفط", time: "17/12 13:40 بتوقيت بغداد", title: ITEMS[6].title_ar, summary: ITEMS[6].summary_ar, markets: ["النفط", "الدولار"], source: "المصدر: Reuters", bgText: "oil" }), { time: "13:40" });
// 10) الدولار
add("الدولار", news(ITEMS[7], "breaking", { level: "medium", kicker: "الدولار", time: "17/12 12:10 بتوقيت بغداد", title: ITEMS[7].title_ar, summary: ITEMS[7].summary_ar, markets: ["الدولار", "الذهب"], source: "المصدر: Investing.com", bgText: "dollar" }), { time: "12:10" });
// 11) أين تتحرك الأموال الكبيرة؟ (COT حقيقي)
const cot = [...M.cot_xau].reverse(), c1 = cot[cot.length - 1], c0 = cot[cot.length - 2];
add("أين تتحرك الأموال الكبيرة؟", { kind: "whales", template: "whales", campaign: "radar-gold",
  html: ["\u200F<b>🐋 أين تتحرك الأموال الكبيرة؟</b>", "", `\u200F🥇 الذهب · تقرير COT من CFTC (${c1.report_date})`, `\u200F📊 صافي مراكز المضاربين الكبار: <code>${c1.net_nc.toLocaleString("en-US")}</code> عقد`, `\u200F${c1.net_nc >= c0.net_nc ? "🟢 زادت" : "🔴 نقصت"} <b>${Math.abs(c1.net_nc - c0.net_nc).toLocaleString("en-US")}</b> عقد عن الأسبوع السابق`, "", "\u200F<i>التقرير يعكس مراكز الثلاثاء ويصدر الجمعة.</i>", "", `\u200F<a href="${CH}">📡 رادار السوق</a>`].join("\n"),
  data: { time: "تقرير " + c1.report_date.split("-").reverse().join("/"), sub: "الذهب · تقرير COT من CFTC", net: c1.net_nc, change: c1.net_nc - c0.net_nc, series: cot.map(x => x.net_nc), source: "المصدر: CFTC · Commitments of Traders" } }, { time: "السبت 12:00" });
// 12) مواجهة المحللين (أرقام توضيحية — ما أكو عينة حقيقية بعد)
add("مواجهة المحللين (توضيحي)", R.analystsPlan({ n: 9, up: 5, down: 3, wait: 1, agreement: 56 }, { ch: CH }), { illustrative: true, data: { time: "معاينة تصميم", source: "معاينة تصميم — أرقام توضيحية، ما تنشر" } });
// 13) اختبر معلوماتك
add("اختبر معلوماتك بالتداول", R.quizPlan("2026-12-17", { ch: CH }), { time: "14:00" });
// 14) تحدي إغلاق الذهب
add("تحدي توقع إغلاق الذهب", R.challengePlan(gold, "2026-12-17T16:00:00Z", { ch: CH }), { time: "19:00" });
// 15) نتيجة التحدي (أصوات توضيحية)
const chal = R.challengePlan(gold, "2026-12-17T16:00:00Z", { ch: CH });
add("نتيجة التحدي (أصوات توضيحية)", R.challengeResultPlan({ ...chal.poll, results: [{ voter_count: 41 }, { voter_count: 87 }, { voter_count: 22 }] }, 3669.4, { ch: CH }), { illustrative: true, data: { time: "معاينة تصميم", source: "أصوات توضيحية — السعر من المحرك" } });
// 16) نتائج صفقات القناة (السجل الرسمي بدون حذف)
const sc = M.signals_closed_10d, net = +sc.reduce((s, x) => s + (x.r || 0), 0).toFixed(2);
add("نتائج صفقات القناة", { kind: "results", template: "results", campaign: "radar-results",
  html: ["\u200F<b>📋 نتائج صفقات القناة · آخر 10 أيام</b>", "", ...sc.map(x => `\u200F${x.st === "win" ? "✅" : x.st === "loss" ? "❌" : "⏹"} ${x.id.split("|")[0].replace("XAU/USD", "الذهب").replace("BTC/USD", "البيتكوين")} · ${x.side === "buy" ? "شراء" : "بيع"}: <b>${x.r == null ? "—" : (x.r > 0 ? "+" : "") + x.r.toFixed(2) + "R"}</b>`), "", `\u200F📊 الصافي: <b>${net > 0 ? "+" : ""}${net}R</b> · كل الصفقات بدون حذف الخاسرة`, "", `\u200F<a href="${CH}">📡 رادار السوق</a>`].join("\n"),
  data: { time: "7–17 ديسمبر", title: "نتائج صفقات القناة", period: "آخر 10 أيام · بدون حذف الخاسرة", n: sc.length, wins: sc.filter(x => x.st === "win").length, losses: sc.filter(x => x.st === "loss").length, net, up: net >= 0, source: "من سجل الصفقات الرسمي" } }, { time: "الجمعة 22:00" });
// 17) أهم خمسة أخبار اليوم (الحصيلة)
add("أهم خمسة أخبار اليوم", R.wrapPlan("daily_wrap", ITEMS, { "XAU/USD": { last: gold, ref: gold24 } }, { ch: CH, nowIso: "2026-12-17T18:00:00Z" }), { data: { title: "أهم أخبار اليوم", date: "الخميس 17 كانون الأول 2026" }, time: "21:00" });
// 18) حصيلة الأسبوع
add("حصيلة الأسبوع", R.wrapPlan("weekly_wrap", ITEMS, { "XAU/USD": { last: gold, ref: h1c[0] } }, { ch: CH, nowIso: "2026-12-17T19:30:00Z", days: 7 }), { data: { title: "حصيلة الأسبوع", date: "14 – 18 كانون الأول 2026" }, time: "الجمعة 22:30" });
// 19) استعدادات اليوم التالي
add("استعدادات اليوم التالي", R.nextDayPlan(events, "2026-12-17T20:00:00Z", { ch: CH }), { data: { title: "استعدادات يوم الجمعة", range: "الجمعة 18 كانون الأول" }, time: "23:00" });
// 20) افتتاح نيويورك
add("افتتاح نيويورك", R.marketsPlan("ny_open", "🇺🇸 افتتاح نيويورك: لقطة الذهب", { "XAU/USD": { name: "الذهب", last: h1c[h1c.length - 1], ref: h1c[h1c.length - 25] } }, {}, { ch: CH, nowIso: "2026-12-17T14:00:00Z" }), { time: "17:00" });

const out = process.argv[2] || "radar-posts"; fs.mkdirSync(out, { recursive: true });
if (process.env.RADAR_NODE_MODULES) {
  const { renderPNG } = await import("../studio/render-node.mjs");
  for (const p of P) if (p.template && p.data) { const r = await renderPNG(p.template, { bgKey: "p" + p.n, ...p.data }, "square", { channel: "t.me/vexoranews123" }); fs.writeFileSync(path.join(out, `post_${String(p.n).padStart(2, "0")}.webp`), r.webp); p.image = `post_${String(p.n).padStart(2, "0")}.webp`; p.bg = r.bg_id; }
}
fs.writeFileSync(path.join(out, "posts.json"), JSON.stringify(P, null, 1)); console.log(P.length, "posts", P.filter(p => p.image).length, "images");
