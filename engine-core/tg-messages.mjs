// VEXORA · رسائل التليجرام + مخطِّط المتابعة (دوال نقية بدون أي اتصال: المحرك وصفحة المعاينة والاختبارات يستخدمون نفس الملف).
// القواعد: بدون اسم أو توقيع أو رابط أو تفاصيل تحليل. الأسعار <code> حتى تنسخ بضغطة. كل التحديثات Reply على رسالة الصفقة.
import * as C from "./vx-signal-core.mjs";
export const TG_VERSION = "2026-12-16.1";
const NAMES = { "XAU/USD": ["GOLD", "XAUUSD"], "XAG/USD": ["SILVER", "XAGUSD"], "BTC/USD": ["BITCOIN", "BTCUSD"] };
const tick = s => (NAMES[s] || [s.replace("/", ""), s.replace("/", "")]);
export const fmt = (v, dec = 2) => Number(v).toFixed(dec);
const code = (v, dec) => `<code>${fmt(v, dec)}</code>`;

/** رسالة الصفقة. sig: {sym, side:'buy'|'sell', entry, tp1, tp2, tp3, sl, tf, dec} */
export function msgSignal(sig) {
  const [name, tk] = tick(sig.sym), buy = sig.side === "buy", d = sig.dec ?? 2;
  return [`${buy ? "🟢" : "🔴"} ${name} ${buy ? "BUY" : "SELL"} | ${tk}`, "",
    `📍 Entry: ${code(sig.entry, d)}`, "",
    `🎯 TP1: ${code(sig.tp1, d)}`, `🎯 TP2: ${code(sig.tp2, d)}`, `🎯 TP3: ${code(sig.tp3, d)}`, "",
    `🛑 SL: ${code(sig.sl, d)}`, "",
    `⏱ ${sig.tf}`].join("\n");
}
// السطور العربية محاطة بعلامة RLM (غير مرئية) حتى النقطة تطلع بمكانها الصحيح داخل رسالة تبدأ بالإنجليزي
export const MSG = {
  be_alert: () => "🔒 SECURE TRADE NOW\n\n✅ Move SL to Entry\n\u200Fحرّك الوقف إلى سعر دخولك.\u200F",
  tp1: () => "🥇 TP1 HIT ✅",
  // TP1 + تأمين بنفس الرسالة: لما يبقى جزء مفتوح والتأمين لسه ممكن، وما سبق إرسال تأمين مبكر
  tp1_secure: () => "🥇 TP1 HIT ✅\n\n🔒 SECURE TRADE NOW\n\n✅ Move SL to Entry\n\u200Fحرّك الوقف إلى سعر دخولك.\u200F",
  tp2: () => "🥈 TP2 HIT ✅",
  tp3: () => "🥉 TP3 HIT ✅\n\n🏆 ALL TARGETS HIT",
  sl: () => "❌ STOP LOSS HIT",
  be_hit: () => "🔐 BREAKEVEN HIT\n\n\u200Fتم الوصول إلى نقطة التعادل قبل تكاليف التنفيذ.\u200F",
  cancel: () => "🚫 TRADE CANCELLED\n\n\u200Fتم إلغاء التوصية قبل تفعيلها.\u200F",
};
/** للصفقات المنشورة قبل النظام الجديد (ما عندها message_id محفوظ): التحديث ينرسل كرسالة عادية وفوقه سطر يعرّف الصفقة */
export function legacyHeader(sig) {
  const [name, tk] = tick(sig.sym), buy = sig.side === "buy";
  return `${buy ? "🟢" : "🔴"} ${name} ${buy ? "BUY" : "SELL"} | ${tk} · ⏱ ${sig.tf} · Entry: ${code(sig.entry, sig.dec ?? 2)}`;
}
export const KIND_ORDER = ["be_alert", "tp1", "tp2", "tp3", "be_hit", "sl", "cancel"];

/** مسافة التأمين بالسعر. dist = رقم (R) أو "atr" (0.5×ATR محصور 0.2–0.6R) أو 0/null = متوقف */
export function beDistance(dist, risk, atr) {
  if (!dist || !(risk > 0)) return 0;
  if (dist === "atr") return atr > 0 ? Math.min(0.6, Math.max(0.2, 0.5 * atr / risk)) * risk : 0;
  const k = Number(dist); return k > 0 ? k * risk : 0;
}

/**
 * يخطط الرسائل المطلوبة الآن لصفقة منشورة. نقي: ما يرسل شي.
 * sig: صف التوصية {sym, side, entry, sl, tp1..3, order_type, sig_time(sec), tf, tfSec, published_at(sec), be_alert_at(sec|null)}
 * be_alert_at = لحظة إرسال تنبيه التأمين المبكر. **ما يغيّر السجل الرسمي**: الرسائل بعده تتبع مسار «اللي أمّن» (الوقف على الدخول)،
 *   والنتيجة الرسمية (track) تبقى على الخطة المنشورة؛ secured = النتيجة لو المشترك نفّذ التأمين لحظة التنبيه (للعرض فقط).
 * m1: شموع دقيقة (أسعار وسطية mid) من لحظة النشر لحد الآن (آخر شمعة ممكن تكون قيد التكوين — لمساتها صارت فعلاً، فما ننتظر الإغلاق)
 * opt: {spread, nowS, beDist (لفريم الصفقة), atr, tpMsgs, maxLagSec, sent:Set(kind)}
 * يرجّع {actions:[{kind, text, at, reason?, secured?}], skipped:[{kind, why, at}], beAt, track, secured, events}
 */
export function planUpdates(sig, m1, opt) {
  const sent = opt.sent || new Set(), out = { actions: [], skipped: [], beAt: null, track: null };
  const plan = { side: sig.side, order_type: sig.order_type || "market", entry: sig.entry, sl: sig.sl, tp1: sig.tp1, tp2: sig.tp2, tp3: sig.tp3, sig_time: sig.sig_time, tfSec: sig.tfSec };
  const base = { spread: opt.spread || 0, publishTime: sig.published_at, barSec: 60, expiryBars: opt.expiryBars ?? 12 };
  const d = sig.side === "buy" ? 1 : -1, half = (opt.spread || 0) / 2, lagOk = at => opt.nowS - at <= (opt.maxLagSec ?? 900);
  // أسعار Twelve Data وسطية (mid). للرسائل نستخدم السعر القابل للتنفيذ: خروج الشراء على Bid = mid − ½سبريد، وخروج البيع على Ask = mid + ½سبريد.
  // نزيح الشموع لجهة الخروج، ونمرّر سبريد ×2 حتى يبقى الدخول على Ask للشراء / Bid للبيع (mid ± ½سبريد) ويبقى شرط تفعيل المعلّق صحيح.
  const exitSide = m1.map(b => ({ time: b.time, open: b.open - d * half, high: b.high - d * half, low: b.low - d * half, close: b.close - d * half }));
  const evOpts = { ...base, spread: 2 * (opt.spread || 0) };
  const record = be => C.track(plan, m1, { ...base, beAt: be });          // نتيجة السجل الرسمية (نفس نموذج المحرك وSQL)
  let t = C.track(plan, exitSide, { ...evOpts, beAt: sig.be_alert_at ?? null });
  // (1) التأمين المبكر: بعد التفعيل فقط، قبل الهدف الأول، وما يكون متأخر (السعر ما رجع للدخول من لحظة اللمس لحد الآن)
  if (sig.be_alert_at == null && !sent.has("be_alert") && t.fillTime != null && t.fillPx != null) {
    const risk = Math.abs(t.fillPx - sig.sl), dist = beDistance(opt.beDist, risk, opt.atr);
    if (dist > 0) {
      const i0 = m1.findIndex(b => b.time >= t.fillTime);
      const tp1T = (t.legs.find(l => l.k === "tp1") || {}).t ?? Infinity, endT = t.exitTime ?? Infinity;
      let jt = -1;
      for (let j = Math.max(0, i0); j < m1.length && m1[j].time < Math.min(tp1T, endT); j++) {
        const fav = d > 0 ? (m1[j].high - half) - t.fillPx : t.fillPx - (m1[j].low + half);
        if (fav >= dist) { jt = j; break; }
      }
      if (jt >= 0) {
        const after = m1.slice(jt + 1), last = m1[m1.length - 1];
        const backToEntry = after.some(b => d > 0 ? b.low - half <= t.fillPx : b.high + half >= t.fillPx) || (d > 0 ? last.close - half <= t.fillPx : last.close + half >= t.fillPx);
        const at = m1[jt].time;
        if (t.state !== "open") out.skipped.push({ kind: "be_alert", why: "الصفقة سكرت قبل ما ينرسل التنبيه", at });
        else if (backToEntry) out.skipped.push({ kind: "be_alert", why: "متأخر: السعر رجع لمستوى الدخول بعد اللمس — ما ينرسل", at });
        else if (!lagOk(at)) out.skipped.push({ kind: "be_alert", why: "متأخر زمنياً (انقطاع) — ما ينرسل", at });
        else {
          out.actions.push({ kind: "be_alert", text: MSG.be_alert(), at, reason: `تحرّك ${(dist / risk).toFixed(2)}R باتجاه الصفقة` });
          out.beAt = opt.nowS;                                   // الوقف ينتقل للدخول من لحظة الإرسال الفعلية فقط
          t = C.track(plan, exitSide, { ...evOpts, beAt: out.beAt });
        }
      }
    }
  }
  const alertAt = out.beAt ?? sig.be_alert_at ?? null;
  out.track = record(null);                                   // السجل الرسمي: الخطة المنشورة (ثلث بكل هدف، والوقف للدخول بعد TP1)، بدون افتراض تنفيذ التنبيه
  out.secured = alertAt != null ? record(alertAt) : null;     // لو نفّذ المشترك التأمين المبكر لحظة التنبيه
  out.events = t;
  // (2) الأهداف / الوقف / التعادل / الإلغاء من نفس قاعدة السجل (C.track على M1، Bid/Ask بنصف السبريد)
  const ev = [];
  for (const l of t.legs) {
    if (l.k === "tp1" || l.k === "tp2" || l.k === "tp3") ev.push({ kind: l.k, at: l.t });
    else if (l.k === "be") ev.push({ kind: "be_hit", at: l.t });
    else if (l.k === "sl") ev.push({ kind: (sig.be_alert_at != null || out.beAt != null) && Math.abs(l.px - t.fillPx) < 1e-9 ? "be_hit" : "sl", at: l.t });
  }
  if (t.state === "expired") ev.push({ kind: "cancel", at: t.exitTime });
  for (const e of ev) {
    if (sent.has(e.kind)) continue;
    if ((e.kind === "tp1" || e.kind === "tp2" || e.kind === "tp3") && opt.tpMsgs === false) { out.skipped.push({ kind: e.kind, why: "رسائل الأهداف موقوفة", at: e.at }); continue; }
    if (!lagOk(e.at)) { out.skipped.push({ kind: e.kind, why: "حدث قديم (انقطاع أطول من الحد) — ما ينرسل متأخر", at: e.at }); continue; }
    if (e.kind === "tp1") {
      // تأمين ضمن رسالة TP1: (1) ما سبق تأمين مبكر، (2) الصفقة لسه مفتوحة لحظة الإرسال (ما سكرت بـ TP3 أو بالرجوع للدخول)، (3) السعر القابل للتنفيذ الحالي لسه بجهة الربح من الدخول
      const last = m1[m1.length - 1], px = last ? last.close - d * half : null;
      const can = alertAt == null && !sent.has("be_alert") && t.state === "open" && px != null && d * (px - t.fillPx) > 0;
      out.actions.push({ kind: "tp1", text: can ? MSG.tp1_secure() : MSG.tp1(), at: e.at, secured: can, reason: can ? "TP1 + طلب تأمين (جزء مفتوح والتأمين ممكن)" : alertAt != null || sent.has("be_alert") ? "TP1 بدون تكرار التأمين (التأمين المبكر انرسل سابقاً)" : "TP1 بدون تأمين (الصفقة سكرت أو السعر رجع للدخول)" });
      continue;
    }
    out.actions.push({ kind: e.kind, text: MSG[e.kind](), at: e.at });
  }
  out.actions.sort((a, b) => a.at - b.at || KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind));
  return out;
}
