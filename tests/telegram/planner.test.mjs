// VEXORA · سيناريوهات رسائل التليجرام والتأمين المبكر (دوال نقية، بدون أي إرسال)
import * as T from "../../engine-core/tg-messages.mjs";
import assert from "node:assert/strict";
let n = 0; const t = (name, f) => { f(); n++; console.log("✓", name); };
const P0 = 1765000800;                                     // لحظة النشر (= إغلاق شمعة الإشارة M15)
const sig = (o = {}) => ({ sym: "XAU/USD", side: "buy", entry: 3300, sl: 3295, tp1: 3305, tp2: 3310, tp3: 3315, order_type: "market", sig_time: P0 - 900, tfSec: 900, published_at: P0, be_alert_at: null, ...o });
// path: مسار أسعار (Bid) لكل دقيقة [o,h,l,c]
const bars = path => path.map((b, i) => ({ time: P0 + i * 60, open: b[0], high: b[1], low: b[2], close: b[3] }));
const flat = (px, k) => Array.from({ length: k }, () => [px, px + 0.2, px - 0.2, px]);
const opt = (o = {}) => ({ spread: 0.3, nowS: P0 + 3600, beDist: 0.5, tpMsgs: true, maxLagSec: 900, sent: new Set(), ...o });
const kinds = r => r.actions.map(a => a.kind);

t("تصميم الشراء حرفياً (بدون اسم أو توقيع أو رابط، الأسعار قابلة للنسخ)", () => {
  const m = T.msgSignal({ sym: "XAU/USD", side: "buy", entry: 3300, tp1: 3305, tp2: 3310, tp3: 3315, sl: 3295, tf: "M15", dec: 2 });
  assert.equal(m, "🟢 GOLD BUY | XAUUSD\n\n📍 Entry: <code>3300.00</code>\n\n🎯 TP1: <code>3305.00</code>\n🎯 TP2: <code>3310.00</code>\n🎯 TP3: <code>3315.00</code>\n\n🛑 SL: <code>3295.00</code>\n\n⏱ M15");
  assert.ok(!/vexora|فيكسورا|كوتش|عمر|http|t\.me/i.test(m));
});
t("تصميم البيع حرفياً", () => {
  assert.equal(T.msgSignal({ sym: "XAU/USD", side: "sell", entry: 3300, tp1: 3295, tp2: 3290, tp3: 3285, sl: 3305, tf: "H1", dec: 2 }),
    "🔴 GOLD SELL | XAUUSD\n\n📍 Entry: <code>3300.00</code>\n\n🎯 TP1: <code>3295.00</code>\n🎯 TP2: <code>3290.00</code>\n🎯 TP3: <code>3285.00</code>\n\n🛑 SL: <code>3305.00</code>\n\n⏱ H1");
});
t("رسائل التحديث حرفياً", () => {
  assert.equal(T.MSG.be_alert(), "🔒 SECURE TRADE NOW\n\n✅ Move SL to Entry\n\u200Fحرّك الوقف إلى سعر دخولك.\u200F");
  assert.equal(T.MSG.tp1(), "🥇 TP1 HIT ✅"); assert.equal(T.MSG.tp2(), "🥈 TP2 HIT ✅"); assert.equal(T.MSG.tp3(), "🥉 TP3 HIT ✅\n\n🏆 ALL TARGETS HIT");
  assert.equal(T.MSG.sl(), "❌ STOP LOSS HIT"); assert.equal(T.MSG.be_hit(), "🔐 BREAKEVEN HIT\n\n\u200Fتم الوصول إلى نقطة التعادل قبل تكاليف التنفيذ.\u200F");
  assert.equal(T.MSG.cancel(), "🚫 TRADE CANCELLED\n\n\u200Fتم إلغاء التوصية قبل تفعيلها.\u200F");
});
// الدخول = افتتاح أول دقيقة + نصف السبريد = 3300.15 · المخاطرة ≈ 5.15 · 0.5R ≈ 2.58 → Bid ≥ 3302.88 تقريباً
t("التأمين ثم الرجوع للدخول: تنبيه تأمين ثم BREAKEVEN HIT، والنتيجة سالبة صغيرة (التكاليف)", () => {
  const m1 = bars([...flat(3300, 3), [3301, 3303.5, 3300.9, 3303.2], ...flat(3303, 2)]);
  const r1 = T.planUpdates(sig(), m1, opt({ nowS: P0 + 6 * 60 }));
  assert.deepEqual(kinds(r1), ["be_alert"]); assert.ok(r1.beAt);
  const m2 = bars([...flat(3300, 3), [3301, 3303.5, 3300.9, 3303.2], ...flat(3303, 2), [3302, 3302.2, 3299.5, 3299.8], ...flat(3299.5, 2)]);
  const r2 = T.planUpdates(sig({ be_alert_at: r1.beAt }), m2, opt({ nowS: P0 + 10 * 60, sent: new Set(["be_alert"]) }));
  assert.deepEqual(kinds(r2), ["be_hit"]);
  // التنبيه منفصل عن التنفيذ: السجل الرسمي ما يفترض إن المشترك أمّن (الصفقة لسه مفتوحة بالوقف الأصلي)، و«لو أمّن» = خسارة صغيرة بعد التكاليف
  assert.equal(r2.track.state, "open"); assert.equal(r2.secured.reason, "be"); assert.ok(r2.secured.r < 0 && r2.secured.r > -0.1, String(r2.secured.r));
});
t("التأمين ثم تحقيق جميع الأهداف", () => {
  const m1 = bars([...flat(3300, 2), [3301, 3303.5, 3300.9, 3303.2], [3303, 3306, 3302.5, 3305.8], [3306, 3311, 3305.5, 3310.5], [3310, 3316, 3309.8, 3315.5]]);
  const r1 = T.planUpdates(sig(), m1.slice(0, 3), opt({ nowS: P0 + 3 * 60 }));
  assert.deepEqual(kinds(r1), ["be_alert"]);
  const r = T.planUpdates(sig({ be_alert_at: r1.beAt }), m1, opt({ nowS: P0 + 7 * 60, sent: new Set(["be_alert"]) }));
  assert.deepEqual(kinds(r), ["tp1", "tp2", "tp3"]); assert.equal(r.track.reason, "tp3"); assert.ok(r.track.r > 1.8);
  assert.equal(r.actions[0].text, T.MSG.tp1(), "التأمين المبكر انرسل سابقاً: TP1 بدون تكرار طلب التأمين");
});
t("ضرب الوقف قبل التأمين: رسالة الوقف بس، بدون تنبيه تأمين", () => {
  const r = T.planUpdates(sig(), bars([...flat(3300, 2), [3300, 3301, 3294, 3294.5]]), opt({ nowS: P0 + 4 * 60 }));
  assert.deepEqual(kinds(r), ["sl"]); assert.ok(r.track.r <= -1);
});
t("تحقيق أكثر من هدف بحركة واحدة: TP1 ثم TP2 بنفس الدقيقة بالترتيب، وما في تنبيه تأمين بعد الهدف", () => {
  const r = T.planUpdates(sig(), bars([...flat(3300, 2), [3300, 3311, 3299.8, 3310.5]]), opt({ nowS: P0 + 4 * 60 }));
  assert.deepEqual(kinds(r), ["tp1", "tp2"]); assert.equal(r.actions[0].at, r.actions[1].at);
});
t("لا تنبيه تأمين متأخر: لمس 0.5R ثم رجع السعر للدخول قبل ما نكتشفه (انقطاع)", () => {
  const r = T.planUpdates(sig(), bars([...flat(3300, 2), [3301, 3303.5, 3300.9, 3303.2], [3303, 3303.1, 3299.9, 3300.0], ...flat(3300.5, 2)]), opt({ nowS: P0 + 6 * 60 }));
  assert.deepEqual(kinds(r), []); assert.equal(r.skipped[0].kind, "be_alert"); assert.match(r.skipped[0].why, /متأخر/);
});
t("عدم إرسال التأمين قبل تفعيل الصفقة (أمر معلّق ما تفعّل)، والإلغاء عند الانتهاء", () => {
  const s = sig({ order_type: "limit", entry: 3297 });
  const up = bars(Array.from({ length: 12 * 15 + 5 }, (_, i) => [3300 + i * 0.02, 3300.3 + i * 0.02, 3299.8 + i * 0.02, 3300.1 + i * 0.02]));
  const r = T.planUpdates(s, up, opt({ nowS: P0 + 12 * 900 + 5 * 60 }));
  assert.ok(!kinds(r).includes("be_alert")); assert.deepEqual(kinds(r), ["cancel"]);
});
t("انقطاع الأسعار/الإنترنت: الأحداث الأقدم من الحد ما تنرسل متأخرة (وتنسجّل كتخطّي)", () => {
  const r = T.planUpdates(sig(), bars([...flat(3300, 2), [3300, 3306, 3299.8, 3305.5], ...flat(3305, 40)]), opt({ nowS: P0 + 60 * 60, maxLagSec: 900, beDist: 0 }));
  assert.deepEqual(kinds(r), []); assert.equal(r.skipped[0].kind, "tp1"); assert.match(r.skipped[0].why, /قديم/);
});
t("إعادة التشغيل: الأنواع المرسلة سابقاً ما تنعاد", () => {
  const m1 = bars([...flat(3300, 2), [3300, 3311, 3299.8, 3310.5]]);
  const r = T.planUpdates(sig(), m1, opt({ nowS: P0 + 4 * 60, sent: new Set(["tp1"]) }));
  assert.deepEqual(kinds(r), ["tp2"]);
});
t("رسائل الأهداف موقوفة: الأهداف تنسجّل بس، والوقف/التعادل ينرسلون", () => {
  const r = T.planUpdates(sig(), bars([...flat(3300, 2), [3300, 3306, 3299.8, 3305.5], [3305, 3305.2, 3299.0, 3299.5]]), opt({ nowS: P0 + 5 * 60, tpMsgs: false, beDist: 0 }));
  assert.deepEqual(kinds(r), ["be_hit"]); assert.equal(r.skipped[0].kind, "tp1");
});
t("Bid/Ask: صفقة بيع توقف على Ask (Bid + السبريد)، مو على Bid", () => {
  const s = sig({ side: "sell", entry: 3300, sl: 3305, tp1: 3295, tp2: 3290, tp3: 3285 });
  // Bid أعلى سعر 3304.9 < الوقف، لكن Ask = 3304.9 + 0.3 = 3305.2 ≥ الوقف → وقف
  const r = T.planUpdates(s, bars([...flat(3300, 2), [3300, 3304.9, 3299.9, 3304.0]]), opt({ nowS: P0 + 4 * 60, beDist: 0 }));
  assert.deepEqual(kinds(r), ["sl"]);
});
t("التأمين الديناميكي ATR محصور بين 0.2R و0.6R", () => {
  assert.equal(T.beDistance("atr", 10, 2), 0.2 * 10); assert.equal(T.beDistance("atr", 10, 100), 0.6 * 10); assert.equal(T.beDistance("atr", 10, 8), 4);
  assert.equal(T.beDistance(0, 10, 8), 0); assert.equal(T.beDistance(0.3, 10, 8), 3);
});
t("TP1 + تأمين بنفس الرسالة: جزء مفتوح والتأمين ممكن وما في تأمين مبكر سابق", () => {
  const r = T.planUpdates(sig(), bars([...flat(3300, 2), [3300, 3306, 3299.8, 3305.5], ...flat(3305, 2)]), opt({ nowS: P0 + 5 * 60, beDist: 0 }));
  assert.deepEqual(kinds(r), ["tp1"]); assert.equal(r.actions[0].text, "🥇 TP1 HIT ✅\n\n🔒 SECURE TRADE NOW\n\n✅ Move SL to Entry\n\u200Fحرّك الوقف إلى سعر دخولك.\u200F"); assert.equal(r.actions[0].secured, true);
});
t("TP1 + TP2 بحركة وحدة والصفقة مفتوحة: التأمين داخل رسالة TP1 مرة وحدة بس", () => {
  const r = T.planUpdates(sig(), bars([...flat(3300, 2), [3300, 3311, 3299.8, 3310.5], ...flat(3310, 2)]), opt({ nowS: P0 + 5 * 60, beDist: 0 }));
  assert.deepEqual(kinds(r), ["tp1", "tp2"]); assert.equal(r.actions[0].secured, true); assert.equal(r.actions[1].text, T.MSG.tp2());
});
t("TP1 بدون تأمين إذا كل الأهداف تحققت بنفس الحركة (ما بقى جزء مفتوح)", () => {
  const r = T.planUpdates(sig(), bars([...flat(3300, 2), [3300, 3316, 3299.8, 3315.5]]), opt({ nowS: P0 + 3 * 60, beDist: 0 }));
  assert.deepEqual(kinds(r), ["tp1", "tp2", "tp3"]); assert.equal(r.actions[0].text, T.MSG.tp1());
});
t("TP1 بدون تأمين إذا السعر رجع للدخول قبل ما نرسل (التأمين ما عاد ممكن) — وتنرسل BREAKEVEN HIT", () => {
  const r = T.planUpdates(sig(), bars([...flat(3300, 2), [3300, 3306, 3299.8, 3305.5], [3305, 3305.2, 3299.0, 3299.5]]), opt({ nowS: P0 + 4 * 60, beDist: 0 }));
  assert.deepEqual(kinds(r), ["tp1", "be_hit"]); assert.equal(r.actions[0].text, T.MSG.tp1());
});
t("التأمين المبكر مطفي افتراضياً: بدون مسافة ما ينرسل أي تنبيه مبكر", () => {
  const r = T.planUpdates(sig(), bars([...flat(3300, 2), [3301, 3304.5, 3300.9, 3304.2], ...flat(3304, 3)]), opt({ nowS: P0 + 6 * 60, beDist: 0 }));
  assert.deepEqual(kinds(r), []); assert.equal(r.skipped.length, 0);
});
console.log(`${n} passed`);
