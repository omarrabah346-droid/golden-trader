// VEXORA · نواة التوصيات المشتركة (Edge Function + الواجهة + الاختبارات)
// دوال نقية بدون شبكة أو قاعدة بيانات. نفس الكود يحسب النتيجة بالخادم وبالواجهة، فما يصير اختلاف بينهم.
// الشمعة: {time (ثواني UTC لبداية الشمعة), open, high, low, close}

export const CORE_VERSION = "2026-12-16.1";
export const LOCKED_FIELDS = ["sym", "tf", "side", "sig_time", "order_type", "entry", "lo", "hi", "sl", "tp1", "tp2", "tp3"];
// قاعدة الإدارة المعلنة: ثلث عند كل هدف، ونقل الوقف للدخول بعد الهدف الأول
export const MGMT = { id: "thirds_be", parts: [1 / 3, 1 / 3, 1 / 3], beAfter: 1 };

/** (3) الشموع المكتملة فقط: تحذف أي شمعة ما سكرت بعد */
export function closedOnly(cs, tfSec, nowSec) {
  let n = cs.length;
  while (n > 0 && cs[n - 1].time + tfSec > nowSec) n--;
  return n === cs.length ? cs : cs.slice(0, n);
}

/** (5) هل البيانات حديثة؟ آخر شمعة مكتملة لازم تكون ضمن maxBars فريم من الآن */
export function freshness(cs, tfSec, nowSec, maxBars = 2) {
  if (!cs.length) return { ok: false, lagBars: Infinity, reason: "no_data" };
  const last = cs[cs.length - 1], lagBars = (nowSec - (last.time + tfSec)) / tfSec;
  return { ok: lagBars <= maxBars, lagBars: Math.round(lagBars * 10) / 10, reason: lagBars <= maxBars ? "" : "stale_data" };
}

/** (4) تكرار: نفس الرمز والاتجاه وتوجد توصية فعالة (معلّقة أو مفتوحة) دخولها قريب (ضمن k × المخاطرة) */
export function findDuplicate(cand, active, k = 0.5) {
  const risk = Math.abs(cand.entry - cand.sl) || 1e-12;
  return active.find(a => a.sym === cand.sym && a.side === cand.side &&
    (a.status === "pending" || a.status === "open") && Math.abs(a.entry - cand.entry) <= k * risk) || null;
}

/** (1) التعديل بعد النشر: يرجع الحقول المقفولة اللي يحاول التعديل يغيّرها */
export function lockedChanges(old, patch) {
  if (!old || !old.tg_sent) return [];
  return LOCKED_FIELDS.filter(f => f in patch && !same(old[f], patch[f]));
}
function same(a, b) {
  if (a == null || b == null) return a == b;
  if (typeof a === "number" || typeof b === "number") return Math.abs(Number(a) - Number(b)) <= 1e-9 * Math.max(1, Math.abs(Number(a)));
  return String(a) === String(b);
}

/**
 * (2)(6)(7) متابعة مستمرة لتوصية محفوظة، من وقت إغلاق شمعة الإشارة لحد آخر شمعة مكتملة، بدون حد يومي.
 * plan: {side:'buy'|'sell', order_type:'market'|'limit', entry, sl, tp1, tp2, tp3, sig_time (ثواني), tfSec}
 * opts: {spread=0 (بوحدة السعر), expiryBars=12, mgmt=MGMT, fallback=false, publishTime (ثواني), barSec (فريم الشموع cs)}
 * cs ممكن تكون من فريم أكبر من فريم الإشارة (احتياط إذا شموع الفريم الأصلي ما متوفرة)، والانتهاء محسوب بالوقت.
 * - أمر السوق: الدخول بافتتاح أول شمعة بعد إغلاق شمعة الإشارة + نصف السبريد ضدنا.
 * - الوقف قبل الهدف داخل نفس الشمعة (الحالة الأسوأ). وفي شمعة التفعيل للأمر المعلّق ما نحسب هدف (ما نعرف الترتيب).
 * - النتيجة بوحدة المخاطرة R بعد السبريد. الصفقة ما تعتبر مسكّرة إلا إذا انغلقت كل أجزاءها.
 */
export function track(plan, cs, opts = {}) {
  const spread = opts.spread || 0, expiryBars = opts.expiryBars ?? 12, mg = opts.mgmt || MGMT;
  const d = plan.side === "buy" ? 1 : -1, tps = [plan.tp1, plan.tp2, plan.tp3];
  // البداية: بعد إغلاق شمعة الإشارة. إذا انتشرت قبل إغلاقها (شمعة غير مكتملة) نبدأ من شمعة لحظة النشر بسعر الدخول المنشور،
  // لأن الأعضاء دخلوا وقتها، والحركة بباقي الشمعة تخصهم.
  const closeT = plan.sig_time + plan.tfSec, barSec = opts.barSec || plan.tfSec;
  const forming = opts.publishTime != null && opts.publishTime < closeT;
  const start = forming ? Math.floor(opts.publishTime / barSec) * barSec : closeT;
  let i0 = cs.findIndex(c => c.time >= start);
  const out = { state: "pending", best: 0, fillTime: null, fillPx: null, exitTime: null, r: null, rOpen: null, legs: [], reason: "", lastBar: cs.length ? cs[cs.length - 1].time : null };
  if (i0 < 0) return out;
  let entry = plan.entry, sl = plan.sl, fillIdx = null;
  const half = spread / 2;
  if (plan.order_type === "market") { fillIdx = i0; entry = (opts.fallback || forming ? plan.entry : cs[i0].open) + d * half; }   // fallback: شموع فريم أكبر، نعتمد سعر الدخول المنشور
  const risk0 = () => Math.abs(entry - plan.sl);
  let remaining = 1, realized = 0;
  const legR = px => d * (px - entry) / risk0() - (spread / 2) / risk0();   // خروج يدفع نصف السبريد الثاني
  for (let j = i0; j < cs.length; j++) {
    const b = cs[j];
    if (fillIdx == null) {
      if (b.time - closeT >= expiryBars * plan.tfSec) { out.state = "expired"; out.exitTime = b.time; out.reason = "limit_expired"; return out; }   // انتهاء بالوقت (12 شمعة من فريم الإشارة)
      const hit = d > 0 ? b.low <= plan.entry - half : b.high >= plan.entry + half;
      if (!hit) continue;
      fillIdx = j; entry = plan.entry;
      out.fillTime = b.time; out.fillPx = entry;
      // شمعة التفعيل: نفحص الوقف بس (الحالة الأسوأ)، ما نحسب أهداف
      if (d > 0 ? b.low <= sl : b.high >= sl) { realized += remaining * legR(sl); out.legs.push({ k: "sl", t: b.time, px: sl, w: remaining }); remaining = 0; out.state = "closed"; out.exitTime = b.time; out.reason = "sl"; break; }
      continue;
    }
    if (out.fillTime == null) {
      out.fillTime = b.time; out.fillPx = entry;
      if (d * (entry - sl) <= 0) {   // السعر تجاوز الوقف قبل الدخول: الدخول يضرب الوقف فوراً
        realized = -1 - spread / Math.abs(plan.entry - plan.sl); remaining = 0; out.legs.push({ k: "sl", t: b.time, px: entry, w: 1 });
        out.state = "closed"; out.exitTime = b.time; out.reason = "sl"; break;
      }
    }
    // التأمين المبكر (اختياري): من أول شمعة تبدأ بعد لحظة إرسال تنبيه التأمين، الوقف على الدخول. بدون beAt = نفس السلوك السابق حرفياً.
    if (opts.beAt != null && b.time >= opts.beAt && out.best === 0 && sl !== entry) { sl = entry; out.beEarly = true; }
    // الوقف أولاً
    if (d > 0 ? b.low <= sl : b.high >= sl) {
      const k = out.best >= mg.beAfter || out.beEarly ? "be" : "sl";
      realized += remaining * legR(sl); out.legs.push({ k, t: b.time, px: sl, w: remaining }); remaining = 0;
      out.state = "closed"; out.exitTime = b.time; out.reason = k; break;
    }
    while (out.best < 3 && (d > 0 ? b.high >= tps[out.best] : b.low <= tps[out.best])) {
      const w = Math.min(mg.parts[out.best], remaining);
      realized += w * legR(tps[out.best]); remaining -= w;
      out.legs.push({ k: "tp" + (out.best + 1), t: b.time, px: tps[out.best], w });
      out.best++;
      if (out.best >= mg.beAfter && sl !== entry) sl = entry;   // الوقف للدخول
    }
    if (remaining <= 1e-9) { out.state = "closed"; out.exitTime = b.time; out.reason = "tp3"; break; }
  }
  if (fillIdx != null && out.state !== "closed") {
    out.state = "open";
    const last = cs[cs.length - 1].close;
    out.rOpen = round(realized + remaining * legR(last));   // غير محققة، للعرض فقط
  }
  out.r = out.state === "closed" ? round(realized) : null;
  out.realizedPart = round(realized);
  return out;
}
const round = x => Math.round(x * 1000) / 1000;

/** التسمية والتصنيف الصادق: الربح/الخسارة بس للصفقة المسكّرة بالكامل */
export function classify(t) {
  if (t.state === "pending") return { status: "pending", label: "بانتظار التفعيل" };
  if (t.state === "expired") return { status: "expired", label: "انتهت بدون تفعيل" };
  if (t.state === "open") return { status: "open", label: t.best ? `مفتوحة · تحقق الهدف ${t.best}` : "مفتوحة" };
  if (t.reason === "tp3") return { status: "win", label: "الهدف 3 ✓" };
  const status = t.r > 0 ? "win" : t.r < 0 ? "loss" : "breakeven";
  if (t.reason === "be") return { status, label: t.best ? `الهدف ${t.best} ✓ ثم الخروج على الدخول` : "تأمين مبكر: الخروج على الدخول (بعد التكاليف)" };
  return { status, label: "ضربت الوقف" };
}

/** النقاط من R (لسوق واحد فقط): R × المخاطرة ÷ حجم النقطة */
export function pipsFromR(r, plan, pip) { return r == null ? null : Math.round(r * Math.abs(plan.entry - plan.sl) / pip); }

/** مقاييس سجل لسوق واحد بوحدة R */
export function metrics(rs) {
  const a = rs.filter(x => x != null && isFinite(x));
  if (!a.length) return { n: 0 };
  const w = a.filter(x => x > 0), l = a.filter(x => x < 0), gw = w.reduce((s, x) => s + x, 0), gl = -l.reduce((s, x) => s + x, 0);
  let c = 0, pk = 0, dd = 0, run = 0, maxRun = 0;
  for (const x of a) { c += x; pk = Math.max(pk, c); dd = Math.max(dd, pk - c); run = x < 0 ? run + 1 : 0; maxRun = Math.max(maxRun, run); }
  return { n: a.length, win: w.length, loss: l.length, rate: Math.round(w.length / a.length * 1000) / 10,
    total: round(c), exp: round(c / a.length), pf: gl ? round(gw / gl) : null, avgW: w.length ? round(gw / w.length) : null,
    avgL: l.length ? round(-gl / l.length) : null, maxDD: round(dd), maxLossRun: maxRun };
}

/**
 * (3)(4)(5) قرار إصدار توصية جديدة على آخر شمعة مكتملة فقط.
 * decideAt(i) => {d:1|-1|0, plan} يعطيها المحرك (analyze/decide/planFor).
 * يرجع null أو {reason} إذا انرفضت، أو المرشح.
 */
export function candidateAtLastClosed(csAll, tfSec, nowSec, decideAt, active, opts = {}) {
  const cs = closedOnly(csAll, tfSec, nowSec), fr = freshness(cs, tfSec, nowSec, opts.maxLagBars ?? 2);
  if (!fr.ok) return { skip: fr.reason, lagBars: fr.lagBars };
  const i = cs.length - 1, now = decideAt(cs, i), prev = decideAt(cs, i - 1);
  if (!now || !now.d) return { skip: "no_signal" };
  if (prev && prev.d === now.d) return { skip: "no_flip" };
  const cand = { ...now.plan, sig_time: cs[i].time, tfSec };
  const dup = findDuplicate(cand, active || [], opts.dupK ?? 0.5);
  if (dup) return { skip: "duplicate", of: dup.id };
  return { cand, cs };
}
