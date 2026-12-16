// VEXORA Engine v2 · دورة التشغيل التجريبية (paper فقط). التبعيات تنحقن (المزوّد، القاعدة، الوقت، تحليل المحرك)
// حتى نختبرها بإعادة تشغيل تاريخية بدون أي اتصال. ما ترسل تيليجرام أبداً: تخزن نص الرسالة بس.
import * as V from "./v2-core.mjs";

const SYM = "XAU/USD";
const lastClosed = (bars, sec, nowS) => bars.filter(b => b.time + sec <= nowS);
/** المزوّد: آخر شمعة مكتملة لازم تكون ضمن شمعتين، وإلا البيانات قديمة */
export const fresh = (bars, sec, nowS) => bars.length > 0 && Math.floor((nowS - (bars[bars.length - 1].time + sec)) / sec) <= 2;

/**
 * deps: {
 *   nowS, cfg: { v2_engines: {intraday,trend,precision}, v2_spread },
 *   bars(tf, n) -> Promise<bars[]>      (Twelve Data؛ كل نداء = طلب واحد ينحسب)
 *   cache(tf) -> Promise<bars[]|null>   (market_cache، بدون طلب)
 *   analyze(tf, bars) -> [{time, side, entry, sl, tps:[..], type}]   (newSignals + qualityCheck للمحرك الحالي، على آخر شمعة مكتملة)
 *   db: { open() -> rows, armed() -> rows, insert(row), update(id, patch), log(kind, info) }
 * }
 */
export async function runOnce(deps) {
  const { nowS, cfg, db } = deps, on = cfg.v2_engines || {}, out = { requests: 0, created: [], skipped: [], tracked: 0, errors: [] };
  if (cfg.v2_mode && cfg.v2_mode !== "paper") { out.errors.push("v2 يشتغل بوضع paper فقط"); return out; }
  const get = async (tf, n) => { out.requests++; return deps.bars(tf, n); };
  const mi = Math.floor(nowS / 60) % 60, hr = Math.floor(nowS / 3600) % 24;
  const m15Due = mi % 15 < 5, h1Due = mi < 5;
  let m15 = null, h1 = null, h4 = null, d1 = null;
  const need = (on.intraday || on.precision) && m15Due, needH1 = (on.trend || on.precision) && h1Due;
  if (need || (on.precision && (await db.armed()).length && m15Due)) m15 = lastClosed(await get("M15", 1000), 900, nowS);
  if (needH1) h1 = lastClosed(await get("H1", 1000), 3600, nowS);
  // H4 و D1 من الكاش اللي يحدّثه المحرك الحالي أصلاً (market_cache) = بدون طلبات إضافية. إذا قديمة نجيبها مرة
  if (m15 || h1) {
    h4 = lastClosed((await deps.cache("H4")) || [], 14400, nowS); d1 = lastClosed((await deps.cache("D1")) || [], 86400, nowS);
    // «قديمة» نسبةً لآخر شمعة أساسية مو لساعة الآن، حتى عطلة نهاية الأسبوع ما تسبب طلبات متكررة
    const baseEnd = Math.max(m15?.at(-1)?.time ?? 0, h1?.at(-1)?.time ?? 0);
    if (!h4.length || baseEnd - (h4.at(-1).time + 14400) > 2 * 14400) h4 = lastClosed(await get("H4", 400), 14400, nowS);
    if (!d1.length || baseEnd - (d1.at(-1).time + 86400) > 4 * 86400) d1 = lastClosed(await get("D1", 400), 86400, nowS);
  }
  const open = await db.open();
  const consider = async (engine, bars, sec, sig, decisionTs, F) => {
    const i = bars.length - 1, atrV = F.atr[i], spread = cfg.v2_spread ?? 0.25;
    if (!V.riskOk(sig.entry, sig.sl, atrV, spread)) { out.skipped.push({ engine, why: "near_zero_risk" }); return; }
    const g = V.gate(open, { sym: SYM, side: sig.side });
    if (!g.ok) { out.skipped.push({ engine, why: g.reason }); await db.log("v2_" + g.reason, { engine, side: sig.side, t: decisionTs }); return; }
    const sc = V.score(F, i, sig.side, sig.entry, sig.sl, sig.tps[1]), rg = V.regime(F, i);
    const row = { engine, tf: V.ENGINES[engine].tf, sym: SYM, side: sig.side, decision_ts: decisionTs, entry: sig.entry, sl: sig.sl, tp1: sig.tps[0], tp2: sig.tps[1], tp3: sig.tps[2],
      score: sc.score, parts: sc.parts, why: sc.why, regime: rg, status: "open", mode: "paper", ver: V.V2_VERSION };
    row.telegram_text = V.telegramText(row);
    await db.insert(row); open.push(row); out.created.push(row);
  };
  // Intraday (M15)
  if (on.intraday && m15) {
    if (!fresh(m15, 900, nowS)) out.errors.push("M15 قديمة");
    else { const F = V.features(m15, 900, { h4, d1 }); for (const s of deps.analyze("M15", m15).filter(s => s.type === "market" && s.time === m15.at(-1).time)) await consider("intraday", m15, 900, s, s.time + 900, F); }
  }
  // Trend (H1) + تسليح Precision
  if (h1 && (on.trend || on.precision)) {
    if (!fresh(h1, 3600, nowS)) out.errors.push("H1 قديمة");
    else {
      const F = V.features(h1, 3600, { h4, d1 });
      for (const s of deps.analyze("H1", h1).filter(s => s.type === "market" && s.time === h1.at(-1).time)) {
        if (on.trend) await consider("trend", h1, 3600, s, s.time + 3600, F);
        if (on.precision) await db.insert({ engine: "precision", status: "armed", side: s.side, sl: s.sl, h1_close: s.time + 3600, expires: s.time + 7200, mode: "paper", sym: SYM });
      }
    }
  }
  // Precision: زناد M15 لإشارات H1 المسلّحة
  if (on.precision && m15 && fresh(m15, 900, nowS)) {
    for (const a of await db.armed()) {
      if (nowS > a.expires) { await db.update(a.id, { status: "armed_expired" }); continue; }
      const tr = V.precisionTrigger(m15, a.h1_close, a.side);
      if (!tr || tr.decisionTs > nowS || tr.decisionTs + 900 < nowS - 300) continue;
      const entry = m15[tr.index].close, risk = Math.abs(entry - a.sl), d = a.side;
      const F = V.features(m15.slice(0, tr.index + 1), 900, { h4, d1 });
      await db.update(a.id, { status: "triggered" });
      await consider("precision", m15.slice(0, tr.index + 1), 900, { side: d, entry, sl: a.sl, tps: [entry + d * risk, entry + d * 2 * risk, entry + d * 3 * risk] }, tr.decisionTs, F);
    }
  }
  // المتابعة على M1 لما أكو صفقات مفتوحة (طلب واحد لكل دورة)
  const live = (await db.open()).filter(r => r.status === "open");
  const wd = new Date(nowS * 1000).getUTCDay(), hrs = new Date(nowS * 1000).getUTCHours();
  const closed = wd === 6 || (wd === 0 && hrs < 22) || (wd === 5 && hrs >= 21);   // الذهب مسكّر: ما نصرف طلبات
  if (live.length && !closed) {
    const m1 = lastClosed(await get("M1", 240), 60, nowS);
    if (!fresh(m1, 60, nowS)) { out.errors.push("M1 قديمة: المتابعة مؤجلة"); await db.log("v2_stale_m1", { at: nowS }); }
    else for (const r of live) {
      if (r.fill_time == null) { const f = m1.find(b => b.time >= r.decision_ts); if (!f) continue; const s = Math.max(cfg.v2_spread ?? 0.25, V.COST.spreadFloor);
        r.fill_time = f.time; r.entry = r.side > 0 ? f.open + s + V.COST.slip : f.open - V.COST.slip; await db.update(r.id, { fill_time: r.fill_time, entry: r.entry }); }
      const t = V.trackM1({ side: r.side, entry: r.entry, sl: r.sl, tp1: r.tp1, tp2: r.tp2, tp3: r.tp3, fillTime: r.fill_time }, m1, cfg.v2_spread ?? 0.25);
      out.tracked++;
      if (t.state === "closed") await db.update(r.id, { status: "closed", r: t.r, best: t.best, exit_ts: t.exitTime, reason: t.reason });
      else if (t.best !== r.best) await db.update(r.id, { best: t.best });
    }
  }
  return out;
}
/** تقدير استهلاك الطلبات باليوم لإعدادات معيّنة (المحرك يشتغل كل 5 دقائق) */
export function requestsPerDay(on, openShare = 0.3) {
  let n = 0;
  for (let m = 0; m < 1440; m += 5) {
    const mi = m % 60, m15 = (on.intraday || on.precision) && mi % 15 < 5, h1 = (on.trend || on.precision) && mi < 5;
    if (m15) n++; if (h1) n++;
  }
  n += 6 + 1;                                   // احتياط: H4 و D1 إذا الكاش قديم
  return { analysis: n, tracking_max: 288, tracking_expected: Math.round(288 * openShare), total_expected: n + Math.round(288 * openShare) };
}
