// VEXORA · فرع التحقيق: استراتيجيات بديلة مستقلة لكل سوق، بمعاملات ثابتة مسجّلة مسبقاً (بدون ضبط على البيانات).
// نفس طريقة احتساب النتيجة بالضبط: engine-core track() (ثلث عند كل هدف، الوقف للدخول بعد الهدف 1، الوقف أولاً بنفس الشمعة)،
// ونفس التكاليف (سبريد + انزلاق دخول وخروج + عمولة). صفقة وحدة بنفس الوقت لكل سوق. الدخول بسعر افتتاح الشمعة التالية.
// الاستعمال: node alt_bt.mjs <csv> <SYM> <TF> <STRAT> [out.json]
//   STRAT = pullback  : اتجاه H4 (EMA50) + السعر يرجع فوق/تحت EMA20 بعد ما لمسها (نهاية تصحيح)
//   STRAT = breakout  : إغلاق فوق أعلى/تحت أدنى 20 شمعة باتجاه H4
// المعاملات الثابتة: ATR14، الوقف 1.5×ATR، الأهداف 1R/2R/3R، انتهاء الطلب 12 شمعة (ما ينطبق، كلها سوق).
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(here, "..", "..");
const C = await import(path.join(ROOT, "engine-core/vx-signal-core.mjs"));
const [, , CSV, SYM, TF, STRAT, OUT] = process.argv;
const T = { M5: 300, M15: 900, H1: 3600, H4: 14400 }[TF];
const COST = { "XAU/USD": { spread: 0.27, slip: 0.10, comm: 0.07 }, "BTC/USD": { spread: 25, slip: 10, comm: 0 } }[SYM];
const cost = COST.spread + 2 * COST.slip + COST.comm;
const cs = fs.readFileSync(CSV, "utf8").trim().split("\n").map(l => l.split(",").map(Number)).map(r => ({ time: r[0], open: r[1], high: r[2], low: r[3], close: r[4] }));
const ema = (v, n) => { const k = 2 / (n + 1); let e = v[0]; return v.map(x => (e = x * k + e * (1 - k))); };
const close = cs.map(c => c.close), e20 = ema(close, 20);
const atr = []; { let a = null; cs.forEach((c, i) => { const p = i ? cs[i - 1].close : c.close, tr = Math.max(c.high - c.low, Math.abs(c.high - p), Math.abs(c.low - p)); a = a == null ? tr : (a * 13 + tr) / 14; atr.push(a); }); }
const h4 = []; { let cur = null; for (const c of cs) { const b = c.time - c.time % 14400; if (!cur || cur.t !== b) { if (cur) h4.push(cur); cur = { t: b, c: c.close }; } else cur.c = c.close; } if (cur) h4.push(cur); }
const h4e = []; { const k = 2 / 51; let e = null; for (const b of h4) { e = e == null ? b.c : b.c * k + e * (1 - k); h4e.push({ t: b.t, e, c: b.c }); } }
const trendAt = t => { let lo = 0, hi = h4e.length - 1, j = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (h4e[m].t + 14400 <= t) { j = m; lo = m + 1; } else hi = m - 1; } return j < 50 ? 0 : (h4e[j].c > h4e[j].e ? 1 : -1); };
const signal = i => {                                   // يقرّر عند إغلاق الشمعة i فقط (مكتملة)
  const tr = trendAt(cs[i].time + T); if (!tr) return 0;
  if (STRAT === "pullback") {
    const touched = tr > 0 ? cs[i - 1].low <= e20[i - 1] : cs[i - 1].high >= e20[i - 1];
    const back = tr > 0 ? cs[i].close > e20[i] && cs[i].close > cs[i].open : cs[i].close < e20[i] && cs[i].close < cs[i].open;
    return touched && back ? tr : 0;
  }
  if (STRAT === "breakout") {
    let hi = -Infinity, lo = Infinity; for (let k = i - 20; k < i; k++) { hi = Math.max(hi, cs[k].high); lo = Math.min(lo, cs[k].low); }
    if (tr > 0 && cs[i].close > hi) return 1; if (tr < 0 && cs[i].close < lo) return -1; return 0;
  }
  throw new Error("STRAT?");
};
const trades = []; let busyUntil = 0;
for (let i = 250; i < cs.length - 1; i++) {
  if (cs[i].time < busyUntil) continue;
  const d = signal(i); if (!d) continue;
  const entry = cs[i + 1].open, risk = 1.5 * atr[i]; if (!(risk > 0) || cost / risk > 0.25) continue;   // السبريد أكثر من ربع الوقف = مرفوض (مثل فلتر المحرك)
  const plan = { side: d > 0 ? "buy" : "sell", order_type: "market", entry, sl: entry - d * risk, tp1: entry + d * risk, tp2: entry + d * 2 * risk, tp3: entry + d * 3 * risk, sig_time: cs[i].time, tfSec: T };
  const win = cs.slice(i + 1, i + 1 + 3000), r = C.track(plan, win, { spread: cost, fallback: true }), g = C.track(plan, win, { spread: 0, fallback: true });
  if (r.state !== "closed") continue;
  trades.push({ t: cs[i].time, side: plan.side, r: r.r, rGross: g.r, best: r.best, reason: r.reason });
  busyUntil = r.exitTime + T;
}
const M = a => C.metrics(a), cut = Date.UTC(2026, 0, 1) / 1000;
const res = { sym: SYM, tf: TF, strat: STRAT, from: new Date(cs[0].time * 1000).toISOString().slice(0, 10), to: new Date(cs.at(-1).time * 1000).toISOString().slice(0, 10),
  net: M(trades.map(x => x.r)), gross: M(trades.map(x => x.rGross)),
  inSample2025: M(trades.filter(x => x.t < cut).map(x => x.r)), outOfSample2026: M(trades.filter(x => x.t >= cut).map(x => x.r)),
  quarters: Object.fromEntries(Object.entries(trades.reduce((o, x) => { const d = new Date(x.t * 1000), q = d.getUTCFullYear() + "Q" + (1 + (d.getUTCMonth() / 3 | 0)); (o[q] = o[q] || []).push(x.r); return o; }, {})).map(([k, a]) => [k, (({ n, rate, total, pf }) => ({ n, rate, total: +total.toFixed(2), pf }))(M(a))])),
  trades };
console.log(JSON.stringify({ ...res, trades: undefined }, null, 1));
if (OUT) fs.writeFileSync(OUT, JSON.stringify(res, null, 1));
