// VEXORA · رادار السوق · حارس فصل المسارات: قناة الأخبار للأخبار والمعلومات والتفاعل فقط.
// يمنع نهائياً وصول أي رسالة صفقات/توصيات/نتائج تداول لقناة الرادار، حتى لو صار خطأ بالإعدادات:
//   1) حسب النوع: أنواع الصفقات ممنوعة بالاسم (قائمة سوداء) + لازم النوع يكون من قائمة المسموح (قائمة بيضاء).
//   2) حسب المحتوى: أنماط الدخول/الأهداف/الوقف/التأمين/الأرباح بالـR/نسب النجاح/VIP/الناسخ/ملخص الصفقات.
//   3) حسب الوجهة: قناة الرادار ما تكون أبداً وحدة من قنوات التوصيات، وقنوات التوصيات ما تستلم من الرادار.
// ملاحظة: هذا الحارس يخص مسار الرادار فقط؛ ما يغيّر شي بقنوات التوصيات أو آلية إرسال نتائجها.

/** الأنواع المسموح نشرها بقناة الرادار */
export const ALLOWED_KINDS = new Set([
  "news", "breaking", "trump", "trump_said", "now", "why_up", "why_down", "gold_move", "gold_15m", "gold_today", "gold_radar", "pre_event", "reaction",
  "world_map", "week_top", "fact_check", "vs_actual", "us_data", "agenda", "next_day", "upcoming", "london_open", "ny_open", "markets_move", "markets_perf", "morning",
  "daily_wrap", "weekly_wrap", "whales", "analysts", "quiz", "quiz_answer", "challenge", "challenge_result", "pre_ny", "impact_poll", "poll_result", "slot",
]);
/** أنواع الصفقات: ممنوعة حتى لو انضافت للمسموح بالغلط */
export const FORBIDDEN_KINDS = new Set(["results", "signal", "signals", "trade", "trades", "trade_result", "trade_results", "tp_hit", "sl_hit", "breakeven", "vip", "copier",
  "daily_summary", "weekly_summary", "signal_summary", "performance", "ranking", "analyst_ranking", "win_rate"]);
/** قوالب الصور الممنوعة بقناة الرادار */
export const FORBIDDEN_TEMPLATES = new Set(["results"]);

// أنماط المحتوى (عربي/إنجليزي). مصممة حتى ما تمسك الأسئلة التعليمية العامة (مثل «شنو وظيفة وقف الخسارة؟»): تحتاج رقم/سعر أو مصطلح صفقات صريح.
const N = "[0-9٠-٩][0-9٠-٩.,]*";
const PATTERNS = [
  ["دخول بسعر", new RegExp(`(نقطة|منطقة|سعر)\\s*(ال)?دخول\\s*[:：]?\\s*${N}|\\bentry\\s*(price|zone)?\\s*[:@]?\\s*${N}`, "i")],
  ["هدف بسعر", new RegExp(`(ال)?(هدف|أهداف|الهدف)\\s*(الأول|الثاني|الثالث|[0-9٠-٩])?\\s*[:：]\\s*${N}|\\bTP\\s*[0-9]?\\s*[:@=]?\\s*${N}|take\\s*profit\\s*[:@]?\\s*${N}`, "i")],
  ["وقف بسعر", new RegExp(`(ال)?(وقف|ستوب)\\s*(ال)?(خسارة)?\\s*[:：]\\s*${N}|\\bSL\\s*[:@=]?\\s*${N}|stop\\s*loss\\s*[:@]?\\s*${N}`, "i")],
  ["تأمين صفقة", /تأمين\s*(ال)?صفق|نقل\s*(ال)?وقف\s*(إلى|لـ?)\s*(ال)?دخول|\bbreak\s*-?even\b|\bBE\b\s*✅/i],
  ["نتيجة بالـR", /[+−-]\s*[0-9]+(\.[0-9]+)?\s*R\b/],
  ["نقاط/بيبس ربح", /[+−-]\s*[0-9]+\s*(نقطة|نقاط|pips?\b)/i],
  ["نسبة نجاح", /(نسبة|معدل)\s*(ال)?(نجاح|فوز|ربح)\s*(ال)?(استراتيجي|صفقات|توصيات)?[^\n]{0,20}[0-9]+\s*%|\bwin\s*rate\b/i],
  ["نتائج صفقات", /(نتائج|ملخص|حصيلة|سجل)\s*(ال)?(صفقات|توصيات|إشارات)|(صفقات|توصيات)\s*(ال)?(يوم|أسبوع|شهر)\s*[:：]|صفقة\s*(رابحة|خاسرة)/],
  ["توصية شراء/بيع", new RegExp(`(توصية|إشارة|اشارة)\\s*(شراء|بيع)|\\b(buy|sell)\\s*(now|signal|limit|stop)\\b|(اشتري|بيع)\\s*(الآن|هسه|من)\\s*${N}`, "i")],
  ["VIP/الناسخ", /\bVIP\b|الناسخ|نسخ\s*الصفقات|copy\s*trad|\bcopier\b/i],
  ["أرباح/خسائر الصفقات", /(أرباح|خسائر|ربح|خسارة)\s*(ال)?(صفقة|صفقات|توصية|توصيات|القناة|المشتركين)/],
  ["ترتيب المحللين", /ترتيب\s*(ال)?محللين|أفضل\s*(ال)?محللين\s*(حسب|بال)\s*(ال)?(نتائج|أرباح)/],
];

/** يفحص نص منشور (HTML أو نص). يرجع {ok, why[]} */
export function contentGuard(text) {
  const t = String(text || "").replace(/<[^>]+>/g, " ").replace(/&[a-z]+;/g, " ");
  const why = PATTERNS.filter(([, re]) => re.test(t)).map(([n]) => n);
  return { ok: !why.length, why };
}
/** فحص كامل لمنشور قبل الإرسال لقناة الرادار: النوع + القالب + النص + نص الأزرار + الاستطلاع + بيانات الصورة */
export function radarGuard(post) {
  const kind = String(post?.kind || ""), why = [];
  const base = kind.replace(/^slot:/, "");
  if (FORBIDDEN_KINDS.has(base)) why.push(`نوع ممنوع: ${base}`);
  else if (!ALLOWED_KINDS.has(base)) why.push(`نوع غير معروف: ${base}`);
  if (post?.template && FORBIDDEN_TEMPLATES.has(post.template)) why.push(`قالب ممنوع: ${post.template}`);
  const parts = [post?.body_html ?? post?.html, JSON.stringify(post?.kb || ""), post?.poll ? [post.poll.question, ...(post.poll.options || []), post.poll.explanation].join("\n") : "",
    post?.data ? JSON.stringify(post.data, (k, v) => (k === "series" ? undefined : v)) : ""];
  for (const p of parts) why.push(...contentGuard(p).why);
  return { ok: !why.length, why: [...new Set(why)] };
}
/** الوجهة: قناة الرادار لازم تختلف عن كل قنوات التوصيات/VIP/الناسخ (مقارنة بعد التطبيع) */
const norm = c => String(c || "").trim().toLowerCase().replace(/^https?:\/\/t\.me\//, "@").replace(/^@?/, c && /^-?\d+$/.test(String(c).trim()) ? "" : "@");
export function destinationGuard(radarChat, signalChats = []) {
  const r = norm(radarChat); if (!r || r === "@") return { ok: false, why: "قناة الرادار غير محددة" };
  const bad = (signalChats || []).filter(Boolean).map(norm).filter(x => x === r);
  return bad.length ? { ok: false, why: "قناة الرادار مسجّلة كقناة توصيات — النشر موقوف" } : { ok: true };
}
