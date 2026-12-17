// VEXORA · رادار السوق · كتالوج المصادر
// status: نتيجة فحص فعلي من خوادم Supabase (نفس مكان التشغيل) يوم 2026-12-17 14:50 UTC.
// use: شلون نستخدم المحتوى قانونياً:
//   "public"   = محتوى حكومي/رسمي مفتوح: نترجم ونلخّص وننقل الأرقام مع ذكر المصدر والرابط.
//   "headline" = محتوى إعلامي محمي: العنوان + ملخص قصير بكلماتنا + رابط المصدر. ما ننسخ نص المقال.
//   "summary"  = قنوات عامة: نلخّص الفكرة بكلماتنا مع اسم القناة والرابط. ما ننسخ المنشور ولا صوره.
//   "data"     = أرقام فقط (بيانات سوق/تقويم) مع ذكر المصدر.
//   "blocked"  = ما يصير ربطه مجاناً أو قانونياً حالياً.
// tier: official / media / social (يأثر على درجة الثقة). group: تبويب/نوع.

export const SOURCE_GROUPS = { us: "المصادر الأمريكية", gold: "الذهب والأسواق", cb: "البنوك المركزية والمؤسسات", world: "أخبار عالمية", ru: "المحللون الروس", trump: "تصريحات ترامب" };

export const SOURCES = [
  // ===== الأمريكية =====
  { key: "fed", name: "Federal Reserve", group: "cb", region: "us", kind: "rss", tier: "official", url: "https://www.federalreserve.gov/feeds/press_all.xml", status: "ok", http: 200, items: 20, use: "public", note: "موجود جزئياً بنظام الأخبار الحالي (monetary + speeches). هذا يغطي كل البيانات." },
  { key: "whitehouse", name: "White House", group: "us", region: "us", kind: "rss", tier: "official", url: "https://www.whitehouse.gov/news/feed/", status: "ok", http: 200, items: 30, use: "public", note: "الملف كبير (~600KB): نقرأ أول 20 عنصر بس." },
  { key: "truth", name: "Truth Social — @realDonaldTrump", group: "trump", region: "us", kind: "rss", tier: "official", url: "https://truthsocial.com/@realDonaldTrump.rss", status: "blocked", http: 403, use: "blocked", note: "Cloudflare يرفض الخوادم (Just a moment). ما نتجاوز الحماية." },
  { key: "trumpstruth", name: "Trump's Truth (أرشيف عام لمنشورات Truth Social)", group: "trump", region: "us", kind: "rss", tier: "media", url: "https://trumpstruth.org/feed", status: "ok", http: 200, items: 100, use: "headline", note: "أرشيف غير رسمي ينقل المنشورات حرفياً مع الوقت. نعرض ترجمة بتصرّف + رابط. نعامله «منقول» مو «رسمي»." },
  { key: "bls", name: "BLS", group: "us", region: "us", kind: "rss", tier: "official", url: "https://www.bls.gov/feed/bls_latest.rss", status: "blocked", http: 403, use: "public", note: "BLS يحجب خوادم السحابة (403). ملاحظة: مصادر BLS الموجودة بنظام الأخبار الحالي غالباً متأثرة بنفس الحجب. البديل: أرقام التقويم الاقتصادي." },
  { key: "bea", name: "BEA", group: "us", region: "us", kind: "rss", tier: "official", url: "https://apps.bea.gov/rss/rss.xml", status: "error", http: 400, use: "public", note: "يرجع 400 للخوادم. يحتاج فحص ثاني بدون ترويسة User-Agent المخصصة (النظام الحالي يستخدمه)." },
  { key: "treasury", name: "US Treasury (بيانات صحفية)", group: "us", region: "us", kind: "rss", tier: "official", url: "https://home.treasury.gov/news/press-releases/feed", status: "error", http: 404, use: "public", note: "رابط الخلاصة تغيّر (404). بديل البيانات: Fiscal Data API." },
  { key: "fiscaldata", name: "US Treasury Fiscal Data", group: "us", region: "us", kind: "json", tier: "official", url: "https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v2/accounting/od/avg_interest_rates?page%5Bsize%5D=1&sort=-record_date", status: "ok", http: 200, use: "data", note: "API مجاني بدون مفتاح." },
  { key: "fred", name: "FRED", group: "us", region: "us", kind: "csv", tier: "official", url: "https://fred.stlouisfed.org/graph/fredgraph.csv?id=DGS10", status: "error", http: null, use: "data", note: "خطأ HTTP/2 من الخادم. البديل الرسمي: FRED API بمفتاح مجاني (يحتاج تسجيل منك)." },
  { key: "cftc", name: "CFTC (تقرير COT)", group: "us", region: "us", kind: "json", tier: "official", url: "https://publicreporting.cftc.gov/resource/6dca-aqww.json?$limit=1", status: "ok", http: 200, use: "data", note: "مستخدم أصلاً بـ cot_tick. نعيد استخدامه لتبويب «تحركات الأموال الكبيرة»." },
  { key: "fedwatch", name: "CME FedWatch", group: "us", region: "us", kind: "web", tier: "media", url: "https://www.cmegroup.com/markets/interest-rates/cme-fedwatch-tool.html", status: "blocked", http: 403, use: "blocked", note: "CME يحجب الجلب الآلي، والـ API مدفوع. ما نعيد نشر أرقامه." },
  // ===== الذهب والأسواق =====
  { key: "wgc", name: "World Gold Council", group: "gold", region: "world", kind: "web", tier: "official", url: "https://www.gold.org/goldhub/news", status: "error", http: 404, use: "blocked", note: "ماكو RSS عام، وشروط الموقع تمنع إعادة النشر. نكتفي برابط لتقاريرهم." },
  { key: "lbma", name: "LBMA Gold Price", group: "gold", region: "world", kind: "json", tier: "official", url: "https://prices.lbma.org.uk/json/gold_pm.json", status: "blocked", http: 403, use: "blocked", note: "محجوب للخوادم، وإعادة توزيع سعر LBMA تحتاج ترخيص." },
  { key: "kitco", name: "Kitco News", group: "gold", region: "world", kind: "rss", tier: "media", url: "https://www.kitco.com/rss/KitcoNews.xml", status: "error", http: 404, use: "headline", note: "رابط RSS القديم انشال (404)." },
  { key: "investing", name: "Investing.com (سلع)", group: "gold", region: "world", kind: "rss", tier: "media", url: "https://www.investing.com/rss/news_11.rss", status: "ok", http: 200, items: 10, use: "headline", note: "عنوان + ملخص بكلماتنا + رابط." },
  { key: "forexlive", name: "ForexLive / investingLive", group: "gold", region: "world", kind: "rss", tier: "media", url: "https://www.forexlive.com/feed/news", status: "ok", http: 200, items: 25, use: "headline", note: "سريع جداً بالبيانات الاقتصادية. عنوان + ملخص + رابط." },
  { key: "ffcal", name: "Forex Factory (تقويم)", group: "gold", region: "world", kind: "json", tier: "media", url: "https://nfs.faireconomy.media/ff_calendar_thisweek.json", status: "ok", http: 200, use: "data", note: "مستخدم أصلاً (news_provider=forexfactory). نعيد استخدام econ_events." },
  { key: "fxstreet", name: "FXStreet", group: "gold", region: "world", kind: "rss", tier: "media", url: "https://www.fxstreet.com/rss/news", status: "blocked", http: 403, use: "headline", note: "الإنجليزي محجوب بـ Cloudflare. النسخة العربية ar.fxstreet.com شغّالة بالنظام الحالي." },
  { key: "tradingecon", name: "Trading Economics", group: "gold", region: "world", kind: "rss", tier: "media", url: "https://tradingeconomics.com/rss/news.aspx", status: "blocked", http: 403, use: "blocked", note: "محجوب، والـ API مدفوع." },
  // ===== البنوك المركزية والمؤسسات =====
  { key: "ecb", name: "ECB", group: "cb", region: "eu", kind: "rss", tier: "official", url: "https://www.ecb.europa.eu/rss/press.xml", status: "ok", http: 200, items: 15, use: "public", note: "موجود بالنظام الحالي." },
  { key: "boe", name: "Bank of England", group: "cb", region: "uk", kind: "rss", tier: "official", url: "https://www.bankofengland.co.uk/rss/news", status: "ok", http: 200, items: 50, use: "public" },
  { key: "boj", name: "Bank of Japan", group: "cb", region: "jp", kind: "rss", tier: "official", url: "https://www.boj.or.jp/en/rss/whatsnew.xml", status: "ok", http: 200, items: 43, use: "public" },
  { key: "imf", name: "IMF", group: "cb", region: "world", kind: "rss", tier: "official", url: "https://www.imf.org/en/News/rss?language=eng", status: "blocked", http: 403, use: "public", note: "Akamai يحجب الخوادم." },
  { key: "bis", name: "BIS", group: "cb", region: "world", kind: "rss", tier: "official", url: "https://www.bis.org/doclist/all_pressrels.rss", status: "ok", http: 200, items: 7, use: "public" },
  { key: "opec", name: "OPEC", group: "cb", region: "world", kind: "web", tier: "official", url: "https://www.opec.org/opec_web/en/press_room/28.htm", status: "blocked", http: 403, use: "blocked", note: "Cloudflare. أخبار أوبك توصلنا عبر الوكالات (عنوان + رابط)." },
  { key: "eia", name: "EIA", group: "cb", region: "us", kind: "rss", tier: "official", url: "https://www.eia.gov/rss/todayinenergy.xml", status: "error", http: 400, use: "public", note: "يرجع 400 للخوادم، نفس سلوك BEA (يحتاج فحص بدون ترويسة مخصصة)." },
  { key: "pboc", name: "بنك الشعب الصيني", group: "cb", region: "cn", kind: "web", tier: "official", url: "http://www.pbc.gov.cn/en/3688110/3688172/index.html", status: "partial", http: 200, use: "public", note: "صفحة HTML بدون RSS (ممكن نقرأ العناوين لاحقاً). ما مفعّل بالمرحلة الأولى." },
  { key: "cbr", name: "البنك المركزي الروسي", group: "cb", region: "ru", kind: "rss", tier: "official", url: "https://www.cbr.ru/rss/RssNews", status: "ok", http: 200, items: 100, lang: "ru", use: "public" },
  { key: "snb", name: "Swiss National Bank", group: "cb", region: "ch", kind: "rss", tier: "official", url: "https://www.snb.ch/public/en/rss/news", status: "ok", http: 200, items: 20, use: "public" },
  { key: "rba", name: "Reserve Bank of Australia", group: "cb", region: "au", kind: "rss", tier: "official", url: "https://www.rba.gov.au/rss/rss-cb-media-releases.xml", status: "blocked", http: 403, use: "public", note: "Akamai يحجب الخوادم." },
  { key: "boc", name: "Bank of Canada", group: "cb", region: "ca", kind: "rss", tier: "official", url: "https://www.bankofcanada.ca/content_type/press-releases/feed/", status: "ok", http: 200, items: 11, use: "public" },
  // ===== عالمية =====
  { key: "bbc", name: "BBC Business", group: "world", region: "world", kind: "rss", tier: "media", url: "https://feeds.bbci.co.uk/news/business/rss.xml", status: "ok", http: 200, items: 49, use: "headline" },
  { key: "cnbc", name: "CNBC Economy", group: "world", region: "us", kind: "rss", tier: "media", url: "https://www.cnbc.com/id/20910258/device/rss/rss.html", status: "ok", http: 200, items: 30, use: "headline" },
  { key: "aljazeera", name: "الجزيرة (اقتصاد)", group: "world", region: "world", kind: "rss", tier: "media", url: "https://www.aljazeera.net/aljazeerarss/a7c186be-1baa-4bd4-9d80-a84db769f779/73d0e1b4-532f-45ef-b135-bfdff8b8cab9", status: "ok", http: 200, items: 25, lang: "ar", use: "headline" },
  // ===== المحللون الروس (قنوات تيليجرام عامة، قراءة عبر t.me/s) =====
  { key: "tg_atlant", name: "Atlant Trade", group: "ru", region: "ru", kind: "tg", tier: "social", url: "https://t.me/s/AtlantTrade1", status: "ok", http: 200, items: 20, lang: "ru", use: "summary" },
  { key: "tg_finbors", name: "FINBORS", group: "ru", region: "ru", kind: "tg", tier: "social", url: "https://t.me/s/finbors", status: "ok", http: 200, items: 21, lang: "ru", use: "summary", note: "فيها منشورات إعلانية (وسطاء/شراكات): تنفلتر تلقائياً." },
  { key: "tg_solfer", name: "SOLFER Аналитика", group: "ru", region: "ru", kind: "tg", tier: "social", url: "https://t.me/s/solfergroup", status: "ok", http: 200, items: 19, lang: "ru", use: "summary" },
  { key: "tg_breakout", name: "Трейд Радар (breakoutsystem)", group: "ru", region: "ru", kind: "tg", tier: "social", url: "https://t.me/s/breakoutsystem", status: "ok", http: 200, items: 19, lang: "ru", use: "summary" },
  { key: "tg_ruinv", name: "Investing.com на русском", group: "ru", region: "ru", kind: "tg", tier: "media", url: "https://t.me/s/ruinvestingcom", status: "ok", http: 200, items: 18, lang: "ru", use: "summary", note: "أغلب منشوراتها صور بدون نص: الفائدة محدودة." },
  { key: "tg_selfinv", name: "Сам ты инвестор!", group: "ru", region: "ru", kind: "tg", tier: "social", url: "https://t.me/s/selfinvestor", status: "ok", http: 200, items: 20, lang: "ru", use: "summary" },
];
// القراءة الآلية مسموحة بس للي حالتها ok ونوعها مدعوم، والمحجوب ما ينفعّل حتى لو انطلب (ما نتجاوز الحماية)
export const enabledByDefault = s => s.status === "ok" && ["rss", "tg"].includes(s.kind) && s.use !== "blocked";
