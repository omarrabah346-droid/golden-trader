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
  results: { time: "7–17 ديسمبر", title: "نتائج صفقات القناة", period: "آخر 10 أيام · كل الصفقات بدون حذف الخاسرة · بعد السبريد", n: 4, wins: 1, losses: 2, net: +M.signals_closed_10d.reduce((s, x) => s + (x.r || 0), 0).toFixed(2),
    rows: M.signals_closed_10d.map(x => ({ sym: x.id.split("|")[0].replace("XAU/USD", "الذهب").replace("BTC/USD", "البيتكوين"), side: x.side, label: x.st === "win" ? "ربح" : x.st === "loss" ? "وقف" : "انتهت بدون تفعيل", r: x.r })), source: "من سجل الصفقات الرسمي (بدون حذف أي صفقة)" },
  challenge: { time: "سؤال اليوم", title: "تحدي الشارت", question: "بعد رفع الفائدة الأوروبية، وين تتوقع يسكّر الذهب اليوم؟", options: ["فوق 3700", "بين 3650 و3700", "تحت 3650"], deadline: "الساعة 23:00 بتوقيت بغداد", source: "معاينة تصميم" },
  daily_wrap: { time: T("2026-12-17T18:00:00Z"), date: "الخميس 17 كانون الأول 2026", items: [
    { t: "المركزي الأوروبي يرفع الفائدة", v: "رفع", col: "#F0A040" }, { t: "بنك إنجلترا يثبت الفائدة عند 4%", v: "4%", col: "#E9BF4F" },
    { t: "طلبات إعانة البطالة الأمريكية أقل من المتوقع", v: "181K", col: "#22C687" }, { t: "النفط يرتفع بعد هجمات على ناقلات بالشرق الأوسط", v: "صعود", col: "#22C687" },
    { t: "الذهب حول 3675 دولار", v: (h1[h1.length - 1]).toFixed(0), col: "#E9BF4F" }], source: "المصادر: ECB · BoE · ForexLive · Investing.com · أسعار فيكسورا" },
  week_ahead: { time: "الأوقات بتوقيت بغداد", range: "18 – 24 ديسمبر 2026", events: M.econ_high.filter(e => Date.parse(e.at) > Date.parse("2026-12-17T15:00:00Z")).map(e => ({ name: e.ar || e.t, when: baghdadTime(e.at, { withDate: true }), high: true }))
    .concat([{ name: "نهاية الأسبوع: سيولة أقل قبل العطل", when: "الجمعة", high: false }]), source: "المصدر: التقويم الاقتصادي (Forex Factory)" },
};
