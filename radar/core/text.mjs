// VEXORA · رادار السوق · اللغة، البصمة، منع التكرار، الأخبار القديمة، المؤكد مقابل الشائعة

/** اللغة من الحروف: ar / ru / en / zh / ja / other */
export function detectLang(text) {
  const s = String(text || "");
  const c = re => (s.match(re) || []).length;
  const ar = c(/[\u0600-\u06FF]/g), ru = c(/[\u0400-\u04FF]/g), lat = c(/[A-Za-z]/g), zh = c(/[\u4E00-\u9FFF]/g), ja = c(/[\u3040-\u30FF]/g);
  const tot = ar + ru + lat + zh + ja;
  if (!tot) return "other";
  const best = Object.entries({ ar, ru, en: lat, zh, ja }).sort((a, b) => b[1] - a[1])[0];
  if (best[0] === "zh" && ja > 0) return "ja";
  return best[1] / tot >= 0.35 ? best[0] : "other";
}

const STOP = new Set(("the a an of to in on for and or with by from at as is are was were be been has have had will would its it this that after over amid vs says said " +
  "في من على إلى الى عن مع بعد قبل أن ان هذا هذه التي الذي و أو او ما لا قد كان كانت يكون حول خلال عبر بين " +
  "и в на с по за от для что как это не к о об из до при после").split(/\s+/));
const AR_NORM = s => s.replace(/[إأآا]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/[\u064B-\u065F\u0670]/g, "").replace(/ـ/g, "");
const SYN = { // نفس المعنى بأكثر من لغة → رمز واحد (يساعد يكشف التكرار بين لغتين بعد الترجمة)
  fed: "FED", "fomc": "FED", "الفيدرالي": "FED", "الاحتياطي": "FED", "фрс": "FED", "federal": "FED",
  ecb: "ECB", "المركزي_الاوروبي": "ECB", "ецб": "ECB", boe: "BOE", boj: "BOJ", pboc: "PBOC",
  gold: "GOLD", "الذهب": "GOLD", "ذهب": "GOLD", "золото": "GOLD", "золота": "GOLD", xau: "GOLD", xauusd: "GOLD",
  oil: "OIL", "النفط": "OIL", "нефть": "OIL", brent: "OIL", wti: "OIL", opec: "OPEC", "اوبك": "OPEC",
  dollar: "USD", "الدولار": "USD", "доллар": "USD", usd: "USD", inflation: "CPI", cpi: "CPI", "التضخم": "CPI", "инфляция": "CPI",
  tariff: "TARIFF", tariffs: "TARIFF", "الرسوم": "TARIFF", "رسوم": "TARIFF", "пошлины": "TARIFF",
  hike: "HIKE", raises: "HIKE", "يرفع": "HIKE", "رفع": "HIKE", "повышение": "HIKE", cut: "CUT", cuts: "CUT", "يخفض": "CUT", "خفض": "CUT", "снижение": "CUT",
  trump: "TRUMP", "ترامب": "TRUMP", "трамп": "TRUMP", china: "CHINA", "الصين": "CHINA", "китай": "CHINA", russia: "RUSSIA", "روسيا": "RUSSIA", "россия": "RUSSIA",
  iran: "IRAN", "ايران": "IRAN", "иран": "IRAN", bitcoin: "BTC", "بيتكوين": "BTC", "биткоин": "BTC", btc: "BTC",
};
/** كلمات مفتاحية مطبّعة (حروف صغيرة، عربي موحّد، أرقام كما هي، المرادفات لرمز واحد) */
const PHRASES = [[/european central bank|البنك المركزي الأوروبي|المركزي الأوروبي|европейский центральный банк/g, " ecb "], [/federal reserve|الاحتياطي الفيدرالي|федеральн\S* резервн\S* систем\S*/g, " fed "],
  [/bank of england|بنك إنجلترا|банк англии/g, " boe "], [/bank of japan|بنك اليابان|банк японии/g, " boj "], [/bank of canada|بنك كندا/g, " boc "], [/basis points?|نقطة أساس|نقاط أساس|базисн\S* пункт\S*|б\.п\./g, " bp "],
  [/(keeps?|leaves?|holds?|maintain(s|ed)?)( \S+){0,3} (rates?|unchanged)|يثبت|تثبيت|сохранил\S*/g, " HOLD "], [/interest rates?|policy rate|key rate|bank rate|سعر الفائدة|الفائدة|ключев\S* ставк\S*|ставк\S*/g, " rate "]];
export function tokens(text) {
  let s0 = String(text || "").toLowerCase(); for (const [re, r] of PHRASES) s0 = s0.replace(re, r);
  const s = AR_NORM(s0).replace(/[^\p{L}\p{N}%.]+/gu, " ");
  const out = [];
  for (let w of s.split(/\s+/)) {
    w = w.replace(/^\.+|\.+$/g, "");
    if (!w || STOP.has(w)) continue;
    if (/^ال/.test(w) && w.length > 4 && !SYN[w]) w = w.slice(2);
    if (/^\d+(\.\d+)?%?$/.test(w)) { out.push("#" + w); continue; }   // الأرقام مهمة للتمييز (25 نقطة أساس، 2.4%)
    if (w.length < 2) continue;
    if (/^[a-z]{4,}s$/.test(w) && !SYN[w]) w = w.slice(0, -1);              // جمع إنجليزي بسيط: rates → rate
    out.push(SYN[w] || SYN["ال" + w] || (w === "HOLD" || w === "hold" ? "HOLD" : w));
  }
  return out;
}
export function jaccard(a, b) {
  const A = new Set(a), B = new Set(b); if (!A.size || !B.size) return 0;
  let i = 0; for (const x of A) if (B.has(x)) i++;
  return i / (A.size + B.size - i);
}
/** بصمة ثابتة قصيرة (للفهرسة بقاعدة البيانات) */
export function fingerprint(text) {
  const t = [...new Set(tokens(text))].sort().join(" ");
  let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16).padStart(8, "0");
}
const INST = new Set(["FED", "ECB", "BOE", "BOJ", "BOC", "boe", "boj", "boc", "PBOC", "OPEC"]), ACT = new Set(["HIKE", "CUT", "HOLD"]);   // قرارات البنوك بس (منشورات ترامب عن الرسوم تتكرر يومياً بمواضيع مختلفة)
/** مفتاح الحدث: مؤسسة + فعل (+ الأرقام). نفس المفتاح خلال 12 ساعة = نفس الحدث حتى لو الصياغة مختلفة كلياً */
export function eventKey(text) {
  const tk = new Set(tokens(text)); const inst = [...tk].filter(x => INST.has(x)).sort(), act = [...tk].filter(x => ACT.has(x)).sort();
  if (!inst.length || !act.length) return null;
  return inst.join("+") + ":" + act.join("+");
}
/** هل الخبرين نفس الحدث؟ نقارن العنوان الأصلي والعنوان الإنجليزي/العربي بعد الترجمة إذا موجود */
export function sameStory(a, b, { thr = 0.42 } = {}) {
  const variants = x => [x.title, x.title_en, x.title_ar].filter(Boolean).map(tokens);
  const va = variants(a), vb = variants(b);
  let best = 0; for (const x of va) for (const y of vb) best = Math.max(best, jaccard(x, y));
  // الأرقام لازم ما تتعارض: "يرفع 25" مقابل "يرفع 50" مو نفس الخبر
  const nums = x => new Set(variants(x).flat().filter(t => t[0] === "#"));
  const na = nums(a), nb = nums(b);
  const conflict = na.size && nb.size && ![...na].some(n => nb.has(n));
  if (conflict) best *= 0.5;
  const ka = [a.title, a.title_en].filter(Boolean).map(eventKey).filter(Boolean), kb = [b.title, b.title_en].filter(Boolean).map(eventKey).filter(Boolean);
  const near = !a.date || !b.date || Math.abs(Date.parse(a.date) - Date.parse(b.date)) <= 12 * 3600e3;
  const keyMatch = !conflict && near && ka.some(k => kb.includes(k));
  return { same: best >= thr || keyMatch, score: +best.toFixed(3), key: keyMatch ? ka.find(k => kb.includes(k)) : null };
}
/** يجمّع الأخبار: كل مجموعة = حدث واحد. الأقدم يصير الأصل، والباقي يزيد عدد المصادر (يساعد التأكيد) */
export function cluster(items, opts) {
  const groups = [];
  for (const it of [...items].sort((a, b) => (Date.parse(a.date) || 0) - (Date.parse(b.date) || 0))) {
    const g = groups.find(g => g.items.some(x => sameStory(x, it, opts).same));
    if (g) g.items.push(it); else groups.push({ items: [it] });
  }
  return groups.map(g => ({ lead: g.items[0], items: g.items, sources: [...new Set(g.items.map(x => x.source))] }));
}

/** خبر قديم معاد تداوله؟ (تاريخ النشر قديم، أو يذكر سنة/تاريخ قديم، أو انشاف بنفس البصمة قبل أكثر من يوم) */
export function staleCheck(item, { now = Date.now(), maxAgeH = 24, seen = null } = {}) {
  const why = [];
  const t = Date.parse(item.date);
  if (!isFinite(t)) why.push("بدون تاريخ نشر");
  else if (now - t > maxAgeH * 3600e3) why.push(`منشور قبل ${Math.round((now - t) / 3600e3)} ساعة`);
  if (isFinite(t) && t - now > 2 * 3600e3) why.push("تاريخ بالمستقبل");
  const yr = new Date(now).getUTCFullYear(), years = [...String(item.title + " " + (item.desc || "")).matchAll(/\b(19|20)\d{2}\b/g)].map(m => +m[0]);
  if (years.length && Math.max(...years) < yr - 1) why.push(`يتكلم عن ${Math.max(...years)}`);
  if (seen && seen.at && now - Date.parse(seen.at) > 24 * 3600e3) why.push("نفس الخبر انشاف قبل أكثر من يوم");
  return { stale: why.length > 0 && !(why.length === 1 && why[0] === "بدون تاريخ نشر"), why };
}

const RUMOR = [/\b(reportedly|rumou?r|unconfirmed|sources? (say|said|told)|people familiar|according to (a )?source|could|may consider|is said to|leak(ed)?)\b/i,
  /(مصادر|غير مؤكد|شائع|يُقال|يقال|بحسب مصادر|تسريب|مصدر مطلع|نقلاً عن مصادر|قد يدرس)/, /(по данным источников|источники|слух|неподтвержд|инсайд|возможно)/i];
const OPINION = [/\b(analysis|outlook|preview|forecast|could|might|expect|technical|chart|levels? to watch|opinion|column)\b/i, /(تحليل|توقعات|نظرة|مستويات|الفني|رأي)/, /(анализ|прогноз|обзор|технический|уровни|мнение)/i];
/** درجة الثقة: official (جهة رسمية) / confirmed (مصدرين أو أكثر) / reported (وكالة واحدة) / unverified (قناة أو تسريب) / rumor */
export function verifyLevel(item, { tier = "media", sourcesCount = 1 } = {}) {
  const txt = `${item.title}\n${item.desc || ""}`;
  const rumor = RUMOR.some(r => r.test(txt));
  if (tier === "official" && !rumor) return "official";
  if (rumor) return sourcesCount >= 2 && tier !== "social" ? "reported" : "rumor";
  if (sourcesCount >= 2) return "confirmed";
  return tier === "social" ? "unverified" : "reported";
}
export const isOpinion = item => OPINION.some(r => r.test(`${item.title} ${item.desc || ""}`));
export const VERIFY_AR = { official: "مصدر رسمي", confirmed: "مؤكد من أكثر من مصدر", reported: "منقول عن مصدر واحد", unverified: "غير موثّق بعد", rumor: "شائعة / غير مؤكد" };

/** منشور إعلاني (وسيط، شراكة، كود خصم، رابط إحالة) — ما يدخل الرادار ولا ترتيب المحللين */
const AD = /(#реклама|\bреклама\b|erid|промокод|партн[её]рск|реферальн|ib flex|forex4you|\bспонсор|подпишись на канал|розыгрыш|\b#ad\b|sponsored|promo code|referral|إعلان مدفوع|كود خصم|رابط إحالة)/i;
export const isAd = item => AD.test(`${item.title || ""}\n${item.desc || ""}`);
