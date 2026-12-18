// VEXORA · رادار السوق · بيانات معاينة القوالب — مأخوذة من بيانات حقيقية جُلبت يوم 2026-12-17 (tests/radar/fixtures)
// الاستثناء الوحيد: «مواجهة المحللين» و«تحدي المتابعين» أرقامهم توضيحية للتصميم ومكتوب عليهم «معاينة تصميم» (ما تنشر بالإنتاج).
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { baghdadTime } from "../core/posts.mjs";
const M = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "../../tests/radar/fixtures/market_2026-12-17.json"), "utf8"));
const h1 = [...M.xau_h1_close_newest_first].reverse(), m5 = [...M.xau_m5_newest_first].reverse();
const iso = t => new Date(t * 1000).toISOString(), T = (s, d = true) => baghdadTime(s, { withDate: d }) + " بتوقيت بغداد";
// انخفاض: من قمة 15:45 لحد 16:25 بتوقيت بغداد (شموع M5 حقيقية)
const dnFrom = m5.find(x => x[0] === 1797512700), dnTo = m5.find(x => x[0] === 1797516300);
const cot = [...M.cot_xau].reverse();
export const SAMPLES = {
  breaking: { level: "critical", time: T("2026-12-17T13:15:00Z"), title: "البنك المركزي الأوروبي يرفع الفائدة ويلحق بالفيدرالي", summary: "القرار جاء بعد ساعة من تثبيت بنك إنجلترا للفائدة عند 4% بتصويت متقارب. المتوقع كان رفع سعر إعادة التمويل من 2.65% إلى 2.90%.", markets: ["اليورو", "الدولار", "الذهب"], source: "المصدر: ECB · CNBC" },
  trump: { time: T("2026-12-10T19:12:15Z"), topics: ["الفيدرالي", "أسعار الفائدة"], quote: "الفيدرالي نزّل سوق الأسهم 1500 نقطة، يعني 2.3 تريليون دولار. سياستهم بالفائدة جنون! لو يخفضون الفائدة نوفّر 660 مليار دولار عن كل نقطة.", source: "المصدر: منشور Truth Social عبر trumpstruth.org" },
  gold_up: { time: T(iso(1797512400)), window: "خلال 24 ساعة", prev: h1[h1.length - 25], now: h1[h1.length - 1], series: h1.slice(-25), levels: [{ v: 3700, label: "3700 مقاومة نفسية", c: "#A9A49A" }], event: "قرارات البنوك المركزية الأوروبية اليوم", source: "أسعار XAU/USD من محرك فيكسورا · Twelve Data" },
  gold_down: { time: T(iso(dnTo[0])), window: `من ${baghdadTime(iso(dnFrom[0]))} إلى ${baghdadTime(iso(dnTo[0]))}`, prev: dnFrom[1], now: dnTo[1], series: m5.slice(m5.indexOf(dnFrom), m5.indexOf(dnTo) + 1).map(x => x[1]), event: "بعد قرار المركزي الأوروبي ومؤتمر لاغارد", source: "أسعار XAU/USD من محرك فيكسورا · Twelve Data" },
  fed: { time: T("2026-12-17T12:00:00Z"), bank: "بنك إنجلترا", title: "تثبيت الفائدة عند 4% بتصويت متقارب", decision: "4.00%", previous: "4.00%", expected: "4.25%", summary: "رفع الفائدة ممكن بشهر شباط حسب تغطية BBC للقرار.", source: "المصدر: Bank of England · BBC" },
  economy: { time: T("2026-12-17T13:30:00Z"), title: "بيانات أمريكية اليوم: الفعلي مقابل المتوقع", rows: [
    { name: "طلبات إعانة البطالة الأسبوعية", country: "الولايات المتحدة", actual: "181K", forecast: "195K", beat: 1 },
    { name: "مؤشر فيلادلفيا للأعمال", country: "الولايات المتحدة", actual: "2.3", forecast: "12.0", beat: -1 },
    { name: "أسعار الاستيراد (شهري)", country: "الولايات المتحدة", actual: "+0.8%", forecast: "-0.4%", beat: 0 },
    { name: "المساكن المبدوءة", country: "الولايات المتحدة", actual: "1.191M", forecast: "1.254M", beat: -1 }], source: "المصدر: ForexLive · الأرقام الرسمية من BLS و Philadelphia Fed و Census" },
  whales: { time: "تقرير 14/12/2026", sub: "الذهب · تقرير التزامات المتداولين COT من CFTC", net: cot[cot.length - 1].net_nc, change: cot[cot.length - 1].net_nc - cot[cot.length - 2].net_nc, series: cot.map(x => x.net_nc), source: "المصدر: CFTC · Commitments of Traders" },
  analysts_vs: { time: "معاينة تصميم", n: 9, up: 5, down: 3, wait: 1, agreement: 56, source: "معاينة تصميم — أرقام توضيحية، ما تنشر" },
  // بدل «نتائج الصفقات» (ممنوعة بقناة الأخبار): أداء الأسواق 17-12 من جدول BabyPips اليومي (إغلاق تقريبي 16:00 نيويورك)
  markets_perf: { time: "17/12 · إغلاق نيويورك", sub: "التغير اليومي · 17 كانون الأول", markets: [["S&P 500", 3.05], ["البيتكوين", 4.84], ["النفط WTI", 2.91], ["الذهب", 1.10], ["الدولار الأسترالي", 1.01], ["اليورو", 0.55], ["الإسترليني", 0.29], ["الين (USD/JPY)", -0.43], ["مؤشر الدولار", -0.51]].map(([name, pct]) => ({ name, pct })), source: "المصدر: BabyPips · Daily Market Recap" },
  challenge: { time: "سؤال اليوم", title: "تحدي الشارت", question: "بعد رفع الفائدة الأوروبية، وين تتوقع يسكّر الذهب اليوم؟", options: ["فوق 3700", "بين 3650 و3700", "تحت 3650"], deadline: "الساعة 23:00 بتوقيت بغداد", source: "معاينة تصميم" },
  daily_wrap: { time: T("2026-12-17T18:00:00Z"), date: "الخميس 17 كانون الأول 2026", items: [
    { t: "المركزي الأوروبي يرفع الفائدة", v: "رفع", col: "#F0A040" }, { t: "بنك إنجلترا يثبت الفائدة عند 4%", v: "4%", col: "#E9BF4F" },
    { t: "طلبات إعانة البطالة الأمريكية أقل من المتوقع", v: "181K", col: "#22C687" }, { t: "النفط يرتفع بعد هجمات على ناقلات بالشرق الأوسط", v: "صعود", col: "#22C687" },
    { t: "الذهب حول 3675 دولار", v: (h1[h1.length - 1]).toFixed(0), col: "#E9BF4F" }], source: "المصادر: ECB · BoE · ForexLive · Investing.com · أسعار فيكسورا" },
  week_ahead: { time: "الأوقات بتوقيت بغداد", range: "18 – 24 ديسمبر 2026", events: M.econ_high.filter(e => Date.parse(e.at) > Date.parse("2026-12-17T15:00:00Z")).map(e => ({ name: e.ar || e.t, when: baghdadTime(e.at, { withDate: true }), high: true }))
    .concat([{ name: "نهاية الأسبوع: سيولة أقل قبل العطل", when: "الجمعة", high: false }]), source: "المصدر: التقويم الاقتصادي (Forex Factory)" },
};

// ===== قوالب المرحلة 3: كلها مبنية بدوال النواة من نفس بيانات 17-12 الحقيقية =====
import * as R from "../core/index.mjs";
const evs = M.econ_high.map(e => ({ title: e.t, title_ar: e.ar, country: e.c, at: e.at, impact: "High", forecast: e.f || "", previous: e.p || "" }));
const T0 = M.xau_h1_last_time, H1 = h1.map((c, i) => [T0 - (h1.length - 1 - i) * 3600, c, c, c, c]);
const M5 = m5.map(([t, c]) => [t, c, c + .5, c - .5, c]), upto = M5.findIndex(b => b[0] === 1797514800);
const mv = R.goldMove(M5.slice(0, upto + 1), { usd: 12, nowS: 1797514800 + 360 });
const ITEMS = [
  { title: "ECB raises rates", title_ar: "البنك المركزي الأوروبي يرفع الفائدة ويلحق بالفيدرالي", level: "critical", verify: "official", markets: ["eur", "usd", "gold"], date: "2026-12-17T13:15:00Z", link: "https://www.ecb.europa.eu/", source_name: "ECB" },
  { title: "Bank Rate maintained at 4%", title_ar: "بنك إنجلترا يثبت الفائدة عند 4% بتصويت متقارب", level: "high", verify: "official", markets: ["gbp", "usd"], date: "2026-12-17T12:00:00Z", link: "https://www.bankofengland.co.uk/", source_name: "Bank of England" },
  { title: "US initial jobless claims 181K vs 195K estimate", title_ar: "طلبات إعانة البطالة الأسبوعية", level: "high", verify: "reported", markets: ["usd", "gold"], date: "2026-12-17T13:30:00Z", link: "https://www.dol.gov/", source_name: "ForexLive · DOL" },
  { title: "Philadelphia Fed Business Index 2.3 vs 12.0 estimate", title_ar: "مؤشر فيلادلفيا للأعمال", level: "medium", verify: "reported", markets: ["usd"], date: "2026-12-17T13:30:00Z", link: "https://www.philadelphiafed.org/", source_name: "ForexLive" },
  { title: "US November housing starts 1.191M vs 1.254M expected", title_ar: "المساكن المبدوءة", level: "medium", verify: "reported", markets: ["usd"], date: "2026-12-17T13:30:00Z", link: "https://www.census.gov/", source_name: "ForexLive · Census" },
  { title: "Oil prices extend gains as Middle East tanker attacks fan supply concerns", title_ar: "النفط يواصل الصعود بعد هجمات على ناقلات بالشرق الأوسط", level: "high", verify: "confirmed", markets: ["oil"], date: "2026-12-17T10:40:00Z", link: "https://www.reuters.com/", source_name: "Reuters" },
];
const D = p => ({ ...p.data, level: p.level });
const g = { "XAU/USD": { name: "الذهب", last: h1[h1.length - 1], ref: h1[h1.length - 25] } };
const up1 = R.whyPlan({ ...mv, delta: 28.72, pct: 0.79, prev: h1[h1.length - 25], now: h1[h1.length - 1], from: "2026-12-16T13:00:00Z", to: "2026-12-17T13:00:00Z", series: h1.slice(-25) }, ITEMS, {});
const ecbEv = evs.find(e => /الأوروبية/.test(e.title_ar)) || evs[1], t0 = Date.parse(ecbEv.at) / 1000;
const rx = R.reactionPlan(ecbEv, M5.filter(b => b[0] <= t0 + 1800).concat(M5.some(b => b[0] > t0) ? [] : []), "2026-12-17T13:45:00Z", { actual: "2.90%" });
Object.assign(SAMPLES, {
  now: D(R.nowPlan(ITEMS, g, "2026-12-17T14:00:00Z", {})),
  why_up: { ...D(up1), window: "خلال 24 ساعة" },
  challenge: D(R.challenge2Plan(h1[h1.length - 1], "2026-12-17T16:00:00Z", {})), why_down: D(R.whyPlan(mv, ITEMS, {})),
  trump_said: D(R.trumpSaidPlan({ title_ar: "الفيدرالي نزّل سوق الأسهم 1500 نقطة، يعني 2.3 تريليون دولار. سياستهم بالفائدة جنون!", text_en: (M.trump_posts?.[0]?.text) || "The Fed has taken the Stock Market down 1,500 points, that is $2.3 Trillion Dollars. Their Interest Rate policy is CRAZY!", head: "ترامب يطالب الفيدرالي بخفض الفائدة", link: "https://trumpstruth.org/", date: "2026-12-10T19:12:15Z", source_name: "Truth Social عبر trumpstruth.org" })),
  gold_today: D(R.goldTodayPlan(evs, H1, h1[h1.length - 6], "2026-12-17T07:00:00Z", {})),
  pre_event: D(R.preEventPlan(evs, new Date(Date.parse(evs.find(e => /اليابان/.test(e.title_ar))?.at || "2026-12-18T03:30:00Z") - 30 * 6e4).toISOString(), {})),
  reaction: rx.skip ? null : D(rx),
  world_map: D(R.worldMapPlan("2026-12-17T13:00:00Z", {}, {})),
  week_top: D(R.weekTopPlan(ITEMS, "2026-12-17T20:00:00Z", {})),
  fact_check: D(R.factCheckPlan({ title: "Rumor: Bank of England hikes rates", title_ar: "بنك إنجلترا يرفع الفائدة اليوم", date: "2026-12-17T10:00:00Z", verify: "rumor" }, ITEMS.map(x => x.source_name === "Bank of England" ? { ...x, title: "Bank of England holds Bank Rate at 4%" } : x), "2026-12-17T12:15:00Z", {})),
  vs_actual: D(R.vsActualPlan(ITEMS, evs, "2026-12-17T14:00:00Z", {})),
  gold_15m: D(R.gold15Plan(mv, {})),
});
for (const [k, v] of Object.entries(SAMPLES)) if (!v) throw new Error("عينة ناقصة: " + k);
