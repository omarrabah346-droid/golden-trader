// VEXORA · رادار السوق · النشر التلقائي والتفاعل (بيانات حقيقية من 2026-12-17)
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import assert from "node:assert/strict";
import * as R from "../../radar/core/index.mjs";
const M = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures/market_2026-12-17.json"), "utf8"));
let n = 0; const t = async (name, f) => { await f(); n++; console.log("✓", name); };
const m5 = [...M.xau_m5_newest_first].reverse().map(([tt, c]) => [tt, c, c + 1, c - 1, c]);

await t("الجدول: افتتاح لندن ونيويورك يتبع التوقيت الصيفي، وحصيلة الأسبوع يوم الجمعة بس", () => {
  const w = R.sessionOpens("2026-12-17T08:00:00Z"), s = R.sessionOpens("2026-07-16T08:00:00Z");
  assert.deepEqual([w.london, w.ny], ["11:00", "17:00"]); assert.deepEqual([s.london, s.ny], ["10:00", "16:00"]);
  assert.ok(R.buildSchedule("2026-12-18T10:00:00Z").some(x => x.kind === "weekly_wrap")); assert.ok(!R.buildSchedule("2026-12-17T10:00:00Z").some(x => x.kind === "weekly_wrap"));
  assert.equal(R.slotNow("2026-12-17T08:01:00Z", R.buildSchedule("2026-12-17T08:01:00Z")).kind, "london_open");
});
await t("حركة الذهب 15 دقيقة من شموع حقيقية: نزول 13.8$ خلال 15 دقيقة يطلع منشور، والحركة الصغيرة لا، والبيانات القديمة لا", () => {
  const upto = m5.findIndex(b => b[0] === 1797514800), win = m5.slice(0, upto + 1);   // 16:05 بغداد: نزول 13.8$ خلال 15 دقيقة (شموع حقيقية)
  const mv = R.goldMove(win, { usd: 12, nowS: 1797514800 + 360 }); assert.ok(mv && mv.delta < -12, JSON.stringify(mv));
  const p = R.goldMovePlan(mv, { h1: [] }); assert.equal(p.template, "gold_down"); assert.match(p.html, /ماذا حدث للذهب خلال آخر 15 دقيقة/);
  assert.equal(R.goldMove(win, { usd: 100, nowS: 1797514800 + 360 }), null);
  assert.deepEqual(R.goldMove(win, { nowS: 1797514800 + 3600 }), { stale: true });
});
await t("منع الإفراط: الحد اليومي، الفاصل بين المنشورات، تهدئة حركة الذهب، والعاجل يتجاوز الفاصل", () => {
  const now = Date.parse("2026-12-17T14:00:00Z"), cfg = { daily_max: 12, min_gap_min: 25, gold_cooldown_min: 90 };
  assert.equal(R.canPost({ kind: "news" }, { sentToday: 12 }, cfg, now).ok, false);
  assert.equal(R.canPost({ kind: "news" }, { sentToday: 3, lastSentAt: "2026-12-17T13:50:00Z" }, cfg, now).ok, false);
  assert.equal(R.canPost({ kind: "news", level: "critical" }, { sentToday: 3, lastSentAt: "2026-12-17T13:50:00Z" }, cfg, now).ok, true);
  assert.equal(R.canPost({ kind: "gold_move" }, { sentToday: 3, lastSentAt: "2026-12-17T12:00:00Z", lastKindAt: { gold_move: "2026-12-17T13:00:00Z" } }, cfg, now).ok, false);
});
await t("الأجندة واستعدادات باجر من التقويم الحقيقي، وبدون أحداث = ما ننشر", () => {
  const ev = M.econ_high.map(e => ({ ...e, title: e.t, title_ar: e.ar, country: e.c, impact: "High", forecast: e.f, previous: e.p }));
  const nd = R.nextDayPlan(ev, "2026-12-17T20:00:00Z"); assert.equal(nd.kind, "next_day"); assert.match(nd.html, /قرار فائدة بنك اليابان/); assert.match(nd.html, /06:30/);
  assert.ok(R.agendaPlan([], "2026-12-17T06:00:00Z").skip);
});
await t("البيانات الأمريكية: «الفعلي مقابل المتوقع» يتقرا من عناوين البيانات الحقيقية", () => {
  assert.deepEqual(R.parseVs("US initial claims for the current week 181K vs 195K estimate"), { name: "initial claims for the current week", actual: "181K", forecast: "195K" });
  assert.deepEqual(R.parseVs("Philadelphia Fed Business Index for December 2.3 vs 12.0 estimate").actual, "2.3");
  const p = R.usDataPlan([{ region: "us", date: "2026-12-17T13:30:22Z", title: "US initial claims for the current week 181K vs 195K estimate", title_ar: "طلبات إعانة البطالة الأسبوعية" }], [], "2026-12-17T14:00:00Z");
  assert.equal(p.template, "economy"); assert.match(p.html, /<b>181K<\/b> مقابل المتوقع <code>195K<\/code>/);
});
await t("لقطة الأسواق والحصيلة: تغيّر 24 ساعة من أسعار حقيقية، وما ننشر حصيلة فارغة", () => {
  const h1 = [...M.xau_h1_close_newest_first]; const p = R.marketsPlan("markets_move", "📊 تحركات الأسواق", { "XAU/USD": { name: "الذهب", last: h1[0], ref: h1[24] } }, { effr: 4.14 }, { nowIso: "2026-12-17T14:00:00Z" });
  assert.match(p.html, /الذهب: <code>3,675.58<\/code> \(\+0.79%\)/); assert.match(p.html, /EFFR/);
  assert.ok(R.wrapPlan("daily_wrap", [], null, { nowIso: "2026-12-17T18:00:00Z" }).skip);
});
await t("سؤال اليوم: اختبار بإجابة صحيحة وشرح، ويتغيّر حسب اليوم، والإجابة الصحيحة تتحرك مع الخيارات", () => {
  const a = R.quizPlan("2026-12-17"), b = R.quizPlan("2026-12-18");
  assert.equal(a.poll.kind, "quiz"); assert.equal(a.poll.options.length, 4); assert.ok(a.poll.explanation.length <= 200);
  const q = R.QUIZ.find(x => x[0] === a.poll.question); assert.equal(a.poll.options[a.poll.correct_option], q[1][q[2]]); assert.notEqual(a.poll.question, b.poll.question);
});
await t("تحدي الذهب: خيارات حول السعر الحقيقي ويسكّر 23:00 بغداد، والنتيجة تحسب الصحيح ونسبة الأصوات من stopPoll", () => {
  const c = R.challengePlan(3675.58, "2026-12-17T16:00:00Z"); assert.deepEqual(c.poll.options, ["فوق 3725", "بين 3675 و3725", "تحت 3675"]); assert.equal(c.poll.closes_at, "2026-12-17T20:00:00.000Z");
  const r = R.challengeResultPlan({ ...c.poll, results: [{ voter_count: 5 }, { voter_count: 12 }, { voter_count: 3 }] }, 3690.1);
  assert.equal(r.correct, 1); assert.equal(r.total, 20); assert.match(r.html, /✅ بين 3675 و3725: <b>60%<\/b>/);
  assert.ok(R.challengePlan(3675, "2026-12-17T19:30:00Z").skip, "قريب من الإغلاق");
});
await t("توافق المحللين: تحت 3 محللين ما ينشر", () => { assert.ok(R.analystsPlan({ n: 2 }).skip); assert.equal(R.analystsPlan({ n: 5, up: 3, down: 1, wait: 1, agreement: 60 }).poll.kind, "opinion"); });
console.log(`${n} passed`);
