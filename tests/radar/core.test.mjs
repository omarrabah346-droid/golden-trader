// VEXORA · رادار السوق · اختبارات النواة على بيانات حقيقية جُلبت من خوادم Supabase يوم 2026-12-17 (tests/radar/fixtures)
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import assert from "node:assert/strict";
import * as R from "../../radar/core/index.mjs";
const F = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures"), rd = f => fs.readFileSync(path.join(F, f), "utf8");
const NOW = Date.parse("2026-12-17T14:50:00Z");
let n = 0; const t = async (name, f) => { await f(); n++; console.log("✓", name); };

// ===== قراءة المصادر =====
await t("RSS 2.0 (الفيدرالي): 20 عنصر بعنوان ورابط وتاريخ", () => {
  const xs = R.parseFeed(rd("fed.xml"));
  assert.equal(xs.length, 20); assert.ok(xs.every(x => x.title && /^https:\/\/www\.federalreserve\.gov\//.test(x.link) && x.date));
  assert.ok(xs.some(x => x.title === "Federal Reserve issues FOMC statement"));
});
await t("RDF / RSS 1.0 (BIS و بنك كندا) يقرأ صح", () => {
  const b = R.parseFeed(rd("bis.xml")), c = R.parseFeed(rd("boc.xml"));
  assert.ok(b.length >= 5 && c.length >= 8); assert.ok(c.some(x => /raises the policy rate by 25 basis points/.test(x.title)));
});
await t("ملف مقطوع بالنص (أرشيف ترامب 30KB من 240KB): ياخذ العناصر الكاملة بس وما يطيح", () => {
  const xs = R.parseFeed(rd("trumpstruth.xml")); assert.ok(xs.length >= 5); assert.ok(xs.every(x => x.link.startsWith("https://www.trumpstruth.org/statuses/")));
});
await t("قناة تيليجرام عامة t.me/s: النص والرابط والوقت والمشاهدات", () => {
  const xs = R.parseTelegram(rd("tg_solfer.html"));
  assert.ok(xs.length >= 5); const p = xs.find(x => x.link === "https://t.me/solfergroup/307");
  assert.ok(p); assert.match(p.desc, /Золото на минимуме за год/); assert.equal(p.date, "2026-11-18T09:06:31.000Z"); assert.equal(p.views, 1770);
  assert.ok(!/<|&#036;/.test(p.desc)); assert.match(p.desc, /\$3800/);
});
await t("Atom + الكيانات و CDATA", () => {
  const xml = `<feed><entry><title type="html"><![CDATA[Gold &amp; silver &#8212; record]]></title><link rel="alternate" href="https://x.test/a"/><updated>2026-12-17T10:00:00Z</updated><summary>A &lt;b&gt;bold&lt;/b&gt; move</summary></entry></feed>`;
  const [x] = R.parseFeed(xml); assert.equal(x.title, "Gold & silver — record"); assert.equal(x.link, "https://x.test/a"); assert.equal(x.date, "2026-12-17T10:00:00.000Z");
});

// ===== اللغة ومنع التكرار =====
await t("كشف اللغة: عربي/روسي/إنجليزي/صيني", () => {
  assert.equal(R.detectLang("الذهب يرتفع بعد قرار الفيدرالي"), "ar"); assert.equal(R.detectLang("Золото дорожает"), "ru");
  assert.equal(R.detectLang("Gold rises after Fed"), "en"); assert.equal(R.detectLang("中国人民银行公告"), "zh");
});
await t("نفس الخبر من مصدرين بصياغة مختلفة = حدث واحد، ويترقى لـ«مؤكد»", () => {
  const a = { source: "cnbc", tier: "media", title: "European Central Bank follows Fed with rate hike after surprise UK hold", date: "2026-12-17T13:20:00Z", link: "https://cnbc/1", guid: "c1" };
  const b = { source: "forexlive", tier: "media", title: "ECB raises rates by 25 basis points, follows the Fed", date: "2026-12-17T13:16:00Z", link: "https://fl/2", guid: "f2" };
  const s = R.sameStory(a, b); assert.ok(s.same, JSON.stringify(s));
  const first = R.enrich({ ...b }, { now: NOW }); const { fresh, dups } = R.dedupe([{ ...a }], [first], { now: NOW });
  assert.equal(fresh.length, 0); assert.equal(dups.length, 1); assert.deepEqual(first.sources, ["forexlive", "cnbc"]); assert.equal(first.verify, "confirmed");
});
await t("نفس الكلمات بس أرقام مختلفة (25 مقابل 50 نقطة) ما ينحسب تكرار", () => {
  const a = { title: "Fed raises rates by 25 basis points" }, b = { title: "Fed raises rates by 50 basis points" };
  assert.equal(R.sameStory(a, b).same, false);
});
await t("منشورين لترامب عن الرسوم بنفس اليوم بمحتوى مختلف ما يندمجون", () => {
  assert.equal(R.sameStory({ title: "Trump: 25% tariff on Canadian lumber starting Monday", date: "2026-12-17T10:00:00Z" }, { title: "Trump says tariffs on EU cars will rise to 30%", date: "2026-12-17T14:00:00Z" }).same, false);
});
await t("تكرار بين لغتين بعد الترجمة (روسي ↔ إنجليزي عبر title_en)", () => {
  const ru = { title: "ЕЦБ повысил ключевую ставку на 25 б.п.", title_en: "ECB raises key rate by 25 basis points" };
  const en = { title: "ECB raises its key interest rate by 25 basis points" };
  assert.ok(R.sameStory(ru, en).same);
});
await t("الأخبار القديمة المعاد تداولها: تاريخ قديم، أو سنة قديمة بالنص، أو بصمة منشافة قبل يوم", () => {
  assert.equal(R.staleCheck({ title: "x", date: "2026-12-10T10:00:00Z" }, { now: NOW }).stale, true);
  assert.equal(R.staleCheck({ title: "Gold hits record as in 2020 crash", date: "2026-12-17T14:00:00Z" }, { now: NOW }).stale, true);
  assert.equal(R.staleCheck({ title: "Gold up", date: "2026-12-17T14:00:00Z" }, { now: NOW, seen: { at: "2026-12-15T10:00:00Z" } }).stale, true);
  assert.equal(R.staleCheck({ title: "Gold up 1% in 2026", date: "2026-12-17T14:00:00Z" }, { now: NOW }).stale, false);
});
await t("المنشورات الإعلانية (وسيط/إحالة) تنرفض قبل ما تدخل الرادار", async () => {
  const src = R.SOURCES.find(s => s.key === "tg_finbors");
  const html = `<div class="tgme_widget_message_wrap"><div data-post="finbors/1"><div class="tgme_widget_message_text">🚀 ВАША АУДИТОРИЯ МОЖЕТ СТАТЬ ВАШЕЙ ПАРТНЁРСКОЙ СЕТЬЮ Forex4you IB Flex</div><div class="tgme_widget_message_footer"><time datetime="2026-12-17T14:00:00+00:00"></time></div></div></div>`;
  const r = await R.processSource(src, html, { now: NOW }); assert.equal(r.items[0].rejected, "إعلان / رابط إحالة"); assert.equal(r.stats.kept, 0);
});

// ===== الثقة والأهمية =====
await t("«عاجل جداً» بس للقرار الرسمي الطازج على موضوع ثقيل", () => {
  const it = { title: "Bank of Canada raises the policy rate by 25 basis points to 2¾%", date: "2026-12-17T14:40:00Z", tier: "official" };
  const v = R.verifyLevel(it, { tier: "official" }); assert.equal(v, "official"); assert.equal(R.impactOf(it, { verify: v, now: NOW }), "critical");
  assert.notEqual(R.impactOf({ ...it, date: "2026-12-17T12:00:00Z" }, { verify: v, now: NOW }), "critical", "قديم أكثر من 45 دقيقة");
});
await t("الشائعة ما تصير عاجلة ابد، وتنعرض «غير مؤكد»", () => {
  const it = { title: "Fed reportedly considering emergency rate cut, sources say", date: "2026-12-17T14:45:00Z" };
  const v = R.verifyLevel(it, { tier: "media" }); assert.equal(v, "rumor"); assert.ok(["medium", "general"].includes(R.impactOf(it, { verify: v, now: NOW })));
});
await t("التحليل والرأي = «تحليل اقتصادي» حتى لو موضوعه ثقيل", () => {
  assert.equal(R.impactOf({ title: "Gold technical analysis: levels to watch after the Fed", date: "2026-12-17T14:40:00Z" }, { verify: "reported", now: NOW }), "analysis");
});
await t("الأسواق المتأثرة من المواضيع، والسيناريوهات شرطية بدون جزم", () => {
  const it = { title: "US imposes new tariffs on Chinese imports", date: "2026-12-17T14:40:00Z" };
  const tp = R.topicsOf(it); assert.ok(tp.includes("tariffs")); const m = R.marketsOf(it, tp); assert.ok(m.includes("usd") && m.includes("gold"));
  const sc = R.scenarios(tp); assert.ok(sc.length >= 1); assert.ok(sc.every(s => !/(سيرتفع حتماً|أكيد|مضمون)/.test(s)));
});
await t("ترامب: المنشور السياسي العام ما ينعلّم مهم للسوق، والرسوم/الصين/الفيدرالي تنعلّم", () => {
  assert.equal(R.trumpMarketRelevant("For 4 years, the Biden Administration did NOTHING on Epstein"), false);
  assert.deepEqual(R.trumpTopics("We will put a 25% Tariff on China and the Fed must cut Interest Rates").sort(), ["china", "fed", "rates", "tariffs"].sort());
});
await t("أرشيف ترامب الحقيقي: إعادة النشر (RT) ومنشورات الفيديو/الصور بدون نص تنرفض بسبب واضح", async () => {
  const r = await R.processSource(R.SOURCES.find(s => s.key === "trumpstruth"), rd("trumpstruth.xml"), { now: NOW });
  assert.ok(r.items.some(x => /^RT @/.test(x.title) && /إعادة نشر/.test(x.rejected)));
  assert.ok(r.items.some(x => /^Video post/.test(x.title) && /بدون نص/.test(x.rejected)));
  const own = r.items.find(x => /Epstein/.test(x.title)); assert.ok(own && !own.rejected); assert.equal(own.market_relevant, false);
});
await t("خط المعالجة على مصادر حقيقية: بنك إنجلترا يطلع قرار الفائدة بتبويب البنوك المركزية", async () => {
  const r = await R.processSource(R.SOURCES.find(s => s.key === "boe"), rd("boe.xml"), { now: NOW });
  const x = r.items.find(i => /Bank Rate maintained/.test(i.title)); assert.ok(x && !x.rejected); assert.equal(x.tab, "central_banks"); assert.ok(["high", "critical"].includes(x.level), x.level);
  assert.equal(x.verify, "official"); assert.ok(x.pending_tr, "بدون مترجم يبقى بانتظار الترجمة");
});
await t("المترجم يشتغل بدفعة وحدة، وإذا فشل الخبر ما يضيع (pending_tr) والخطأ ينحفظ", async () => {
  const src = R.SOURCES.find(s => s.key === "ecb"); let calls = 0;
  const ok = await R.processSource(src, rd("ecb.xml"), { now: NOW, translate: async xs => { calls++; return xs.map(x => ({ title_ar: "ع:" + x.title, summary_ar: "ملخص", title_en: x.title })); } });
  assert.equal(calls, 1); assert.ok(ok.items.filter(x => !x.rejected).every(x => x.title_ar.startsWith("ع:")));
  const bad = await R.processSource(src, rd("ecb.xml"), { now: NOW, translate: async () => { throw new Error("quota"); } });
  assert.ok(bad.items.filter(x => !x.rejected).every(x => x.pending_tr && x.tr_error === "quota"));
});

// ===== المحللون =====
const at = "2026-12-17T10:00:00Z", T0 = Date.parse(at) / 1000;
const bars = (ps) => ps.map((p, i) => ({ time: T0 + i * 900, open: p[0], high: p[1], low: p[2], close: p[3] }));
await t("استخراج توقع روسي/إنجليزي/عربي بالمستويات، والخبر الوصفي ما ينحسب توقع", () => {
  const c = R.extractCall("XAUUSD покупка от 3650, цель 3680, стоп 3635, H1", { analyst: "A", at });
  assert.deepEqual([c.asset, c.dir, c.entry, c.targets[0], c.stop, c.tf], ["XAU/USD", "up", 3650, 3680, 3635, "H1"]);
  const e = R.extractCall("SELL GOLD entry 3,700 TP1 3680 TP2 3660 SL 3715", { analyst: "B", at }); assert.deepEqual([e.dir, e.entry, e.targets, e.stop], ["down", 3700, [3680, 3660], 3715]);
  assert.equal(R.extractCall("Золото восстанавливается после обвала до $3500", { analyst: "C", at }), null);
  const a = R.extractCall("الذهب شراء الدخول 3650.5 الهدف 3670 الوقف 3640", { analyst: "D", at }); assert.deepEqual([a.dir, a.entry, a.targets[0], a.stop], ["up", 3650.5, 3670, 3640]);
});
await t("وقف بالاتجاه الغلط ينشال (ما نخترع مستويات)", () => {
  const c = R.extractCall("GOLD buy entry 3650 target 3680 stop 3660", { analyst: "A", at }); assert.equal(c.stop, null);
});
await t("الحفظ قبل النتيجة: التعديل نسخة جديدة مرتبطة والأصل ما يتغير", () => {
  const c = R.extractCall("GOLD buy entry 3650 target 3680 stop 3635", { analyst: "A", at }), h = c.hash;
  const r = R.revise(c, { stop: 3640 }, "2026-12-17T11:00:00Z"); assert.equal(c.hash, h); assert.equal(c.stop, 3635); assert.equal(r.revision_of, h); assert.notEqual(r.hash, h);
});
await t("التقييم على الشموع: هدف أول = ربح، وقف = خسارة، نفس الشمعة = خسارة (الأسوأ)، ما تفعّل = ما تفعّل", () => {
  const c = R.extractCall("GOLD buy entry 3650 target 3680 stop 3635", { analyst: "A", at });
  assert.equal(R.evaluateCall(c, bars([[3651, 3655, 3648, 3654], [3654, 3682, 3653, 3680]])).status, "win");
  assert.equal(R.evaluateCall(c, bars([[3651, 3655, 3648, 3654], [3654, 3656, 3630, 3633]])).status, "loss");
  assert.equal(R.evaluateCall(c, bars([[3651, 3690, 3630, 3654]])).status, "loss");
  assert.equal(R.evaluateCall(c, bars([[3700, 3710, 3690, 3705]])).status, "not_triggered");
});
await t("ترتيب المحللين: صافي + تراجع + عينة، والعينة الصغيرة تنزل لآخر الجدول", () => {
  const ev = [...Array(6)].map((_, i) => ({ analyst: "A", status: i % 3 ? "win" : "loss", r: i % 3 ? 1.5 : -1, at: i }))
    .concat([{ analyst: "B", status: "win", r: 3, at: 1 }, { analyst: "B", status: "win", r: 3, at: 2 }]);
  const rk = R.rankAnalysts(ev, { minN: 5 }); assert.equal(rk[0].analyst, "A"); assert.equal(rk[0].n, 6); assert.equal(rk[0].win_rate, 66.7); assert.equal(rk[0].net, 4); assert.equal(rk[0].max_dd, -1);
  assert.equal(rk[1].small_sample, true);
});
await t("التوافق: صوت واحد لكل محلل (آخر توقع ساري) مع حجم العينة", () => {
  const mk = (a, d, h) => ({ analyst: a, asset: "XAU/USD", dir: d, at: `2026-12-17T${h}:00:00Z`, valid_until: "2026-12-19T00:00:00Z" });
  const c = R.consensus([mk("A", "up", "09"), mk("A", "down", "11"), mk("B", "down", "10"), mk("C", "up", "10"), mk("D", "wait", "10")], "XAU/USD", { now: NOW });
  assert.deepEqual([c.n, c.up, c.down, c.wait, c.agreement, c.side], [4, 1, 2, 1, 50, "down"]);
  assert.equal(R.consensusPost({ ...c, n: 2 }), null, "عينة أقل من 3 = ما ننشر");
});

// ===== المنشورات والجدول =====
await t("قالب الخبر العاجل حرفياً حسب التصميم: العنوان، الملخص، الأسواق، توقيت بغداد، الرابط، اسم الرادار", () => {
  const p = R.newsPost({ level: "critical", region: "us", title_ar: "الفيدرالي يرفع الفائدة", summary_ar: "رفع 25 نقطة أساس. القرار بالإجماع.", markets: ["gold", "usd", "us_indices"], verify: "official", link: "https://www.federalreserve.gov/x", date: "2026-12-17T19:00:00Z", source_name: "Federal Reserve" }, { channelLink: "https://t.me/vexoranews123" });
  for (const s of ["🔴 عاجل | الولايات المتحدة", "🇺🇸 <b>الفيدرالي يرفع الفائدة</b>", "📰 رفع 25", "📊 <b>الأسواق التي قد تتأثر</b>", "🥇 الذهب", "💵 الدولار", "📈 المؤشرات الأمريكية", "🕐 17/12 22:00 بتوقيت بغداد", "🔗 <a href=\"https://www.federalreserve.gov/x\">", "📡 تابع رادار السوق"]) assert.ok(p.includes(s), s + "\n" + p);
});
await t("الخبر الغير مؤكد ينكتب عليه تحذير، والنص يتنظّف من HTML", () => {
  const p = R.newsPost({ level: "medium", region: "world", title_ar: "<script>x</script>", summary_ar: "s", verify: "rumor", link: "https://a.b", date: "2026-12-17T10:00:00Z" });
  assert.ok(p.includes("⚠️ شائعة / غير مؤكد")); assert.ok(!p.includes("<script>"));
});
await t("حركة الذهب من أسعار حقيقية: الفرق والنسبة صح", () => {
  const p = R.goldMovePost({ prev: 3650, now: 3672.4, from: "2026-12-17T14:30:00Z", to: "2026-12-17T14:45:00Z", event: "قرار البنك المركزي الأوروبي" });
  assert.ok(p.includes("+22.40$") && p.includes("+0.61%") && p.includes("17:45"));
});
await t("الجدول بتوقيت بغداد، والفتحة الفارغة ما تنشر", () => {
  assert.equal(R.dueSlot("2026-12-17T06:02:00Z").kind, "agenda");   // 09:02 بغداد
  assert.equal(R.dueSlot("2026-12-17T06:30:00Z"), null);
  assert.equal(R.slotReady("analysts", { n: 2 }).ok, false); assert.equal(R.slotReady("daily_wrap", { items: [] }).ok, false);
});
await t("جلسات السوق تتبع التوقيت الصيفي (افتتاح نيويورك 16:00 شتاءً و15:00 صيفاً بتوقيت بغداد)", () => {
  assert.equal(R.sessionsBaghdad("2026-12-17T12:00:00Z").ny_open, "16:00"); assert.equal(R.sessionsBaghdad("2026-07-15T12:00:00Z").ny_open, "15:00");
  assert.equal(R.sessionsBaghdad("2026-12-17T12:00:00Z").london_open, "11:00");
});
await t("أزرار المشاركة والمتابعة ورابط الموقع بمعرّف حملة", () => {
  const k = R.buttons({ shareText: "خبر", channelLink: "https://t.me/vexoranews123", siteUrl: "https://albashafx.com/app.html#radar", campaign: "radar_news" });
  assert.match(k.inline_keyboard[0][0].url, /^https:\/\/t\.me\/share\/url\?url=https%3A%2F%2Ft\.me%2Fvexoranews123/);
  assert.match(k.inline_keyboard[1][0].url, /utm_source=tg&utm_medium=radar&utm_campaign=radar_news#radar$/);
});
await t("كتالوج المصادر: 40 مصدر، كل واحد بيه حالة فحص وطريقة استخدام، والمحجوب ما ينفعّل", async () => {
  assert.ok(R.SOURCES.length >= 30); assert.ok(R.SOURCES.every(s => s.status && s.use && s.url && s.group));
  const { enabledByDefault } = await import("../../radar/core/sources.mjs");
  assert.ok(R.SOURCES.filter(s => s.status !== "ok").every(s => !enabledByDefault(s)));
});
console.log(`${n} passed`);
