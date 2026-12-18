// 30 منشور تليجرام تجريبي (المرحلة 3) — أخبار ومعلومات وتفاعل فقط، بدون أي صفقات/نتائج (يمر كل منشور على حارس الفصل)، كلها مبنية بنفس دوال النواة اللي تستخدمها دالة الخادم،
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
  if (!plan || plan.skip) throw new Error(label + ": " + (plan?.skip || "فارغ"));
  const campaign = plan.campaign || "radar-news", head = plan.data?.head || plan.data?.title || label;
  const cta = R.ctaFor(plan.kind, "s" + P.length, P.slice(-3).map(p => p.cta)), html = cta ? plan.html.replace(/(\n\u200F📡 رادار السوق \| تابع القناة:[\s\S]*$)/, `\n\u200F<i>${cta}</i>\n$1`) : plan.html;
  const kb = R.buttonsFor(plan.kind, { campaign, shareText: head + " · رادار السوق" });
  const g = R.radarGuard({ kind: plan.kind, template: plan.template, body_html: html, kb, poll: plan.poll, data: plan.data });
  if (!g.ok) throw new Error(label + " محجوب: " + g.why.join("، "));
  P.push({ n: P.length + 1, label, kind: plan.kind, pub: extra.pub || null, template: plan.template || null, data: plan.data ? { ...plan.data, level: plan.level, ...(extra.data || {}) } : null, html, kb, cta, poll: plan.poll || null, reply_to: extra.reply_to || null, note: extra.note || null, time: extra.time });
};
const news = (x, tpl, data) => ({ kind: tpl === "breaking" ? "breaking" : "news", template: tpl, level: x.level, campaign: "radar-news", html: R.newsPost(x, { channelLink: CH }), data });
const upto = m5.findIndex(b => b[0] === 1797514800), bars = m5.slice(0, upto + 1).map(([t, c]) => [t, c, c + .5, c - .5, c]), mv = R.goldMove(bars, { usd: 12, nowS: 1797514800 + 360 });
const M5 = m5.map(([t, c]) => [t, c, c, c, c]);
const TP = M.trump_posts;
// —— الصباح ——
add("ماذا ينتظر الذهب اليوم؟", R.goldTodayPlan(events, h1, h1c[h1c.length - 6], "2026-12-17T06:00:00Z", { ch: CH }), { time: "09:00" });
add("افتتاح لندن", R.marketsPlan("london_open", "🇬🇧 افتتاح لندن: وين واقف الذهب؟", { "XAU/USD": { name: "الذهب", last: h1c[h1c.length - 6], ref: h1c[h1c.length - 30] } }, {}, { ch: CH, nowIso: "2026-12-17T08:00:00Z" }), { time: "11:00" });
add("أهم الأحداث خلال الساعات الجاية", R.upcomingPlan(events, "2026-12-17T09:00:00Z", { ch: CH }), { time: "12:00", data: { title: "الساعات الجاية", range: "الخميس 17 كانون الأول" } });
add("الدولار", news(ITEMS[7], "breaking", { level: "medium", kicker: "الدولار", time: "17/12 12:10 بتوقيت بغداد", title: ITEMS[7].title_ar, summary: ITEMS[7].summary_ar, markets: ["الدولار", "الذهب"], source: "المصدر: Investing.com", bgText: "dollar" }), { time: "12:10", pub: "🟡" });
add("النفط", news(ITEMS[6], "breaking", { level: "high", kicker: "النفط", time: "17/12 13:40 بتوقيت بغداد", title: ITEMS[6].title_ar, summary: ITEMS[6].summary_ar, markets: ["النفط", "الدولار"], source: "المصدر: Reuters", bgText: "oil" }), { time: "13:40", pub: "🟠" });
add("سؤال اليوم (اختبار)", R.quizPlan("2026-12-17", { ch: CH }), { time: "13:00" });
add("بنك إنجلترا", news(ITEMS[1], "fed", { time: "17/12 15:00 بتوقيت بغداد", bank: "بنك إنجلترا", title: "تثبيت الفائدة عند 4% بتصويت متقارب", decision: "4.00%", previous: "4.00%", expected: "4.25%", source: "المصدر: Bank of England · BBC", bgText: "Bank of England" }), { time: "15:00", pub: "🟠" });
add("حقيقة أم شائعة؟", R.factCheckPlan({ title: "Rumor: Bank of England hikes rates", title_ar: "بنك إنجلترا يرفع الفائدة اليوم", date: "2026-12-17T10:00:00Z", verify: "rumor" }, [{ ...ITEMS[1], title: "Bank of England holds Bank Rate at 4%" }], "2026-12-17T12:15:00Z", { ch: CH }), { time: "15:15" });
add("قبل الخبر بـ30 دقيقة (المركزي الأوروبي)", R.preEventPlan(events, "2026-12-17T12:45:00Z", { ch: CH }), { time: "15:45" });
add("عاجل: المركزي الأوروبي", news(ITEMS[0], "breaking", { level: "critical", time: "17/12 16:15 بتوقيت بغداد", title: ITEMS[0].title_ar, summary: ITEMS[0].summary_ar, markets: ["اليورو", "الدولار", "الذهب"], source: "المصدر: ECB · CNBC", bgText: "ECB" }), { time: "16:15", pub: "🔴" });
add("التوقعات مقابل الفعلي", R.vsActualPlan(ITEMS, events, "2026-12-17T13:45:00Z", { ch: CH }), { time: "16:45" });
const ecb = events.find(e => /الأوروبية/.test(e.title_ar));
add("رد فعل الأسواق بعد الخبر", R.reactionPlan(ecb, M5.filter(b => b[0] <= Date.parse(ecb.at) / 1000 + 1800), "2026-12-17T13:45:00Z", { ch: CH, actual: "2.90%" }), { time: "16:45" });
add("الذهب خلال آخر 15 دقيقة", R.gold15Plan(mv, { ch: CH }), { time: "16:46" });
add("لماذا هبط الذهب؟", R.whyPlan(mv, ITEMS, { ch: CH }), { time: "16:50" });
add("ماذا يحدث الآن؟", R.nowPlan(ITEMS, { "XAU/USD": { last: h1c[h1c.length - 1], ref: h1c[h1c.length - 25] } }, "2026-12-17T14:00:00Z", { ch: CH }), { time: "17:00" });
add("افتتاح نيويورك", R.marketsPlan("ny_open", "🇺🇸 افتتاح نيويورك: لقطة الذهب", { "XAU/USD": { name: "الذهب", last: h1c[h1c.length - 1], ref: h1c[h1c.length - 25] } }, {}, { ch: CH, nowIso: "2026-12-17T14:00:00Z" }), { time: "17:00" });
add("سؤال قبل افتتاح نيويورك", R.preNyPlan("2026-12-17T13:30:00Z", h1c[h1c.length - 1], { ch: CH, nyBgd: "17:00" }), { time: "16:30" });
add("خريطة الأسواق العالمية", R.worldMapPlan("2026-12-17T14:30:00Z", { "XAU/USD": { name: "الذهب", last: h1c[h1c.length - 1], ref: h1c[h1c.length - 25] } }, { ch: CH }), { time: "17:30" });
const up24 = R.whyPlan({ ...mv, delta: h1c[h1c.length - 1] - h1c[h1c.length - 25], pct: (h1c[h1c.length - 1] - h1c[h1c.length - 25]) / h1c[h1c.length - 25] * 100, prev: h1c[h1c.length - 25], now: h1c[h1c.length - 1], from: "2026-12-16T13:00:00Z", to: "2026-12-17T13:00:00Z", series: h1c.slice(-25) }, ITEMS, { ch: CH });
add("لماذا ارتفع الذهب؟ (24 ساعة)", up24, { time: "18:00", data: { window: "خلال 24 ساعة" } });
add("تحدي الذهب اليوم", R.challenge2Plan(h1c[h1c.length - 1], "2026-12-17T16:00:00Z", { ch: CH }), { time: "19:00" });
add("ماذا قال ترامب؟ (الفيدرالي)", R.trumpSaidPlan({ head: "ترامب يطالب الفيدرالي بخفض الفائدة", title_ar: "مجلس الاحتياطي الفيدرالي نزّل سوق الأسهم 1500 نقطة، يعني 2.3 تريليون دولار. سياستهم بالفائدة جنونية!", text_en: TP[0].text, link: TP[0].link, date: new Date(TP[0].date).toISOString(), source_name: "Truth Social عبر trumpstruth.org" }, { ch: CH }), { time: "10/12 22:12" });
add("ماذا قال ترامب؟ (روسيا)", R.trumpSaidPlan({ head: "ترامب: بوتين وافق على هدنة الأعياد", title_ar: "أجريت محادثة مثمرة جداً ويّا الرئيس بوتين، ووافق على هدنة أعياد من 31 كانون الأول لحد 2 كانون الثاني، ومن 6 لحد 8 كانون الثاني.", text_en: TP[2].text, link: TP[2].link, date: new Date(TP[2].date).toISOString(), source_name: "Truth Social عبر trumpstruth.org" }, { ch: CH }), { time: "11/12 20:04" });
const cot = [...M.cot_xau].reverse(), c1 = cot[cot.length - 1], c0 = cot[cot.length - 2];
add("أين تتحرك الأموال الكبيرة؟", { kind: "whales", template: "whales", level: "medium", campaign: "radar-gold",
  html: ["\u200F<b>🐋 أين تتحرك الأموال الكبيرة؟</b>", "", `\u200F🥇 الذهب · تقرير COT من CFTC (${c1.report_date})`, `\u200F📊 صافي مراكز المضاربين الكبار: <code>${c1.net_nc.toLocaleString("en-US")}</code> عقد`, `\u200F${c1.net_nc >= c0.net_nc ? "🟢 زادت" : "🔴 نقصت"} <b>${Math.abs(c1.net_nc - c0.net_nc).toLocaleString("en-US")}</b> عقد عن الأسبوع السابق`, "", "\u200F<i>التقرير يعكس مراكز الثلاثاء ويصدر الجمعة.</i>", "", R.footLinks(CH, "radar-gold")].join("\n"),
  data: { time: "تقرير " + c1.report_date.split("-").reverse().join("/"), sub: "الذهب · تقرير COT من CFTC", net: c1.net_nc, change: c1.net_nc - c0.net_nc, series: cot.map(x => x.net_nc), source: "المصدر: CFTC · Commitments of Traders" } }, { time: "السبت 12:00" });
add("خريطة أداء الأسواق", R.marketsPerfPlan({ spx: { name: "S&P 500", pct: 3.05, last: 7198 }, btc: { name: "البيتكوين", pct: 4.84, last: 46076, dec: 0 }, wti: { name: "النفط WTI", pct: 2.91, last: 81.48 }, xau: { name: "الذهب", pct: 1.10, last: 3702, dec: 0 }, aud: { name: "الدولار الأسترالي", pct: 1.01, last: 0.6453, dec: 4 }, eur: { name: "اليورو", pct: 0.55, last: 1.0730, dec: 4 }, gbp: { name: "الإسترليني", pct: 0.29, last: 1.2793, dec: 4 }, jpy: { name: "الين (USD/JPY)", pct: -0.43, last: 161.51 }, dxy: { name: "مؤشر الدولار", pct: -0.51, last: 106.04 } }, "2026-12-17T21:30:00Z", { ch: CH, source: "BabyPips · Daily Market Recap" }), { time: "00:30" });
add("حصيلة الأسواق اليومية", R.wrapPlan("daily_wrap", ITEMS, { "XAU/USD": { last: h1c[h1c.length - 1], ref: h1c[h1c.length - 25] } }, { ch: CH, nowIso: "2026-12-17T19:00:00Z" }), { time: "22:00", data: { title: "حصيلة الأسواق", date: "الخميس 17 كانون الأول 2026" } });
add("استعدادات الغد", R.nextDayPlan(events, "2026-12-17T20:00:00Z", { ch: CH }), { time: "23:00", data: { title: "استعدادات يوم الجمعة", range: "الجمعة 18 كانون الأول" } });
add("أقوى أحداث الأسبوع", R.weekTopPlan(ITEMS, "2026-12-17T20:00:00Z", { ch: CH }), { time: "الجمعة 21:00" });
add("حصيلة الأسبوع", R.wrapPlan("weekly_wrap", ITEMS, { "XAU/USD": { last: h1c[h1c.length - 1], ref: h1c[0] } }, { ch: CH, nowIso: "2026-12-17T19:30:00Z", days: 7 }), { time: "الجمعة 22:30", data: { title: "حصيلة الأسبوع", date: "14 – 18 كانون الأول 2026" } });
// —— الردود على المنشورات الأصلية (الأصوات من تيليجرام فقط: بالمعاينة صفر لأن ما صار تصويت حقيقي) ——
const quiz = P.find(p => p.kind === "quiz"), chal = P.find(p => p.kind === "challenge");
add("الإجابة الصحيحة مع الشرح (رد)", R.pollResultPlan({ ...quiz.poll, tg_message_id: quiz.n }, quiz.poll.options.map(() => ({ voter_count: 0 })), { ch: CH, correct: quiz.poll.correct_option, explanation: quiz.poll.explanation }), { reply_to: quiz.n, time: "14:00 (بعد 24 ساعة)", note: "الأصوات صفر بالمعاينة: الأرقام الحقيقية تجي من تيليجرام بعد التصويت" });
const close = M5[M5.length - 1][4];
add("نتيجة تحدي الذهب (رد)", R.pollResultPlan({ ...chal.poll, kind: "gold_challenge", tg_message_id: chal.n }, chal.poll.options.map(() => ({ voter_count: 0 })), { ch: CH, correct: R.challenge2Correct(chal.poll.bounds, close), close }), { reply_to: chal.n, time: "23:00", note: "شكل الرد فقط: السعر من آخر شمعة متاحة بملف 17-12 (18:15 بغداد) والأصوات صفر" });

const out = process.argv[2] || "radar-posts3"; fs.mkdirSync(out, { recursive: true });
if (process.env.RADAR_NODE_MODULES) {
  const { renderPNG } = await import("../studio/render-node.mjs"); const used = [];
  for (const p of P) if (p.template && p.data) { const r = await renderPNG(p.template, { bgKey: "p3-" + p.n, bgAvoid: used.slice(-4), ...p.data }, "square", { channel: "t.me/vexoranews123" }); const f = `post_${String(p.n).padStart(2, "0")}.webp`; fs.writeFileSync(path.join(out, f), r.webp); p.image = f; p.bg = r.bg_id; used.push(r.bg_id); }
}
fs.writeFileSync(path.join(out, "posts.json"), JSON.stringify(P, null, 1)); console.log(P.length, "posts", P.filter(p => p.image).length, "images", "guard ok:", P.every(p => R.radarGuard({ kind: p.kind, template: p.template, body_html: p.html, kb: p.kb, poll: p.poll, data: p.data }).ok));
