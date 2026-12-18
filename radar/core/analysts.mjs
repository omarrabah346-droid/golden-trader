// VEXORA · رادار السوق · رادار المحللين: استخراج التوقع، حفظه قبل النتيجة، تقييمه على الأسعار، الترتيب، التوافق
// مبدأ: التوقع ينحفظ أول ما ينشاف (بصمة + وقت). أي تعديل لاحق ينضاف كنسخة جديدة والأصل ما ينمسح.

const ASSETS = [
  { s: "XAU/USD", re: /\b(gold|xau(\/?usd)?)\b|(الذهب|ذهب)|(золот\w*|xau)/i },
  { s: "BTC/USD", re: /\b(bitcoin|btc(\/?usd)?)\b|(بيتكوين)|(биткоин\w*)/i },
  { s: "EUR/USD", re: /\beur\/?usd\b|(يورو دولار)|(евро\/?доллар)/i },
  { s: "GBP/USD", re: /\bgbp\/?usd\b|(باوند)/i },
  { s: "USD/JPY", re: /\busd\/?jpy\b/i },
  { s: "BRENT", re: /\b(brent|crude oil|wti)\b|(برنت|النفط)|(нефт\w*|brent)/i },
  { s: "SPX", re: /\b(s&p ?500|spx|us500)\b/i },
  { s: "NDX", re: /\b(nasdaq|ndx|nas100|us100)\b/i },
  { s: "IMOEX", re: /\b(imoex|moex)\b|(индекс мосбиржи|мосбирж\w*)/i },
  { s: "USD/RUB", re: /\busd\/?rub\b|(доллар\/рубль|курс доллара)/i },
];
// كلمات صريحة (توصية) مقابل كلمات وصفية (خبر). الوصفية تنحسب بس إذا المنشور بيه هدف أو وقف، حتى ما نحسب خبر «الذهب نزل» توقّع.
const UP = /\b(buy|long|go long)\b|(شراء|اشتري)|(покупк\w*|лонг|покупаем|в лонг)/i;
const DOWN = /\b(sell|short|go short)\b|(بيع|بع)\s|(продаж\w*|шорт|продаём|продаем|в шорт)/i;
const UP_SOFT = /\b(bullish|upside|breakout above)\b|(صعود|ايجابي|إيجابي)|(рост\w*|бычь\w*|вверх)/i;
const DOWN_SOFT = /\b(bearish|downside|breakdown below)\b|(هبوط|سلبي)|(падени\w*|медвеж\w*|вниз|снижени\w*)/i;
const WAIT = /\b(wait|neutral|sideways|range|on hold)\b|(انتظار|محايد|عرضي)|(ждём|ждем|нейтрал\w*|боковик|флэт|наблюда\w*)/i;
const NUM = "(\\d{1,3}(?:[ ,]\\d{3})+(?:\\.\\d+)?(?!\\d)|\\d+(?:[.,]\\d+)?)";
const n = s => +String(s).replace(/(?<=\d)[ ,](?=\d{3}\b)/g, "").replace(",", ".");
const grab = (txt, labels) => {
  const out = [];
  for (const l of labels) for (const m of txt.matchAll(new RegExp(`(?<![\\p{L}])(?:${l})\\s*[:=\\-–—]?\\s*\\$?${NUM}`, "giu"))) out.push(n(m[1]));
  return out.filter(isFinite);
};
const TF = [[/\b(m15|15m|15 ?min)\b/i, "M15"], [/\b(h1|1h|hourly)\b|(час\w*)/i, "H1"], [/\b(h4|4h)\b/i, "H4"], [/\b(d1|daily|1d)\b|(дневн\w*|на день|внутри дня|интрадей)/i, "D1"], [/\b(w1|weekly)\b|(недел\w*)/i, "W1"]];

/** يستخرج توقع من نص منشور (إذا ما بيه أصل واتجاه، يرجع null) */
export function extractCall(text, { analyst, source, link, at } = {}) {
  const t = String(text || "");
  const asset = ASSETS.find(a => a.re.test(t))?.s;
  if (!asset) return null;
  const hasLv = grab(t, ["tp\\d?", "target", "هدف", "цел\\p{L}*", "тейк\\p{L}*", "sl", "stop", "وقف", "стоп\\p{L}*"]).length > 0;
  let up = UP.test(t), down = DOWN.test(t);
  if (!up && !down && hasLv) { up = UP_SOFT.test(t); down = DOWN_SOFT.test(t); }
  const wait = WAIT.test(t) && hasLv;
  const dir = up && !down ? "up" : down && !up ? "down" : wait && !up && !down ? "wait" : null;
  if (!dir) return null;
  const entry = grab(t, ["entry", "enter", "دخول", "الدخول", "вход\\p{L}*", "от", "buy limit", "sell limit"])[0] ?? null;
  const targets = grab(t, ["tp\\d?", "target", "هدف", "الهدف", "цел\\p{L}*", "тейк\\p{L}*"]).slice(0, 3);
  const stop = grab(t, ["sl", "stop", "stop loss", "وقف", "الوقف", "стоп\\p{L}*"])[0] ?? null;
  const tf = TF.find(([re]) => re.test(t))?.[1] || null;
  // صلاحية افتراضية حسب الفريم إذا ما انذكرت
  const validH = { M15: 8, H1: 24, H4: 72, D1: 120, W1: 336 }[tf] || 72;
  const call = { analyst, source, link, asset, dir, entry, targets, stop, tf, at, valid_until: at ? new Date(Date.parse(at) + validH * 3600e3).toISOString() : null, text: t.slice(0, 1200) };
  // منطق المستويات: الهدف لازم يكون باتجاه التوقع والوقف عكسه، وإلا نشيلهم (ما نخترع)
  if (entry != null && dir !== "wait") {
    const s = dir === "up" ? 1 : -1;
    call.targets = call.targets.filter(x => s * (x - entry) > 0);
    if (stop != null && s * (entry - stop) <= 0) call.stop = null;
  }
  call.hash = hashCall(call);
  return call;
}
export function hashCall(c) {
  const key = [c.analyst, c.asset, c.dir, c.entry, (c.targets || []).join(","), c.stop, c.tf, c.at].join("|");
  let h = 2166136261; for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16).padStart(8, "0");
}
/** تعديل لاحق: يرجع نسخة جديدة مرتبطة بالأصل، والأصل يبقى مثل ما هو */
export function revise(original, changes, at) {
  const r = { ...original, ...changes, revision_of: original.hash, revised_at: at };
  r.hash = hashCall({ ...r, at: at + "#rev" });
  return r;
}

/**
 * تقييم التوقع على شموع حقيقية [{time,high,low,close}] بعد وقت النشر.
 * بدون دخول/وقف: نقيس اتجاه السعر عند نهاية الصلاحية (ربح/خسارة بالنسبة المئوية). مع مستويات: أيهما يوصل أول (الهدف الأول أو الوقف).
 * نفس الشمعة لمست الاثنين = نحسبها وقف (الأسوأ للمحلل، حتى ما نجمّل).
 */
export function evaluateCall(call, candles) {
  const t0 = Date.parse(call.at) / 1000, t1 = call.valid_until ? Date.parse(call.valid_until) / 1000 : Infinity;
  const cs = candles.filter(c => c.time >= t0 && c.time <= t1);
  if (!cs.length) return { status: "no_data" };
  if (call.dir === "wait") return { status: "skip" };
  const s = call.dir === "up" ? 1 : -1, last = cs[cs.length - 1], ref = call.entry ?? cs[0].open ?? cs[0].close;
  const tp = call.targets?.[0], sl = call.stop;
  if (tp != null && sl != null) {
    let filled = call.entry == null;
    for (const c of cs) {
      if (!filled) { if (c.low <= call.entry && c.high >= call.entry) filled = true; else continue; }
      const hitSl = s > 0 ? c.low <= sl : c.high >= sl, hitTp = s > 0 ? c.high >= tp : c.low <= tp;
      const risk = Math.abs(ref - sl);
      if (hitSl) return { status: "loss", r: -1, pct: +(s * (sl - ref) / ref * 100).toFixed(3), at: c.time };
      if (hitTp) return { status: "win", r: +(Math.abs(tp - ref) / risk).toFixed(2), pct: +(s * (tp - ref) / ref * 100).toFixed(3), at: c.time };
    }
    if (!filled) return { status: "not_triggered" };
    const done = last.time >= t1 - 1 || Date.now() / 1000 > t1;
    return { status: done ? "expired" : "open", r: +(s * (last.close - ref) / Math.abs(ref - sl)).toFixed(2), pct: +(s * (last.close - ref) / ref * 100).toFixed(3) };
  }
  const pct = +(s * (last.close - ref) / ref * 100).toFixed(3);
  const done = Date.now() / 1000 > t1;
  return { status: done ? (pct > 0 ? "win" : pct < 0 ? "loss" : "flat") : "open", pct };
}

/** ترتيب المحللين: صافي النتيجة، أسوأ تراجع، العدد، نسبة النجاح، حجم العينة. أقل من minN ما يدخل الترتيب (يظهر «عينة صغيرة») */
export function rankAnalysts(evals, { minN = 5 } = {}) {
  const by = {};
  for (const e of evals) { if (!["win", "loss", "expired", "flat"].includes(e.status)) continue; (by[e.analyst] ||= []).push(e); }
  const rows = Object.entries(by).map(([analyst, xs]) => {
    xs.sort((a, b) => (a.at || 0) - (b.at || 0));
    let eq = 0, peak = 0, dd = 0; const val = x => x.r ?? (x.pct ?? 0);
    for (const x of xs) { eq += val(x); peak = Math.max(peak, eq); dd = Math.min(dd, eq - peak); }
    const wins = xs.filter(x => x.status === "win").length;
    return { analyst, n: xs.length, wins, win_rate: +(wins / xs.length * 100).toFixed(1), net: +eq.toFixed(2), max_dd: +dd.toFixed(2), unit: xs.some(x => x.r != null) ? "R/%" : "%", small_sample: xs.length < minN };
  });
  return rows.sort((a, b) => (a.small_sample - b.small_sample) || (b.net - a.net) || (b.n - a.n));
}

/** توافق المحللين على أصل (التوقعات السارية بس). التوافق مو ضمان. */
export function consensus(calls, asset, { now = Date.now() } = {}) {
  const live = calls.filter(c => c.asset === asset && (!c.valid_until || Date.parse(c.valid_until) > now));
  const latest = {}; for (const c of live) if (!latest[c.analyst] || Date.parse(c.at) > Date.parse(latest[c.analyst].at)) latest[c.analyst] = c;   // صوت واحد لكل محلل
  const xs = Object.values(latest), up = xs.filter(c => c.dir === "up").length, down = xs.filter(c => c.dir === "down").length, wait = xs.filter(c => c.dir === "wait").length;
  const n = xs.length, top = Math.max(up, down, wait);
  return { asset, n, up, down, wait, agreement: n ? Math.round(top / n * 100) : 0, side: !n ? null : top === up && up > down ? "up" : top === down && down > up ? "down" : "mixed" };
}
