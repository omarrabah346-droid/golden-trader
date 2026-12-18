// VEXORA · رادار السوق · تصنيف الأهمية، الأسواق المتأثرة، مواضيع ترامب، السيناريوهات (بدون جزم بالاتجاه)
import { tokens, isOpinion } from "./text.mjs";

export const LEVELS = {
  critical: { icon: "🔴", ar: "عاجل جداً", rank: 4 },
  high: { icon: "🟠", ar: "تأثير مرتفع", rank: 3 },
  medium: { icon: "🟡", ar: "تأثير متوسط", rank: 2 },
  analysis: { icon: "🔵", ar: "تحليل اقتصادي", rank: 1 },
  general: { icon: "⚪", ar: "خبر عام", rank: 0 },
};

// كلمات بثلاث لغات (en/ar/ru). وزن أعلى = أثر أكبر على الأسواق
const TOPICS = [
  { k: "rates", w: 3, re: /\b(rate (decision|hike|cut)|raises? (the )?(policy |interest )?rate|cuts? (the )?(policy |interest )?rate|basis points|fomc statement|monetary policy (statement|decisions?|summary)|bank rate|policy rate|interest rates? (unchanged|on hold))\b|(سعر الفائدة|أسعار الفائدة|نقطة أساس|يرفع الفائدة|يخفض الفائدة|قرار الفائدة)|(ключев\w* ставк|базисн\w* пункт|повышени\w* ставк|снижени\w* ставк)/i },
  { k: "cpi", w: 3, re: /\b(cpi|consumer price|inflation|pce)\b|(التضخم|أسعار المستهلك)|(инфляц|потребительск\w* цен)/i },
  { k: "jobs", w: 3, re: /\b(nonfarm|payrolls|employment situation|jobless|unemployment rate)\b|(الوظائف|البطالة|الرواتب غير الزراعية)|(безработиц|занятост)/i },
  { k: "gdp", w: 2, re: /\b(gdp|gross domestic|recession)\b|(الناتج المحلي|ركود)|(ввп|рецесси)/i },
  { k: "tariffs", w: 3, re: /\b(tariffs?|trade war|duties|import tax)\b|(رسوم جمركية|الرسوم الجمركية|حرب تجارية)|(пошлин|торгов\w* войн)/i },
  { k: "war", w: 3, re: /\b(war|missile|strike[sd]?|attack(s|ed)?|invasion|ceasefire|military)\b|(حرب|صاروخ|هجوم|غارة|اجتياح|وقف إطلاق النار|عسكري)|(войн|ракет|удар|атак|перемири)/i },
  { k: "oil", w: 2, re: /\b(oil|crude|brent|wti|opec)\b|(النفط|برنت|أوبك)|(нефт|брент|опек)/i },
  { k: "gold", w: 2, re: /\b(gold|xau|bullion|precious metals?)\b|(الذهب|المعدن الأصفر|المعادن الثمينة)|(золот|драгметалл)/i },
  { k: "usd", w: 2, re: /\b(dollar|usd|dxy|treasur(y|ies)|yields?)\b|(الدولار|السندات|العوائد)|(доллар|трежерис|доходност)/i },
  { k: "cb", w: 2, re: /\b(federal reserve|fed|ecb|bank of england|boe|bank of japan|boj|pboc|central bank|lagarde|powell|bailey|ueda)\b|(الفيدرالي|الاحتياطي|المركزي|باول|لاغارد)|(фрс|ецб|центробанк|цб рф|банк росси|набиуллин)/i },
  { k: "crypto", w: 1, re: /\b(bitcoin|btc|crypto|ethereum)\b|(بيتكوين|العملات المشفرة|الرقمية)|(биткоин|крипт)/i },
  { k: "stocks", w: 1, re: /\b(s&p|nasdaq|dow|stocks?|equities|shares)\b|(الأسهم|المؤشرات|ناسداك|داو)|(акци|индекс|мосбирж)/i },
  { k: "sanctions", w: 2, re: /\b(sanctions?|embargo)\b|(عقوبات|حظر)|(санкци|эмбарго)/i },
];
const URGENT_ACT = /\b(raises?|cuts?|hikes?|holds?|maintain(s|ed)?|leaves? .* unchanged|decisions?|announces?|declares?|imposes?|launch(es|ed)|strikes?|attack(s|ed)?|halts?|bans?)\b|(يرفع|يخفض|يثبت|يعلن|يفرض|يهاجم|يضرب|يوقف|قرر|أعلن)|(повысил|снизил|сохранил|объявил|ввел|ударил|атаковал)/i;

export function topicsOf(item) {
  const txt = `${item.title || ""} ${item.title_en || ""} ${item.desc || ""}`;
  return TOPICS.filter(t => t.re.test(txt)).map(t => t.k);
}
/** الأسواق اللي ممكن تتأثر (حسب المواضيع، مو توقّع اتجاه) */
export function marketsOf(item, topics = topicsOf(item)) {
  const m = new Set(), add = (...x) => x.forEach(y => m.add(y));
  for (const t of topics) {
    if (["rates", "cpi", "jobs", "gdp", "cb"].includes(t)) add("gold", "usd", "us_indices");
    if (t === "tariffs") add("usd", "us_indices", "gold", "cny");
    if (t === "war") add("gold", "oil", "us_indices");
    if (t === "oil") add("oil", "cad");
    if (t === "gold") add("gold");
    if (t === "usd") add("usd", "gold");
    if (t === "crypto") add("btc");
    if (t === "stocks") add("us_indices");
    if (t === "sanctions") add("oil", "gold", "rub");
  }
  const txt = `${item.title} ${item.desc || ""}`;
  if (/\b(ecb|euro|eur)\b|(اليورو|الأوروبي)|(евро|ецб)/i.test(txt)) m.add("eur");
  if (/\b(boe|sterling|pound|gbp)\b|(الاسترليني|بنك إنجلترا)/i.test(txt)) m.add("gbp");
  if (/\b(boj|yen|jpy)\b|(الين|بنك اليابان)/i.test(txt)) m.add("jpy");
  if (/(рубл|ruble|الروبل|цб рф|банк росси)/i.test(txt)) m.add("rub");
  return [...m];
}
export const MARKET_AR = { gold: "🥇 الذهب", usd: "💵 الدولار", us_indices: "📈 المؤشرات الأمريكية", oil: "🛢 النفط", eur: "💶 اليورو", gbp: "💷 الإسترليني",
  jpy: "💴 الين", cny: "🇨🇳 اليوان", cad: "🇨🇦 الدولار الكندي", btc: "₿ البيتكوين", rub: "🇷🇺 الروبل" };

/**
 * مستوى الأهمية. «عاجل جداً» بس إذا: موضوع ثقيل + فعل/قرار فعلي + الخبر طازج (<45 دقيقة) + مصدر رسمي أو مؤكد.
 * التحليل والرأي ينزل «تحليل اقتصادي» مهما كان موضوعه.
 */
export function impactOf(item, { verify = "reported", now = Date.now(), topics = topicsOf(item) } = {}) {
  if (isOpinion(item) && verify !== "official") return "analysis";
  const score = topics.reduce((s, k) => s + (TOPICS.find(t => t.k === k)?.w || 0), 0);
  const age = (now - (Date.parse(item.date) || now)) / 6e4;
  const heavy = topics.some(k => ["rates", "cpi", "jobs", "tariffs", "war"].includes(k));
  const act = URGENT_ACT.test(`${item.title} ${item.title_en || ""}`);
  const trusted = verify === "official" || verify === "confirmed";
  if (heavy && act && age <= 45 && trusted) return "critical";
  if (verify === "rumor" || verify === "unverified") return score >= 3 ? "medium" : "general";
  if (score >= 5 || (heavy && act)) return "high";
  if (score >= 2) return "medium";
  return "general";
}

/** تبويب الرادار اللي ينعرض بيه الخبر */
export function tabOf(item, { sourceGroup, topics = topicsOf(item), level } = {}) {
  if (sourceGroup === "trump") return "trump";
  if (sourceGroup === "ru") return "ru_analysts";
  if (sourceGroup === "cb" || topics.includes("cb") && /federal reserve|ecb|bank of|central bank|المركزي|الفيدرالي|центробанк|банк росси/i.test(item.title)) return "central_banks";
  if (level === "critical") return "breaking";
  if (topics.includes("gold")) return "gold";
  if (level === "analysis") return "ai_analysis";
  return "world";
}

/** مواضيع ترامب اللي طلبها المالك */
export const TRUMP_TOPICS = {
  tariffs: /\b(tariffs?|duties|trade)\b/i, china: /\b(china|chinese|xi)\b/i, russia: /\b(russia|putin|ukraine)\b/i, iran: /\biran/i,
  war: /\b(war|military|strike|missile|troops)\b/i, fed: /\b(fed|federal reserve|powell)\b/i, dollar: /\b(dollar|currency)\b/i,
  rates: /\b(interest rates?|rates)\b/i, oil: /\b(oil|gas|energy|drill)\b/i, gold: /\bgold\b/i,
};
export const TRUMP_AR = { tariffs: "الرسوم الجمركية", china: "الصين", russia: "روسيا", iran: "إيران", war: "الحروب", fed: "الفيدرالي", dollar: "الدولار", rates: "أسعار الفائدة", oil: "النفط", gold: "الذهب" };
export function trumpTopics(text) { return Object.entries(TRUMP_TOPICS).filter(([, re]) => re.test(text)).map(([k]) => k); }
/** تصريح ترامب يستاهل تنبيه؟ لازم يمس موضوع سوق واحد على الأقل */
export const trumpMarketRelevant = text => trumpTopics(text).length > 0;

/** سيناريوهات شرطية (إذا… ممكن…) — ما نجزم بالاتجاه أبداً */
export function scenarios(topics) {
  const S = [];
  if (topics.includes("rates") || topics.includes("cb")) S.push("إذا فهم السوق القرار تشديداً أكثر من المتوقع: ممكن يقوى الدولار ويضغط على الذهب.", "إذا فُهم تيسيراً أو حذراً: ممكن يضعف الدولار ويستفيد الذهب.");
  if (topics.includes("cpi")) S.push("تضخم أعلى من المتوقع: يرفع احتمال فائدة أعلى لفترة أطول.", "تضخم أقل من المتوقع: يقوّي توقعات التخفيض.");
  if (topics.includes("jobs")) S.push("بيانات وظائف قوية: تدعم الدولار عادة.", "بيانات ضعيفة: ترفع رهانات التخفيض.");
  if (topics.includes("tariffs")) S.push("تصعيد تجاري: يزيد الطلب على الملاذات وممكن يضغط على الأسهم.", "تهدئة أو استثناءات: تخفف الضغط.");
  if (topics.includes("war")) S.push("توسّع التوتر: يدعم الذهب والنفط عادة.", "تهدئة: ممكن ترجع الأسواق لمستوياتها.");
  if (topics.includes("oil") && !topics.includes("war")) S.push("أي قرار بالإنتاج ينعكس أول شي على النفط والعملات المرتبطة بيه.");
  return S.slice(0, 3);
}
