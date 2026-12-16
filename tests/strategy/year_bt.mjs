// VEXORA · اختبار تاريخي مستقل للاستراتيجية كما هي (بدون أي تعديل)، على شموع الفريم الأصلي.
// - التوليد: newSignals + qualityCheck من ملف المحرك نفسه (supabase/functions/albasha-engine/index.ts)، على آخر 1000 شمعة مكتملة لحظة كل شمعة (نفس نافذة Twelve Data).
// - قاعدة الاختيار: نفس المحرك (انقلاب على شمعة مكتملة، ولا إشارة جديدة على نفس الزوج والفريم ما دامت السابقة فعّالة). فلتر الأخبار ما ينطبق (ما عندنا تقويم تاريخي).
// - النتيجة: engine-core track() — ثلث عند كل هدف، الوقف للدخول بعد الهدف 1، الوقف أولاً بنفس الشمعة، بعد التكاليف.
// - التكاليف: السبريد + الانزلاق (دخول وخروج) + العمولة، كلها بوحدة السعر.
// الاستعمال: node year_bt.mjs <csv> <SYM> <TF> [out.json]   (csv: time(sec UTC),open,high,low,close مرتب تصاعدياً)
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(here, "..", "..");
globalThis.Deno = { env: { get: k => ({ SUPABASE_URL: "http://x", SUPABASE_SERVICE_ROLE_KEY: "x", ENGINE_TEST: "1" })[k] } };
const tmp = path.join(here, `.engine.${process.pid}.mjs`);
fs.writeFileSync(tmp, fs.readFileSync(path.join(ROOT, "supabase/functions/albasha-engine/index.ts"), "utf8").replace('from "./vx-signal-core.mjs"', `from ${JSON.stringify(pathToFileURL(path.join(ROOT, "engine-core/vx-signal-core.mjs")).href)}`).replace('from "./tg-messages.mjs"', `from ${JSON.stringify(pathToFileURL(path.join(ROOT, "engine-core/tg-messages.mjs")).href)}`));
const E = await import(pathToFileURL(tmp).href); fs.unlinkSync(tmp);
const C = await import(path.join(ROOT, "engine-core/vx-signal-core.mjs"));
const [, , CSV, SYM, TF, OUT] = process.argv;
const sym = E.SYMS.find(s => s.s === SYM), T = E.TFS[TF].s;
// التكاليف (افتراضات محافظة، قابلة للتعديل): السبريد من إعداد الإنتاج qf_spread
const COST = { "XAU/USD": { spread: 0.27, slip: 0.10, comm: 0.07 }, "BTC/USD": { spread: 25, slip: 10, comm: 0 } }[SYM];
const totalCost = COST.spread + 2 * COST.slip + COST.comm;
const cfg = { qf_min_rr: "1.5", qf_max_age_bars: "3", qf_max_active: "4", qf_spread: JSON.stringify({ [SYM]: COST.spread }), qf_market_only: process.env.VX_QF_MARKET_ONLY || "0" };
const cs = fs.readFileSync(CSV, "utf8").trim().split("\n").map(l => l.split(",").map(Number)).filter(r => r.length >= 5 && isFinite(r[0]))
  .map(r => ({ time: r[0], open: r[1], high: r[2], low: r[3], close: r[4], sp: r.length > 5 && isFinite(r[5]) && r[5] > 0 ? r[5] : null }));
const dataSpread = cs.filter(c => c.sp != null).length > cs.length * 0.5;   // سبريد البروكر الفعلي من ملف MT5 إذا متوفر
const W = +(process.env.VX_WINDOW || 1000), trades = []; let active = null, ambiguous = 0, gen = 0, rej = {};
// قواعد التحسين (فرع التحقيق فقط). الافتراضي بدون أي قاعدة = الاستراتيجية الحالية حرفياً.
// VX_RULES={"marketOnly":true,"skipHoursUTC":[21,22,23,0,1,2,3,4,5,6],"trend":"with"|"against","minRR":2}
const RULES = JSON.parse(process.env.VX_RULES || "{}");
// اتجاه H4 (EMA50 على شموع H4 مكتملة مبنية من نفس البيانات) لحظة الإشارة — بدون نظر للمستقبل
const h4 = []; { let cur = null; for (const c of cs) { const b = c.time - c.time % 14400; if (!cur || cur.t !== b) { if (cur) h4.push(cur); cur = { t: b, c: c.close }; } else cur.c = c.close; } if (cur) h4.push(cur); }
const h4ema = []; { const k = 2 / 51; let e = null; for (const b of h4) { e = e == null ? b.c : b.c * k + e * (1 - k); h4ema.push({ t: b.t, e, c: b.c }); } }
const trendAt = t => { let lo = 0, hi = h4ema.length - 1, j = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (h4ema[m].t + 14400 <= t) { j = m; lo = m + 1; } else hi = m - 1; } return j < 50 ? 0 : (h4ema[j].c > h4ema[j].e ? 1 : -1); };
const ruleCheck = (g, t) => {
  const p = g.plan, side = g.d > 0 ? 1 : -1, hr = new Date(t * 1000).getUTCHours(), tr = trendAt(t);
  if (RULES.marketOnly && p.type !== "market") return "limit";
  if (RULES.skipHoursUTC && RULES.skipHoursUTC.includes(hr)) return "session";
  if (RULES.trend === "with" && tr !== side) return "trend";
  if (RULES.trend === "against" && tr !== -side) return "trend";
  if (RULES.minRR && Math.abs(p.tps[1].p - p.entry) / Math.abs(p.entry - p.sl) < RULES.minRR) return "rr";
  return null;
};
const t0 = Date.now();
for (let i = W; i < cs.length; i++) {
  const win = cs.slice(i - W + 1, i + 1);                       // آخر 1000 شمعة مكتملة لحظة إغلاق الشمعة i
  if (active && process.env.VX_ALL !== "1") { const tr = C.track(active.plan, cs.slice(0, i + 1), { spread: active.cost }); if (tr.state === "closed" || tr.state === "expired") { active = null; } else continue; }   // VX_ALL=1: كل الإشارات (للدمج)
  const gs = E.newSignals(sym, win, TF).filter(g => g.time === cs[i].time);
  for (const g of gs) {
    gen++;
    // الشمعة الأخيرة بالنافذة هي الحالية: qualityCheck يقيس العمر من Date.now، فنثبّت الوقت للحظة إغلاقها
    const realNow = Date.now; Date.now = () => (cs[i].time + T) * 1000;
    const q = E.qualityCheck(g, sym, win, TF, cfg, []); Date.now = realNow;
    if (!q.ok) { for (const w of q.why) { const k = w.replace(/[0-9.()%]+/g, "#"); rej[k] = (rej[k] || 0) + 1; } continue; }
    { const why = ruleCheck(g, cs[i].time + T); if (why) { rej["rule:" + why] = (rej["rule:" + why] || 0) + 1; continue; } }
    const p = g.plan, plan = { side: g.d > 0 ? "buy" : "sell", order_type: p.type, entry: p.entry, sl: p.sl, tp1: p.tps[0].p, tp2: p.tps[1].p, tp3: p.tps[2].p, sig_time: g.time, tfSec: T };
    const cost = (dataSpread && cs[i].sp != null ? cs[i].sp : COST.spread) + 2 * COST.slip + COST.comm;   // السبريد لحظة الإشارة + انزلاق دخول وخروج + عمولة
    const full = C.track(plan, cs, { spread: cost }), gross = C.track(plan, cs, { spread: 0 });
    // غموض الشمعة الواحدة: شمعة الخروج لمست الوقف وهدف تالي؟ نحسب أفضل حالة كحد أعلى
    let amb = false;
    if (full.state === "closed" && (full.reason === "sl" || full.reason === "be")) {
      const b = cs.find(c => c.time === full.exitTime), nextTp = [plan.tp1, plan.tp2, plan.tp3][full.best];
      if (b && nextTp != null && (plan.side === "buy" ? b.high >= nextTp : b.low <= nextTp)) { amb = true; ambiguous++; }
    }
    active = { plan, g, cost };
    trades.push({ t: g.time, cost: +cost.toFixed(5), side: plan.side, type: plan.order_type, state: full.state, reason: full.reason, best: full.best, r: full.r, rGross: gross.r, amb, riskPx: Math.abs(p.entry - p.sl), hr: new Date((cs[i].time + T) * 1000).getUTCHours(), exitT: full.exitTime, fillT: full.fillTime, sl: plan.sl, entryPlan: plan.entry, tps: [plan.tp1, plan.tp2, plan.tp3], trend: trendAt(cs[i].time + T) * (plan.side === "buy" ? 1 : -1) });
  }
  if (i % 5000 === 0) console.error(SYM, TF, i, "/", cs.length, trades.length, "trades", Math.round((Date.now() - t0) / 1000) + "s");
}
const closed = trades.filter(x => x.r != null), M = a => C.metrics(a);
const month = t => new Date(t * 1000).toISOString().slice(0, 7);
const months = {}; for (const x of closed) (months[month(x.t)] = months[month(x.t)] || []).push(x.r);
const monthly = Object.fromEntries(Object.entries(months).map(([k, a]) => [k, { n: a.length, total: +a.reduce((s, v) => s + v, 0).toFixed(2), ...(({ rate, pf }) => ({ rate, pf }))(M(a)) }]));
// Walk-forward: الاستراتيجية بدون أي معاملات تتعلّم، فنقسّم الزمن لأربع فترات متتالية خارج العينة ونشوف ثبات النتيجة، ونقارن النصف الأول بالثاني
const t1 = cs[W].time, t2 = cs.at(-1).time, q4 = k => t1 + (t2 - t1) * k / 4;
const folds = [0, 1, 2, 3].map(k => { const a = closed.filter(x => x.t >= q4(k) && x.t < q4(k + 1)); return { from: new Date(q4(k) * 1000).toISOString().slice(0, 10), to: new Date(q4(k + 1) * 1000).toISOString().slice(0, 10), ...M(a.map(x => x.r)) }; });
const half = [closed.filter(x => x.t < q4(2)), closed.filter(x => x.t >= q4(2))].map(a => M(a.map(x => x.r)));
const optimistic = M(closed.map(x => x.amb ? null : x.r).filter(x => x != null));
const res = { sym: SYM, tf: TF, bars: cs.length, from: new Date(cs[0].time * 1000).toISOString(), to: new Date(cs.at(-1).time * 1000).toISOString(),
  costs: { ...COST, spreadSource: dataSpread ? "broker data (per bar)" : "config qf_spread", medianCostPerTradePx: trades.length ? +trades.map(x => x.cost).sort((a, b) => a - b)[Math.floor(trades.length / 2)].toFixed(4) : null }, generated: gen, rejectedByQuality: rej, trades: trades.length,
  expired: trades.filter(x => x.state === "expired").length, open: trades.filter(x => x.state === "open" || x.state === "pending").length,
  net: M(closed.map(x => x.r)), gross: M(trades.filter(x => x.rGross != null).map(x => x.rGross)),
  byType: { market: M(closed.filter(x => x.type === "market").map(x => x.r)), limit: M(closed.filter(x => x.type === "limit").map(x => x.r)) },
  bySide: { buy: M(closed.filter(x => x.side === "buy").map(x => x.r)), sell: M(closed.filter(x => x.side === "sell").map(x => x.r)) },
  sameCandleAmbiguous: { trades: ambiguous, share: closed.length ? +(ambiguous / closed.length).toFixed(3) : 0, excludingAmbiguous: optimistic },
  walkForward: { folds, firstHalf: half[0], secondHalf: half[1] }, monthly, rules: RULES,
  byHourUTC: Object.fromEntries([...Array(24).keys()].map(h => [h, M(closed.filter(x => x.hr === h).map(x => x.r))]).filter(([, m]) => m.n)),
  byTrend: { with: M(closed.filter(x => x.trend > 0).map(x => x.r)), against: M(closed.filter(x => x.trend < 0).map(x => x.r)) },
  trades, secs: Math.round((Date.now() - t0) / 1000) };
console.log(JSON.stringify({ ...res, trades: undefined, byHourUTC: undefined }, null, 1));
if (OUT) fs.writeFileSync(OUT, JSON.stringify(res, null, 1));
