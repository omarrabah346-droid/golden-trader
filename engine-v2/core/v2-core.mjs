// VEXORA Engine v2 · النواة المشتركة (الخادم + الاختبارات + صفحة العرض). نسخة مطابقة لـ engine-v2/research/features.py و exec_model.py
// (التطابق مثبت باختبار parity.test.mjs). كل الحسابات سببية: من شموع مكتملة فقط.
export const V2_VERSION = "v2-2026-12-16.1";
export const ENGINES = {
  intraday: { name: "VEXORA Intraday", tf: "M15", tfSec: 900 },
  trend: { name: "VEXORA Trend", tf: "H1", tfSec: 3600 },
  precision: { name: "VEXORA Precision", tf: "H1→M15", tfSec: 900 },
};
export const COST = { slip: 0.10, comm: 0.07, spreadFloor: 0.10 };

// ---------- مؤشرات (مطابقة lab.py) ----------
export function ema(x, n) { const k = 2 / (n + 1); let e = x[0]; return x.map(v => (e = v * k + e * (1 - k))); }
export function atr(b, n = 14) {
  const out = []; let a = null;
  b.forEach((c, i) => { const pc = i ? b[i - 1].close : c.close, tr = Math.max(c.high - c.low, Math.abs(c.high - pc), Math.abs(c.low - pc)); a = a == null ? tr : (a * (n - 1) + tr) / n; out.push(a); });
  return out;
}
export function adx(b, n = 14) {
  const L = b.length, out = new Array(L); let trs = 0, p = 0, m = 0, a = null;
  for (let i = 0; i < L; i++) {
    const c = b[i], ph = i ? b[i - 1].high : c.high, pl = i ? b[i - 1].low : c.low, pc = i ? b[i - 1].close : c.close;
    const up = c.high - ph, dn = pl - c.low, pdm = up > dn && up > 0 ? up : 0, mdm = dn > up && dn > 0 ? dn : 0;
    const tr = Math.max(c.high - c.low, Math.abs(c.high - pc), Math.abs(c.low - pc));
    if (i === 0) { trs = tr; p = pdm; m = mdm; } else { trs = trs - trs / n + tr; p = p - p / n + pdm; m = m - m / n + mdm; }
    const pdi = 100 * p / Math.max(trs, 1e-12), mdi = 100 * m / Math.max(trs, 1e-12), dx = 100 * Math.abs(pdi - mdi) / Math.max(pdi + mdi, 1e-12);
    a = a == null ? dx : (a * (n - 1) + dx) / n; out[i] = a;
  }
  return out;
}
export function rsi(c, n = 14) {
  const out = []; let a = 1e-9, b = 1e-9;
  c.forEach((v, i) => { const d = i ? v - c[i - 1] : 0; a = (a * (n - 1) + (d > 0 ? d : 0)) / n; b = (b * (n - 1) + (d < 0 ? -d : 0)) / n; out.push(100 - 100 / (1 + a / b)); });
  return out;
}
/** شموع فريم أكبر + لكل شمعة أساسية مؤشر آخر شمعة كبيرة **مسكّرة** */
export function htf(b, sec, baseSec) {
  const H = [], idx = new Array(b.length); let cur = null;
  b.forEach(c => { const k = c.time - (c.time % sec); if (!cur || cur.time !== k) { if (cur) H.push(cur); cur = { time: k, open: c.open, high: c.high, low: c.low, close: c.close }; } else { cur.high = Math.max(cur.high, c.high); cur.low = Math.min(cur.low, c.low); cur.close = c.close; } });
  if (cur) H.push(cur);
  let j = -1; b.forEach((c, i) => { const close = c.time + baseSec; while (j + 1 < H.length && H[j + 1].time + sec <= close) j++; idx[i] = j; });
  return { H, idx };
}
function fractals(b, k = 3) {
  const n = b.length, hi = new Array(n).fill(NaN), lo = new Array(n).fill(NaN); let lh = NaN, ll = NaN;
  for (let i = 2 * k; i < n; i++) {
    const j = i - k; let mx = -Infinity, mn = Infinity;
    for (let q = j - k; q <= j + k; q++) { mx = Math.max(mx, b[q].high); mn = Math.min(mn, b[q].low); }
    if (b[j].high === mx) lh = b[j].high; if (b[j].low === mn) ll = b[j].low; hi[i] = lh; lo[i] = ll;
  }
  return { hi, lo };
}
const pctRank = (a, i, w = 500) => { let c = 0, n = 0; for (let q = Math.max(0, i - w); q <= i; q++) { n++; if (a[q] <= a[i]) c++; } return c / n; };

// ---------- الأخبار القوية (جزئي): NFP أول جمعة 08:30 نيويورك + قرارات الفيدرالي 14:00 نيويورك ----------
export const FOMC = ["2024-01-31","2024-03-20","2024-05-01","2024-06-12","2024-07-31","2024-09-18","2024-11-07","2024-12-18","2025-01-29","2025-03-19","2025-05-07","2025-06-18","2025-07-30","2025-09-17","2025-10-29","2025-12-10","2026-01-28","2026-03-18","2026-04-29","2026-06-17","2026-07-29","2026-09-16","2026-10-28","2026-12-09"];
function nyToUtc(y, m, d, hh, mm) {
  const nth = (mo, n) => { const x = new Date(Date.UTC(y, mo - 1, 1)); while (x.getUTCDay() !== 0) x.setUTCDate(x.getUTCDate() + 1); x.setUTCDate(x.getUTCDate() + 7 * (n - 1)); return x; };
  const d0 = new Date(Date.UTC(y, m - 1, d)), off = (d0 >= nth(3, 2) && d0 < nth(11, 1)) ? 4 : 5;
  return Date.UTC(y, m - 1, d, hh, mm) / 1000 + off * 3600;
}
let NEWS = null;
export function newsTimes(extra = []) {
  if (NEWS && !extra.length) return NEWS;
  const ev = FOMC.map(s => { const [y, m, d] = s.split("-").map(Number); return nyToUtc(y, m, d, 14, 0); });
  for (const y of [2024, 2025, 2026, 2027]) for (let m = 1; m <= 12; m++) { const x = new Date(Date.UTC(y, m - 1, 1)); while (x.getUTCDay() !== 5) x.setUTCDate(x.getUTCDate() + 1); ev.push(nyToUtc(y, m, x.getUTCDate(), 8, 30)); }
  NEWS = ev.concat(extra).sort((a, b) => a - b); return NEWS;
}
export const nearNews = tc => newsTimes().some(e => tc - e >= -1800 && tc - e <= 3600);

// ---------- الميزات لكل شمعة ----------
/** opts.h4 / opts.d1: شموع H4 و D1 جاهزة من المزوّد (بالتشغيل الحي، لأن 1000 شمعة M15 ما تكفي لـ EMA50 على D1).
 *  بدونها تنبني من نفس الشموع (البحث والاختبار). بالحالتين: بس الشموع الكبيرة المسكّرة لحظة إغلاق الشمعة الأساسية. */
function mapHtf(H, sec, b, baseSec) { const idx = new Array(b.length); let j = -1; b.forEach((c, i) => { const close = c.time + baseSec; while (j + 1 < H.length && H[j + 1].time + sec <= close) j++; idx[i] = j; }); return { H, idx }; }
export function features(b, sec, opts = {}) {
  const c = b.map(x => x.close), F = { b, sec, atr: atr(b), adx: adx(b), rsi: rsi(c), e50: ema(c, 50) };
  const e12 = ema(c, 12), e26 = ema(c, 26), macd = e12.map((v, i) => v - e26[i]), sig = ema(macd, 9); F.mh = macd.map((v, i) => v - sig[i]);
  F.atrPct = F.atr.map((_, i) => pctRank(F.atr, i)); const sp = b.map(x => x.sp ?? 0); F.spPct = sp.map((_, i) => pctRank(sp, i));
  const fr = fractals(b); F.hs = []; F.ls = []; let hs = [NaN, NaN], ls = [NaN, NaN];
  for (let i = 0; i < b.length; i++) { if (!isNaN(fr.hi[i]) && fr.hi[i] !== hs[1]) hs = [hs[1], fr.hi[i]]; if (!isNaN(fr.lo[i]) && fr.lo[i] !== ls[1]) ls = [ls[1], fr.lo[i]]; F.hs.push(hs); F.ls.push(ls); }
  const h4 = opts.h4 ? mapHtf(opts.h4, 14400, b, sec) : htf(b, 14400, sec), d1 = opts.d1 ? mapHtf(opts.d1, 86400, b, sec) : htf(b, 86400, sec);
  h4.e50 = ema(h4.H.map(x => x.close), 50); d1.e50 = ema(d1.H.map(x => x.close), 50); d1.adx = adx(d1.H);
  F.h4 = h4; F.d1 = d1; return F;
}
const trendOf = (T, k, look) => { if (k < look + 50) return 0; const c = T.H[k].close, e = T.e50[k], ep = T.e50[k - look]; return c > e && e > ep ? 1 : c < e && e < ep ? -1 : 0; };
export function regime(F, i) {
  const k = F.d1.idx[i], tr = k >= 0 ? trendOf(F.d1, k, 20) : 0, dadx = k >= 0 ? F.d1.adx[k] : 0;
  const trend = tr > 0 && dadx >= 20 ? "up" : tr < 0 && dadx >= 20 ? "down" : "range";
  const vol = F.atrPct[i] >= 0.8 ? "high" : F.atrPct[i] <= 0.2 ? "low" : "normal";
  const tc = F.b[i].time + F.sec, h = new Date(tc * 1000).getUTCHours();
  const liq = (h >= 20 || h < 1) || F.spPct[i] >= 0.95 ? "thin" : "ok";
  return { trend, vol, liq, news: nearNews(tc) };
}
export const REGIME_AR = { up: "اتجاه صاعد", down: "اتجاه هابط", range: "سوق عرضي", high: "تذبذب مرتفع", low: "تذبذب منخفض", normal: "تذبذب طبيعي", thin: "سيولة ضعيفة", ok: "سيولة طبيعية" };
/** تقييم تجريبي من 100 (مو نسبة نجاح). الأوزان الأولية من طلب المالك */
export function score(F, i, side, entry, sl, tp2) {
  const b = F.b, a = F.atr[i], parts = {}, why = [];
  const k4 = F.h4.idx[i], kD = F.d1.idx[i], t4 = k4 >= 0 ? trendOf(F.h4, k4, 3) : 0, tD = kD >= 0 ? trendOf(F.d1, kD, 20) : 0;
  parts.trend = 10 * (t4 === side) + 10 * (tD === side); if (t4 === side) why.push("اتجاه H4 موافق"); if (tD === side) why.push("اتجاه D1 موافق");
  const [h1, h2] = F.hs[i], [l1, l2] = F.ls[i]; let st = 0;
  if (![h1, h2, l1, l2].some(isNaN)) { const u = h2 > h1 && l2 > l1, d = h2 < h1 && l2 < l1; st = (u && side > 0) || (d && side < 0) ? 15 : (u && side < 0) || (d && side > 0) ? 0 : 7; }
  parts.structure = st; if (st === 15) why.push("هيكل السوق موافق (قمم وقيعان)");
  const tc = b[i].time + F.sec, hr = new Date(tc * 1000).getUTCHours();
  let ss = hr >= 12 && hr < 16 ? 15 : (hr >= 7 && hr < 12) || (hr >= 16 && hr < 20) ? 10 : hr >= 1 && hr < 7 ? 5 : 0; if (F.spPct[i] >= 0.9) ss = Math.max(0, ss - 5);
  parts.liquidity = ss;
  const room = side > 0 ? h2 - entry : entry - l2, rr = a > 0 && !isNaN(room) ? room / a : 0;
  parts.sr = isNaN(room) || room <= 0 || rr >= 2 ? 15 : rr >= 1 ? 8 : 0; if (parts.sr === 15) why.push("مساحة كافية قبل المقاومة/الدعم");
  const mom = side > 0 ? (F.rsi[i] > 50) + (F.mh[i] > 0) : (F.rsi[i] < 50) + (F.mh[i] < 0); parts.momentum = 5 * mom;
  parts.volatility = F.atrPct[i] >= 0.3 && F.atrPct[i] <= 0.85 ? 10 : 3;
  const risk = Math.abs(entry - sl), r2 = risk > 0 ? Math.abs(tp2 - entry) / risk : 0; parts.rr = r2 >= 2 ? 10 : r2 >= 1.5 ? 6 : 0;
  const cost = Math.max(b[i].sp ?? 0, 0.10) + 0.27; parts.news_cost = !nearNews(tc) && risk > 0 && cost / risk < 0.05 ? 5 : 0;
  return { score: Object.values(parts).reduce((s, v) => s + v, 0), parts, why };
}

// ---------- Precision: زناد M15 خلال ساعة بعد إشارة H1 ----------
export function precisionTrigger(m15, h1CloseTs, side) {
  let j0 = m15.findIndex(x => x.time >= h1CloseTs); if (j0 < 1) return null;
  for (let k = 0; k < 4; k++) {
    const j = j0 + k; if (j >= m15.length || m15[j].time >= h1CloseTs + 3600) break;
    const x = m15[j], p = m15[j - 1];
    if (side > 0 && x.close > x.open && x.close > p.high) return { index: j, decisionTs: x.time + 900 };
    if (side < 0 && x.close < x.open && x.close < p.low) return { index: j, decisionTs: x.time + 900 };
  }
  return null;
}

// ---------- بوابة المحفظة: صفقة ذهب وحدة، بدون تكرار أو تعارض أو مضاعفة مخاطرة ----------
export function gate(openPositions, cand) {
  const sameSym = openPositions.filter(p => p.sym === cand.sym);
  if (!sameSym.length) return { ok: true };
  return { ok: false, reason: sameSym.some(p => p.side === cand.side) ? "duplicate" : "conflict" };
}
/** منع المخاطرة شبه الصفرية: مسافة الوقف من سعر التنفيذ >= max(0.3×ATR، 4× التكلفة) */
export function riskOk(entry, sl, atrV, spread) {
  const cost = Math.max(spread, COST.spreadFloor) + 2 * COST.slip + COST.comm, risk = Math.abs(entry - sl);
  return risk > 0 && risk >= Math.max(0.3 * atrV, 4 * cost);
}

// ---------- متابعة على M1 (مكبّر الشمعة) بأسعار Bid + سبريد ----------
export function trackM1(plan, m1, spread = 0.2) {
  const d = plan.side > 0 ? 1 : -1, s = Math.max(spread, COST.spreadFloor), entry = plan.entry, risk = Math.abs(entry - plan.sl);
  const tps = [plan.tp1, plan.tp2, plan.tp3]; let rem = 1, real = 0, best = 0, stop = plan.sl;
  for (let j = 0; j < m1.length; j++) {
    const b = m1[j]; if (b.time < plan.fillTime) continue;
    const lo = d > 0 ? b.low : b.low + s, hi = d > 0 ? b.high : b.high + s, op = d > 0 ? b.open : b.open + s;
    if (d > 0 ? lo <= stop : hi >= stop) {
      const gap = d > 0 ? op < stop : op > stop, px = (gap && b.time > plan.fillTime ? op : stop) - d * COST.slip;
      real += rem * d * (px - entry) / risk - COST.comm / risk;
      return { state: "closed", r: +real.toFixed(3), best, exitTime: b.time, reason: best ? "be" : "sl" };
    }
    while (best < 3 && (d > 0 ? hi >= tps[best] : lo <= tps[best])) { const w = Math.min(1 / 3, rem); real += w * d * (tps[best] - entry) / risk; rem -= w; best++; if (d * (entry - stop) > 0) stop = entry; }
    if (rem <= 1e-9) return { state: "closed", r: +(real - COST.comm / risk).toFixed(3), best, exitTime: b.time, reason: "tp3" };
  }
  return { state: "open", best, r: null, rRealized: +real.toFixed(3) };
}

// ---------- رسالة تيليجرام (تجريبية: ما تنرسل للمشتركين) ----------
export function telegramText(s) {
  const e = ENGINES[s.engine], dir = s.side > 0 ? "🟢 شراء" : "🔴 بيع", f = v => Number(v).toFixed(2), rg = s.regime || {};
  return [
    `🧪 <b>توصية تجريبية (وضع الاختبار)</b> — ليست توصية حقيقية`,
    `⚙️ المحرك: <b>${e.name}</b> · الفريم: <b>${e.tf}</b>`,
    `🥇 XAU/USD · ${dir}`,
    `📍 الدخول: <code>${f(s.entry)}</code>`,
    `🛑 الوقف: <code>${f(s.sl)}</code>`,
    `🎯 الأهداف: <code>${f(s.tp1)}</code> · <code>${f(s.tp2)}</code> · <code>${f(s.tp3)}</code>`,
    `🌐 حالة السوق: ${[REGIME_AR[rg.trend], REGIME_AR[rg.vol], REGIME_AR[rg.liq]].filter(Boolean).join(" · ")}${rg.news ? " · ⚠️ قرب خبر قوي" : ""}`,
    `📊 تقييم الفرصة: ${s.score}/100 (ترتيب نسبي، مو نسبة نجاح)`,
    s.why && s.why.length ? `📝 الأسباب: ${s.why.join("، ")}` : "",
    `⚠️ تحليل آلي تعليمي، وليس نصيحة استثمارية. الأداء السابق لا يضمن النتائج.`,
  ].filter(Boolean).join("\n");
}
