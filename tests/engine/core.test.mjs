import * as C from "../../engine-core/vx-signal-core.mjs";
import assert from "node:assert/strict";
let n = 0; const t = (name, f) => { f(); n++; console.log("✓", name); };
const bar = (time, o, h, l, c) => ({ time, open: o, high: h, low: l, close: c });
const M5 = 300;

t("(3) الشمعة غير المكتملة تنحذف", () => {
  const cs = [bar(0,1,1,1,1), bar(300,1,1,1,1), bar(600,1,1,1,1)];
  assert.equal(C.closedOnly(cs, M5, 899).length, 2);
  assert.equal(C.closedOnly(cs, M5, 900).length, 3);
});
t("(5) بيانات قديمة ترفض", () => {
  const cs = [bar(0,1,1,1,1)];
  assert.equal(C.freshness(cs, M5, 300 + 2*M5).ok, true);
  assert.equal(C.freshness(cs, M5, 300 + 3*M5).ok, false);
  assert.equal(C.freshness([], M5, 0).ok, false);
});
t("(4) التكرار ينكشف", () => {
  const act = [{ id: "a", sym: "XAU/USD", side: "buy", status: "open", entry: 100, sl: 98 }];
  assert.equal(C.findDuplicate({ sym: "XAU/USD", side: "buy", entry: 100.5, sl: 98.5 }, act)?.id, "a");
  assert.equal(C.findDuplicate({ sym: "XAU/USD", side: "sell", entry: 100.5, sl: 102 }, act), null);
  assert.equal(C.findDuplicate({ sym: "XAU/USD", side: "buy", entry: 103, sl: 101 }, act), null);
  assert.equal(C.findDuplicate({ sym: "XAU/USD", side: "buy", entry: 100, sl: 98 }, [{ ...act[0], status: "win" }]), null);
});
t("(1) تعديل المستويات بعد النشر مرفوض", () => {
  const old = { tg_sent: 1, entry: 100, sl: 98, tp1: 102, status: "open" };
  assert.deepEqual(C.lockedChanges(old, { sl: 99, status: "open" }), ["sl"]);
  assert.deepEqual(C.lockedChanges(old, { status: "win", entry: 100 }), []);
  assert.deepEqual(C.lockedChanges({ ...old, tg_sent: 0 }, { sl: 99 }), []);
});
const P = { side: "buy", order_type: "market", entry: 100, sl: 99, tp1: 101, tp2: 102, tp3: 103, sig_time: 0, tfSec: M5 };
t("(6) الهدف 1 ثم الرجوع: ثلث ربح والباقي على الدخول، مو ربح بأعلى هدف", () => {
  const cs = [bar(0,100,100,100,100), bar(300,100,101.2,99.9,101), bar(600,101,101,99.8,99.9)];
  const r = C.track(P, cs);
  assert.equal(r.state, "closed"); assert.equal(r.reason, "be"); assert.equal(r.best, 1);
  assert.ok(Math.abs(r.r - 1/3) < 1e-3, r.r);
  assert.equal(C.classify(r).status, "win");
});
t("(6) مفتوحة بعد هدف: ما تنحسب ربح ولا خسارة", () => {
  const cs = [bar(0,100,100,100,100), bar(300,100,101.2,99.9,101)];
  const r = C.track(P, cs); assert.equal(r.state, "open"); assert.equal(r.r, null); assert.equal(C.classify(r).status, "open");
});
t("الوقف قبل الهدف بنفس الشمعة", () => {
  const cs = [bar(0,100,100,100,100), bar(300,100,103.5,98.5,100)];
  const r = C.track(P, cs); assert.equal(r.reason, "sl"); assert.equal(r.r, -1);
});
t("الكل للهدف 3 = 2R", () => {
  const cs = [bar(0,100,100,100,100), bar(300,100,101.5,99.5,101), bar(600,101,103.2,100.5,103)];
  const r = C.track(P, cs); assert.equal(r.reason, "tp3"); assert.ok(Math.abs(r.r - 2) < 1e-3);
});
t("السبريد ينخصم", () => {
  const cs = [bar(0,100,100,100,100), bar(300,100,100.2,98.5,99)];
  const r = C.track(P, cs, { spread: 0.1 }); assert.ok(r.r < -1, r.r);
});
t("(2)(7) المتابعة ما توكف بنهاية اليوم", () => {
  const cs = [bar(0,100,100,100,100)]; for (let k = 1; k < 600; k++) cs.push(bar(k*300,100,100.5,99.5,100));
  cs.push(bar(600*300,100,100,98.5,99));    // بعد يومين
  const r = C.track(P, cs); assert.equal(r.state, "closed"); assert.equal(r.reason, "sl"); assert.equal(r.exitTime, 600*300);
});
t("الأمر المعلّق: ينتهي بعد 12 شمعة، وشمعة التفعيل ما تحسب هدف", () => {
  const L = { ...P, order_type: "limit", entry: 99.5, sl: 98.5, tp1: 100.5, tp2: 101.5, tp3: 102.5 };
  const far = [bar(0,100,100,100,100)]; for (let k = 1; k <= 13; k++) far.push(bar(k*300,100,100.2,99.8,100));
  assert.equal(C.track(L, far).state, "expired");
  const fillBar = [bar(0,100,100,100,100), bar(300,100,103,99.4,100)];
  const r = C.track(L, fillBar); assert.equal(r.state, "open"); assert.equal(r.best, 0);
});
t("مقاييس R", () => {
  const m = C.metrics([1, -1, -1, 2]); assert.equal(m.total, 1); assert.equal(m.pf, 1.5); assert.equal(m.maxLossRun, 2); assert.equal(m.maxDD, 2);
});
t("مرشح على آخر شمعة مكتملة: يرفض بيانات قديمة وتكرار وبدون انقلاب", () => {
  const cs = []; for (let k = 0; k < 10; k++) cs.push(bar(k*300,100,101,99,100));
  const mk = th => (c, i) => ({ d: i >= th ? 1 : 0, plan: { side: "buy", order_type: "market", entry: 100, sl: 99, tp1: 101, tp2: 102, tp3: 103, sym: "XAU/USD" } }), dec = mk(9);
  assert.equal(C.candidateAtLastClosed(cs, M5, 10*300 + 10, dec, []).cand.sig_time, 2700);          // آخر مكتملة = 2700 (الحالية 2700 سكرت عند 3000)
  assert.equal(C.candidateAtLastClosed(cs, M5, 10*300 + 5*M5, dec, []).skip, "stale_data");
  assert.equal(C.candidateAtLastClosed(cs, M5, 10*300 + 10, dec, [{ id: "x", sym: "XAU/USD", side: "buy", status: "open", entry: 100, sl: 99 }]).skip, "duplicate");
  assert.equal(C.candidateAtLastClosed(cs.slice(0, 9).concat([bar(2700,1,1,1,1)]), M5, 2700 + 300 + 1, (c,i)=>({d:1,plan:{}}), []).skip, "no_flip");
  assert.equal(C.candidateAtLastClosed(cs, M5, 9*300 + 100, mk(8), []).cand.sig_time, 2400);         // الشمعة 2700 لسه مفتوحة → تنحذف
});
console.log(n + " passed");
t("شمعة غير مكتملة: نبدأ من لحظة النشر، والحركة بباقي الشمعة تنحسب", () => {
  // بيع على شمعة H1 بدأت 0، انتشرت 960 (دقيقة 16) بسعر 100، وباقي الشمعة صعد فوق الوقف 101
  const S = { side: "sell", order_type: "market", entry: 100, sl: 101, tp1: 99, tp2: 98, tp3: 97, sig_time: 0, tfSec: 3600 };
  const cs = [bar(0, 99.5, 101.5, 99.4, 101), bar(3600, 101, 101.2, 100.5, 101)];
  assert.equal(C.track(S, cs, { publishTime: 960 }).r, -1);                        // الجديد: وقف
  const naive = C.track(S, cs);                                                      // بدون وقت النشر: يبدأ من الشمعة التالية
  assert.equal(naive.reason, "sl"); assert.equal(naive.r, -1);                       // الدخول بعد ما السعر تجاوز الوقف = وقف فوري
});
console.log(n + " passed (incl. forming)");
