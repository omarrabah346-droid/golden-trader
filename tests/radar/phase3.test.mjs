// المرحلة 3: الحارس (فصل الأخبار عن الصفقات)، التصنيف الخماسي، القوالب الجديدة، التفاعل، الحد اليومي، الدعوات، الجلسات
import assert from "node:assert/strict"; import { execSync } from "node:child_process"; import path from "node:path"; import { fileURLToPath } from "node:url";
import * as R from "../../radar/core/index.mjs";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
let n = 0; const t = (name, f) => { f(); n++; console.log("✓", name); };
const CH = "https://t.me/vexoranews123";

/* ---------- الحارس ---------- */
// رسائل صفقات بنفس أسلوب رسائل القنوات (مكتوبة هنا للاختبار، ما تنقرا من الإنتاج)
const TRADES = [
  "🟢 شراء الذهب XAU/USD\nنقطة الدخول: 3650.20\nالهدف 1: 3656.20\nالهدف 2: 3662.20\nوقف الخسارة: 3644.20",
  "🔴 SELL GOLD\nEntry: 3650.2\nTP1: 3644\nSL: 3656",
  "✅ تحقق الهدف الأول +1.20R", "❌ ضرب الستوب −1R", "🔒 تأمين الصفقة: نقل الوقف إلى الدخول",
  "📊 نتائج صفقات الأسبوع: 12 رابحة و3 خاسرة", "نسبة نجاح الاستراتيجية 72%", "ملخص الصفقات اليومي", "قناة VIP: صفقة جديدة",
  "الناسخ فتح الصفقة على حسابك", "أرباح المشتركين هذا الشهر", "توصية شراء على الذهب من 3650", "+35 نقطة على الذهب", "ترتيب المحللين حسب الأرباح",
];
t("كل رسائل الصفقات/التوصيات/النتائج تنمسك", () => { for (const m of TRADES) assert.equal(R.contentGuard(m).ok, false, m); });
t("المسموح ما ينمسك: كل أسئلة الاختبارات التعليمية، والأخبار، وحركة الذهب، والتحدي، ونتائج التصويت", () => {
  for (const [q, opts, , ex] of R.QUIZ) assert.equal(R.contentGuard([q, ...opts, ex].join("\n")).ok, true, q);
  const ok = ["البنك المركزي الأوروبي يرفع الفائدة", "الذهب ينزل 13.76$ (−0.37%) خلال 15 دقيقة", "طلبات إعانة البطالة 181K مقابل 195K", "النفط يرتفع 2.91%",
    "برأيك وين راح يكون الذهب الساعة 23:00؟ 🟢 أعلى من 3,685.58", "👥 عدد المشاركين: 150", "ترامب يطالب الفيدرالي بخفض الفائدة", "صافي مراكز المضاربين الكبار 167,713 عقد"];
  for (const m of ok) assert.equal(R.contentGuard(m).ok, true, m);
});
t("النوع: الممنوع بالاسم ينرفض، وغير المعروف ينرفض، وقالب «نتائج الصفقات» ممنوع", () => {
  for (const k of ["results", "signal", "trade_result", "vip", "copier", "daily_summary", "ranking", "slot:results"]) assert.equal(R.radarGuard({ kind: k, body_html: "x" }).ok, false, k);
  assert.equal(R.radarGuard({ kind: "something_new", body_html: "x" }).ok, false);
  assert.equal(R.radarGuard({ kind: "news", template: "results", body_html: "x" }).ok, false);
  assert.equal(R.radarGuard({ kind: "news", body_html: "خبر", kb: { inline_keyboard: [[{ text: "انضم لقناة VIP", url: "x" }]] } }).ok, false, "حتى نص الأزرار");
});
t("الوجهة: نفس القناة بأي صيغة (@، رابط، أحرف كبيرة، رقم) تنكشف", () => {
  const sig = ["@Vexora_VIP", "-1001111"];
  for (const c of ["@vexora_vip", "https://t.me/vexora_vip", "vexora_VIP", "-1001111"]) assert.equal(R.destinationGuard(c, sig).ok, false, c);
  assert.equal(R.destinationGuard("@vexoranews123", sig).ok, true); assert.equal(R.destinationGuard("", sig).ok, false);
});
t("ما تغيّر أي ملف بمحرك الصفقات أو الناسخ أو خادم البث بهذا الفرع (مقارنة بـ main)", () => {
  const diff = execSync("git diff --name-only origin/main...HEAD; git diff --name-only; git diff --name-only --cached", { cwd: ROOT }).toString().split("\n").filter(Boolean);
  const bad = diff.filter(f => /albasha-engine|copier|EA\/|\.mq[45]$|stream|tg-watch|tg-messages/i.test(f));
  assert.deepEqual(bad, []);
});

/* ---------- التصنيف الخماسي ---------- */
t("🔴 عاجل مؤكد بس للرسمي/المؤكد، والشائعة ⚪ ما تنشر تلقائياً", () => {
  assert.equal(R.pubClass({ level: "critical", verify: "official" }), "breaking"); assert.equal(R.pubClass({ level: "critical", verify: "reported" }), "high");
  assert.equal(R.pubClass({ level: "high", verify: "rumor" }), "internal"); assert.equal(R.pubClass({ level: "analysis", verify: "reported" }), "analysis");
  const now = Date.parse("2026-12-17T14:00:00Z");
  assert.equal(R.autoPublishable({ level: "high", verify: "unverified", link: "x", date: "2026-12-17T13:50:00Z" }, now).ok, false);
  assert.match(R.autoPublishable({ level: "high", verify: "official", link: "x", date: "2026-12-17T15:00:00Z" }, now).why, /بالمستقبل/);
  assert.match(R.autoPublishable({ level: "high", verify: "official", date: "2026-12-17T13:50:00Z" }, now).why, /رابط/);
});

/* ---------- القوالب الجديدة ---------- */
const mv = { prev: 3692.85, now: 3679.09, delta: -13.76, pct: -0.3726, from: "2026-12-17T13:30:00Z", to: "2026-12-17T13:45:00Z", series: [3692.85, 3688, 3679.09], hi: 3693, lo: 3678 };
t("لماذا هبط الذهب؟ بدون خبر مؤكد: يقول صراحة ما أكو سبب مؤكد، وما يستخدم «بسبب»", () => {
  const p = R.whyPlan(mv, [{ title_ar: "شائعة", verify: "rumor", level: "high", markets: ["gold"], date: "2026-12-17T13:40:00Z" }], { ch: CH });
  assert.equal(p.template, "why_down"); assert.match(p.html, /ما رصدنا خبر مؤكد/); assert.ok(!/بسبب/.test(p.html)); assert.equal(p.data.reasons.length, 0);
  const q = R.whyPlan(mv, [{ title_ar: "المركزي الأوروبي يرفع الفائدة", verify: "official", level: "critical", markets: ["gold", "eur"], date: "2026-12-17T13:15:00Z", source_name: "ECB" }], { ch: CH });
  assert.match(q.html, /تزامنت مع الحركة/); assert.match(q.html, /التزامن ما يثبت السبب/);
});
t("قبل الخبر بـ30 دقيقة: يطلع بس بنافذة 25–35 دقيقة ويحمل استطلاع تأثير", () => {
  const ev = [{ title: "BOJ Policy Rate", title_ar: "قرار فائدة بنك اليابان", at: "2026-12-18T03:30:00Z", impact: "High", forecast: "1.50%", previous: "1.25%" }];
  assert.ok(R.preEventPlan(ev, "2026-12-18T02:00:00Z").skip); const p = R.preEventPlan(ev, "2026-12-18T03:00:00Z", { ch: CH });
  assert.equal(p.poll.kind, "impact"); assert.equal(p.data.mins, 30); assert.equal(p.poll.closes_at, "2026-12-18T04:00:00.000Z");
});
t("رد الفعل بعد الخبر: سعر قبل الخبر مباشرة والحين من الشموع، وبدون شموع بعد الخبر يتخطى", () => {
  const ev = { title_ar: "قرار الفائدة الأوروبية", at: "2026-12-17T13:15:00Z", forecast: "2.90%", previous: "2.65%" }, t0 = Date.parse(ev.at) / 1000;
  const bars = [[t0 - 600, 0, 0, 0, 3690], [t0 - 300, 0, 0, 0, 3692], [t0, 0, 0, 0, 3685], [t0 + 300, 0, 0, 0, 3680]];
  const p = R.reactionPlan(ev, bars, "2026-12-17T13:35:00Z", { ch: CH, actual: "2.90%" }); assert.equal(p.data.before, 3692); assert.equal(p.data.now, 3680); assert.equal(p.data.delta, -12);
  assert.ok(R.reactionPlan(ev, bars.slice(0, 2), "2026-12-17T13:20:00Z").skip);
});
t("حقيقة أم شائعة؟ الحكم بس من مصدر رسمي: رفع مزعوم مقابل تثبيت رسمي = غير صحيح", () => {
  const claim = { title: "Rumor: Bank of England hikes rates", title_ar: "إشاعة: بنك إنجلترا يرفع الفائدة", date: "2026-12-17T11:00:00Z", verify: "rumor" };
  const off = [{ title: "Bank of England holds Bank Rate", title_ar: "بنك إنجلترا يثبت الفائدة عند 4%", verify: "official", date: "2026-12-17T12:00:00Z", link: "https://www.bankofengland.co.uk/", source_name: "Bank of England" }];
  assert.equal(R.factCheckVerdict(claim, off).verdict, "false"); assert.equal(R.factCheckPlan(claim, off, "2026-12-17T12:10:00Z", { ch: CH }).data.verdict, "false");
  assert.ok(R.factCheckPlan(claim, [], "2026-12-17T12:10:00Z").skip, "بدون رسمي ما ننشر");
});
t("خريطة أداء الأسواق تحتاج 3 أسواق حقيقية على الأقل، ومرتبة من الأقوى للأضعف", () => {
  assert.ok(R.marketsPerfPlan({ a: { last: 1, ref: 1 } }, "2026-12-17T20:00:00Z").skip);
  const p = R.marketsPerfPlan({ g: { name: "الذهب", pct: 1.1 }, o: { name: "النفط", pct: 2.91 }, d: { name: "الدولار", pct: -0.51 } }, "2026-12-17T21:00:00Z", { ch: CH });
  assert.deepEqual(p.data.markets.map(m => m.name), ["النفط", "الذهب", "الدولار"]);
});
t("الجلسات تتبع التوقيت الصيفي: لندن شتاءً 11:00–20:00 بغداد، ونيويورك 16:00–01:00، والسبت مسكّر", () => {
  const w = R.sessionsStatus("2026-12-17T12:00:00Z"), L = w.find(x => x.k === "london"), NY = w.find(x => x.k === "newyork");
  assert.equal(L.opens, "11:00"); assert.equal(L.open, true); assert.equal(NY.opens, "16:00"); assert.equal(NY.open, false);
  assert.equal(R.sessionsStatus("2026-07-15T12:00:00Z").find(x => x.k === "london").opens, "10:00");
  assert.ok(R.sessionsStatus("2026-12-19T12:00:00Z").every(x => !x.open));
});

/* ---------- التفاعل ---------- */
t("تحدي الذهب: السعر المرجعي والحدود ووقت الإغلاق واضحين، والحسم من السعر الفعلي", () => {
  const p = R.challenge2Plan(3675.58, "2026-12-17T16:00:00Z", { ch: CH, band: 10 });
  assert.deepEqual(p.poll.bounds, [3665.58, 3685.58]); assert.match(p.html, /السعر المرجعي: <code>3,675.58/); assert.equal(p.poll.closes_at, "2026-12-17T20:00:00.000Z");
  assert.equal(R.challenge2Correct(p.poll.bounds, 3690), 0); assert.equal(R.challenge2Correct(p.poll.bounds, 3660), 1); assert.equal(R.challenge2Correct(p.poll.bounds, 3670), 2);
  assert.ok(R.challenge2Plan(3675, "2026-12-17T19:30:00Z").skip, "قريب من الإغلاق");
});
t("النتيجة ترد على المنشور الأصلي بالأصوات الحقيقية فقط (صفر يعني صفر)", () => {
  const poll = { kind: "gold_challenge", options: ["أ", "ب", "ج"], tg_message_id: 777 };
  const r = R.pollResultPlan(poll, [{ voter_count: 0 }, { voter_count: 0 }, { voter_count: 0 }], { ch: CH, correct: 2, close: 3670 });
  assert.equal(r.reply_to, 777); assert.equal(r.total, 0); assert.match(r.html, /ما صوّت أحد/); assert.match(r.html, /0%/);
  const q = R.pollResultPlan({ kind: "quiz", options: ["x", "y"], tg_message_id: 9 }, [{ voter_count: 3 }, { voter_count: 1 }], { correct: 0, explanation: "شرح مبسط" });
  assert.equal(q.kind, "quiz_answer"); assert.match(q.html, /الإجابة الصحيحة/); assert.match(q.html, /💡 شرح مبسط/); assert.match(q.html, /75%/);
  assert.equal(R.resolveCorrect({ kind: "pre_ny", ref_price: 3670 }, { close: 3677 }), 0); assert.equal(R.resolveCorrect({ kind: "impact" }, { close: 3670, before: 3672 }), 2);
  assert.equal(R.resolveCorrect({ kind: "opinion" }, { close: 1 }), null, "استطلاع الرأي ما بيه صح/غلط");
});
t("الحد اليومي 5–7: العاجل المؤكد مستثنى، وآخر منشور محجوز للأهم", () => {
  assert.equal(R.budgetOk("quiz", "medium", 6, 6).ok, false); assert.equal(R.budgetOk("breaking", "breaking", 20, 6).ok, true);
  assert.equal(R.budgetOk("world_map", "medium", 5, 6).ok, false); assert.equal(R.budgetOk("reaction", "high", 5, 6).ok, true);
  assert.equal(R.budgetOk("quiz", "medium", 7, 50).ok, false, "السقف 7 حتى لو الإعداد أعلى");
});
t("الدعوات متنوعة وما تتكرر ورا بعض، والأزرار حسب النوع", () => {
  const a = R.ctaFor("breaking", "d1", []), b = R.ctaFor("breaking", "d1", [a]); assert.ok(a && b && a !== b);
  assert.equal(R.ctaFor("save_kind_x", "d", R.CTA.share), null, "كلها مستخدمة = بدون دعوة");
  const kb = R.buttonsFor("challenge", { campaign: "radar-challenge" }); assert.match(kb.inline_keyboard[0][0].text, /تحدّى/);
  const kn = R.buttonsFor("breaking", { campaign: "radar-news" }); assert.match(kn.inline_keyboard[1][0].url, /^https:\/\/albashafx\.com\/app\.html\?c=radar-news.*utm_campaign=radar-news/);
  const kg = R.buttonsFor("gold_15m", {}); assert.match(kg.inline_keyboard[1][0].text, /افتح رادار السوق/);
});
t("المحتوى الفارغ ما ينشر", () => { assert.equal(R.notEmpty({ kind: "now", html: "x".repeat(50), data: { items: [1] } }), false); assert.equal(R.notEmpty({ skip: "x" }), false); });
t("الخلفيات المتقاربة: صورة استُخدمت → أخواتها من نفس المصوّر تتجنب إذا أكو بديل", () => {
  const a = R.pickBackground({ template: "fed", key: "k1" }), sibs = R.bgSiblings(a.id);
  const b = R.pickBackground({ template: "breaking", text: "Bank of England", key: "k2", avoid: ["cb_2"] }); assert.ok(!R.bgSiblings("cb_2").includes(b.id) || R.bgByCat("cb").every(x => R.bgSiblings("cb_2").includes(x.id)));
  assert.ok(sibs.includes(a.id));
});
t("نهاية كل منشور بالنص المعتمد (تابع رادار السوق + اكتشف منصة VEXORA) ومع زر مشاركة", () => {
  const plans = [R.challenge2Plan(3675.58, "2026-12-17T16:00:00Z", { ch: CH }), R.quizPlan("2026-12-17", { ch: CH }), R.gold15Plan(mv, { ch: CH }), R.whyPlan(mv, [], { ch: CH }),
    { html: R.newsPost({ level: "high", region: "us", title_ar: "خبر", summary_ar: "ملخص", date: "2026-12-17T10:00:00Z", link: "https://x.gov/", source_name: "X" }, { channelLink: CH }) }];
  const END = "\u200F📡 تابع رادار السوق\nhttps://t.me/vexoranews123\n\n\u200F🌐 اكتشف منصة VEXORA\nhttps://albashafx.com";
  for (const p of plans) assert.ok(p.html.endsWith(END), p.html.slice(-120));
  for (const k of ["breaking", "news", "challenge", "quiz", "gold_15m", "challenge_result", "quiz_answer", "markets_perf", "daily_wrap"]) assert.match(JSON.stringify(R.buttonsFor(k, {})), /t\.me\/share\/url/, "زر مشاركة: " + k);
});
t("المنشور المعدّل يدوياً ياخذ النهاية، والتعليق الطويل ينقص من المتن مو من التذييل", () => {
  const END = R.footLinks(); assert.ok(R.withFooter("نص بدون تذييل").endsWith(END)); assert.equal(R.withFooter(R.withFooter("x")), R.withFooter("x"));
  const long = Array.from({ length: 80 }, (_, i) => `\u200Fسطر رقم ${i} <b>مهم</b>`).join("\n"), c = R.fitCaption(long);
  assert.ok(c.length <= 1024 && c.endsWith(END)); assert.equal((c.match(/<b>/g) || []).length, (c.match(/<\/b>/g) || []).length);
});
console.log(`${n} passed`);
