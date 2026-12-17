// نسخة مبنية تلقائياً من radar/core بـ radar/build-edge.mjs — لا تعدّلها يدوياً
// core-sha256: 29104d96d05de1a3

// radar/core/feeds.mjs
var ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "\u2026", mdash: "\u2014", ndash: "\u2013", rsquo: "\u2019", lsquo: "\u2018", rdquo: "\u201D", ldquo: "\u201C" };
function decodeEntities(s) {
  return String(s || "").replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === "#") {
      const n2 = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return isFinite(n2) ? String.fromCodePoint(n2) : m;
    }
    return ENT[e.toLowerCase()] ?? m;
  });
}
var cdata = (s) => String(s || "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
function stripHtml(s) {
  return decodeEntities(cdata(s).replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|li|h\d)>/gi, "\n").replace(/<[^>]+>/g, " ")).replace(/[ \t\u00a0]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}
function tag(block, names) {
  for (const n2 of names) {
    const re = new RegExp(`<${n2}(?:\\s[^>]*)?>([\\s\\S]*?)</${n2}>`, "i"), m = re.exec(block);
    if (m) return m[1];
  }
  return "";
}
function attrLink(block) {
  const all = [...block.matchAll(/<link\b([^>]*?)\/?>/gi)].map((m) => m[1]);
  for (const a of all) {
    const h = /href="([^"]+)"/i.exec(a);
    const rel = /rel="([^"]+)"/i.exec(a);
    if (h && (!rel || rel[1] === "alternate")) return h[1];
  }
  return "";
}
function parseDate(s) {
  const t = Date.parse(String(s || "").trim());
  return isFinite(t) ? new Date(t).toISOString() : null;
}
function parseFeed(xml, { limit = 30 } = {}) {
  const s = String(xml || "").replace(/^\uFEFF/, "");
  const blocks = [...s.matchAll(/<(item|entry)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/gi)].map((m) => m[2]).slice(0, limit);
  return blocks.map((b) => {
    const title = stripHtml(tag(b, ["title"])).replace(/\s+/g, " ");
    let link = decodeEntities(cdata(tag(b, ["link"])).trim()) || attrLink(b);
    const guid = decodeEntities(cdata(tag(b, ["guid", "id"])).trim());
    if (!link && /^https?:/.test(guid)) link = guid;
    const date = parseDate(cdata(tag(b, ["pubDate", "dc:date", "published", "updated", "a10:updated"])));
    const desc = stripHtml(tag(b, ["description", "summary", "content:encoded", "content"])).slice(0, 2e3);
    return { title, link: link.trim(), date, desc, guid: guid || link };
  }).filter((x) => x.title || x.desc);
}
function parseTelegram(html, { limit = 20 } = {}) {
  const s = String(html || "");
  const parts = s.split(/<div class="tgme_widget_message_wrap/).slice(1);
  const out = [];
  for (const p of parts) {
    const post = /data-post="([^"]+)"/.exec(p)?.[1];
    if (!post) continue;
    const ti = p.indexOf('class="tgme_widget_message_text');
    let text = "";
    if (ti >= 0) {
      const st = p.indexOf(">", ti) + 1, end = p.indexOf('<div class="tgme_widget_message_footer', st);
      text = stripHtml(p.slice(st, end > 0 ? end : st + 8e3));
    }
    text = text.replace(/\n?(views|просмотров)\s*$/i, "").trim();
    const date = parseDate(/<time datetime="([^"]+)"/.exec(p)?.[1]);
    const views = /tgme_widget_message_views">([^<]+)</.exec(p)?.[1] || null;
    const hasPhoto = /tgme_widget_message_photo/.test(p);
    out.push({ title: text.split("\n")[0].slice(0, 200), desc: text.slice(0, 4e3), link: "https://t.me/" + post, guid: "tg:" + post, date, views: parseViews(views), photo: hasPhoto });
  }
  return out.slice(-limit);
}
function parseViews(v) {
  if (!v) return null;
  const m = /^([\d.]+)\s*([KM]?)/i.exec(v.trim());
  if (!m) return null;
  return Math.round(+m[1] * (m[2].toUpperCase() === "K" ? 1e3 : m[2].toUpperCase() === "M" ? 1e6 : 1));
}
function parseSource(kind, body, opts) {
  if (kind === "tg") return parseTelegram(body, opts);
  if (kind === "rss") return parseFeed(body, opts);
  if (kind === "json") {
    try {
      return JSON.parse(body);
    } catch (_) {
      return [];
    }
  }
  return [];
}

// radar/core/text.mjs
function detectLang(text) {
  const s = String(text || "");
  const c = (re) => (s.match(re) || []).length;
  const ar = c(/[\u0600-\u06FF]/g), ru = c(/[\u0400-\u04FF]/g), lat = c(/[A-Za-z]/g), zh = c(/[\u4E00-\u9FFF]/g), ja = c(/[\u3040-\u30FF]/g);
  const tot = ar + ru + lat + zh + ja;
  if (!tot) return "other";
  const best = Object.entries({ ar, ru, en: lat, zh, ja }).sort((a, b) => b[1] - a[1])[0];
  if (best[0] === "zh" && ja > 0) return "ja";
  return best[1] / tot >= 0.35 ? best[0] : "other";
}
var STOP = new Set("the a an of to in on for and or with by from at as is are was were be been has have had will would its it this that after over amid vs says said \u0641\u064A \u0645\u0646 \u0639\u0644\u0649 \u0625\u0644\u0649 \u0627\u0644\u0649 \u0639\u0646 \u0645\u0639 \u0628\u0639\u062F \u0642\u0628\u0644 \u0623\u0646 \u0627\u0646 \u0647\u0630\u0627 \u0647\u0630\u0647 \u0627\u0644\u062A\u064A \u0627\u0644\u0630\u064A \u0648 \u0623\u0648 \u0627\u0648 \u0645\u0627 \u0644\u0627 \u0642\u062F \u0643\u0627\u0646 \u0643\u0627\u0646\u062A \u064A\u0643\u0648\u0646 \u062D\u0648\u0644 \u062E\u0644\u0627\u0644 \u0639\u0628\u0631 \u0628\u064A\u0646 \u0438 \u0432 \u043D\u0430 \u0441 \u043F\u043E \u0437\u0430 \u043E\u0442 \u0434\u043B\u044F \u0447\u0442\u043E \u043A\u0430\u043A \u044D\u0442\u043E \u043D\u0435 \u043A \u043E \u043E\u0431 \u0438\u0437 \u0434\u043E \u043F\u0440\u0438 \u043F\u043E\u0441\u043B\u0435".split(/\s+/));
var AR_NORM = (s) => s.replace(/[إأآا]/g, "\u0627").replace(/ى/g, "\u064A").replace(/ة/g, "\u0647").replace(/[\u064B-\u065F\u0670]/g, "").replace(/ـ/g, "");
var SYN = {
  // نفس المعنى بأكثر من لغة → رمز واحد (يساعد يكشف التكرار بين لغتين بعد الترجمة)
  fed: "FED",
  "fomc": "FED",
  "\u0627\u0644\u0641\u064A\u062F\u0631\u0627\u0644\u064A": "FED",
  "\u0627\u0644\u0627\u062D\u062A\u064A\u0627\u0637\u064A": "FED",
  "\u0444\u0440\u0441": "FED",
  "federal": "FED",
  ecb: "ECB",
  "\u0627\u0644\u0645\u0631\u0643\u0632\u064A_\u0627\u0644\u0627\u0648\u0631\u0648\u0628\u064A": "ECB",
  "\u0435\u0446\u0431": "ECB",
  boe: "BOE",
  boj: "BOJ",
  pboc: "PBOC",
  gold: "GOLD",
  "\u0627\u0644\u0630\u0647\u0628": "GOLD",
  "\u0630\u0647\u0628": "GOLD",
  "\u0437\u043E\u043B\u043E\u0442\u043E": "GOLD",
  "\u0437\u043E\u043B\u043E\u0442\u0430": "GOLD",
  xau: "GOLD",
  xauusd: "GOLD",
  oil: "OIL",
  "\u0627\u0644\u0646\u0641\u0637": "OIL",
  "\u043D\u0435\u0444\u0442\u044C": "OIL",
  brent: "OIL",
  wti: "OIL",
  opec: "OPEC",
  "\u0627\u0648\u0628\u0643": "OPEC",
  dollar: "USD",
  "\u0627\u0644\u062F\u0648\u0644\u0627\u0631": "USD",
  "\u0434\u043E\u043B\u043B\u0430\u0440": "USD",
  usd: "USD",
  inflation: "CPI",
  cpi: "CPI",
  "\u0627\u0644\u062A\u0636\u062E\u0645": "CPI",
  "\u0438\u043D\u0444\u043B\u044F\u0446\u0438\u044F": "CPI",
  tariff: "TARIFF",
  tariffs: "TARIFF",
  "\u0627\u0644\u0631\u0633\u0648\u0645": "TARIFF",
  "\u0631\u0633\u0648\u0645": "TARIFF",
  "\u043F\u043E\u0448\u043B\u0438\u043D\u044B": "TARIFF",
  hike: "HIKE",
  raises: "HIKE",
  "\u064A\u0631\u0641\u0639": "HIKE",
  "\u0631\u0641\u0639": "HIKE",
  "\u043F\u043E\u0432\u044B\u0448\u0435\u043D\u0438\u0435": "HIKE",
  cut: "CUT",
  cuts: "CUT",
  "\u064A\u062E\u0641\u0636": "CUT",
  "\u062E\u0641\u0636": "CUT",
  "\u0441\u043D\u0438\u0436\u0435\u043D\u0438\u0435": "CUT",
  trump: "TRUMP",
  "\u062A\u0631\u0627\u0645\u0628": "TRUMP",
  "\u0442\u0440\u0430\u043C\u043F": "TRUMP",
  china: "CHINA",
  "\u0627\u0644\u0635\u064A\u0646": "CHINA",
  "\u043A\u0438\u0442\u0430\u0439": "CHINA",
  russia: "RUSSIA",
  "\u0631\u0648\u0633\u064A\u0627": "RUSSIA",
  "\u0440\u043E\u0441\u0441\u0438\u044F": "RUSSIA",
  iran: "IRAN",
  "\u0627\u064A\u0631\u0627\u0646": "IRAN",
  "\u0438\u0440\u0430\u043D": "IRAN",
  bitcoin: "BTC",
  "\u0628\u064A\u062A\u0643\u0648\u064A\u0646": "BTC",
  "\u0431\u0438\u0442\u043A\u043E\u0438\u043D": "BTC",
  btc: "BTC"
};
var PHRASES = [
  [/european central bank|البنك المركزي الأوروبي|المركزي الأوروبي|европейский центральный банк/g, " ecb "],
  [/federal reserve|الاحتياطي الفيدرالي|федеральн\S* резервн\S* систем\S*/g, " fed "],
  [/bank of england|بنك إنجلترا|банк англии/g, " boe "],
  [/bank of japan|بنك اليابان|банк японии/g, " boj "],
  [/bank of canada|بنك كندا/g, " boc "],
  [/basis points?|نقطة أساس|نقاط أساس|базисн\S* пункт\S*|б\.п\./g, " bp "],
  [/(keeps?|leaves?|holds?|maintain(s|ed)?)( \S+){0,3} (rates?|unchanged)|يثبت|تثبيت|сохранил\S*/g, " HOLD "],
  [/interest rates?|policy rate|key rate|bank rate|سعر الفائدة|الفائدة|ключев\S* ставк\S*|ставк\S*/g, " rate "]
];
function tokens(text) {
  let s0 = String(text || "").toLowerCase();
  for (const [re, r] of PHRASES) s0 = s0.replace(re, r);
  const s = AR_NORM(s0).replace(/[^\p{L}\p{N}%.]+/gu, " ");
  const out = [];
  for (let w of s.split(/\s+/)) {
    w = w.replace(/^\.+|\.+$/g, "");
    if (!w || STOP.has(w)) continue;
    if (/^ال/.test(w) && w.length > 4 && !SYN[w]) w = w.slice(2);
    if (/^\d+(\.\d+)?%?$/.test(w)) {
      out.push("#" + w);
      continue;
    }
    if (w.length < 2) continue;
    if (/^[a-z]{4,}s$/.test(w) && !SYN[w]) w = w.slice(0, -1);
    out.push(SYN[w] || SYN["\u0627\u0644" + w] || (w === "HOLD" || w === "hold" ? "HOLD" : w));
  }
  return out;
}
function jaccard(a, b) {
  const A = new Set(a), B = new Set(b);
  if (!A.size || !B.size) return 0;
  let i = 0;
  for (const x of A) if (B.has(x)) i++;
  return i / (A.size + B.size - i);
}
function fingerprint(text) {
  const t = [...new Set(tokens(text))].sort().join(" ");
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) {
    h ^= t.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}
var INST = /* @__PURE__ */ new Set(["FED", "ECB", "boe", "boj", "boc", "PBOC", "OPEC"]);
var ACT = /* @__PURE__ */ new Set(["HIKE", "CUT", "HOLD"]);
function eventKey(text) {
  const tk = new Set(tokens(text));
  const inst = [...tk].filter((x) => INST.has(x)).sort(), act = [...tk].filter((x) => ACT.has(x)).sort();
  if (!inst.length || !act.length) return null;
  return inst.join("+") + ":" + act.join("+");
}
function sameStory(a, b, { thr = 0.42 } = {}) {
  const variants = (x) => [x.title, x.title_en, x.title_ar].filter(Boolean).map(tokens);
  const va = variants(a), vb = variants(b);
  let best = 0;
  for (const x of va) for (const y of vb) best = Math.max(best, jaccard(x, y));
  const nums = (x) => new Set(variants(x).flat().filter((t) => t[0] === "#"));
  const na = nums(a), nb = nums(b);
  const conflict = na.size && nb.size && ![...na].some((n2) => nb.has(n2));
  if (conflict) best *= 0.5;
  const ka = [a.title, a.title_en].filter(Boolean).map(eventKey).filter(Boolean), kb = [b.title, b.title_en].filter(Boolean).map(eventKey).filter(Boolean);
  const near = !a.date || !b.date || Math.abs(Date.parse(a.date) - Date.parse(b.date)) <= 12 * 36e5;
  const keyMatch = !conflict && near && ka.some((k) => kb.includes(k));
  return { same: best >= thr || keyMatch, score: +best.toFixed(3), key: keyMatch ? ka.find((k) => kb.includes(k)) : null };
}
function cluster(items, opts) {
  const groups = [];
  for (const it of [...items].sort((a, b) => (Date.parse(a.date) || 0) - (Date.parse(b.date) || 0))) {
    const g = groups.find((g2) => g2.items.some((x) => sameStory(x, it, opts).same));
    if (g) g.items.push(it);
    else groups.push({ items: [it] });
  }
  return groups.map((g) => ({ lead: g.items[0], items: g.items, sources: [...new Set(g.items.map((x) => x.source))] }));
}
function staleCheck(item, { now = Date.now(), maxAgeH = 24, seen = null } = {}) {
  const why = [];
  const t = Date.parse(item.date);
  if (!isFinite(t)) why.push("\u0628\u062F\u0648\u0646 \u062A\u0627\u0631\u064A\u062E \u0646\u0634\u0631");
  else if (now - t > maxAgeH * 36e5) why.push(`\u0645\u0646\u0634\u0648\u0631 \u0642\u0628\u0644 ${Math.round((now - t) / 36e5)} \u0633\u0627\u0639\u0629`);
  if (isFinite(t) && t - now > 2 * 36e5) why.push("\u062A\u0627\u0631\u064A\u062E \u0628\u0627\u0644\u0645\u0633\u062A\u0642\u0628\u0644");
  const yr = new Date(now).getUTCFullYear(), years = [...String(item.title + " " + (item.desc || "")).matchAll(/\b(19|20)\d{2}\b/g)].map((m) => +m[0]);
  if (years.length && Math.max(...years) < yr - 1) why.push(`\u064A\u062A\u0643\u0644\u0645 \u0639\u0646 ${Math.max(...years)}`);
  if (seen && seen.at && now - Date.parse(seen.at) > 24 * 36e5) why.push("\u0646\u0641\u0633 \u0627\u0644\u062E\u0628\u0631 \u0627\u0646\u0634\u0627\u0641 \u0642\u0628\u0644 \u0623\u0643\u062B\u0631 \u0645\u0646 \u064A\u0648\u0645");
  return { stale: why.length > 0 && !(why.length === 1 && why[0] === "\u0628\u062F\u0648\u0646 \u062A\u0627\u0631\u064A\u062E \u0646\u0634\u0631"), why };
}
var RUMOR = [
  /\b(reportedly|rumou?r|unconfirmed|sources? (say|said|told)|people familiar|according to (a )?source|could|may consider|is said to|leak(ed)?)\b/i,
  /(مصادر|غير مؤكد|شائع|يُقال|يقال|بحسب مصادر|تسريب|مصدر مطلع|نقلاً عن مصادر|قد يدرس)/,
  /(по данным источников|источники|слух|неподтвержд|инсайд|возможно)/i
];
var OPINION = [/\b(analysis|outlook|preview|forecast|could|might|expect|technical|chart|levels? to watch|opinion|column)\b/i, /(تحليل|توقعات|نظرة|مستويات|الفني|رأي)/, /(анализ|прогноз|обзор|технический|уровни|мнение)/i];
function verifyLevel(item, { tier = "media", sourcesCount = 1 } = {}) {
  const txt = `${item.title}
${item.desc || ""}`;
  const rumor = RUMOR.some((r) => r.test(txt));
  if (tier === "official" && !rumor) return "official";
  if (rumor) return sourcesCount >= 2 && tier !== "social" ? "reported" : "rumor";
  if (sourcesCount >= 2) return "confirmed";
  return tier === "social" ? "unverified" : "reported";
}
var isOpinion = (item) => OPINION.some((r) => r.test(`${item.title} ${item.desc || ""}`));
var VERIFY_AR = { official: "\u0645\u0635\u062F\u0631 \u0631\u0633\u0645\u064A", confirmed: "\u0645\u0624\u0643\u062F \u0645\u0646 \u0623\u0643\u062B\u0631 \u0645\u0646 \u0645\u0635\u062F\u0631", reported: "\u0645\u0646\u0642\u0648\u0644 \u0639\u0646 \u0645\u0635\u062F\u0631 \u0648\u0627\u062D\u062F", unverified: "\u063A\u064A\u0631 \u0645\u0648\u062B\u0651\u0642 \u0628\u0639\u062F", rumor: "\u0634\u0627\u0626\u0639\u0629 / \u063A\u064A\u0631 \u0645\u0624\u0643\u062F" };
var AD = /(#реклама|\bреклама\b|erid|промокод|партн[её]рск|реферальн|ib flex|forex4you|\bспонсор|подпишись на канал|розыгрыш|\b#ad\b|sponsored|promo code|referral|إعلان مدفوع|كود خصم|رابط إحالة)/i;
var isAd = (item) => AD.test(`${item.title || ""}
${item.desc || ""}`);

// radar/core/classify.mjs
var LEVELS = {
  critical: { icon: "\u{1F534}", ar: "\u0639\u0627\u062C\u0644 \u062C\u062F\u0627\u064B", rank: 4 },
  high: { icon: "\u{1F7E0}", ar: "\u062A\u0623\u062B\u064A\u0631 \u0645\u0631\u062A\u0641\u0639", rank: 3 },
  medium: { icon: "\u{1F7E1}", ar: "\u062A\u0623\u062B\u064A\u0631 \u0645\u062A\u0648\u0633\u0637", rank: 2 },
  analysis: { icon: "\u{1F535}", ar: "\u062A\u062D\u0644\u064A\u0644 \u0627\u0642\u062A\u0635\u0627\u062F\u064A", rank: 1 },
  general: { icon: "\u26AA", ar: "\u062E\u0628\u0631 \u0639\u0627\u0645", rank: 0 }
};
var TOPICS = [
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
  { k: "sanctions", w: 2, re: /\b(sanctions?|embargo)\b|(عقوبات|حظر)|(санкци|эмбарго)/i }
];
var URGENT_ACT = /\b(raises?|cuts?|hikes?|holds?|maintain(s|ed)?|leaves? .* unchanged|decisions?|announces?|declares?|imposes?|launch(es|ed)|strikes?|attack(s|ed)?|halts?|bans?)\b|(يرفع|يخفض|يثبت|يعلن|يفرض|يهاجم|يضرب|يوقف|قرر|أعلن)|(повысил|снизил|сохранил|объявил|ввел|ударил|атаковал)/i;
function topicsOf(item) {
  const txt = `${item.title || ""} ${item.title_en || ""} ${item.desc || ""}`;
  return TOPICS.filter((t) => t.re.test(txt)).map((t) => t.k);
}
function marketsOf(item, topics = topicsOf(item)) {
  const m = /* @__PURE__ */ new Set(), add = (...x) => x.forEach((y) => m.add(y));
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
var MARKET_AR = {
  gold: "\u{1F947} \u0627\u0644\u0630\u0647\u0628",
  usd: "\u{1F4B5} \u0627\u0644\u062F\u0648\u0644\u0627\u0631",
  us_indices: "\u{1F4C8} \u0627\u0644\u0645\u0624\u0634\u0631\u0627\u062A \u0627\u0644\u0623\u0645\u0631\u064A\u0643\u064A\u0629",
  oil: "\u{1F6E2} \u0627\u0644\u0646\u0641\u0637",
  eur: "\u{1F4B6} \u0627\u0644\u064A\u0648\u0631\u0648",
  gbp: "\u{1F4B7} \u0627\u0644\u0625\u0633\u062A\u0631\u0644\u064A\u0646\u064A",
  jpy: "\u{1F4B4} \u0627\u0644\u064A\u0646",
  cny: "\u{1F1E8}\u{1F1F3} \u0627\u0644\u064A\u0648\u0627\u0646",
  cad: "\u{1F1E8}\u{1F1E6} \u0627\u0644\u062F\u0648\u0644\u0627\u0631 \u0627\u0644\u0643\u0646\u062F\u064A",
  btc: "\u20BF \u0627\u0644\u0628\u064A\u062A\u0643\u0648\u064A\u0646",
  rub: "\u{1F1F7}\u{1F1FA} \u0627\u0644\u0631\u0648\u0628\u0644"
};
function impactOf(item, { verify = "reported", now = Date.now(), topics = topicsOf(item) } = {}) {
  if (isOpinion(item) && verify !== "official") return "analysis";
  const score = topics.reduce((s, k) => s + (TOPICS.find((t) => t.k === k)?.w || 0), 0);
  const age = (now - (Date.parse(item.date) || now)) / 6e4;
  const heavy = topics.some((k) => ["rates", "cpi", "jobs", "tariffs", "war"].includes(k));
  const act = URGENT_ACT.test(`${item.title} ${item.title_en || ""}`);
  const trusted = verify === "official" || verify === "confirmed";
  if (heavy && act && age <= 45 && trusted) return "critical";
  if (verify === "rumor" || verify === "unverified") return score >= 3 ? "medium" : "general";
  if (score >= 5 || heavy && act) return "high";
  if (score >= 2) return "medium";
  return "general";
}
function tabOf(item, { sourceGroup, topics = topicsOf(item), level } = {}) {
  if (sourceGroup === "trump") return "trump";
  if (sourceGroup === "ru") return "ru_analysts";
  if (sourceGroup === "cb" || topics.includes("cb") && /federal reserve|ecb|bank of|central bank|المركزي|الفيدرالي|центробанк|банк росси/i.test(item.title)) return "central_banks";
  if (level === "critical") return "breaking";
  if (topics.includes("gold")) return "gold";
  if (level === "analysis") return "ai_analysis";
  return "world";
}
var TRUMP_TOPICS = {
  tariffs: /\b(tariffs?|duties|trade)\b/i,
  china: /\b(china|chinese|xi)\b/i,
  russia: /\b(russia|putin|ukraine)\b/i,
  iran: /\biran/i,
  war: /\b(war|military|strike|missile|troops)\b/i,
  fed: /\b(fed|federal reserve|powell)\b/i,
  dollar: /\b(dollar|currency)\b/i,
  rates: /\b(interest rates?|rates)\b/i,
  oil: /\b(oil|gas|energy|drill)\b/i,
  gold: /\bgold\b/i
};
var TRUMP_AR = { tariffs: "\u0627\u0644\u0631\u0633\u0648\u0645 \u0627\u0644\u062C\u0645\u0631\u0643\u064A\u0629", china: "\u0627\u0644\u0635\u064A\u0646", russia: "\u0631\u0648\u0633\u064A\u0627", iran: "\u0625\u064A\u0631\u0627\u0646", war: "\u0627\u0644\u062D\u0631\u0648\u0628", fed: "\u0627\u0644\u0641\u064A\u062F\u0631\u0627\u0644\u064A", dollar: "\u0627\u0644\u062F\u0648\u0644\u0627\u0631", rates: "\u0623\u0633\u0639\u0627\u0631 \u0627\u0644\u0641\u0627\u0626\u062F\u0629", oil: "\u0627\u0644\u0646\u0641\u0637", gold: "\u0627\u0644\u0630\u0647\u0628" };
function trumpTopics(text) {
  return Object.entries(TRUMP_TOPICS).filter(([, re]) => re.test(text)).map(([k]) => k);
}
var trumpMarketRelevant = (text) => trumpTopics(text).length > 0;
function scenarios(topics) {
  const S = [];
  if (topics.includes("rates") || topics.includes("cb")) S.push("\u0625\u0630\u0627 \u0641\u0647\u0645 \u0627\u0644\u0633\u0648\u0642 \u0627\u0644\u0642\u0631\u0627\u0631 \u062A\u0634\u062F\u064A\u062F\u0627\u064B \u0623\u0643\u062B\u0631 \u0645\u0646 \u0627\u0644\u0645\u062A\u0648\u0642\u0639: \u0645\u0645\u0643\u0646 \u064A\u0642\u0648\u0649 \u0627\u0644\u062F\u0648\u0644\u0627\u0631 \u0648\u064A\u0636\u063A\u0637 \u0639\u0644\u0649 \u0627\u0644\u0630\u0647\u0628.", "\u0625\u0630\u0627 \u0641\u064F\u0647\u0645 \u062A\u064A\u0633\u064A\u0631\u0627\u064B \u0623\u0648 \u062D\u0630\u0631\u0627\u064B: \u0645\u0645\u0643\u0646 \u064A\u0636\u0639\u0641 \u0627\u0644\u062F\u0648\u0644\u0627\u0631 \u0648\u064A\u0633\u062A\u0641\u064A\u062F \u0627\u0644\u0630\u0647\u0628.");
  if (topics.includes("cpi")) S.push("\u062A\u0636\u062E\u0645 \u0623\u0639\u0644\u0649 \u0645\u0646 \u0627\u0644\u0645\u062A\u0648\u0642\u0639: \u064A\u0631\u0641\u0639 \u0627\u062D\u062A\u0645\u0627\u0644 \u0641\u0627\u0626\u062F\u0629 \u0623\u0639\u0644\u0649 \u0644\u0641\u062A\u0631\u0629 \u0623\u0637\u0648\u0644.", "\u062A\u0636\u062E\u0645 \u0623\u0642\u0644 \u0645\u0646 \u0627\u0644\u0645\u062A\u0648\u0642\u0639: \u064A\u0642\u0648\u0651\u064A \u062A\u0648\u0642\u0639\u0627\u062A \u0627\u0644\u062A\u062E\u0641\u064A\u0636.");
  if (topics.includes("jobs")) S.push("\u0628\u064A\u0627\u0646\u0627\u062A \u0648\u0638\u0627\u0626\u0641 \u0642\u0648\u064A\u0629: \u062A\u062F\u0639\u0645 \u0627\u0644\u062F\u0648\u0644\u0627\u0631 \u0639\u0627\u062F\u0629.", "\u0628\u064A\u0627\u0646\u0627\u062A \u0636\u0639\u064A\u0641\u0629: \u062A\u0631\u0641\u0639 \u0631\u0647\u0627\u0646\u0627\u062A \u0627\u0644\u062A\u062E\u0641\u064A\u0636.");
  if (topics.includes("tariffs")) S.push("\u062A\u0635\u0639\u064A\u062F \u062A\u062C\u0627\u0631\u064A: \u064A\u0632\u064A\u062F \u0627\u0644\u0637\u0644\u0628 \u0639\u0644\u0649 \u0627\u0644\u0645\u0644\u0627\u0630\u0627\u062A \u0648\u0645\u0645\u0643\u0646 \u064A\u0636\u063A\u0637 \u0639\u0644\u0649 \u0627\u0644\u0623\u0633\u0647\u0645.", "\u062A\u0647\u062F\u0626\u0629 \u0623\u0648 \u0627\u0633\u062A\u062B\u0646\u0627\u0621\u0627\u062A: \u062A\u062E\u0641\u0641 \u0627\u0644\u0636\u063A\u0637.");
  if (topics.includes("war")) S.push("\u062A\u0648\u0633\u0651\u0639 \u0627\u0644\u062A\u0648\u062A\u0631: \u064A\u062F\u0639\u0645 \u0627\u0644\u0630\u0647\u0628 \u0648\u0627\u0644\u0646\u0641\u0637 \u0639\u0627\u062F\u0629.", "\u062A\u0647\u062F\u0626\u0629: \u0645\u0645\u0643\u0646 \u062A\u0631\u062C\u0639 \u0627\u0644\u0623\u0633\u0648\u0627\u0642 \u0644\u0645\u0633\u062A\u0648\u064A\u0627\u062A\u0647\u0627.");
  if (topics.includes("oil") && !topics.includes("war")) S.push("\u0623\u064A \u0642\u0631\u0627\u0631 \u0628\u0627\u0644\u0625\u0646\u062A\u0627\u062C \u064A\u0646\u0639\u0643\u0633 \u0623\u0648\u0644 \u0634\u064A \u0639\u0644\u0649 \u0627\u0644\u0646\u0641\u0637 \u0648\u0627\u0644\u0639\u0645\u0644\u0627\u062A \u0627\u0644\u0645\u0631\u062A\u0628\u0637\u0629 \u0628\u064A\u0647.");
  return S.slice(0, 3);
}

// radar/core/analysts.mjs
var ASSETS = [
  { s: "XAU/USD", re: /\b(gold|xau(\/?usd)?)\b|(الذهب|ذهب)|(золот\w*|xau)/i },
  { s: "BTC/USD", re: /\b(bitcoin|btc(\/?usd)?)\b|(بيتكوين)|(биткоин\w*)/i },
  { s: "EUR/USD", re: /\beur\/?usd\b|(يورو دولار)|(евро\/?доллар)/i },
  { s: "GBP/USD", re: /\bgbp\/?usd\b|(باوند)/i },
  { s: "USD/JPY", re: /\busd\/?jpy\b/i },
  { s: "BRENT", re: /\b(brent|crude oil|wti)\b|(برنت|النفط)|(нефт\w*|brent)/i },
  { s: "SPX", re: /\b(s&p ?500|spx|us500)\b/i },
  { s: "NDX", re: /\b(nasdaq|ndx|nas100|us100)\b/i },
  { s: "IMOEX", re: /\b(imoex|moex)\b|(индекс мосбиржи|мосбирж\w*)/i },
  { s: "USD/RUB", re: /\busd\/?rub\b|(доллар\/рубль|курс доллара)/i }
];
var UP = /\b(buy|long|go long)\b|(شراء|اشتري)|(покупк\w*|лонг|покупаем|в лонг)/i;
var DOWN = /\b(sell|short|go short)\b|(بيع|بع)\s|(продаж\w*|шорт|продаём|продаем|в шорт)/i;
var UP_SOFT = /\b(bullish|upside|breakout above)\b|(صعود|ايجابي|إيجابي)|(рост\w*|бычь\w*|вверх)/i;
var DOWN_SOFT = /\b(bearish|downside|breakdown below)\b|(هبوط|سلبي)|(падени\w*|медвеж\w*|вниз|снижени\w*)/i;
var WAIT = /\b(wait|neutral|sideways|range|on hold)\b|(انتظار|محايد|عرضي)|(ждём|ждем|нейтрал\w*|боковик|флэт|наблюда\w*)/i;
var NUM = "(\\d{1,3}(?:[ ,]\\d{3})+(?:\\.\\d+)?(?!\\d)|\\d+(?:[.,]\\d+)?)";
var n = (s) => +String(s).replace(/(?<=\d)[ ,](?=\d{3}\b)/g, "").replace(",", ".");
var grab = (txt, labels) => {
  const out = [];
  for (const l of labels) for (const m of txt.matchAll(new RegExp(`(?<![\\p{L}])(?:${l})\\s*[:=\\-\u2013\u2014]?\\s*\\$?${NUM}`, "giu"))) out.push(n(m[1]));
  return out.filter(isFinite);
};
var TF = [[/\b(m15|15m|15 ?min)\b/i, "M15"], [/\b(h1|1h|hourly)\b|(час\w*)/i, "H1"], [/\b(h4|4h)\b/i, "H4"], [/\b(d1|daily|1d)\b|(дневн\w*|на день|внутри дня|интрадей)/i, "D1"], [/\b(w1|weekly)\b|(недел\w*)/i, "W1"]];
function extractCall(text, { analyst, source, link, at } = {}) {
  const t = String(text || "");
  const asset = ASSETS.find((a) => a.re.test(t))?.s;
  if (!asset) return null;
  const hasLv = grab(t, ["tp\\d?", "target", "\u0647\u062F\u0641", "\u0446\u0435\u043B\\p{L}*", "\u0442\u0435\u0439\u043A\\p{L}*", "sl", "stop", "\u0648\u0642\u0641", "\u0441\u0442\u043E\u043F\\p{L}*"]).length > 0;
  let up = UP.test(t), down = DOWN.test(t);
  if (!up && !down && hasLv) {
    up = UP_SOFT.test(t);
    down = DOWN_SOFT.test(t);
  }
  const wait = WAIT.test(t) && hasLv;
  const dir = up && !down ? "up" : down && !up ? "down" : wait && !up && !down ? "wait" : null;
  if (!dir) return null;
  const entry = grab(t, ["entry", "enter", "\u062F\u062E\u0648\u0644", "\u0627\u0644\u062F\u062E\u0648\u0644", "\u0432\u0445\u043E\u0434\\p{L}*", "\u043E\u0442", "buy limit", "sell limit"])[0] ?? null;
  const targets = grab(t, ["tp\\d?", "target", "\u0647\u062F\u0641", "\u0627\u0644\u0647\u062F\u0641", "\u0446\u0435\u043B\\p{L}*", "\u0442\u0435\u0439\u043A\\p{L}*"]).slice(0, 3);
  const stop = grab(t, ["sl", "stop", "stop loss", "\u0648\u0642\u0641", "\u0627\u0644\u0648\u0642\u0641", "\u0441\u0442\u043E\u043F\\p{L}*"])[0] ?? null;
  const tf = TF.find(([re]) => re.test(t))?.[1] || null;
  const validH = { M15: 8, H1: 24, H4: 72, D1: 120, W1: 336 }[tf] || 72;
  const call = { analyst, source, link, asset, dir, entry, targets, stop, tf, at, valid_until: at ? new Date(Date.parse(at) + validH * 36e5).toISOString() : null, text: t.slice(0, 1200) };
  if (entry != null && dir !== "wait") {
    const s = dir === "up" ? 1 : -1;
    call.targets = call.targets.filter((x) => s * (x - entry) > 0);
    if (stop != null && s * (entry - stop) <= 0) call.stop = null;
  }
  call.hash = hashCall(call);
  return call;
}
function hashCall(c) {
  const key = [c.analyst, c.asset, c.dir, c.entry, (c.targets || []).join(","), c.stop, c.tf, c.at].join("|");
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}
function revise(original, changes, at) {
  const r = { ...original, ...changes, revision_of: original.hash, revised_at: at };
  r.hash = hashCall({ ...r, at: at + "#rev" });
  return r;
}
function evaluateCall(call, candles) {
  const t0 = Date.parse(call.at) / 1e3, t1 = call.valid_until ? Date.parse(call.valid_until) / 1e3 : Infinity;
  const cs = candles.filter((c) => c.time >= t0 && c.time <= t1);
  if (!cs.length) return { status: "no_data" };
  if (call.dir === "wait") return { status: "skip" };
  const s = call.dir === "up" ? 1 : -1, last = cs[cs.length - 1], ref = call.entry ?? cs[0].open ?? cs[0].close;
  const tp = call.targets?.[0], sl = call.stop;
  if (tp != null && sl != null) {
    let filled = call.entry == null;
    for (const c of cs) {
      if (!filled) {
        if (c.low <= call.entry && c.high >= call.entry) filled = true;
        else continue;
      }
      const hitSl = s > 0 ? c.low <= sl : c.high >= sl, hitTp = s > 0 ? c.high >= tp : c.low <= tp;
      const risk = Math.abs(ref - sl);
      if (hitSl) return { status: "loss", r: -1, pct: +(s * (sl - ref) / ref * 100).toFixed(3), at: c.time };
      if (hitTp) return { status: "win", r: +(Math.abs(tp - ref) / risk).toFixed(2), pct: +(s * (tp - ref) / ref * 100).toFixed(3), at: c.time };
    }
    if (!filled) return { status: "not_triggered" };
    const done2 = last.time >= t1 - 1 || Date.now() / 1e3 > t1;
    return { status: done2 ? "expired" : "open", r: +(s * (last.close - ref) / Math.abs(ref - sl)).toFixed(2), pct: +(s * (last.close - ref) / ref * 100).toFixed(3) };
  }
  const pct = +(s * (last.close - ref) / ref * 100).toFixed(3);
  const done = Date.now() / 1e3 > t1;
  return { status: done ? pct > 0 ? "win" : pct < 0 ? "loss" : "flat" : "open", pct };
}
function rankAnalysts(evals, { minN = 5 } = {}) {
  const by = {};
  for (const e of evals) {
    if (!["win", "loss", "expired", "flat"].includes(e.status)) continue;
    (by[e.analyst] ||= []).push(e);
  }
  const rows = Object.entries(by).map(([analyst, xs]) => {
    xs.sort((a, b) => (a.at || 0) - (b.at || 0));
    let eq = 0, peak = 0, dd = 0;
    const val = (x) => x.r ?? (x.pct ?? 0);
    for (const x of xs) {
      eq += val(x);
      peak = Math.max(peak, eq);
      dd = Math.min(dd, eq - peak);
    }
    const wins = xs.filter((x) => x.status === "win").length;
    return { analyst, n: xs.length, wins, win_rate: +(wins / xs.length * 100).toFixed(1), net: +eq.toFixed(2), max_dd: +dd.toFixed(2), unit: xs.some((x) => x.r != null) ? "R/%" : "%", small_sample: xs.length < minN };
  });
  return rows.sort((a, b) => a.small_sample - b.small_sample || b.net - a.net || b.n - a.n);
}
function consensus(calls, asset, { now = Date.now() } = {}) {
  const live = calls.filter((c) => c.asset === asset && (!c.valid_until || Date.parse(c.valid_until) > now));
  const latest = {};
  for (const c of live) if (!latest[c.analyst] || Date.parse(c.at) > Date.parse(latest[c.analyst].at)) latest[c.analyst] = c;
  const xs = Object.values(latest), up = xs.filter((c) => c.dir === "up").length, down = xs.filter((c) => c.dir === "down").length, wait = xs.filter((c) => c.dir === "wait").length;
  const n2 = xs.length, top = Math.max(up, down, wait);
  return { asset, n: n2, up, down, wait, agreement: n2 ? Math.round(top / n2 * 100) : 0, side: !n2 ? null : top === up && up > down ? "up" : top === down && down > up ? "down" : "mixed" };
}

// radar/core/posts.mjs
var BRAND = "\u{1F4E1} \u0631\u0627\u062F\u0627\u0631 \u0627\u0644\u0633\u0648\u0642";
var RLM = "\u200F";
var esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
var FLAG = { us: "\u{1F1FA}\u{1F1F8}", eu: "\u{1F1EA}\u{1F1FA}", uk: "\u{1F1EC}\u{1F1E7}", jp: "\u{1F1EF}\u{1F1F5}", cn: "\u{1F1E8}\u{1F1F3}", ru: "\u{1F1F7}\u{1F1FA}", ca: "\u{1F1E8}\u{1F1E6}", ch: "\u{1F1E8}\u{1F1ED}", au: "\u{1F1E6}\u{1F1FA}", world: "\u{1F30D}" };
var REGION_AR = { us: "\u0627\u0644\u0648\u0644\u0627\u064A\u0627\u062A \u0627\u0644\u0645\u062A\u062D\u062F\u0629", eu: "\u0645\u0646\u0637\u0642\u0629 \u0627\u0644\u064A\u0648\u0631\u0648", uk: "\u0628\u0631\u064A\u0637\u0627\u0646\u064A\u0627", jp: "\u0627\u0644\u064A\u0627\u0628\u0627\u0646", cn: "\u0627\u0644\u0635\u064A\u0646", ru: "\u0631\u0648\u0633\u064A\u0627", ca: "\u0643\u0646\u062F\u0627", ch: "\u0633\u0648\u064A\u0633\u0631\u0627", au: "\u0623\u0633\u062A\u0631\u0627\u0644\u064A\u0627", world: "\u0627\u0644\u0639\u0627\u0644\u0645" };
function baghdadTime(iso, { withDate = false } = {}) {
  const d = new Date(iso);
  const f = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Baghdad", hour: "2-digit", minute: "2-digit", ...withDate ? { day: "2-digit", month: "2-digit" } : {} });
  return f.format(d).replace(",", "");
}
function newsPost(item, { channelLink } = {}) {
  const L = LEVELS[item.level] || LEVELS.general, rg = item.region || "world";
  const head = item.level === "critical" ? `${L.icon} \u0639\u0627\u062C\u0644 | ${REGION_AR[rg]}` : `${L.icon} ${L.ar} | ${REGION_AR[rg]}`;
  const mk = (item.markets || []).map((m) => MARKET_AR[m]).filter(Boolean);
  const lines = [
    `${RLM}<b>${head}</b>`,
    "",
    `${RLM}${FLAG[rg] || "\u{1F30D}"} <b>${esc(item.title_ar)}</b>`,
    "",
    `${RLM}\u{1F4F0} ${esc(item.summary_ar)}`
  ];
  if (item.verify && item.verify !== "official" && item.verify !== "confirmed") lines.push("", `${RLM}\u26A0\uFE0F ${VERIFY_AR[item.verify]}`);
  if (mk.length) lines.push("", `${RLM}\u{1F4CA} <b>\u0627\u0644\u0623\u0633\u0648\u0627\u0642 \u0627\u0644\u062A\u064A \u0642\u062F \u062A\u062A\u0623\u062B\u0631</b>`, "", ...mk.map((x) => RLM + x));
  if (item.scenarios?.length) lines.push("", `${RLM}\u{1F9ED} <b>\u0633\u064A\u0646\u0627\u0631\u064A\u0648\u0647\u0627\u062A \u0645\u062D\u062A\u0645\u0644\u0629</b> (\u0645\u0648 \u062A\u0648\u0642\u0651\u0639 \u0623\u0643\u064A\u062F)`, ...item.scenarios.map((s) => `${RLM}\u2022 ${esc(s)}`));
  lines.push("", `${RLM}\u{1F550} ${baghdadTime(item.date, { withDate: true })} \u0628\u062A\u0648\u0642\u064A\u062A \u0628\u063A\u062F\u0627\u062F`, `${RLM}\u{1F517} <a href="${esc(item.link)}">\u0627\u0644\u0645\u0635\u062F\u0631 \u0627\u0644\u0623\u0635\u0644\u064A: ${esc(item.source_name || "")}</a>`, "", `${RLM}${channelLink ? `<a href="${esc(channelLink)}">${BRAND}</a>` : BRAND}`);
  return lines.join("\n");
}
function trumpPost(item, { channelLink } = {}) {
  const tp = (item.trump_topics || []).map((k) => TRUMP_AR[k]).filter(Boolean);
  return [
    `${RLM}<b>\u{1F1FA}\u{1F1F8} \u062A\u0635\u0631\u064A\u062D \u062A\u0631\u0627\u0645\u0628</b>${tp.length ? ` \xB7 ${tp.join(" \xB7 ")}` : ""}`,
    "",
    `${RLM}\u{1F5E3} \xAB${esc(item.title_ar)}\xBB`,
    "",
    item.summary_ar ? `${RLM}\u{1F4F0} ${esc(item.summary_ar)}` : null,
    (item.markets || []).length ? `
${RLM}\u{1F4CA} <b>\u0642\u062F \u064A\u062A\u0623\u062B\u0631:</b> ${(item.markets || []).map((m) => MARKET_AR[m]).filter(Boolean).join(" \xB7 ")}` : null,
    "",
    `${RLM}\u{1F550} ${baghdadTime(item.date, { withDate: true })} \u0628\u062A\u0648\u0642\u064A\u062A \u0628\u063A\u062F\u0627\u062F`,
    `${RLM}\u{1F517} <a href="${esc(item.link)}">\u0627\u0644\u0646\u0635 \u0627\u0644\u0623\u0635\u0644\u064A</a>`,
    `${RLM}<i>\u062A\u0631\u062C\u0645\u0629 \u0628\u062A\u0635\u0631\u0651\u0641 \u0644\u0644\u0645\u0639\u0646\u0649. \u0627\u0644\u0646\u0635 \u0627\u0644\u0625\u0646\u062C\u0644\u064A\u0632\u064A \u0627\u0644\u0623\u0635\u0644\u064A \u0647\u0648 \u0627\u0644\u0645\u0631\u062C\u0639.</i>`,
    "",
    RLM + (channelLink ? `<a href="${esc(channelLink)}">${BRAND}</a>` : BRAND)
  ].filter((x) => x !== null).join("\n");
}
function goldMovePost({ prev, now, from, to, event, levels = [], dec = 2 }, { channelLink } = {}) {
  const d = now - prev, pct = d / prev * 100, up = d >= 0;
  return [
    `${RLM}<b>\u{1F6A8} \u0645\u0627\u0630\u0627 \u062D\u062F\u062B \u0644\u0644\u0630\u0647\u0628 \u062E\u0644\u0627\u0644 \u0622\u062E\u0631 15 \u062F\u0642\u064A\u0642\u0629\u061F</b>`,
    "",
    `${RLM}\u{1F947} \u0627\u0644\u0633\u0639\u0631 \u0627\u0644\u0633\u0627\u0628\u0642: <code>${prev.toFixed(dec)}</code> <i>(${baghdadTime(from)})</i>`,
    `${RLM}${up ? "\u{1F4C8}" : "\u{1F4C9}"} \u0627\u0644\u0633\u0639\u0631 \u0627\u0644\u062D\u0627\u0644\u064A: <code>${now.toFixed(dec)}</code> <i>(${baghdadTime(to)})</i>`,
    `${RLM}\u26A1 \u0645\u0642\u062F\u0627\u0631 \u0627\u0644\u062D\u0631\u0643\u0629: <b>${up ? "+" : "\u2212"}${Math.abs(d).toFixed(dec)}$</b> (${up ? "+" : "\u2212"}${Math.abs(pct).toFixed(2)}%)`,
    `${RLM}\u{1F4F0} \u0627\u0644\u062D\u062F\u062B \u0627\u0644\u0645\u062A\u0632\u0627\u0645\u0646: ${event ? esc(event) : "\u0645\u0627 \u0631\u0635\u062F\u0646\u0627 \u062E\u0628\u0631 \u0645\u0624\u0643\u062F \u0628\u0646\u0641\u0633 \u0627\u0644\u062A\u0648\u0642\u064A\u062A"}`,
    ...levels.length ? ["", `${RLM}\u{1F441} <b>\u0645\u0633\u062A\u0648\u064A\u0627\u062A \u062A\u0633\u062A\u062D\u0642 \u0627\u0644\u0645\u0631\u0627\u0642\u0628\u0629</b>`, ...levels.map((l) => `${RLM}\u2022 <code>${(+l.p).toFixed(dec)}</code> ${esc(l.why || "")}`)] : [],
    "",
    RLM + (channelLink ? `<a href="${esc(channelLink)}">${BRAND}</a>` : BRAND)
  ].join("\n");
}
function consensusPost(c, { assetAr = "\u0627\u0644\u0630\u0647\u0628", channelLink, minN = 3 } = {}) {
  if (!c || c.n < minN) return null;
  return [
    `${RLM}<b>\u{1F30D} \u0645\u0627\u0630\u0627 \u064A\u062A\u0648\u0642\u0639 \u0627\u0644\u0645\u062D\u0644\u0644\u0648\u0646 \u0644\u0640${assetAr}\u061F</b>`,
    "",
    `${RLM}\u{1F7E2} \u064A\u062A\u0648\u0642\u0639\u0648\u0646 \u0627\u0644\u0635\u0639\u0648\u062F: <b>${c.up}</b>`,
    `${RLM}\u{1F534} \u064A\u062A\u0648\u0642\u0639\u0648\u0646 \u0627\u0644\u0647\u0628\u0648\u0637: <b>${c.down}</b>`,
    `${RLM}\u{1F7E1} \u0628\u0627\u0646\u062A\u0638\u0627\u0631 \u0627\u0644\u062A\u0623\u0643\u064A\u062F: <b>${c.wait}</b>`,
    "",
    `${RLM}\u{1F4CA} \u0646\u0633\u0628\u0629 \u062A\u0648\u0627\u0641\u0642 \u0627\u0644\u0622\u0631\u0627\u0621: <b>${c.agreement}%</b> \u0645\u0646 <b>${c.n}</b> \u0645\u062D\u0644\u0644\u064A\u0646`,
    `${RLM}<i>\u0627\u0644\u062A\u0648\u0627\u0641\u0642 \u0645\u0627 \u064A\u0636\u0645\u0646 \u0646\u062C\u0627\u062D \u0627\u0644\u0635\u0641\u0642\u0629.</i>`,
    "",
    `${RLM}\u0625\u0646\u062A \u0634\u0646\u0648 \u062A\u062A\u0648\u0642\u0639\u061F \u{1F447}`,
    "",
    RLM + (channelLink ? `<a href="${esc(channelLink)}">${BRAND}</a>` : BRAND)
  ].join("\n");
}
var consensusPoll = (assetAr) => ({ question: `\u0634\u0646\u0648 \u062A\u062A\u0648\u0642\u0639 \u0644\u0640${assetAr} \u0644\u0646\u0647\u0627\u064A\u0629 \u0627\u0644\u064A\u0648\u0645\u061F`, options: ["\u{1F44D} \u0635\u0639\u0648\u062F", "\u{1F525} \u0647\u0628\u0648\u0637", "\u{1F440} \u0627\u0646\u062A\u0638\u0627\u0631"], is_anonymous: true });
function buttons({ shareText, channelLink, siteUrl, campaign }) {
  const share = `https://t.me/share/url?url=${encodeURIComponent(channelLink)}&text=${encodeURIComponent(shareText || "")}`;
  const row = [{ text: "\u{1F4E4} \u0634\u0627\u0631\u0643 \u0627\u0644\u062E\u0628\u0631", url: share }, { text: "\u2795 \u062A\u0627\u0628\u0639 \u0627\u0644\u0642\u0646\u0627\u0629", url: channelLink }];
  const rows = [row];
  if (siteUrl) rows.push([{ text: "\u{1F50E} \u0627\u0644\u062A\u062D\u0644\u064A\u0644 \u0627\u0644\u0643\u0627\u0645\u0644 \u0628\u0627\u0644\u0645\u0648\u0642\u0639", url: trackUrl(siteUrl, { src: "tg", campaign }) }]);
  return { inline_keyboard: rows };
}
function trackUrl(url, { src = "tg", campaign = "radar", content } = {}) {
  const u = new URL(url);
  u.searchParams.set("utm_source", src);
  u.searchParams.set("utm_medium", "radar");
  u.searchParams.set("utm_campaign", campaign);
  if (content) u.searchParams.set("utm_content", content);
  return u.toString();
}
var inviteName = (kind, date) => `radar-${kind}-${String(date).slice(0, 10)}`.slice(0, 32);
var DEFAULT_SCHEDULE = [
  { at: "09:00", kind: "agenda", ar: "\u0623\u062C\u0646\u062F\u0629 \u0627\u0644\u0623\u0633\u0648\u0627\u0642 \u0627\u0644\u064A\u0648\u0645" },
  { at: "11:00", kind: "gold_radar", ar: "\u0631\u0627\u062F\u0627\u0631 \u0627\u0644\u0630\u0647\u0628" },
  { at: "13:00", kind: "analysts", ar: "\u062A\u0648\u0642\u0639\u0627\u062A \u0627\u0644\u0645\u062D\u0644\u0644\u064A\u0646" },
  { at: "15:00", kind: "us_data", ar: "\u0627\u0644\u0623\u062E\u0628\u0627\u0631 \u0627\u0644\u0627\u0642\u062A\u0635\u0627\u062F\u064A\u0629 \u0627\u0644\u0623\u0645\u0631\u064A\u0643\u064A\u0629" },
  { at: "17:00", kind: "markets_move", ar: "\u062A\u062D\u0631\u0643\u0627\u062A \u0627\u0644\u0623\u0633\u0648\u0627\u0642" },
  { at: "19:00", kind: "challenge", ar: "\u0633\u0624\u0627\u0644 \u0648\u062A\u062D\u062F\u064A \u0627\u0644\u0645\u062A\u0627\u0628\u0639\u064A\u0646" },
  { at: "21:00", kind: "daily_wrap", ar: "\u062D\u0635\u064A\u0644\u0629 \u0627\u0644\u064A\u0648\u0645" },
  { at: "23:00", kind: "next_day", ar: "\u0627\u0633\u062A\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u064A\u0648\u0645 \u0627\u0644\u062A\u0627\u0644\u064A" }
];
function dueSlot(nowIso, schedule = DEFAULT_SCHEDULE, { tolMin = 4 } = {}) {
  const hm = baghdadTime(nowIso), [h, m] = hm.split(":").map(Number), cur = h * 60 + m;
  return schedule.find((s) => {
    const [a, b] = s.at.split(":").map(Number);
    return Math.abs(a * 60 + b - cur) <= tolMin;
  }) || null;
}
function sessionsBaghdad(dateIso) {
  const at = (tz, hh) => {
    const d = new Date(dateIso), y = d.getUTCFullYear(), mo = d.getUTCMonth(), da = d.getUTCDate();
    for (let off = -12; off <= 14; off++) {
      const t = new Date(Date.UTC(y, mo, da, hh - off, 0));
      const loc = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", hour12: false }).format(t);
      if (+loc === hh) return baghdadTime(t.toISOString());
    }
    return null;
  };
  return { london_open: at("Europe/London", 8), ny_open: at("America/New_York", 8), ny_data: at("America/New_York", 8) && at("America/New_York", 8), ny_close: at("America/New_York", 17) };
}
function slotReady(kind, content) {
  if (!content) return { ok: false, why: "\u0645\u0627 \u0623\u0643\u0648 \u0645\u062D\u062A\u0648\u0649" };
  if (kind === "analysts" && (content.n || 0) < 3) return { ok: false, why: "\u0639\u064A\u0646\u0629 \u0627\u0644\u0645\u062D\u0644\u0644\u064A\u0646 \u0623\u0642\u0644 \u0645\u0646 3" };
  if (["agenda", "us_data", "next_day"].includes(kind) && !(content.events || []).length) return { ok: false, why: "\u0645\u0627\u0643\u0648 \u0623\u062D\u062F\u0627\u062B \u0628\u0627\u0644\u062A\u0642\u0648\u064A\u0645" };
  if (kind === "daily_wrap" && !(content.items || []).length) return { ok: false, why: "\u0645\u0627\u0643\u0648 \u0623\u062E\u0628\u0627\u0631 \u0627\u0644\u064A\u0648\u0645" };
  return { ok: true };
}

// radar/core/pipeline.mjs
function normalize(raw, src, { now = Date.now() } = {}) {
  const lang = src.lang || detectLang(`${raw.title} ${raw.desc || ""}`);
  return {
    source: src.key,
    source_name: src.name,
    group: src.group,
    tier: src.tier,
    region: src.region || "world",
    link: raw.link,
    guid: raw.guid || raw.link,
    date: raw.date,
    lang,
    title: raw.title,
    desc: (raw.desc || "").slice(0, 1500),
    views: raw.views ?? null,
    fp: fingerprint(raw.title + " " + (raw.desc || "").slice(0, 200)),
    fetched_at: new Date(now).toISOString()
  };
}
async function processSource(src, body, { now = Date.now(), translate = null, seenLookup = null, limit = 20 } = {}) {
  const t0 = Date.now();
  const raws = parseSource(src.kind, body, { limit });
  const items = raws.map((r) => normalize(r, src, { now })).filter((x) => x.title);
  const stats = { source: src.key, parsed: raws.length, kept: 0, stale: 0, ms_parse: Date.now() - t0, ms_translate: 0 };
  const fresh = [];
  for (const it of items) {
    const st = staleCheck(it, { now, maxAgeH: src.maxAgeH || 36, seen: seenLookup ? seenLookup(it.fp) : null });
    if (st.stale) {
      it.rejected = "\u0642\u062F\u064A\u0645: " + st.why.join("\u060C ");
      stats.stale++;
    } else if (isAd(it)) {
      it.rejected = "\u0625\u0639\u0644\u0627\u0646 / \u0631\u0627\u0628\u0637 \u0625\u062D\u0627\u0644\u0629";
      stats.ads = (stats.ads || 0) + 1;
    } else if (src.group === "trump" && /^RT @/.test(it.title)) it.rejected = "\u0625\u0639\u0627\u062F\u0629 \u0646\u0634\u0631 \u0644\u062D\u0633\u0627\u0628 \u062B\u0627\u0646\u064A (\u0645\u0648 \u062A\u0635\u0631\u064A\u062D \u062A\u0631\u0627\u0645\u0628 \u0646\u0641\u0633\u0647)";
    else if (src.group === "trump" && /^(Quote|Video|Image) post from/i.test(it.title)) it.rejected = "\u0645\u0646\u0634\u0648\u0631 \u0635\u0648\u0631\u0629/\u0641\u064A\u062F\u064A\u0648 \u0628\u062F\u0648\u0646 \u0646\u0635";
    fresh.push(it);
  }
  const need = fresh.filter((x) => !x.rejected && x.lang !== "ar");
  if (translate && need.length) {
    const t1 = Date.now();
    try {
      const tr = await translate(need);
      need.forEach((x, i) => Object.assign(x, tr[i] || {}));
    } catch (e) {
      need.forEach((x) => {
        x.pending_tr = true;
        x.tr_error = String(e.message || e).slice(0, 200);
      });
    }
    stats.ms_translate = Date.now() - t1;
  }
  for (const x of fresh) {
    if (x.lang === "ar") {
      x.title_ar = x.title;
      x.summary_ar ||= shortSummary(x.desc || x.title);
    }
    if (!x.title_ar) x.pending_tr = true;
    enrich(x, { now });
  }
  stats.kept = fresh.filter((x) => !x.rejected).length;
  return { items: fresh, stats };
}
function enrich(x, { now = Date.now(), sourcesCount = 1 } = {}) {
  x.topics = topicsOf(x);
  x.verify = verifyLevel(x, { tier: x.tier, sourcesCount });
  x.level = impactOf(x, { verify: x.verify, now, topics: x.topics });
  x.markets = marketsOf(x, x.topics);
  x.scenarios = ["critical", "high"].includes(x.level) ? scenarios(x.topics) : [];
  x.tab = tabOf(x, { sourceGroup: x.group, topics: x.topics, level: x.level });
  if (x.group === "trump") {
    x.trump_topics = trumpTopics(`${x.title} ${x.desc}`);
    x.market_relevant = trumpMarketRelevant(`${x.title} ${x.desc}`);
    if (!x.market_relevant && x.level !== "general") x.level = "general";
  }
  if (x.group === "ru") x.call = extractCall(`${x.title}
${x.desc}`, { analyst: x.source_name, source: x.source, link: x.link, at: x.date });
  return x;
}
function dedupe(newItems, recent = [], { now = Date.now() } = {}) {
  const out = [], dups = [];
  const pool = [...recent];
  for (const it of newItems.filter((x) => !x.rejected)) {
    const m = pool.find((p) => p.source !== it.source && sameStory(p, it).same) || pool.find((p) => p.guid === it.guid || p.link === it.link);
    if (m) {
      if (m.guid === it.guid || m.link === it.link) continue;
      m.sources = [.../* @__PURE__ */ new Set([...m.sources || [m.source], it.source])];
      const before = m.verify;
      enrich(m, { now, sourcesCount: m.sources.length });
      dups.push({ dup: it, of: m.guid, upgraded: before !== m.verify ? `${before}\u2192${m.verify}` : null });
      continue;
    }
    it.sources = [it.source];
    pool.push(it);
    out.push(it);
  }
  return { fresh: out, dups };
}
var shortSummary = (s) => {
  const t = String(s || "").replace(/\s+/g, " ").trim();
  if (t.length <= 220) return t;
  const cut = t.slice(0, 220);
  const i = Math.max(cut.lastIndexOf("."), cut.lastIndexOf("\u060C"), cut.lastIndexOf("\u061B"));
  return i > 120 ? cut.slice(0, i + 1) : cut.replace(/\s+\S*$/, "") + "\u2026";
};

// radar/core/sources.mjs
var SOURCE_GROUPS = { us: "\u0627\u0644\u0645\u0635\u0627\u062F\u0631 \u0627\u0644\u0623\u0645\u0631\u064A\u0643\u064A\u0629", gold: "\u0627\u0644\u0630\u0647\u0628 \u0648\u0627\u0644\u0623\u0633\u0648\u0627\u0642", cb: "\u0627\u0644\u0628\u0646\u0648\u0643 \u0627\u0644\u0645\u0631\u0643\u0632\u064A\u0629 \u0648\u0627\u0644\u0645\u0624\u0633\u0633\u0627\u062A", world: "\u0623\u062E\u0628\u0627\u0631 \u0639\u0627\u0644\u0645\u064A\u0629", ru: "\u0627\u0644\u0645\u062D\u0644\u0644\u0648\u0646 \u0627\u0644\u0631\u0648\u0633", trump: "\u062A\u0635\u0631\u064A\u062D\u0627\u062A \u062A\u0631\u0627\u0645\u0628" };
var SOURCES = [
  // ===== الأمريكية =====
  { key: "fed", name: "Federal Reserve", group: "cb", region: "us", kind: "rss", tier: "official", url: "https://www.federalreserve.gov/feeds/press_all.xml", status: "ok", http: 200, items: 20, use: "public", note: "\u0645\u0648\u062C\u0648\u062F \u062C\u0632\u0626\u064A\u0627\u064B \u0628\u0646\u0638\u0627\u0645 \u0627\u0644\u0623\u062E\u0628\u0627\u0631 \u0627\u0644\u062D\u0627\u0644\u064A (monetary + speeches). \u0647\u0630\u0627 \u064A\u063A\u0637\u064A \u0643\u0644 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A." },
  { key: "whitehouse", name: "White House", group: "us", region: "us", kind: "rss", tier: "official", url: "https://www.whitehouse.gov/news/feed/", status: "ok", http: 200, items: 30, use: "public", note: "\u0627\u0644\u0645\u0644\u0641 \u0643\u0628\u064A\u0631 (~600KB): \u0646\u0642\u0631\u0623 \u0623\u0648\u0644 20 \u0639\u0646\u0635\u0631 \u0628\u0633." },
  { key: "truth", name: "Truth Social \u2014 @realDonaldTrump", group: "trump", region: "us", kind: "rss", tier: "official", url: "https://truthsocial.com/@realDonaldTrump.rss", status: "blocked", http: 403, use: "blocked", note: "Cloudflare \u064A\u0631\u0641\u0636 \u0627\u0644\u062E\u0648\u0627\u062F\u0645 (Just a moment). \u0645\u0627 \u0646\u062A\u062C\u0627\u0648\u0632 \u0627\u0644\u062D\u0645\u0627\u064A\u0629." },
  { key: "trumpstruth", name: "Trump's Truth (\u0623\u0631\u0634\u064A\u0641 \u0639\u0627\u0645 \u0644\u0645\u0646\u0634\u0648\u0631\u0627\u062A Truth Social)", group: "trump", region: "us", kind: "rss", tier: "media", url: "https://trumpstruth.org/feed", status: "ok", http: 200, items: 100, use: "headline", note: "\u0623\u0631\u0634\u064A\u0641 \u063A\u064A\u0631 \u0631\u0633\u0645\u064A \u064A\u0646\u0642\u0644 \u0627\u0644\u0645\u0646\u0634\u0648\u0631\u0627\u062A \u062D\u0631\u0641\u064A\u0627\u064B \u0645\u0639 \u0627\u0644\u0648\u0642\u062A. \u0646\u0639\u0631\u0636 \u062A\u0631\u062C\u0645\u0629 \u0628\u062A\u0635\u0631\u0651\u0641 + \u0631\u0627\u0628\u0637. \u0646\u0639\u0627\u0645\u0644\u0647 \xAB\u0645\u0646\u0642\u0648\u0644\xBB \u0645\u0648 \xAB\u0631\u0633\u0645\u064A\xBB." },
  { key: "bls", name: "BLS", group: "us", region: "us", kind: "rss", tier: "official", url: "https://www.bls.gov/feed/bls_latest.rss", status: "blocked", http: 403, use: "public", note: "BLS \u064A\u062D\u062C\u0628 \u062E\u0648\u0627\u062F\u0645 \u0627\u0644\u0633\u062D\u0627\u0628\u0629 (403). \u0645\u0644\u0627\u062D\u0638\u0629: \u0645\u0635\u0627\u062F\u0631 BLS \u0627\u0644\u0645\u0648\u062C\u0648\u062F\u0629 \u0628\u0646\u0638\u0627\u0645 \u0627\u0644\u0623\u062E\u0628\u0627\u0631 \u0627\u0644\u062D\u0627\u0644\u064A \u063A\u0627\u0644\u0628\u0627\u064B \u0645\u062A\u0623\u062B\u0631\u0629 \u0628\u0646\u0641\u0633 \u0627\u0644\u062D\u062C\u0628. \u0627\u0644\u0628\u062F\u064A\u0644: \u0623\u0631\u0642\u0627\u0645 \u0627\u0644\u062A\u0642\u0648\u064A\u0645 \u0627\u0644\u0627\u0642\u062A\u0635\u0627\u062F\u064A." },
  { key: "bea", name: "BEA", group: "us", region: "us", kind: "rss", tier: "official", url: "https://apps.bea.gov/rss/rss.xml", status: "error", http: 400, use: "public", note: "\u064A\u0631\u062C\u0639 400 \u0644\u0644\u062E\u0648\u0627\u062F\u0645. \u064A\u062D\u062A\u0627\u062C \u0641\u062D\u0635 \u062B\u0627\u0646\u064A \u0628\u062F\u0648\u0646 \u062A\u0631\u0648\u064A\u0633\u0629 User-Agent \u0627\u0644\u0645\u062E\u0635\u0635\u0629 (\u0627\u0644\u0646\u0638\u0627\u0645 \u0627\u0644\u062D\u0627\u0644\u064A \u064A\u0633\u062A\u062E\u062F\u0645\u0647)." },
  { key: "treasury", name: "US Treasury (\u0628\u064A\u0627\u0646\u0627\u062A \u0635\u062D\u0641\u064A\u0629)", group: "us", region: "us", kind: "rss", tier: "official", url: "https://home.treasury.gov/news/press-releases/feed", status: "error", http: 404, use: "public", note: "\u0631\u0627\u0628\u0637 \u0627\u0644\u062E\u0644\u0627\u0635\u0629 \u062A\u063A\u064A\u0651\u0631 (404). \u0628\u062F\u064A\u0644 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A: Fiscal Data API." },
  { key: "fiscaldata", name: "US Treasury Fiscal Data", group: "us", region: "us", kind: "json", tier: "official", url: "https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v2/accounting/od/avg_interest_rates?page%5Bsize%5D=1&sort=-record_date", status: "ok", http: 200, use: "data", note: "API \u0645\u062C\u0627\u0646\u064A \u0628\u062F\u0648\u0646 \u0645\u0641\u062A\u0627\u062D." },
  { key: "fred", name: "FRED", group: "us", region: "us", kind: "csv", tier: "official", url: "https://fred.stlouisfed.org/graph/fredgraph.csv?id=DGS10", status: "error", http: null, use: "data", note: "\u062E\u0637\u0623 HTTP/2 \u0645\u0646 \u0627\u0644\u062E\u0627\u062F\u0645. \u0627\u0644\u0628\u062F\u064A\u0644 \u0627\u0644\u0631\u0633\u0645\u064A: FRED API \u0628\u0645\u0641\u062A\u0627\u062D \u0645\u062C\u0627\u0646\u064A (\u064A\u062D\u062A\u0627\u062C \u062A\u0633\u062C\u064A\u0644 \u0645\u0646\u0643)." },
  { key: "cftc", name: "CFTC (\u062A\u0642\u0631\u064A\u0631 COT)", group: "us", region: "us", kind: "json", tier: "official", url: "https://publicreporting.cftc.gov/resource/6dca-aqww.json?$limit=1", status: "ok", http: 200, use: "data", note: "\u0645\u0633\u062A\u062E\u062F\u0645 \u0623\u0635\u0644\u0627\u064B \u0628\u0640 cot_tick. \u0646\u0639\u064A\u062F \u0627\u0633\u062A\u062E\u062F\u0627\u0645\u0647 \u0644\u062A\u0628\u0648\u064A\u0628 \xAB\u062A\u062D\u0631\u0643\u0627\u062A \u0627\u0644\u0623\u0645\u0648\u0627\u0644 \u0627\u0644\u0643\u0628\u064A\u0631\u0629\xBB." },
  { key: "fedwatch", name: "CME FedWatch", group: "us", region: "us", kind: "web", tier: "media", url: "https://www.cmegroup.com/markets/interest-rates/cme-fedwatch-tool.html", status: "blocked", http: 403, use: "blocked", note: "CME \u064A\u062D\u062C\u0628 \u0627\u0644\u062C\u0644\u0628 \u0627\u0644\u0622\u0644\u064A\u060C \u0648\u0627\u0644\u0640 API \u0645\u062F\u0641\u0648\u0639. \u0645\u0627 \u0646\u0639\u064A\u062F \u0646\u0634\u0631 \u0623\u0631\u0642\u0627\u0645\u0647." },
  // ===== الذهب والأسواق =====
  { key: "wgc", name: "World Gold Council", group: "gold", region: "world", kind: "web", tier: "official", url: "https://www.gold.org/goldhub/news", status: "error", http: 404, use: "blocked", note: "\u0645\u0627\u0643\u0648 RSS \u0639\u0627\u0645\u060C \u0648\u0634\u0631\u0648\u0637 \u0627\u0644\u0645\u0648\u0642\u0639 \u062A\u0645\u0646\u0639 \u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u0646\u0634\u0631. \u0646\u0643\u062A\u0641\u064A \u0628\u0631\u0627\u0628\u0637 \u0644\u062A\u0642\u0627\u0631\u064A\u0631\u0647\u0645." },
  { key: "lbma", name: "LBMA Gold Price", group: "gold", region: "world", kind: "json", tier: "official", url: "https://prices.lbma.org.uk/json/gold_pm.json", status: "blocked", http: 403, use: "blocked", note: "\u0645\u062D\u062C\u0648\u0628 \u0644\u0644\u062E\u0648\u0627\u062F\u0645\u060C \u0648\u0625\u0639\u0627\u062F\u0629 \u062A\u0648\u0632\u064A\u0639 \u0633\u0639\u0631 LBMA \u062A\u062D\u062A\u0627\u062C \u062A\u0631\u062E\u064A\u0635." },
  { key: "kitco", name: "Kitco News", group: "gold", region: "world", kind: "rss", tier: "media", url: "https://www.kitco.com/rss/KitcoNews.xml", status: "error", http: 404, use: "headline", note: "\u0631\u0627\u0628\u0637 RSS \u0627\u0644\u0642\u062F\u064A\u0645 \u0627\u0646\u0634\u0627\u0644 (404)." },
  { key: "investing", name: "Investing.com (\u0633\u0644\u0639)", group: "gold", region: "world", kind: "rss", tier: "media", url: "https://www.investing.com/rss/news_11.rss", status: "ok", http: 200, items: 10, use: "headline", note: "\u0639\u0646\u0648\u0627\u0646 + \u0645\u0644\u062E\u0635 \u0628\u0643\u0644\u0645\u0627\u062A\u0646\u0627 + \u0631\u0627\u0628\u0637." },
  { key: "forexlive", name: "ForexLive / investingLive", group: "gold", region: "world", kind: "rss", tier: "media", url: "https://www.forexlive.com/feed/news", status: "ok", http: 200, items: 25, use: "headline", note: "\u0633\u0631\u064A\u0639 \u062C\u062F\u0627\u064B \u0628\u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0627\u0642\u062A\u0635\u0627\u062F\u064A\u0629. \u0639\u0646\u0648\u0627\u0646 + \u0645\u0644\u062E\u0635 + \u0631\u0627\u0628\u0637." },
  { key: "ffcal", name: "Forex Factory (\u062A\u0642\u0648\u064A\u0645)", group: "gold", region: "world", kind: "json", tier: "media", url: "https://nfs.faireconomy.media/ff_calendar_thisweek.json", status: "ok", http: 200, use: "data", note: "\u0645\u0633\u062A\u062E\u062F\u0645 \u0623\u0635\u0644\u0627\u064B (news_provider=forexfactory). \u0646\u0639\u064A\u062F \u0627\u0633\u062A\u062E\u062F\u0627\u0645 econ_events." },
  { key: "fxstreet", name: "FXStreet", group: "gold", region: "world", kind: "rss", tier: "media", url: "https://www.fxstreet.com/rss/news", status: "blocked", http: 403, use: "headline", note: "\u0627\u0644\u0625\u0646\u062C\u0644\u064A\u0632\u064A \u0645\u062D\u062C\u0648\u0628 \u0628\u0640 Cloudflare. \u0627\u0644\u0646\u0633\u062E\u0629 \u0627\u0644\u0639\u0631\u0628\u064A\u0629 ar.fxstreet.com \u0634\u063A\u0651\u0627\u0644\u0629 \u0628\u0627\u0644\u0646\u0638\u0627\u0645 \u0627\u0644\u062D\u0627\u0644\u064A." },
  { key: "tradingecon", name: "Trading Economics", group: "gold", region: "world", kind: "rss", tier: "media", url: "https://tradingeconomics.com/rss/news.aspx", status: "blocked", http: 403, use: "blocked", note: "\u0645\u062D\u062C\u0648\u0628\u060C \u0648\u0627\u0644\u0640 API \u0645\u062F\u0641\u0648\u0639." },
  // ===== البنوك المركزية والمؤسسات =====
  { key: "ecb", name: "ECB", group: "cb", region: "eu", kind: "rss", tier: "official", url: "https://www.ecb.europa.eu/rss/press.xml", status: "ok", http: 200, items: 15, use: "public", note: "\u0645\u0648\u062C\u0648\u062F \u0628\u0627\u0644\u0646\u0638\u0627\u0645 \u0627\u0644\u062D\u0627\u0644\u064A." },
  { key: "boe", name: "Bank of England", group: "cb", region: "uk", kind: "rss", tier: "official", url: "https://www.bankofengland.co.uk/rss/news", status: "ok", http: 200, items: 50, use: "public" },
  { key: "boj", name: "Bank of Japan", group: "cb", region: "jp", kind: "rss", tier: "official", url: "https://www.boj.or.jp/en/rss/whatsnew.xml", status: "ok", http: 200, items: 43, use: "public" },
  { key: "imf", name: "IMF", group: "cb", region: "world", kind: "rss", tier: "official", url: "https://www.imf.org/en/News/rss?language=eng", status: "blocked", http: 403, use: "public", note: "Akamai \u064A\u062D\u062C\u0628 \u0627\u0644\u062E\u0648\u0627\u062F\u0645." },
  { key: "bis", name: "BIS", group: "cb", region: "world", kind: "rss", tier: "official", url: "https://www.bis.org/doclist/all_pressrels.rss", status: "ok", http: 200, items: 7, use: "public" },
  { key: "opec", name: "OPEC", group: "cb", region: "world", kind: "web", tier: "official", url: "https://www.opec.org/opec_web/en/press_room/28.htm", status: "blocked", http: 403, use: "blocked", note: "Cloudflare. \u0623\u062E\u0628\u0627\u0631 \u0623\u0648\u0628\u0643 \u062A\u0648\u0635\u0644\u0646\u0627 \u0639\u0628\u0631 \u0627\u0644\u0648\u0643\u0627\u0644\u0627\u062A (\u0639\u0646\u0648\u0627\u0646 + \u0631\u0627\u0628\u0637)." },
  { key: "eia", name: "EIA", group: "cb", region: "us", kind: "rss", tier: "official", url: "https://www.eia.gov/rss/todayinenergy.xml", status: "error", http: 400, use: "public", note: "\u064A\u0631\u062C\u0639 400 \u0644\u0644\u062E\u0648\u0627\u062F\u0645\u060C \u0646\u0641\u0633 \u0633\u0644\u0648\u0643 BEA (\u064A\u062D\u062A\u0627\u062C \u0641\u062D\u0635 \u0628\u062F\u0648\u0646 \u062A\u0631\u0648\u064A\u0633\u0629 \u0645\u062E\u0635\u0635\u0629)." },
  { key: "pboc", name: "\u0628\u0646\u0643 \u0627\u0644\u0634\u0639\u0628 \u0627\u0644\u0635\u064A\u0646\u064A", group: "cb", region: "cn", kind: "web", tier: "official", url: "http://www.pbc.gov.cn/en/3688110/3688172/index.html", status: "partial", http: 200, use: "public", note: "\u0635\u0641\u062D\u0629 HTML \u0628\u062F\u0648\u0646 RSS (\u0645\u0645\u0643\u0646 \u0646\u0642\u0631\u0623 \u0627\u0644\u0639\u0646\u0627\u0648\u064A\u0646 \u0644\u0627\u062D\u0642\u0627\u064B). \u0645\u0627 \u0645\u0641\u0639\u0651\u0644 \u0628\u0627\u0644\u0645\u0631\u062D\u0644\u0629 \u0627\u0644\u0623\u0648\u0644\u0649." },
  { key: "cbr", name: "\u0627\u0644\u0628\u0646\u0643 \u0627\u0644\u0645\u0631\u0643\u0632\u064A \u0627\u0644\u0631\u0648\u0633\u064A", group: "cb", region: "ru", kind: "rss", tier: "official", url: "https://www.cbr.ru/rss/RssNews", status: "ok", http: 200, items: 100, lang: "ru", use: "public" },
  { key: "snb", name: "Swiss National Bank", group: "cb", region: "ch", kind: "rss", tier: "official", url: "https://www.snb.ch/public/en/rss/news", status: "ok", http: 200, items: 20, use: "public" },
  { key: "rba", name: "Reserve Bank of Australia", group: "cb", region: "au", kind: "rss", tier: "official", url: "https://www.rba.gov.au/rss/rss-cb-media-releases.xml", status: "blocked", http: 403, use: "public", note: "Akamai \u064A\u062D\u062C\u0628 \u0627\u0644\u062E\u0648\u0627\u062F\u0645." },
  { key: "boc", name: "Bank of Canada", group: "cb", region: "ca", kind: "rss", tier: "official", url: "https://www.bankofcanada.ca/content_type/press-releases/feed/", status: "ok", http: 200, items: 11, use: "public" },
  // ===== عالمية =====
  { key: "bbc", name: "BBC Business", group: "world", region: "world", kind: "rss", tier: "media", url: "https://feeds.bbci.co.uk/news/business/rss.xml", status: "ok", http: 200, items: 49, use: "headline" },
  { key: "cnbc", name: "CNBC Economy", group: "world", region: "us", kind: "rss", tier: "media", url: "https://www.cnbc.com/id/20910258/device/rss/rss.html", status: "ok", http: 200, items: 30, use: "headline" },
  { key: "aljazeera", name: "\u0627\u0644\u062C\u0632\u064A\u0631\u0629 (\u0627\u0642\u062A\u0635\u0627\u062F)", group: "world", region: "world", kind: "rss", tier: "media", url: "https://www.aljazeera.net/aljazeerarss/a7c186be-1baa-4bd4-9d80-a84db769f779/73d0e1b4-532f-45ef-b135-bfdff8b8cab9", status: "ok", http: 200, items: 25, lang: "ar", use: "headline" },
  // ===== المحللون الروس (قنوات تيليجرام عامة، قراءة عبر t.me/s) =====
  { key: "tg_atlant", name: "Atlant Trade", group: "ru", region: "ru", kind: "tg", tier: "social", url: "https://t.me/s/AtlantTrade1", status: "ok", http: 200, items: 20, lang: "ru", use: "summary" },
  { key: "tg_finbors", name: "FINBORS", group: "ru", region: "ru", kind: "tg", tier: "social", url: "https://t.me/s/finbors", status: "ok", http: 200, items: 21, lang: "ru", use: "summary", note: "\u0641\u064A\u0647\u0627 \u0645\u0646\u0634\u0648\u0631\u0627\u062A \u0625\u0639\u0644\u0627\u0646\u064A\u0629 (\u0648\u0633\u0637\u0627\u0621/\u0634\u0631\u0627\u0643\u0627\u062A): \u062A\u0646\u0641\u0644\u062A\u0631 \u062A\u0644\u0642\u0627\u0626\u064A\u0627\u064B." },
  { key: "tg_solfer", name: "SOLFER \u0410\u043D\u0430\u043B\u0438\u0442\u0438\u043A\u0430", group: "ru", region: "ru", kind: "tg", tier: "social", url: "https://t.me/s/solfergroup", status: "ok", http: 200, items: 19, lang: "ru", use: "summary" },
  { key: "tg_breakout", name: "\u0422\u0440\u0435\u0439\u0434 \u0420\u0430\u0434\u0430\u0440 (breakoutsystem)", group: "ru", region: "ru", kind: "tg", tier: "social", url: "https://t.me/s/breakoutsystem", status: "ok", http: 200, items: 19, lang: "ru", use: "summary" },
  { key: "tg_ruinv", name: "Investing.com \u043D\u0430 \u0440\u0443\u0441\u0441\u043A\u043E\u043C", group: "ru", region: "ru", kind: "tg", tier: "media", url: "https://t.me/s/ruinvestingcom", status: "ok", http: 200, items: 18, lang: "ru", use: "summary", note: "\u0623\u063A\u0644\u0628 \u0645\u0646\u0634\u0648\u0631\u0627\u062A\u0647\u0627 \u0635\u0648\u0631 \u0628\u062F\u0648\u0646 \u0646\u0635: \u0627\u0644\u0641\u0627\u0626\u062F\u0629 \u0645\u062D\u062F\u0648\u062F\u0629." },
  { key: "tg_selfinv", name: "\u0421\u0430\u043C \u0442\u044B \u0438\u043D\u0432\u0435\u0441\u0442\u043E\u0440!", group: "ru", region: "ru", kind: "tg", tier: "social", url: "https://t.me/s/selfinvestor", status: "ok", http: 200, items: 20, lang: "ru", use: "summary" }
];

// radar/core/index.mjs
var RADAR_CORE_VERSION = "radar-core-2026-12-17.1";
export {
  BRAND,
  DEFAULT_SCHEDULE,
  LEVELS,
  MARKET_AR,
  RADAR_CORE_VERSION,
  SOURCES,
  SOURCE_GROUPS,
  TRUMP_AR,
  TRUMP_TOPICS,
  VERIFY_AR,
  baghdadTime,
  buttons,
  cluster,
  consensus,
  consensusPoll,
  consensusPost,
  decodeEntities,
  dedupe,
  detectLang,
  dueSlot,
  enrich,
  evaluateCall,
  eventKey,
  extractCall,
  fingerprint,
  goldMovePost,
  hashCall,
  impactOf,
  inviteName,
  isAd,
  isOpinion,
  jaccard,
  marketsOf,
  newsPost,
  normalize,
  parseDate,
  parseFeed,
  parseSource,
  parseTelegram,
  parseViews,
  processSource,
  rankAnalysts,
  revise,
  sameStory,
  scenarios,
  sessionsBaghdad,
  shortSummary,
  slotReady,
  staleCheck,
  stripHtml,
  tabOf,
  tokens,
  topicsOf,
  trackUrl,
  trumpMarketRelevant,
  trumpPost,
  trumpTopics,
  verifyLevel
};
