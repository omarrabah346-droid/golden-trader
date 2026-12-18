// VEXORA · رادار السوق · اختيار خلفية الصورة تلقائياً حسب موضوع الخبر.
// المكتبة: صور حقيقية مرخّصة من Wikimedia Commons (ملكية عامة / CC0 / CC BY / CC BY-SA) — بدون صور مولّدة توحي بحدث حقيقي.
// الصورة تمثل «الموضوع» (مبنى الفيدرالي، سبائك الذهب، حقول النفط…) وليست صورة من الحدث نفسه، وكل صورة تنطبع عليها نسبتها لصاحبها ورخصتها.
import { BG_LIB } from "./bglib.mjs";

export const BG_BASE = "https://albashafx.com/media/radar/bg/";
export const BG_CATS = {
  trump: "ترامب", whitehouse: "البيت الأبيض", fed: "الاحتياطي الفيدرالي", ecb: "المركزي الأوروبي", cb: "بنك إنجلترا والبنوك المركزية",
  gold_up: "الذهب (صعود)", gold_down: "الذهب (هبوط)", usd: "الدولار", markets: "الأسواق والأسهم", oil: "النفط", crypto: "العملات الرقمية",
  war: "الحروب والتوترات", inflation: "التضخم والأسعار", jobs: "الوظائف الأمريكية", breaking: "عاجل عام",
};
const LIB = BG_LIB.map(([id, cat, artist, license]) => ({ id, cat, artist, license, file: id + ".jpg" }));
export const bgByCat = cat => LIB.filter(x => x.cat === cat);
/** الخلفيات القريبة من خلفية معينة (نفس الفئة ونفس المصوّر) */
export const bgSiblings = id => { const b = LIB.find(x => x.id === id); return b ? LIB.filter(x => x.cat === b.cat && x.artist === b.artist).map(x => x.id) : []; };

// القواعد مرتبة: أول تطابق يفوز. النص = العنوان العربي + الإنجليزي الأصلي + المواضيع.
const RULES = [
  ["ecb", /\bECB\b|European Central Bank|Lagarde|المركزي الأوروبي|البنك المركزي الأوروبي|لاغارد/i],
  ["fed", /\bFed\b|FOMC|Federal Reserve|Powell|الفيدرالي|الاحتياطي|باول/i],
  ["cb", /Bank of England|\bBoE\b|Bank of Japan|\bBoJ\b|Bank of Canada|\bRBA\b|\bSNB\b|PBOC|central bank|بنك إنجلترا|بنك اليابان|بنك كندا|المركزي|البنوك المركزية/i],
  ["oil", /\bOPEC\b|crude|\bWTI\b|Brent|oil|أوبك|النفط|الخام|برنت/i],
  ["crypto", /bitcoin|\bBTC\b|crypto|ethereum|بيتكوين|البيتكوين|العملات الرقمية|كريبتو/i],
  ["war", /\bwar\b|missile|strike[sd]?\b|attack|military|troops|Iran|Israel|Ukraine|Russia|Hormuz|Houthi|sanction|حرب|صاروخ|ضرب|هجوم|عسكري|إيران|إسرائيل|أوكرانيا|روسيا|هرمز|الحوثي|عقوبات|توتر/i],
  ["inflation", /\bCPI\b|\bPCE\b|\bPPI\b|inflation|prices index|التضخم|أسعار المستهلكين|أسعار المنتجين/i],
  ["jobs", /payroll|\bNFP\b|jobless|unemployment|jobs|labor|employment|الوظائف|البطالة|إعانة|سوق العمل|الرواتب/i],
  ["usd", /dollar|\bDXY\b|Treasury|yields?\b|الدولار|السندات|العوائد|الخزانة/i],
  ["markets", /stocks?|Nasdaq|S&P|Dow|equities|Wall Street|الأسهم|ناسداك|داو|وول ستريت|الأسواق/i],
];

const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
/** يحدد فئة الخلفية: القالب أولاً (ترامب/الذهب)، بعدين نص الخبر، وإلا الافتراضي للقالب */
export function bgCategory({ template, text = "", up = null } = {}) {
  if (template === "trump") return "trump";
  if (template === "gold_up") return "gold_up";
  if (template === "gold_down") return "gold_down";
  if (template === "trump_said") return "trump";
  if (template === "why_up") return "gold_up";
  if (template === "why_down") return "gold_down";
  if (template === "gold_15m" || template === "gold_today") return up === false ? "gold_down" : "gold_up";
  if (template === "challenge" || template === "analysts_vs") return up === false ? "gold_down" : "gold_up";
  for (const [cat, re] of RULES) if (re.test(text)) return cat;
  return { breaking: "breaking", fed: "fed", economy: "jobs", whales: "markets", daily_wrap: "markets", week_ahead: "usd", markets_perf: "markets", world_map: "markets", now: "breaking", week_top: "markets", pre_event: "usd", reaction: "markets", vs_actual: "jobs", fact_check: "breaking" }[template] || "breaking";
}
/**
 * يرجع خلفية: {id, cat, file, url, credit}. key يحدد التدوير (مثلاً معرف الخبر) حتى نفس الخبر ياخذ نفس الصورة دائماً،
 * والأخبار المختلفة من نفس الفئة تتوزع على صور مختلفة. avoid = معرفات استُخدمت مؤخراً (نتجنب التكرار المتتالي).
 */
export function pickBackground({ template, text = "", up = null, key = "", avoid = [] } = {}) {
  let cat = bgCategory({ template, text, up });
  let pool = bgByCat(cat);
  if (!pool.length) { cat = "breaking"; pool = bgByCat(cat); }
  // منع الخلفيات المتقاربة: صور نفس المصوّر بنفس الفئة غالباً لقطات متشابهة، فنتجنب «أخواتها» همين
  const av = new Set(avoid), sib = new Set(LIB.filter(x => av.has(x.id)).map(x => x.cat + "|" + x.artist));
  let fresh = pool.filter(x => !av.has(x.id) && !sib.has(x.cat + "|" + x.artist));
  if (!fresh.length) fresh = pool.filter(x => !av.has(x.id));
  if (!fresh.length && cat === "trump") fresh = bgByCat("whitehouse").filter(x => !av.has(x.id));   // كل صور ترامب استُخدمت مؤخراً → البيت الأبيض
  const list = fresh.length ? fresh : pool;
  const b = list[hash(key || text || template) % list.length];
  return { ...b, cat, url: BG_BASE + b.file, credit: creditLine(b) };
}
export const creditLine = b => `Photo: ${b.artist} · ${b.license} · Wikimedia Commons`;
