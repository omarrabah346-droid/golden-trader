// نسخة مبنية تلقائياً من radar/core بـ radar/build-edge.mjs — لا تعدّلها يدوياً
// core-sha256: ed8daee3c0c031c3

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
function parseFedReg(json, { limit = 20 } = {}) {
  let j;
  try {
    j = typeof json === "string" ? JSON.parse(json) : json;
  } catch (_) {
    return [];
  }
  return (j?.results || []).slice(0, limit).map((r) => ({ title: String(r.title || "").trim(), link: r.html_url, guid: "fr:" + r.document_number, date: parseDate(r.publication_date + "T12:00:00Z"), desc: String(r.abstract || "").slice(0, 1500) })).filter((x) => x.title && x.link);
}
function parseSource(kind, body, opts) {
  if (kind === "tg") return parseTelegram(body, opts);
  if (kind === "rss") return parseFeed(body, opts);
  if (kind === "fedreg") return parseFedReg(body, opts);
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
var INST = /* @__PURE__ */ new Set(["FED", "ECB", "BOE", "BOJ", "BOC", "boe", "boj", "boc", "PBOC", "OPEC"]);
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
var SITE_HOME = "https://albashafx.com/app.html";
var CHANNEL_HOME = "https://t.me/vexoranews123";
function footLinks() {
  return ["\u200F\u{1F4E1} \u062A\u0627\u0628\u0639 \u0631\u0627\u062F\u0627\u0631 \u0627\u0644\u0633\u0648\u0642", CHANNEL_HOME, "", "\u200F\u{1F310} \u0627\u0643\u062A\u0634\u0641 \u0645\u0646\u0635\u0629 VEXORA", "https://albashafx.com"].join("\n");
}
function withFooter(html) {
  const f = footLinks(), t = String(html || "").trimEnd();
  return t.endsWith(f) ? t : (t.includes("\u200F\u{1F4E1} \u062A\u0627\u0628\u0639 \u0631\u0627\u062F\u0627\u0631 \u0627\u0644\u0633\u0648\u0642") ? t.slice(0, t.lastIndexOf("\u200F\u{1F4E1} \u062A\u0627\u0628\u0639 \u0631\u0627\u062F\u0627\u0631 \u0627\u0644\u0633\u0648\u0642")).trimEnd() : t) + "\n\n" + f;
}
function fitCaption(html, max = 1024) {
  const full = withFooter(html);
  if (full.length <= max) return full;
  const f = footLinks(), body = full.slice(0, full.length - f.length).trimEnd().split("\n");
  while (body.length && (body.join("\n") + "\n\u2026\n\n" + f).length > max) body.pop();
  return body.join("\n") + "\n\u2026\n\n" + f;
}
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
  lines.push("", `${RLM}\u{1F550} ${baghdadTime(item.date, { withDate: true })} \u0628\u062A\u0648\u0642\u064A\u062A \u0628\u063A\u062F\u0627\u062F`, `${RLM}\u{1F517} <a href="${esc(item.link)}">\u0627\u0644\u0645\u0635\u062F\u0631 \u0627\u0644\u0623\u0635\u0644\u064A: ${esc(item.source_name || "")}</a>`, "", footLinks(channelLink || CHANNEL_HOME));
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
    footLinks(channelLink || CHANNEL_HOME)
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
    footLinks(channelLink || CHANNEL_HOME)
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
    footLinks(channelLink || CHANNEL_HOME)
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
  { at: "12:00", kind: "gold_radar", ar: "\u0631\u0627\u062F\u0627\u0631 \u0627\u0644\u0630\u0647\u0628" },
  // كانت 11:00: تتعارض ويّا افتتاح لندن شتاءً,
  { at: "13:00", kind: "analysts", ar: "\u062A\u0648\u0642\u0639\u0627\u062A \u0627\u0644\u0645\u062D\u0644\u0644\u064A\u0646" },
  { at: "15:00", kind: "us_data", ar: "\u0627\u0644\u0623\u062E\u0628\u0627\u0631 \u0627\u0644\u0627\u0642\u062A\u0635\u0627\u062F\u064A\u0629 \u0627\u0644\u0623\u0645\u0631\u064A\u0643\u064A\u0629" },
  { at: "18:00", kind: "markets_move", ar: "\u062A\u062D\u0631\u0643\u0627\u062A \u0627\u0644\u0623\u0633\u0648\u0627\u0642" },
  // كانت 17:00: تتعارض ويّا افتتاح نيويورك شتاءً,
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
    confirm_only: !!src.confirmOnly,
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
    } else if (src.confirmOnly) {
      it.rejected = "\u0645\u0635\u062F\u0631 \u062A\u0623\u0643\u064A\u062F \u0641\u0642\u0637 (\u0645\u0627 \u064A\u0646\u0639\u0631\u0636 \u0644\u062D\u0627\u0644\u0647)";
      it.confirm_only = true;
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
  const srcs = x.sources || [x.source];
  if (x.level === "critical" && srcs.every((k) => k === "trumpstruth")) x.level = "high";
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
  for (const it of newItems.filter((x) => !x.rejected || x.confirm_only)) {
    const m = pool.find((p) => p.source !== it.source && sameStory(p, it).same) || pool.find((p) => p.guid === it.guid || p.link === it.link);
    if (m) {
      if (m.guid === it.guid || m.link === it.link) continue;
      m.sources = [.../* @__PURE__ */ new Set([...m.sources || [m.source], it.source])];
      const before = m.verify;
      enrich(m, { now, sourcesCount: m.sources.length });
      dups.push({ dup: it, of: m.guid, upgraded: before !== m.verify ? `${before}\u2192${m.verify}` : null });
      continue;
    }
    if (it.confirm_only) continue;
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

// radar/core/planner.mjs
var RLM2 = "\u200F";
var esc2 = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
var f2 = (v, d = 2) => (+v).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
var sign = (v) => (v > 0 ? "+" : v < 0 ? "\u2212" : "") + f2(Math.abs(v));
var foot = (ch) => footLinks(ch || CHANNEL_HOME);
var bgdKey = (iso) => new Date(Date.parse(iso) + 3 * 36e5).toISOString().slice(0, 10);
var bgdDow = (iso) => new Date(Date.parse(iso) + 3 * 36e5).getUTCDay();
function sessionOpens(dateIso) {
  const at = (tz, hh) => {
    const d = new Date(dateIso), y = d.getUTCFullYear(), mo = d.getUTCMonth(), da = d.getUTCDate();
    for (let off = -12; off <= 14; off++) {
      const t = new Date(Date.UTC(y, mo, da, hh - off, 0));
      if (+new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", hour12: false }).format(t) === hh) return baghdadTime(t.toISOString());
    }
    return null;
  };
  return { london: at("Europe/London", 8), ny: at("America/New_York", 9) };
}
function buildSchedule(nowIso, base = DEFAULT_SCHEDULE) {
  const s = [...base], o = sessionOpens(nowIso), dow = bgdDow(nowIso);
  if (o.london) s.push({ at: o.london, kind: "london_open", ar: "\u0627\u0641\u062A\u062A\u0627\u062D \u0644\u0646\u062F\u0646" });
  if (o.ny) s.push({ at: o.ny, kind: "ny_open", ar: "\u0627\u0641\u062A\u062A\u0627\u062D \u0646\u064A\u0648\u064A\u0648\u0631\u0643" });
  if (dow === 5) s.push({ at: "22:30", kind: "weekly_wrap", ar: "\u062D\u0635\u064A\u0644\u0629 \u0627\u0644\u0623\u0633\u0628\u0648\u0639" });
  if (dow === 6) s.push({ at: "12:00", kind: "whales", ar: "\u062A\u062D\u0631\u0643\u0627\u062A \u0627\u0644\u0623\u0645\u0648\u0627\u0644 \u0627\u0644\u0643\u0628\u064A\u0631\u0629 (COT)" });
  const weekend = dow === 6 || dow === 0 && false;
  return s.filter((x) => !weekend || ["daily_wrap", "whales", "challenge", "quiz"].includes(x.kind)).sort((a, b) => a.at.localeCompare(b.at));
}
function slotNow(nowIso, schedule, tol = 4) {
  const [h, m] = baghdadTime(nowIso).split(":").map(Number), cur = h * 60 + m;
  return schedule.find((s) => {
    const [a, b] = s.at.split(":").map(Number);
    return Math.abs(a * 60 + b - cur) <= tol;
  }) || null;
}
function canPost({ kind, level }, state, cfg, nowMs) {
  const crit = level === "critical", max = +cfg.daily_max || 12, gap = (+cfg.min_gap_min || 25) * 6e4;
  if (state.sentToday >= max + (crit ? 3 : 0)) return { ok: false, why: `\u0648\u0635\u0644 \u0627\u0644\u062D\u062F \u0627\u0644\u064A\u0648\u0645\u064A (${state.sentToday})` };
  if (!crit && state.lastSentAt && nowMs - Date.parse(state.lastSentAt) < gap) return { ok: false, why: "\u0623\u0642\u0644 \u0645\u0646 \u0627\u0644\u0641\u0627\u0635\u0644 \u0628\u064A\u0646 \u0645\u0646\u0634\u0648\u0631\u064A\u0646" };
  if (kind === "gold_move" && state.lastKindAt?.gold_move && nowMs - Date.parse(state.lastKindAt.gold_move) < (+cfg.gold_cooldown_min || 90) * 6e4) return { ok: false, why: "\u062D\u0631\u0643\u0629 \u0630\u0647\u0628 \u0627\u0646\u0631\u0633\u0644\u062A \u0642\u0628\u0644 \u0634\u0648\u064A\u0629" };
  return { ok: true };
}
function goldMove(bars, { usd = 12, nowS = Date.now() / 1e3, maxLagMin = 12 } = {}) {
  if (!bars || bars.length < 4) return null;
  const last = bars[bars.length - 1], closeT = +last[0] + 300;
  if (nowS - closeT > maxLagMin * 60) return { stale: true };
  const ref = bars[bars.length - 4], d = +last[4] - +ref[4];
  if (Math.abs(d) < usd) return null;
  const win = bars.slice(-25);
  return {
    prev: +ref[4],
    now: +last[4],
    from: new Date((+ref[0] + 300) * 1e3).toISOString(),
    to: new Date(closeT * 1e3).toISOString(),
    delta: d,
    pct: d / +ref[4] * 100,
    series: win.map((b) => +b[4]),
    hi: Math.max(...win.map((b) => +b[2])),
    lo: Math.min(...win.map((b) => +b[3]))
  };
}
function levels24h(h1bars) {
  const xs = (h1bars || []).slice(-24);
  if (!xs.length) return [];
  return [{ p: Math.max(...xs.map((b) => +b[2])), why: "\u0623\u0639\u0644\u0649 \u0633\u0639\u0631 \u0622\u062E\u0631 24 \u0633\u0627\u0639\u0629" }, { p: Math.min(...xs.map((b) => +b[3])), why: "\u0623\u062F\u0646\u0649 \u0633\u0639\u0631 \u0622\u062E\u0631 24 \u0633\u0627\u0639\u0629" }];
}
function nearEvent(items, toIso, min = 30) {
  const t = Date.parse(toIso), rank = { critical: 4, high: 3, medium: 2, analysis: 1, general: 0 };
  return (items || []).filter((x) => x.title_ar && Math.abs(Date.parse(x.date) - t) <= min * 6e4 && (x.markets || []).some((m) => ["gold", "usd"].includes(m))).sort((a, b) => (rank[b.level] || 0) - (rank[a.level] || 0))[0] || null;
}
function goldMovePlan(mv, { items = [], h1 = [], ch } = {}) {
  if (!mv || mv.stale) return { skip: mv?.stale ? "\u0623\u0633\u0639\u0627\u0631 \u0627\u0644\u0630\u0647\u0628 \u0642\u062F\u064A\u0645\u0629" : "\u0627\u0644\u062D\u0631\u0643\u0629 \u0623\u0642\u0644 \u0645\u0646 \u0627\u0644\u062D\u062F" };
  const up = mv.delta > 0, ev = nearEvent(items, mv.to), lv = levels24h(h1);
  const html = [
    `${RLM2}<b>\u{1F6A8} \u0645\u0627\u0630\u0627 \u062D\u062F\u062B \u0644\u0644\u0630\u0647\u0628 \u062E\u0644\u0627\u0644 \u0622\u062E\u0631 15 \u062F\u0642\u064A\u0642\u0629\u061F</b>`,
    "",
    `${RLM2}\u{1F947} \u0627\u0644\u0633\u0639\u0631 \u0627\u0644\u0633\u0627\u0628\u0642: <code>${f2(mv.prev)}</code> (${baghdadTime(mv.from)})`,
    `${RLM2}${up ? "\u{1F4C8}" : "\u{1F4C9}"} \u0627\u0644\u0633\u0639\u0631 \u0627\u0644\u062D\u0627\u0644\u064A: <code>${f2(mv.now)}</code> (${baghdadTime(mv.to)})`,
    `${RLM2}\u26A1 \u0645\u0642\u062F\u0627\u0631 \u0627\u0644\u062D\u0631\u0643\u0629: <b>${sign(mv.delta)}$ (${sign(mv.pct)}%)</b>`,
    `${RLM2}\u{1F4F0} \u0627\u0644\u062D\u062F\u062B \u0627\u0644\u0645\u062A\u0632\u0627\u0645\u0646: ${ev ? esc2(ev.title_ar) : "\u0645\u0627 \u0631\u0635\u062F\u0646\u0627 \u062E\u0628\u0631 \u0645\u0624\u0643\u062F \u0628\u0646\u0641\u0633 \u0627\u0644\u062A\u0648\u0642\u064A\u062A"}`,
    ...lv.length ? ["", `${RLM2}\u{1F441} <b>\u0645\u0633\u062A\u0648\u064A\u0627\u062A \u062A\u0633\u062A\u062D\u0642 \u0627\u0644\u0645\u0631\u0627\u0642\u0628\u0629</b>`, ...lv.map((l) => `${RLM2}\u2022 <code>${f2(l.p)}</code> ${l.why}`)] : [],
    "",
    foot(ch)
  ].join("\n");
  return {
    kind: "gold_move",
    template: up ? "gold_up" : "gold_down",
    level: "high",
    html,
    campaign: "radar-gold",
    data: { time: baghdadTime(mv.to, { withDate: true }) + " \u0628\u062A\u0648\u0642\u064A\u062A \u0628\u063A\u062F\u0627\u062F", window: `\u0645\u0646 ${baghdadTime(mv.from)} \u0625\u0644\u0649 ${baghdadTime(mv.to)}`, prev: mv.prev, now: mv.now, series: mv.series, levels: lv.map((l) => ({ v: l.p, label: l.why })), event: ev?.title_ar || "", source: "\u0623\u0633\u0639\u0627\u0631 XAU/USD \u0645\u0646 \u0645\u062D\u0631\u0643 \u0641\u064A\u0643\u0633\u0648\u0631\u0627" }
  };
}
var CUR = { USD: "\u{1F1FA}\u{1F1F8}", EUR: "\u{1F1EA}\u{1F1FA}", GBP: "\u{1F1EC}\u{1F1E7}", JPY: "\u{1F1EF}\u{1F1F5}", CNY: "\u{1F1E8}\u{1F1F3}", CAD: "\u{1F1E8}\u{1F1E6}", AUD: "\u{1F1E6}\u{1F1FA}", NZD: "\u{1F1F3}\u{1F1FF}", CHF: "\u{1F1E8}\u{1F1ED}" };
function eventsBetween(events, aIso, bIso, { high = true } = {}) {
  const a = Date.parse(aIso), b = Date.parse(bIso);
  return (events || []).filter((e) => {
    const t = Date.parse(e.at);
    return t >= a && t < b && (!high || e.impact === "High");
  }).sort((x, y) => Date.parse(x.at) - Date.parse(y.at));
}
function eventsPlan(kind, title, evs, { ch, empty }) {
  if (!evs.length) return { skip: empty };
  const html = [
    `${RLM2}<b>${title}</b>`,
    "",
    ...evs.slice(0, 10).map((e) => `${RLM2}${CUR[e.country] || "\u{1F30D}"} <code>${baghdadTime(e.at)}</code> ${esc2(e.title_ar || e.title)}${e.forecast ? ` \xB7 \u0627\u0644\u0645\u062A\u0648\u0642\u0639 <code>${esc2(e.forecast)}</code>` : ""}${e.previous ? ` \xB7 \u0627\u0644\u0633\u0627\u0628\u0642 <code>${esc2(e.previous)}</code>` : ""}`),
    "",
    `${RLM2}\u{1F550} \u0627\u0644\u0623\u0648\u0642\u0627\u062A \u0628\u062A\u0648\u0642\u064A\u062A \u0628\u063A\u062F\u0627\u062F`,
    "",
    foot(ch)
  ].join("\n");
  return {
    kind,
    template: "week_ahead",
    level: "medium",
    html,
    campaign: "radar-news",
    data: { kicker: { agenda: "\u0623\u062C\u0646\u062F\u0629 \u0627\u0644\u064A\u0648\u0645", next_day: "\u0627\u0633\u062A\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u063A\u062F", upcoming: "\u0627\u0644\u0633\u0627\u0639\u0627\u062A \u0627\u0644\u062C\u0627\u064A\u0629" }[kind] || "\u0627\u0644\u0623\u062C\u0646\u062F\u0629", title, time: "\u0627\u0644\u0623\u0648\u0642\u0627\u062A \u0628\u062A\u0648\u0642\u064A\u062A \u0628\u063A\u062F\u0627\u062F", range: "", events: evs.slice(0, 8).map((e) => ({ name: e.title_ar || e.title, when: baghdadTime(e.at), high: e.impact === "High" })), source: "\u0627\u0644\u062A\u0642\u0648\u064A\u0645 \u0627\u0644\u0627\u0642\u062A\u0635\u0627\u062F\u064A" }
  };
}
var agendaPlan = (events, nowIso, o = {}) => {
  const d0 = bgdKey(nowIso);
  return eventsPlan("agenda", "\u{1F4C5} \u0623\u062C\u0646\u062F\u0629 \u0627\u0644\u0623\u0633\u0648\u0627\u0642 \u0627\u0644\u064A\u0648\u0645", eventsBetween(events, nowIso, new Date(Date.parse(d0 + "T21:00:00Z")).toISOString()), { ...o, empty: "\u0645\u0627\u0643\u0648 \u0623\u062D\u062F\u0627\u062B \u0645\u0647\u0645\u0629 \u0628\u0627\u0642\u064A \u0627\u0644\u064A\u0648\u0645" });
};
var nextDayPlan = (events, nowIso, o = {}) => {
  const d0 = bgdKey(nowIso), a = new Date(Date.parse(d0 + "T21:00:00Z")), b = /* @__PURE__ */ new Date(+a + 864e5);
  return eventsPlan("next_day", "\u{1F319} \u0627\u0633\u062A\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u064A\u0648\u0645 \u0627\u0644\u062A\u0627\u0644\u064A", eventsBetween(events, a.toISOString(), b.toISOString()), { ...o, empty: "\u0645\u0627\u0643\u0648 \u0623\u062D\u062F\u0627\u062B \u0645\u0647\u0645\u0629 \u0628\u0627\u062C\u0631" });
};
var upcomingPlan = (events, nowIso, o = {}) => eventsPlan("upcoming", "\u23F3 \u0623\u0647\u0645 \u0627\u0644\u0623\u062D\u062F\u0627\u062B \u062E\u0644\u0627\u0644 \u0627\u0644\u0633\u0627\u0639\u0627\u062A \u0627\u0644\u062C\u0627\u064A\u0629", eventsBetween(events, nowIso, new Date(Date.parse(nowIso) + 6 * 36e5).toISOString()), { ...o, empty: "\u0645\u0627\u0643\u0648 \u0623\u062D\u062F\u0627\u062B \u0645\u0647\u0645\u0629 \u062E\u0644\u0627\u0644 6 \u0633\u0627\u0639\u0627\u062A" });
var VS = /(.+?)\s+([+−-]?\d[\d.,]*\s?[%KkMmBb]?)\s+vs\.?\s+([+−-]?\d[\d.,]*\s?[%KkMmBb]?)\s*(estimate|expected|exp|prior)?/i;
function parseVs(title) {
  const m = VS.exec(String(title || ""));
  return m ? { name: m[1].replace(/^(US|U\.S\.)\s+/i, "").trim(), actual: m[2].replace(/\s/g, ""), forecast: m[3].replace(/\s/g, "") } : null;
}
function usDataPlan(items, events, nowIso, { ch } = {}) {
  const t = Date.parse(nowIso), rows = (items || []).filter((x) => x.region === "us" && t - Date.parse(x.date) < 8 * 36e5).map((x) => ({ x, v: parseVs(x.title) })).filter((z) => z.v).slice(0, 5);
  const up = eventsBetween((events || []).filter((e) => e.country === "USD"), nowIso, new Date(t + 8 * 36e5).toISOString());
  if (!rows.length && !up.length) return { skip: "\u0645\u0627\u0643\u0648 \u0628\u064A\u0627\u0646\u0627\u062A \u0623\u0645\u0631\u064A\u0643\u064A\u0629 \u0627\u0644\u064A\u0648\u0645" };
  const html = [
    `${RLM2}<b>\u{1F1FA}\u{1F1F8} \u0627\u0644\u0623\u062E\u0628\u0627\u0631 \u0627\u0644\u0627\u0642\u062A\u0635\u0627\u062F\u064A\u0629 \u0627\u0644\u0623\u0645\u0631\u064A\u0643\u064A\u0629</b>`,
    "",
    ...rows.map(({ x, v }) => `${RLM2}\u{1F4CA} ${esc2(x.title_ar || v.name)}: <b>${esc2(v.actual)}</b> \u0645\u0642\u0627\u0628\u0644 \u0627\u0644\u0645\u062A\u0648\u0642\u0639 <code>${esc2(v.forecast)}</code>`),
    ...up.length ? ["", `${RLM2}\u23F3 <b>\u0627\u0644\u062C\u0627\u064A \u0627\u0644\u064A\u0648\u0645</b>`, ...up.slice(0, 5).map((e) => `${RLM2}\u2022 <code>${baghdadTime(e.at)}</code> ${esc2(e.title_ar || e.title)}`)] : [],
    "",
    foot(ch)
  ].join("\n");
  return {
    kind: "us_data",
    template: rows.length ? "economy" : "week_ahead",
    level: "medium",
    html,
    campaign: "radar-news",
    data: rows.length ? { title: "\u0628\u064A\u0627\u0646\u0627\u062A \u0623\u0645\u0631\u064A\u0643\u064A\u0629: \u0627\u0644\u0641\u0639\u0644\u064A \u0645\u0642\u0627\u0628\u0644 \u0627\u0644\u0645\u062A\u0648\u0642\u0639", time: baghdadTime(nowIso, { withDate: true }) + " \u0628\u062A\u0648\u0642\u064A\u062A \u0628\u063A\u062F\u0627\u062F", rows: rows.map(({ x, v }) => ({ name: x.title_ar || v.name, country: "\u0627\u0644\u0648\u0644\u0627\u064A\u0627\u062A \u0627\u0644\u0645\u062A\u062D\u062F\u0629", actual: v.actual, forecast: v.forecast, beat: 0 })), source: "\u0627\u0644\u0645\u0635\u0627\u062F\u0631: \u0628\u064A\u0627\u0646\u0627\u062A \u0631\u0633\u0645\u064A\u0629 \u0648\u0639\u0646\u0627\u0648\u064A\u0646 \u0627\u0644\u0648\u0643\u0627\u0644\u0627\u062A" } : { title: "\u0627\u0644\u0623\u062E\u0628\u0627\u0631 \u0627\u0644\u0623\u0645\u0631\u064A\u0643\u064A\u0629 \u0627\u0644\u062C\u0627\u064A\u0629", time: "\u0628\u062A\u0648\u0642\u064A\u062A \u0628\u063A\u062F\u0627\u062F", events: up.map((e) => ({ name: e.title_ar || e.title, when: baghdadTime(e.at), high: true })) }
  };
}
function marketsPlan(kind, title, prices, extra = {}, { ch, nowIso } = {}) {
  const ps = Object.entries(prices || {}).filter(([, p]) => isFinite(p.last) && isFinite(p.ref));
  if (!ps.length) return { skip: "\u0645\u0627\u0643\u0648 \u0623\u0633\u0639\u0627\u0631 \u0645\u062D\u062F\u0651\u062B\u0629" };
  const L = ps.map(([s, p]) => {
    const ch2 = (p.last - p.ref) / p.ref * 100;
    return { s, name: p.name || s, last: p.last, pct: ch2, dec: p.dec ?? 2 };
  });
  const html = [
    `${RLM2}<b>${title}</b>`,
    "",
    ...L.map((x) => `${RLM2}${x.pct >= 0 ? "\u{1F7E2}" : "\u{1F534}"} ${esc2(x.name)}: <code>${f2(x.last, x.dec)}</code> (${sign(x.pct)}%)`),
    ...extra.effr ? [`${RLM2}\u{1F3E6} \u0627\u0644\u0641\u0627\u0626\u062F\u0629 \u0627\u0644\u0641\u0639\u0644\u064A\u0629 \u0628\u0627\u0644\u0641\u064A\u062F\u0631\u0627\u0644\u064A (EFFR): <code>${f2(extra.effr)}%</code>`] : [],
    ...extra.y10 ? [`${RLM2}\u{1F4DC} \u0639\u0627\u0626\u062F \u0633\u0646\u062F\u0627\u062A 10 \u0633\u0646\u0648\u0627\u062A: <code>${f2(extra.y10)}%</code>${extra.y2 ? ` \xB7 \u0633\u0646\u062A\u064A\u0646 <code>${f2(extra.y2)}%</code>` : ""}`] : [],
    "",
    `${RLM2}<i>\u0627\u0644\u062A\u063A\u064A\u0651\u0631 \u0645\u0642\u0627\u0631\u0646\u0629 \u0628\u0646\u0641\u0633 \u0627\u0644\u0648\u0642\u062A \u0623\u0645\u0633.</i>`,
    "",
    foot(ch)
  ].join("\n");
  return {
    kind,
    template: "daily_wrap",
    level: "medium",
    html,
    campaign: "radar-wrap",
    data: { kicker: { london_open: "\u0627\u0641\u062A\u062A\u0627\u062D \u0644\u0646\u062F\u0646", ny_open: "\u0627\u0641\u062A\u062A\u0627\u062D \u0646\u064A\u0648\u064A\u0648\u0631\u0643" }[kind] || "\u0627\u0644\u0623\u0633\u0648\u0627\u0642", title: title.replace(/^\S+\s/, ""), time: nowIso ? baghdadTime(nowIso, { withDate: true }) + " \u0628\u062A\u0648\u0642\u064A\u062A \u0628\u063A\u062F\u0627\u062F" : "", date: "", items: L.map((x) => ({ t: x.name, v: `${sign(x.pct)}%`, col: x.pct >= 0 ? "#22C687" : "#F0606F" })), source: "\u0623\u0633\u0639\u0627\u0631 \u0627\u0644\u0645\u0646\u0635\u0629 \xB7 \u0645\u0635\u0627\u062F\u0631 \u0631\u0633\u0645\u064A\u0629" }
  };
}
var RANK = { critical: 4, high: 3, medium: 2, analysis: 1, general: 0 };
function wrapPlan(kind, items, prices, { ch, nowIso, days = 1 } = {}) {
  const t = Date.parse(nowIso), top = (items || []).filter((x) => x.title_ar && t - Date.parse(x.date) < days * 864e5 && x.level !== "general" && x.level !== "analysis").sort((a, b) => RANK[b.level] - RANK[a.level] || Date.parse(b.date) - Date.parse(a.date));
  const seen = /* @__PURE__ */ new Set(), pick = [];
  for (const x of top) {
    const k = x.tab + (x.markets || [])[0];
    if (pick.length >= 6) break;
    if (seen.has(x.title_ar)) continue;
    seen.add(x.title_ar);
    pick.push(x);
  }
  const g = prices?.["XAU/USD"];
  if (pick.length < 2 && !g) return { skip: "\u0645\u0627\u0643\u0648 \u0623\u062E\u0628\u0627\u0631 \u0643\u0627\u0641\u064A\u0629 \u0644\u0644\u062D\u0635\u064A\u0644\u0629" };
  const title = days > 1 ? "\u{1F4C6} \u062D\u0635\u064A\u0644\u0629 \u0627\u0644\u0623\u0633\u0628\u0648\u0639" : "\u{1F319} \u062D\u0635\u064A\u0644\u0629 \u0627\u0644\u064A\u0648\u0645";
  const html = [
    `${RLM2}<b>${title}</b>`,
    "",
    ...pick.map((x) => `${RLM2}${x.level === "critical" ? "\u{1F534}" : x.level === "high" ? "\u{1F7E0}" : "\u{1F7E1}"} ${esc2(x.title_ar)}`),
    ...g ? ["", `${RLM2}\u{1F947} \u0627\u0644\u0630\u0647\u0628: <code>${f2(g.last)}</code> (${sign((g.last - g.ref) / g.ref * 100)}% ${days > 1 ? "\u062E\u0644\u0627\u0644 \u0627\u0644\u0623\u0633\u0628\u0648\u0639" : "\u062E\u0644\u0627\u0644 \u0627\u0644\u064A\u0648\u0645"})`] : [],
    "",
    foot(ch)
  ].join("\n");
  return {
    kind,
    template: "daily_wrap",
    level: "medium",
    html,
    campaign: "radar-wrap",
    data: { kicker: days > 1 ? "\u062D\u0635\u064A\u0644\u0629 \u0627\u0644\u0623\u0633\u0628\u0648\u0639" : "\u062D\u0635\u064A\u0644\u0629 \u0627\u0644\u064A\u0648\u0645", title: title.replace(/^\S+\s/, ""), time: baghdadTime(nowIso, { withDate: true }) + " \u0628\u062A\u0648\u0642\u064A\u062A \u0628\u063A\u062F\u0627\u062F", items: pick.slice(0, 5).map((x) => ({ t: x.title_ar, v: "", col: x.level === "critical" ? "#F0606F" : x.level === "high" ? "#F0A040" : "#E9BF4F" })), source: "\u0645\u0635\u0627\u062F\u0631 \u0627\u0644\u0631\u0627\u062F\u0627\u0631" }
  };
}
var QUIZ = [
  ["\u0634\u0646\u0648 \u064A\u0639\u0646\u064A \xAB\u0627\u0644\u0633\u0628\u0631\u064A\u062F\xBB\u061F", ["\u0627\u0644\u0641\u0631\u0642 \u0628\u064A\u0646 \u0633\u0639\u0631 \u0627\u0644\u0634\u0631\u0627\u0621 \u0648\u0627\u0644\u0628\u064A\u0639", "\u0639\u0645\u0648\u0644\u0629 \u0634\u0647\u0631\u064A\u0629 \u062B\u0627\u0628\u062A\u0629", "\u062D\u062C\u0645 \u0627\u0644\u0635\u0641\u0642\u0629", "\u0627\u0644\u0631\u0628\u062D \u0627\u0644\u0645\u062A\u0648\u0642\u0639"], 0, "\u0627\u0644\u0633\u0628\u0631\u064A\u062F \u0647\u0648 \u0627\u0644\u0641\u0631\u0642 \u0628\u064A\u0646 \u0633\u0639\u0631 \u0627\u0644\u0634\u0631\u0627\u0621 (Ask) \u0648\u0633\u0639\u0631 \u0627\u0644\u0628\u064A\u0639 (Bid)\u060C \u0648\u0647\u0648 \u0643\u0644\u0641\u0629 \u062A\u062F\u0641\u0639\u0647\u0627 \u0645\u0639 \u0643\u0644 \u0635\u0641\u0642\u0629."],
  ["\u0625\u0630\u0627 \u0637\u0644\u0639 \u0627\u0644\u062A\u0636\u062E\u0645 \u0627\u0644\u0623\u0645\u0631\u064A\u0643\u064A \u0623\u0639\u0644\u0649 \u0645\u0646 \u0627\u0644\u0645\u062A\u0648\u0642\u0639\u060C \u0634\u0646\u0648 \u0627\u0644\u062A\u0623\u062B\u064A\u0631 \u0627\u0644\u0623\u0642\u0631\u0628 \u0639\u0644\u0649 \u0627\u0644\u062F\u0648\u0644\u0627\u0631 \u0639\u0627\u062F\u0629\u061F", ["\u064A\u0642\u0648\u0649 \u063A\u0627\u0644\u0628\u0627\u064B", "\u064A\u0636\u0639\u0641 \u062F\u0627\u0626\u0645\u0627\u064B", "\u0645\u0627 \u064A\u062A\u0623\u062B\u0631", "\u064A\u062A\u0648\u0642\u0641 \u0627\u0644\u062A\u062F\u0627\u0648\u0644"], 0, "\u062A\u0636\u062E\u0645 \u0623\u0639\u0644\u0649 \u064A\u0631\u0641\u0639 \u0627\u062D\u062A\u0645\u0627\u0644 \u0641\u0627\u0626\u062F\u0629 \u0623\u0639\u0644\u0649 \u0644\u0641\u062A\u0631\u0629 \u0623\u0637\u0648\u0644\u060C \u0648\u0647\u0630\u0627 \u0639\u0627\u062F\u0629 \u064A\u062F\u0639\u0645 \u0627\u0644\u062F\u0648\u0644\u0627\u0631. \u0645\u0648 \u0642\u0627\u0639\u062F\u0629 \u062B\u0627\u0628\u062A\u0629 \u0644\u0643\u0644 \u0645\u0631\u0629."],
  ["\u0634\u0646\u0648 \u0648\u0638\u064A\u0641\u0629 \xAB\u0648\u0642\u0641 \u0627\u0644\u062E\u0633\u0627\u0631\u0629\xBB\u061F", ["\u064A\u0633\u0643\u0651\u0631 \u0627\u0644\u0635\u0641\u0642\u0629 \u0639\u0646\u062F \u062D\u062F \u062E\u0633\u0627\u0631\u0629 \u0645\u062D\u062F\u062F", "\u064A\u0632\u064A\u062F \u0627\u0644\u0631\u0627\u0641\u0639\u0629", "\u064A\u0641\u062A\u062D \u0635\u0641\u0642\u0629 \u0639\u0643\u0633\u064A\u0629", "\u064A\u0636\u0627\u0639\u0641 \u0627\u0644\u0631\u0628\u062D"], 0, "\u0648\u0642\u0641 \u0627\u0644\u062E\u0633\u0627\u0631\u0629 \u064A\u062D\u062F\u062F \u0623\u0642\u0635\u0649 \u062E\u0633\u0627\u0631\u0629 \u062A\u0642\u0628\u0644\u0647\u0627 \u0628\u0627\u0644\u0635\u0641\u0642\u0629 \u0648\u064A\u0633\u0643\u0651\u0631\u0647\u0627 \u062A\u0644\u0642\u0627\u0626\u064A\u0627\u064B."],
  ["\u0625\u0630\u0627 \u062A\u062E\u0627\u0637\u0631 \u0628\u0640 1% \u0645\u0646 \u062D\u0633\u0627\u0628\u0643 \u0628\u0643\u0644 \u0635\u0641\u0642\u0629\u060C \u0648\u062D\u0633\u0627\u0628\u0643 1000$\u060C \u0643\u0645 \u0627\u0644\u062E\u0633\u0627\u0631\u0629 \u0627\u0644\u0642\u0635\u0648\u0649 \u0628\u0627\u0644\u0635\u0641\u0642\u0629\u061F", ["10$", "100$", "1$", "50$"], 0, "1% \u0645\u0646 1000$ = 10$. \u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0645\u062E\u0627\u0637\u0631\u0629 \u062A\u062D\u0645\u064A\u0643 \u0645\u0646 \u0633\u0644\u0633\u0644\u0629 \u062E\u0633\u0627\u0626\u0631."],
  ["\u0634\u0646\u0648 \u064A\u0639\u0646\u064A \xAB\u0646\u0633\u0628\u0629 \u0627\u0644\u0639\u0627\u0626\u062F \u0644\u0644\u0645\u062E\u0627\u0637\u0631\u0629 1:2\xBB\u061F", ["\u0627\u0644\u0647\u062F\u0641 \u0636\u0639\u0641 \u0645\u0633\u0627\u0641\u0629 \u0627\u0644\u0648\u0642\u0641", "\u0627\u0644\u0648\u0642\u0641 \u0636\u0639\u0641 \u0627\u0644\u0647\u062F\u0641", "\u062A\u0631\u0628\u062D \u0645\u0631\u062A\u064A\u0646 \u0645\u0646 \u062B\u0644\u0627\u062B", "\u0631\u0627\u0641\u0639\u0629 1:200"], 0, "\u0625\u0630\u0627 \u0627\u0644\u0648\u0642\u0641 10$ \u0648\u0627\u0644\u0647\u062F\u0641 20$ \u0641\u0627\u0644\u0646\u0633\u0628\u0629 1:2."],
  ["\u062A\u0642\u0631\u064A\u0631 \u0627\u0644\u0648\u0638\u0627\u0626\u0641 \u0627\u0644\u0623\u0645\u0631\u064A\u0643\u064A (NFP) \u064A\u0637\u0644\u0639 \u0639\u0627\u062F\u0629 \u0628\u0623\u064A \u064A\u0648\u0645\u061F", ["\u0623\u0648\u0644 \u062C\u0645\u0639\u0629 \u0645\u0646 \u0627\u0644\u0634\u0647\u0631", "\u0643\u0644 \u0627\u062B\u0646\u064A\u0646", "\u0622\u062E\u0631 \u062E\u0645\u064A\u0633", "\u0643\u0644 \u064A\u0648\u0645"], 0, "\u064A\u0635\u062F\u0631 \u0639\u0627\u062F\u0629 \u0623\u0648\u0644 \u062C\u0645\u0639\u0629 \u0645\u0646 \u0627\u0644\u0634\u0647\u0631\u060C \u0648\u0647\u0648 \u0645\u0646 \u0623\u0643\u062B\u0631 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u062A\u062D\u0631\u064A\u0643\u0627\u064B \u0644\u0644\u0630\u0647\u0628 \u0648\u0627\u0644\u062F\u0648\u0644\u0627\u0631."],
  ["\u0634\u0646\u0648 \u062A\u0642\u064A\u0633 \xAB\u0637\u0644\u0628\u0627\u062A \u0625\u0639\u0627\u0646\u0629 \u0627\u0644\u0628\u0637\u0627\u0644\u0629 \u0627\u0644\u0623\u0633\u0628\u0648\u0639\u064A\u0629\xBB\u061F", ["\u0639\u062F\u062F \u0627\u0644\u0645\u062A\u0642\u062F\u0645\u064A\u0646 \u0627\u0644\u062C\u062F\u062F \u0644\u0644\u0625\u0639\u0627\u0646\u0629", "\u0646\u0633\u0628\u0629 \u0627\u0644\u062A\u0636\u062E\u0645", "\u0645\u064A\u0632\u0627\u0646 \u0627\u0644\u062A\u062C\u0627\u0631\u0629", "\u0627\u0644\u0646\u0627\u062A\u062C \u0627\u0644\u0645\u062D\u0644\u064A"], 0, "\u062A\u0635\u062F\u0631 \u0643\u0644 \u062E\u0645\u064A\u0633 \u0645\u0646 \u0648\u0632\u0627\u0631\u0629 \u0627\u0644\u0639\u0645\u0644 \u0627\u0644\u0623\u0645\u0631\u064A\u0643\u064A\u0629\u060C \u0648\u0627\u0646\u062E\u0641\u0627\u0636\u0647\u0627 \u064A\u0639\u0646\u064A \u0633\u0648\u0642 \u0639\u0645\u0644 \u0623\u0642\u0648\u0649."],
  ["\u0631\u0641\u0639 \u0627\u0644\u0641\u0627\u0626\u062F\u0629 \u0627\u0644\u0623\u0645\u0631\u064A\u0643\u064A\u0629 \u0639\u0627\u062F\u0629 \u0634\u0646\u0648 \u064A\u0633\u0648\u064A \u0628\u0627\u0644\u0630\u0647\u0628\u061F", ["\u064A\u0636\u063A\u0637 \u0639\u0644\u064A\u0647 \u063A\u0627\u0644\u0628\u0627\u064B", "\u064A\u0631\u0641\u0639\u0647 \u062F\u0627\u0626\u0645\u0627\u064B", "\u0645\u0627 \u0625\u0644\u0647 \u0639\u0644\u0627\u0642\u0629", "\u064A\u0648\u0642\u0641 \u062A\u062F\u0627\u0648\u0644\u0647"], 0, "\u0627\u0644\u0641\u0627\u0626\u062F\u0629 \u0627\u0644\u0623\u0639\u0644\u0649 \u062A\u0631\u0641\u0639 \u0643\u0644\u0641\u0629 \u0627\u0644\u0627\u062D\u062A\u0641\u0627\u0638 \u0628\u0627\u0644\u0630\u0647\u0628 (\u0645\u0627 \u064A\u0639\u0637\u064A \u0639\u0627\u0626\u062F)\u060C \u0641\u064A\u0636\u063A\u0637 \u0639\u0644\u064A\u0647 \u063A\u0627\u0644\u0628\u0627\u064B."],
  ["\u0634\u0646\u0648 \u0647\u0648 \xAB\u0627\u0644\u0637\u0644\u0628 \u0627\u0644\u0645\u0639\u0644\u0651\u0642 Limit\xBB\u061F", ["\u0623\u0645\u0631 \u064A\u062A\u0646\u0641\u0630 \u0639\u0646\u062F \u0633\u0639\u0631 \u062A\u062D\u062F\u062F\u0647 \u0623\u0646\u062A", "\u0635\u0641\u0642\u0629 \u062A\u062A\u0646\u0641\u0630 \u0641\u0648\u0631\u0627\u064B \u0628\u0633\u0639\u0631 \u0627\u0644\u0633\u0648\u0642", "\u0625\u0644\u063A\u0627\u0621 \u0627\u0644\u0635\u0641\u0642\u0629", "\u062A\u0642\u0631\u064A\u0631 \u064A\u0648\u0645\u064A"], 0, "\u0627\u0644\u0623\u0645\u0631 \u0627\u0644\u0645\u0639\u0644\u0651\u0642 \u064A\u0646\u062A\u0638\u0631 \u0648\u0635\u0648\u0644 \u0627\u0644\u0633\u0639\u0631 \u0644\u0644\u0645\u0633\u062A\u0648\u0649 \u0627\u0644\u0644\u064A \u062D\u062F\u062F\u062A\u0647."],
  ["\u0627\u0644\u0631\u0627\u0641\u0639\u0629 \u0627\u0644\u0645\u0627\u0644\u064A\u0629 \u0627\u0644\u0639\u0627\u0644\u064A\u0629 \u0634\u0646\u0648 \u062A\u0633\u0648\u064A\u061F", ["\u062A\u0643\u0628\u0651\u0631 \u0627\u0644\u0631\u0628\u062D \u0648\u0627\u0644\u062E\u0633\u0627\u0631\u0629", "\u062A\u0642\u0644\u0644 \u0627\u0644\u0645\u062E\u0627\u0637\u0631\u0629", "\u062A\u0636\u0645\u0646 \u0627\u0644\u0631\u0628\u062D", "\u062A\u0644\u063A\u064A \u0627\u0644\u0633\u0628\u0631\u064A\u062F"], 0, "\u0627\u0644\u0631\u0627\u0641\u0639\u0629 \u0633\u0644\u0627\u062D \u0630\u0648 \u062D\u062F\u064A\u0646: \u0646\u0641\u0633 \u0627\u0644\u062D\u0631\u0643\u0629 \u062A\u0643\u0628\u0651\u0631 \u0627\u0644\u0631\u0628\u062D \u0648\u062A\u0643\u0628\u0651\u0631 \u0627\u0644\u062E\u0633\u0627\u0631\u0629."],
  ["\u0634\u0646\u0648 \u064A\u0639\u0646\u064A \xAB\u0627\u0644\u062F\u0639\u0645\xBB \u0628\u0627\u0644\u062A\u062D\u0644\u064A\u0644 \u0627\u0644\u0641\u0646\u064A\u061F", ["\u0645\u0633\u062A\u0648\u0649 \u064A\u0631\u062A\u062F \u0645\u0646\u0647 \u0627\u0644\u0633\u0639\u0631 \u0644\u0644\u0623\u0639\u0644\u0649 \u0639\u0627\u062F\u0629", "\u0642\u0645\u0629 \u0633\u0627\u0628\u0642\u0629", "\u062E\u0628\u0631 \u0627\u0642\u062A\u0635\u0627\u062F\u064A", "\u062D\u062C\u0645 \u0627\u0644\u062A\u062F\u0627\u0648\u0644"], 0, "\u0627\u0644\u062F\u0639\u0645 \u0645\u0646\u0637\u0642\u0629 \u064A\u0643\u062B\u0631 \u0641\u064A\u0647\u0627 \u0627\u0644\u0637\u0644\u0628 \u0641\u064A\u0631\u062A\u062F \u0627\u0644\u0633\u0639\u0631 \u0645\u0646\u0647\u0627 \u063A\u0627\u0644\u0628\u0627\u064B\u060C \u0645\u0648 \u062F\u0627\u0626\u0645\u0627\u064B."],
  ["\u062A\u0642\u0631\u064A\u0631 COT \u0645\u0646 CFTC \u064A\u0643\u0634\u0641 \u0634\u0646\u0648\u061F", ["\u0645\u0631\u0627\u0643\u0632 \u0627\u0644\u0645\u062A\u062F\u0627\u0648\u0644\u064A\u0646 \u0627\u0644\u0643\u0628\u0627\u0631 \u0628\u0627\u0644\u0639\u0642\u0648\u062F \u0627\u0644\u0622\u062C\u0644\u0629", "\u0623\u0631\u0628\u0627\u062D \u0627\u0644\u0634\u0631\u0643\u0627\u062A", "\u0623\u0633\u0639\u0627\u0631 \u0627\u0644\u0641\u0627\u0626\u062F\u0629", "\u0639\u062F\u062F \u0627\u0644\u0648\u0638\u0627\u0626\u0641"], 0, "\u064A\u0635\u062F\u0631 \u0643\u0644 \u062C\u0645\u0639\u0629 \u0648\u064A\u0648\u0636\u062D \u0635\u0627\u0641\u064A \u0645\u0631\u0627\u0643\u0632 \u0627\u0644\u0645\u0636\u0627\u0631\u0628\u064A\u0646 \u0627\u0644\u0643\u0628\u0627\u0631 \u0644\u0644\u0623\u0633\u0628\u0648\u0639 \u0627\u0644\u0633\u0627\u0628\u0642."],
  ["\u0634\u0646\u0648 \u0623\u0641\u0636\u0644 \u062A\u0635\u0631\u0641 \u0628\u0639\u062F \u062B\u0644\u0627\u062B \u062E\u0633\u0627\u0626\u0631 \u0645\u062A\u062A\u0627\u0644\u064A\u0629\u061F", ["\u062A\u0631\u0627\u062C\u0639 \u0627\u0644\u062E\u0637\u0629 \u0648\u062A\u0644\u062A\u0632\u0645 \u0628\u062D\u062C\u0645 \u0627\u0644\u0645\u062E\u0627\u0637\u0631\u0629", "\u062A\u0636\u0627\u0639\u0641 \u0627\u0644\u062D\u062C\u0645 \u0644\u0644\u062A\u0639\u0648\u064A\u0636", "\u062A\u0634\u064A\u0644 \u0648\u0642\u0641 \u0627\u0644\u062E\u0633\u0627\u0631\u0629", "\u062A\u0641\u062A\u062D \u0635\u0641\u0642\u0627\u062A \u0623\u0643\u062B\u0631"], 0, "\u0645\u0636\u0627\u0639\u0641\u0629 \u0627\u0644\u062D\u062C\u0645 \u0644\u0644\u062A\u0639\u0648\u064A\u0636 \u0623\u0633\u0631\u0639 \u0637\u0631\u064A\u0642 \u0644\u062E\u0633\u0627\u0631\u0629 \u0627\u0644\u062D\u0633\u0627\u0628. \u0627\u0644\u0627\u0644\u062A\u0632\u0627\u0645 \u0628\u0627\u0644\u062E\u0637\u0629 \u0623\u0647\u0645."],
  ["\u0623\u064A \u062C\u0644\u0633\u0629 \u064A\u0643\u0648\u0646 \u0641\u064A\u0647\u0627 \u062A\u062F\u0627\u0648\u0644 \u0627\u0644\u0630\u0647\u0628 \u0639\u0627\u062F\u0629 \u0623\u0646\u0634\u0637\u061F", ["\u062A\u062F\u0627\u062E\u0644 \u0644\u0646\u062F\u0646 \u0648\u0646\u064A\u0648\u064A\u0648\u0631\u0643", "\u0645\u0646\u062A\u0635\u0641 \u0644\u064A\u0644 \u0622\u0633\u064A\u0627", "\u0639\u0637\u0644\u0629 \u0646\u0647\u0627\u064A\u0629 \u0627\u0644\u0623\u0633\u0628\u0648\u0639", "\u0642\u0628\u0644 \u0627\u0641\u062A\u062A\u0627\u062D \u0633\u064A\u062F\u0646\u064A"], 0, "\u062A\u062F\u0627\u062E\u0644 \u062C\u0644\u0633\u062A\u064A \u0644\u0646\u062F\u0646 \u0648\u0646\u064A\u0648\u064A\u0648\u0631\u0643 \u0641\u064A\u0647 \u0623\u0639\u0644\u0649 \u0633\u064A\u0648\u0644\u0629 \u0648\u062D\u0631\u0643\u0629."]
];
function quizPlan(dateKey, { ch } = {}) {
  const n2 = [...dateKey].reduce((s, c) => s + c.charCodeAt(0), 0), [q, opts, ok, ex] = QUIZ[n2 % QUIZ.length];
  const rot = n2 % 4, order = [0, 1, 2, 3].map((i) => (i + rot) % 4), options = order.map((i) => opts[i]), correct = order.indexOf(ok);
  const html = [`${RLM2}<b>\u2753 \u0633\u0624\u0627\u0644 \u0627\u0644\u064A\u0648\u0645</b>`, "", `${RLM2}${esc2(q)}`, "", `${RLM2}\u062C\u0627\u0648\u0628 \u0628\u0627\u0644\u0627\u062E\u062A\u0628\u0627\u0631 \u062A\u062D\u062A \u{1F447} \u0648\u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u062A\u0637\u0644\u0639 \u0623\u0648\u0644 \u0645\u0627 \u062A\u062E\u062A\u0627\u0631.`, "", foot(ch)].join("\n");
  return {
    kind: "quiz",
    template: "challenge",
    level: "general",
    html,
    campaign: "radar-quiz",
    poll: { kind: "quiz", question: q.slice(0, 300), options, correct_option: correct, explanation: ex.slice(0, 200), close_h: 24 },
    data: { kicker: "\u0633\u0624\u0627\u0644 \u0627\u0644\u064A\u0648\u0645", title: "\u0633\u0624\u0627\u0644 \u0627\u0644\u064A\u0648\u0645", time: "\u0627\u062E\u062A\u0628\u0631 \u0645\u0639\u0644\u0648\u0645\u0627\u062A\u0643", question: q, options, source: "\u0645\u0633\u0627\u0628\u0642\u0629 \u062A\u0639\u0644\u064A\u0645\u064A\u0629" }
  };
}
function challengePlan(goldLast, nowIso, { ch, step = 25 } = {}) {
  if (!isFinite(goldLast)) return { skip: "\u0645\u0627 \u0623\u0643\u0648 \u0633\u0639\u0631 \u0630\u0647\u0628 \u0645\u062D\u062F\u0651\u062B" };
  const lo = Math.floor(goldLast / step) * step, hi = lo + step * 2, d0 = bgdKey(nowIso), closes = new Date(Date.parse(d0 + "T20:00:00Z")).toISOString();
  if (Date.parse(closes) - Date.parse(nowIso) < 36e5) return { skip: "\u0627\u0644\u0648\u0642\u062A \u0642\u0631\u064A\u0628 \u0645\u0646 \u0627\u0644\u0625\u063A\u0644\u0627\u0642" };
  const options = [`\u0641\u0648\u0642 ${hi}`, `\u0628\u064A\u0646 ${lo} \u0648${hi}`, `\u062A\u062D\u062A ${lo}`];
  const html = [`${RLM2}<b>\u{1F3AF} \u062A\u062D\u062F\u064A \u0627\u0644\u0630\u0647\u0628</b>`, "", `${RLM2}\u0627\u0644\u0630\u0647\u0628 \u0627\u0644\u062D\u064A\u0646 <code>${f2(goldLast)}</code>. \u0648\u064A\u0646 \u062A\u062A\u0648\u0642\u0639 \u064A\u0643\u0648\u0646 \u0627\u0644\u0633\u0627\u0639\u0629 23:00 \u0628\u062A\u0648\u0642\u064A\u062A \u0628\u063A\u062F\u0627\u062F\u061F`, "", `${RLM2}\u0635\u0648\u0651\u062A \u062A\u062D\u062A \u{1F447} \u0648\u0627\u0644\u0646\u062A\u064A\u062C\u0629 \u062A\u0646\u0632\u0644 \u0628\u0648\u0642\u062A\u0647\u0627 \u0648\u064A\u0651\u0627 \u0646\u0633\u0628\u0629 \u0627\u0644\u0644\u064A \u062A\u0648\u0642\u0639\u0648\u0627 \u0635\u062D.`, "", foot(ch)].join("\n");
  return {
    kind: "challenge",
    template: "challenge",
    level: "general",
    html,
    campaign: "radar-challenge",
    poll: { kind: "gold_challenge", question: "\u0648\u064A\u0646 \u064A\u0643\u0648\u0646 \u0627\u0644\u0630\u0647\u0628 \u0627\u0644\u0633\u0627\u0639\u0629 23:00 \u0628\u062A\u0648\u0642\u064A\u062A \u0628\u063A\u062F\u0627\u062F\u061F", options, bounds: [lo, hi], ref_price: goldLast, closes_at: closes },
    data: { title: "\u062A\u062D\u062F\u064A \u0627\u0644\u0630\u0647\u0628", time: baghdadTime(nowIso, { withDate: true }) + " \u0628\u062A\u0648\u0642\u064A\u062A \u0628\u063A\u062F\u0627\u062F", question: `\u0627\u0644\u0630\u0647\u0628 \u0627\u0644\u062D\u064A\u0646 ${f2(goldLast)}. \u0648\u064A\u0646 \u064A\u0643\u0648\u0646 \u0627\u0644\u0633\u0627\u0639\u0629 23:00\u061F`, options, deadline: "\u0627\u0644\u0633\u0627\u0639\u0629 23:00 \u0628\u062A\u0648\u0642\u064A\u062A \u0628\u063A\u062F\u0627\u062F", source: "\u062A\u062D\u062F\u064A \u0627\u0644\u0645\u062A\u0627\u0628\u0639\u064A\u0646" }
  };
}
function challengeResultPlan(poll, closePrice, { ch } = {}) {
  if (!isFinite(closePrice)) return { skip: "\u0645\u0627 \u0623\u0643\u0648 \u0633\u0639\u0631 \u0625\u063A\u0644\u0627\u0642" };
  const [lo, hi] = poll.bounds || poll.outcome?.bounds || [], correct = closePrice > hi ? 0 : closePrice >= lo ? 1 : 2;
  const res = poll.results || [], tot = res.reduce((s, r) => s + (r.voter_count || 0), 0), pct = (i) => tot ? Math.round((res[i]?.voter_count || 0) / tot * 100) : 0;
  const html = [
    `${RLM2}<b>\u{1F3C1} \u0646\u062A\u064A\u062C\u0629 \u062A\u062D\u062F\u064A \u0627\u0644\u0630\u0647\u0628</b>`,
    "",
    `${RLM2}\u0627\u0644\u0633\u0639\u0631 \u0627\u0644\u0633\u0627\u0639\u0629 23:00: <code>${f2(closePrice)}</code>`,
    `${RLM2}\u0627\u0644\u062C\u0648\u0627\u0628 \u0627\u0644\u0635\u062D\u064A\u062D: <b>${esc2(poll.options[correct])}</b>`,
    "",
    ...poll.options.map((o, i) => `${RLM2}${i === correct ? "\u2705" : "\u25AB\uFE0F"} ${esc2(o)}: <b>${pct(i)}%</b>`),
    "",
    `${RLM2}\u{1F465} \u0639\u062F\u062F \u0627\u0644\u0645\u0634\u0627\u0631\u0643\u064A\u0646: <b>${tot}</b>`,
    "",
    `${RLM2}\u062A\u062D\u062F\u064A \u062C\u062F\u064A\u062F \u0628\u0627\u062C\u0631 \u0627\u0644\u0633\u0627\u0639\u0629 19:00 \u{1F501}`,
    "",
    foot(ch)
  ].join("\n");
  return {
    kind: "challenge_result",
    template: null,
    level: "general",
    html,
    campaign: "radar-challenge",
    correct,
    total: tot,
    data: { kicker: "\u0646\u062A\u064A\u062C\u0629 \u0627\u0644\u062A\u062D\u062F\u064A", title: "\u0646\u062A\u064A\u062C\u0629 \u062A\u062D\u062F\u064A \u0627\u0644\u0630\u0647\u0628", time: "", period: `\u0627\u0644\u0633\u0639\u0631 ${f2(closePrice)} \xB7 \u0627\u0644\u0645\u0634\u0627\u0631\u0643\u064A\u0646 ${tot}`, n: tot, wins: tot ? Math.round(pct(correct) * tot / 100) : 0, losses: tot - (tot ? Math.round(pct(correct) * tot / 100) : 0), net: null, labels: ["\u0627\u0644\u0645\u0634\u0627\u0631\u0643\u064A\u0646", "\u062A\u0648\u0642\u0639\u0648\u0627 \u0635\u062D", "\u062A\u0648\u0642\u0639\u0648\u0627 \u063A\u0644\u0637"], rows: poll.options.map((o, i) => ({ sym: o, side: "", label: i === correct ? "\u0627\u0644\u0635\u062D\u064A\u062D" : "", r: null })) }
  };
}
function analystsPlan(c, { ch } = {}) {
  if (!c || c.n < 3) return { skip: `\u0639\u064A\u0646\u0629 \u0627\u0644\u0645\u062D\u0644\u0644\u064A\u0646 ${c?.n || 0} (\u0623\u0642\u0644 \u0645\u0646 3)` };
  const html = [
    `${RLM2}<b>\u{1F30D} \u0645\u0627\u0630\u0627 \u064A\u062A\u0648\u0642\u0639 \u0627\u0644\u0645\u062D\u0644\u0644\u0648\u0646 \u0644\u0644\u0630\u0647\u0628\u061F</b>`,
    "",
    `${RLM2}\u{1F7E2} \u064A\u062A\u0648\u0642\u0639\u0648\u0646 \u0627\u0644\u0635\u0639\u0648\u062F: <b>${c.up}</b>`,
    `${RLM2}\u{1F534} \u064A\u062A\u0648\u0642\u0639\u0648\u0646 \u0627\u0644\u0647\u0628\u0648\u0637: <b>${c.down}</b>`,
    `${RLM2}\u{1F7E1} \u0628\u0627\u0646\u062A\u0638\u0627\u0631 \u0627\u0644\u062A\u0623\u0643\u064A\u062F: <b>${c.wait}</b>`,
    "",
    `${RLM2}\u{1F4CA} \u0646\u0633\u0628\u0629 \u062A\u0648\u0627\u0641\u0642 \u0627\u0644\u0622\u0631\u0627\u0621: <b>${c.agreement}%</b> \u0645\u0646 <b>${c.n}</b> \u0645\u062D\u0644\u0644\u064A\u0646`,
    `${RLM2}<i>\u0627\u0644\u062A\u0648\u0627\u0641\u0642 \u0645\u0627 \u064A\u0636\u0645\u0646 \u0646\u062C\u0627\u062D \u0627\u0644\u0635\u0641\u0642\u0629.</i>`,
    "",
    `${RLM2}\u0625\u0646\u062A \u0634\u0646\u0648 \u062A\u062A\u0648\u0642\u0639\u061F \u{1F447}`,
    "",
    foot(ch)
  ].join("\n");
  return {
    kind: "analysts",
    template: "analysts_vs",
    level: "general",
    html,
    campaign: "radar-gold",
    poll: { kind: "opinion", question: "\u0634\u0646\u0648 \u062A\u062A\u0648\u0642\u0639 \u0644\u0644\u0630\u0647\u0628 \u0644\u0646\u0647\u0627\u064A\u0629 \u0627\u0644\u064A\u0648\u0645\u061F", options: ["\u{1F44D} \u0635\u0639\u0648\u062F", "\u{1F525} \u0647\u0628\u0648\u0637", "\u{1F440} \u0627\u0646\u062A\u0638\u0627\u0631"], close_h: 10 },
    data: { title: "\u0645\u0627\u0630\u0627 \u064A\u062A\u0648\u0642\u0639 \u0627\u0644\u0645\u062D\u0644\u0644\u0648\u0646 \u0644\u0644\u0630\u0647\u0628\u061F", time: "", n: c.n, up: c.up, down: c.down, wait: c.wait, agreement: c.agreement }
  };
}

// radar/core/bglib.mjs
var BG_LIB = [["trump_1", "trump", "Gage Skidmore", "CC BY-SA 3.0"], ["trump_2", "trump", "Gage Skidmore", "CC BY-SA 3.0"], ["trump_3", "trump", "Gage Skidmore", "CC BY-SA 3.0"], ["trump_5", "trump", "Gage Skidmore", "CC BY-SA 3.0"], ["whitehouse_1", "whitehouse", "Matt H. Wade", "CC BY-SA 3.0"], ["whitehouse_2", "whitehouse", "HiraV", "CC BY 3.0"], ["whitehouse_3", "whitehouse", "Ad Meskens", "CC BY-SA 3.0"], ["whitehouse_4", "whitehouse", "Matt H. Wade", "CC BY-SA 3.0"], ["whitehouse_5", "whitehouse", "Ad Meskens", "CC BY-SA 3.0"], ["fed_1", "fed", "Federalreserve", "Public domain"], ["fed_2", "fed", "Federalreserve", "Public domain"], ["fed_3", "fed", "Federalreserve", "Public domain"], ["fed_4", "fed", "Federalreserve", "Public domain"], ["fed_5", "fed", "Federalreserve", "Public domain"], ["fed_6", "fed", "Federalreserve", "Public domain"], ["gold_up_1", "gold_up", "Szaaman", "Public domain"], ["gold_down_1", "gold_down", "Szaaman", "Public domain"], ["gold_up_2", "gold_up", "istara (original picture), modification: Mielon", "CC0"], ["gold_down_2", "gold_down", "istara (original picture), modification: Mielon", "CC0"], ["gold_up_3", "gold_up", "istara (original picture), modification: Mielon", "CC0"], ["gold_down_3", "gold_down", "istara (original picture), modification: Mielon", "CC0"], ["gold_up_4", "gold_up", "Szaaman", "Public domain"], ["gold_down_4", "gold_down", "Szaaman", "Public domain"], ["gold_up_5", "gold_up", "Stevebidmead", "CC0"], ["gold_down_5", "gold_down", "Stevebidmead", "CC0"], ["gold_up_6", "gold_up", "Ank Kumar", "CC BY-SA 4.0"], ["gold_down_6", "gold_down", "Ank Kumar", "CC BY-SA 4.0"], ["usd_1", "usd", "Revisorweb", "Public domain"], ["usd_2", "usd", "Bureau of Engraving and Printing", "Public domain"], ["usd_3", "usd", "Bureau of Engraving and Printing", "Public domain"], ["usd_4", "usd", "United States Treasury", "Public domain"], ["markets_1", "markets", "Billie Grace Ward from New York, USA", "CC BY 2.0"], ["markets_2", "markets", "Paul Sableman", "CC BY 2.0"], ["markets_3", "markets", "Martin Furtschegger", "CC BY 3.0"], ["markets_4", "markets", "Patrick Nouhailler", "CC BY-SA 3.0"], ["markets_5", "markets", "Billie Grace Ward from New York, USA", "CC BY 2.0"], ["markets_6", "markets", "Martin Furtschegger", "CC BY 3.0"], ["oil_1", "oil", "Arne H\xFCckelheim", "CC BY-SA 3.0"], ["oil_2", "oil", "Arne H\xFCckelheim", "CC BY-SA 3.0"], ["oil_3", "oil", "Arne H\xFCckelheim", "CC BY-SA 3.0"], ["oil_4", "oil", "Arne H\xFCckelheim", "CC BY-SA 3.0"], ["oil_5", "oil", "Grubb", "Public domain"], ["oil_6", "oil", "Xepheid", "CC BY-SA 3.0"], ["crypto_1", "crypto", "AntanaCoins", "CC BY-SA 3.0"], ["crypto_2", "crypto", "Gage Skidmore", "CC BY-SA 3.0"], ["crypto_3", "crypto", "Heuboden", "CC BY-SA 4.0"], ["crypto_4", "crypto", "Stock Catalog", "CC BY 2.0"], ["crypto_5", "crypto", "Tiberiandusk", "CC BY-SA 4.0"], ["crypto_6", "crypto", "Satheesh Sankaran", "CC BY 2.0"], ["war_1", "war", "U.S. Navy photo by Mass Communication Specialist Kenneth R. Hendrix/Released", "Public domain"], ["war_2", "war", "U.S. Navy photo", "Public domain"], ["war_3", "war", "U.S. Navy photo by Photographer's Mate 3rd Class Rob Gaston", "Public domain"], ["war_4", "war", "Michael Garlick", "CC BY-SA 2.0"], ["war_5", "war", "Michael Garlick", "CC BY-SA 2.0"], ["inflation_1", "inflation", "Wolfmann", "CC BY-SA 4.0"], ["inflation_2", "inflation", "Wolfmann", "CC BY-SA 4.0"], ["inflation_3", "inflation", "Philafrenzy", "CC BY-SA 4.0"], ["inflation_4", "inflation", "Wolfmann", "CC BY-SA 4.0"], ["jobs_1", "jobs", "Ed Brown", "Public domain"], ["jobs_2", "jobs", "AgnosticPreachersKid", "CC BY-SA 3.0"], ["jobs_3", "jobs", "G. Edward Johnson", "CC BY 4.0"], ["jobs_4", "jobs", "US Department of Labor", "CC BY 2.0"], ["jobs_5", "jobs", "US Department of Labor", "CC BY 2.0"], ["cb_1", "cb", "Images George Rex from London, England", "CC BY-SA 2.0"], ["cb_2", "cb", "Steve Daniels", "CC BY-SA 2.0"], ["cb_3", "cb", "Colin Smith", "CC BY-SA 2.0"], ["cb_4", "cb", "Steve Daniels", "CC BY-SA 2.0"], ["cb_5", "cb", "mattbuck", "CC BY-SA 4.0"], ["breaking_1", "breaking", "Loozrboy from Toronto, Canada", "CC BY-SA 2.0"], ["breaking_2", "breaking", "Nayu Kim from Toronto, Canada", "CC BY 2.0"], ["breaking_3", "breaking", "NASA Hubble", "CC BY 2.0"], ["breaking_4", "breaking", "Martin Falbisoner", "CC BY-SA 3.0"], ["breaking_5", "breaking", "Diliff", "CC BY 2.5"], ["markets_7", "markets", "Carlos Delgado", "CC BY-SA 3.0"], ["markets_8", "markets", "Carole Raddato from FRANKFURT, Germany", "CC BY-SA 2.0"], ["ecb_1", "ecb", "Dr. Thomas Liptak", "CC BY-SA 4.0"], ["ecb_2", "ecb", "Yves Mertens", "CC BY-SA 4.0"], ["ecb_3", "ecb", "Simsalabimbam", "CC BY-SA 3.0"], ["ecb_4", "ecb", "Epizentrum", "CC BY-SA 3.0"], ["ecb_5", "ecb", "Simsalabimbam", "CC BY-SA 3.0"]];

// radar/core/backgrounds.mjs
var BG_BASE = "https://albashafx.com/media/radar/bg/";
var BG_CATS = {
  trump: "\u062A\u0631\u0627\u0645\u0628",
  whitehouse: "\u0627\u0644\u0628\u064A\u062A \u0627\u0644\u0623\u0628\u064A\u0636",
  fed: "\u0627\u0644\u0627\u062D\u062A\u064A\u0627\u0637\u064A \u0627\u0644\u0641\u064A\u062F\u0631\u0627\u0644\u064A",
  ecb: "\u0627\u0644\u0645\u0631\u0643\u0632\u064A \u0627\u0644\u0623\u0648\u0631\u0648\u0628\u064A",
  cb: "\u0628\u0646\u0643 \u0625\u0646\u062C\u0644\u062A\u0631\u0627 \u0648\u0627\u0644\u0628\u0646\u0648\u0643 \u0627\u0644\u0645\u0631\u0643\u0632\u064A\u0629",
  gold_up: "\u0627\u0644\u0630\u0647\u0628 (\u0635\u0639\u0648\u062F)",
  gold_down: "\u0627\u0644\u0630\u0647\u0628 (\u0647\u0628\u0648\u0637)",
  usd: "\u0627\u0644\u062F\u0648\u0644\u0627\u0631",
  markets: "\u0627\u0644\u0623\u0633\u0648\u0627\u0642 \u0648\u0627\u0644\u0623\u0633\u0647\u0645",
  oil: "\u0627\u0644\u0646\u0641\u0637",
  crypto: "\u0627\u0644\u0639\u0645\u0644\u0627\u062A \u0627\u0644\u0631\u0642\u0645\u064A\u0629",
  war: "\u0627\u0644\u062D\u0631\u0648\u0628 \u0648\u0627\u0644\u062A\u0648\u062A\u0631\u0627\u062A",
  inflation: "\u0627\u0644\u062A\u0636\u062E\u0645 \u0648\u0627\u0644\u0623\u0633\u0639\u0627\u0631",
  jobs: "\u0627\u0644\u0648\u0638\u0627\u0626\u0641 \u0627\u0644\u0623\u0645\u0631\u064A\u0643\u064A\u0629",
  breaking: "\u0639\u0627\u062C\u0644 \u0639\u0627\u0645"
};
var LIB = BG_LIB.map(([id, cat, artist, license]) => ({ id, cat, artist, license, file: id + ".jpg" }));
var bgByCat = (cat) => LIB.filter((x) => x.cat === cat);
var bgSiblings = (id) => {
  const b = LIB.find((x) => x.id === id);
  return b ? LIB.filter((x) => x.cat === b.cat && x.artist === b.artist).map((x) => x.id) : [];
};
var RULES = [
  ["ecb", /\bECB\b|European Central Bank|Lagarde|المركزي الأوروبي|البنك المركزي الأوروبي|لاغارد/i],
  ["fed", /\bFed\b|FOMC|Federal Reserve|Powell|الفيدرالي|الاحتياطي|باول/i],
  ["cb", /Bank of England|\bBoE\b|Bank of Japan|\bBoJ\b|Bank of Canada|\bRBA\b|\bSNB\b|PBOC|central bank|بنك إنجلترا|بنك اليابان|بنك كندا|المركزي|البنوك المركزية/i],
  ["oil", /\bOPEC\b|crude|\bWTI\b|Brent|oil|أوبك|النفط|الخام|برنت/i],
  ["crypto", /bitcoin|\bBTC\b|crypto|ethereum|بيتكوين|البيتكوين|العملات الرقمية|كريبتو/i],
  ["war", /\bwar\b|missile|strike[sd]?\b|attack|military|troops|Iran|Israel|Ukraine|Russia|Hormuz|Houthi|sanction|حرب|صاروخ|ضرب|هجوم|عسكري|إيران|إسرائيل|أوكرانيا|روسيا|هرمز|الحوثي|عقوبات|توتر/i],
  ["inflation", /\bCPI\b|\bPCE\b|\bPPI\b|inflation|prices index|التضخم|أسعار المستهلكين|أسعار المنتجين/i],
  ["jobs", /payroll|\bNFP\b|jobless|unemployment|jobs|labor|employment|الوظائف|البطالة|إعانة|سوق العمل|الرواتب/i],
  ["usd", /dollar|\bDXY\b|Treasury|yields?\b|الدولار|السندات|العوائد|الخزانة/i],
  ["markets", /stocks?|Nasdaq|S&P|Dow|equities|Wall Street|الأسهم|ناسداك|داو|وول ستريت|الأسواق/i]
];
var hash = (s) => {
  let h = 2166136261;
  for (const c of String(s)) {
    h ^= c.codePointAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};
function bgCategory({ template, text = "", up = null } = {}) {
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
function pickBackground({ template, text = "", up = null, key = "", avoid = [] } = {}) {
  let cat = bgCategory({ template, text, up });
  let pool = bgByCat(cat);
  if (!pool.length) {
    cat = "breaking";
    pool = bgByCat(cat);
  }
  const av = new Set(avoid), sib = new Set(LIB.filter((x) => av.has(x.id)).map((x) => x.cat + "|" + x.artist));
  let fresh = pool.filter((x) => !av.has(x.id) && !sib.has(x.cat + "|" + x.artist));
  if (!fresh.length) fresh = pool.filter((x) => !av.has(x.id));
  if (!fresh.length && cat === "trump") fresh = bgByCat("whitehouse").filter((x) => !av.has(x.id));
  const list = fresh.length ? fresh : pool;
  const b = list[hash(key || text || template) % list.length];
  return { ...b, cat, url: BG_BASE + b.file, credit: creditLine(b) };
}
var creditLine = (b) => `Photo: ${b.artist} \xB7 ${b.license} \xB7 Wikimedia Commons`;

// radar/core/phase3.mjs
var RLM3 = "\u200F";
var esc3 = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
var f22 = (v, d = 2) => (+v).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
var sign2 = (v, d = 2) => (v > 0 ? "+" : v < 0 ? "\u2212" : "") + f22(Math.abs(v), d);
var foot2 = (ch) => footLinks(ch || CHANNEL_HOME);
var T_BGD = (iso) => baghdadTime(iso, { withDate: true }) + " \u0628\u062A\u0648\u0642\u064A\u062A \u0628\u063A\u062F\u0627\u062F";
var PUB = {
  breaking: { icon: "\u{1F534}", ar: "\u0639\u0627\u062C\u0644 \u0645\u0624\u0643\u062F" },
  high: { icon: "\u{1F7E0}", ar: "\u062E\u0628\u0631 \u0639\u0627\u0644\u064A \u0627\u0644\u062A\u0623\u062B\u064A\u0631" },
  medium: { icon: "\u{1F7E1}", ar: "\u062E\u0628\u0631 \u0645\u062A\u0648\u0633\u0637 \u0627\u0644\u062A\u0623\u062B\u064A\u0631" },
  analysis: { icon: "\u{1F535}", ar: "\u062A\u062D\u0644\u064A\u0644 \u0648\u062A\u0641\u0633\u064A\u0631" },
  internal: { icon: "\u26AA", ar: "\u063A\u064A\u0631 \u0645\u0624\u0643\u062F \u2014 \u0644\u0644\u0645\u0631\u0627\u062C\u0639\u0629 \u0627\u0644\u062F\u0627\u062E\u0644\u064A\u0629 \u0641\u0642\u0637" }
};
function pubClass(x) {
  const v = x.verify;
  if (v === "unverified" || v === "rumor") return "internal";
  if (x.level === "critical") return v === "official" || v === "confirmed" ? "breaking" : "high";
  return { high: "high", medium: "medium", analysis: "analysis" }[x.level] || "internal";
}
function autoPublishable(x, nowMs = Date.now(), { maxAgeH = 6 } = {}) {
  if (pubClass(x) === "internal") return { ok: false, why: "\u063A\u064A\u0631 \u0645\u0624\u0643\u062F \u2014 \u0645\u0631\u0627\u062C\u0639\u0629 \u062F\u0627\u062E\u0644\u064A\u0629" };
  if (!x.link) return { ok: false, why: "\u0628\u062F\u0648\u0646 \u0631\u0627\u0628\u0637 \u0627\u0644\u0645\u0635\u062F\u0631" };
  const t = Date.parse(x.date);
  if (!isFinite(t)) return { ok: false, why: "\u0628\u062F\u0648\u0646 \u062A\u0648\u0642\u064A\u062A \u0627\u0644\u0645\u0635\u062F\u0631 \u0627\u0644\u0623\u0635\u0644\u064A" };
  if (t - nowMs > 10 * 6e4) return { ok: false, why: "\u062A\u0648\u0642\u064A\u062A \u0627\u0644\u0645\u0635\u062F\u0631 \u0628\u0627\u0644\u0645\u0633\u062A\u0642\u0628\u0644" };
  if (nowMs - t > maxAgeH * 36e5) return { ok: false, why: "\u0627\u0644\u062E\u0628\u0631 \u0642\u062F\u064A\u0645" };
  return { ok: true };
}
var CTA = {
  share: ["\u0634\u0627\u0631\u0643 \u0627\u0644\u062E\u0628\u0631 \u0648\u064A\u0627 \u0645\u062A\u062F\u0627\u0648\u0644 \u064A\u0647\u0645\u0647 \u0627\u0644\u0630\u0647\u0628.", "\u0625\u0630\u0627 \u064A\u0647\u0645\u0643 \u0627\u0644\u0630\u0647\u0628\u060C \u0647\u0630\u0627 \u064A\u0647\u0645 \u0631\u0628\u0639\u0643 \u0647\u0645\u064A\u0646.", "\u062F\u0632 \u0627\u0644\u062E\u0628\u0631 \u0644\u0635\u062F\u064A\u0642\u0643 \u0627\u0644\u0644\u064A \u064A\u062A\u0627\u0628\u0639 \u0627\u0644\u0623\u0633\u0648\u0627\u0642."],
  predict: ["\u0634\u0646\u0648 \u062A\u0648\u0642\u0639\u0643 \u0642\u0628\u0644 \u0635\u062F\u0648\u0631 \u0627\u0644\u0642\u0631\u0627\u0631\u061F", "\u0635\u0648\u0651\u062A \u0642\u0628\u0644 \u0627\u0644\u062E\u0628\u0631 \u0648\u0646\u0634\u0648\u0641 \u0645\u0646\u0648 \u064A\u0637\u0644\u0639 \u062A\u0648\u0642\u0639\u0647 \u0635\u062D.", "\u0633\u062C\u0651\u0644 \u062A\u0648\u0642\u0639\u0643 \u0627\u0644\u062D\u064A\u0646\u060C \u0648\u0627\u0644\u0646\u062A\u064A\u062C\u0629 \u062A\u0646\u0632\u0644 \u0631\u062F \u0639\u0644\u0649 \u0647\u0630\u0627 \u0627\u0644\u0645\u0646\u0634\u0648\u0631."],
  save: ["\u0627\u062D\u0641\u0638 \u0647\u0630\u0627 \u0627\u0644\u0645\u0646\u0634\u0648\u0631 \u062D\u062A\u0649 \u0646\u0631\u0627\u062C\u0639 \u0627\u0644\u0646\u062A\u064A\u062C\u0629.", "\u062E\u0644\u064A \u0627\u0644\u0645\u0646\u0634\u0648\u0631 \u0628\u0627\u0644\u0645\u062D\u0641\u0648\u0638\u0627\u062A \u0648\u0646\u0631\u062C\u0639\u0644\u0647 \u0628\u0639\u062F \u0627\u0644\u0625\u063A\u0644\u0627\u0642."],
  who: ["\u0645\u0646\u0648 \u062A\u0648\u0642\u0639 \u0627\u0644\u062D\u0631\u0643\u0629 \u0628\u0634\u0643\u0644 \u0635\u062D\u064A\u062D\u061F", "\u062A\u0648\u0642\u0639\u0643 \u0637\u0644\u0639 \u0635\u062D\u061F \u0643\u0644\u0646\u0627 \u0628\u0627\u0644\u062A\u0639\u0644\u064A\u0642\u0627\u062A\u2026 \u0623\u0648 \u0634\u0627\u0631\u0643\u0647\u0627 \u0628\u0627\u0644\u0642\u0646\u0627\u0629."],
  learn: ["\u0645\u0639\u0644\u0648\u0645\u0629 \u062A\u0641\u064A\u062F\u0643 \u0628\u0643\u0644 \u0635\u0641\u0642\u0629 \u2014 \u0634\u0627\u0631\u0643\u0647\u0627 \u0648\u064A\u0627 \u0627\u0644\u0644\u064A \u0628\u062F\u0623 \u064A\u062A\u062F\u0627\u0648\u0644.", "\u0627\u062E\u062A\u0628\u0631 \u0646\u0641\u0633\u0643 \u0648\u0634\u0648\u0641 \u0627\u0644\u0634\u0631\u062D \u0628\u0639\u062F \u0645\u0627 \u062A\u062C\u0627\u0648\u0628."]
};
var GROUP = {
  breaking: "share",
  news: "share",
  trump_said: "share",
  now: "share",
  why_up: "share",
  why_down: "share",
  gold_move: "share",
  gold_15m: "share",
  world_map: "share",
  pre_event: "predict",
  impact_poll: "predict",
  pre_ny: "predict",
  challenge: "predict",
  gold_today: "save",
  agenda: "save",
  next_day: "save",
  week_top: "save",
  reaction: "who",
  challenge_result: "who",
  poll_result: "who",
  vs_actual: "share",
  fact_check: "share",
  quiz: "learn",
  quiz_answer: "learn"
};
var hash2 = (s) => {
  let h = 2166136261;
  for (const c of String(s)) {
    h ^= c.codePointAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};
function ctaFor(kind, seed = "", recent = []) {
  const g = CTA[GROUP[kind] || "share"], start = hash2(kind + seed) % g.length;
  for (let i = 0; i < g.length; i++) {
    const c = g[(start + i) % g.length];
    if (!recent.includes(c)) return c;
  }
  return null;
}
var SITE = "https://albashafx.com/app.html";
var CHANNEL = "https://t.me/vexoranews123";
function buttonsFor(kind, { ch = CHANNEL, campaign = "radar-news", shareText = "", site = SITE } = {}) {
  const share = (label, text) => ({ text: label, url: `https://t.me/share/url?url=${encodeURIComponent(ch)}&text=${encodeURIComponent(text || "")}` });
  const siteUrl = (frag = "radar") => trackUrl(`${site}?c=${campaign}#${frag}`, { src: "tg", campaign });
  const follow = { text: "\u2795 \u062A\u0627\u0628\u0639 \u0631\u0627\u062F\u0627\u0631 \u0627\u0644\u0633\u0648\u0642", url: ch };
  if (["challenge", "pre_ny", "impact_poll", "pre_event", "quiz"].includes(kind)) return { inline_keyboard: [[share("\u{1F3AF} \u062A\u062D\u062F\u0651\u0649 \u0635\u062F\u064A\u0642\u0643", shareText || "\u0634\u0627\u0631\u0643 \u0628\u0627\u0644\u062A\u062D\u062F\u064A \u0639\u0644\u0649 \u0631\u0627\u062F\u0627\u0631 \u0627\u0644\u0633\u0648\u0642"), follow]] };
  if (["challenge_result", "poll_result", "quiz_answer", "results"].includes(kind)) return { inline_keyboard: [[share("\u{1F4E4} \u0634\u0627\u0631\u0643 \u0627\u0644\u0646\u062A\u064A\u062C\u0629", shareText), follow]] };
  if (["gold_move", "gold_15m", "why_up", "why_down", "gold_today", "world_map", "now"].includes(kind)) return { inline_keyboard: [[share("\u{1F4E4} \u0634\u0627\u0631\u0643", shareText), follow], [{ text: "\u{1F4E1} \u0627\u0641\u062A\u062D \u0631\u0627\u062F\u0627\u0631 \u0627\u0644\u0633\u0648\u0642 \u0628\u0627\u0644\u0645\u0648\u0642\u0639", url: siteUrl("radar") }]] };
  return { inline_keyboard: [[share("\u{1F4E4} \u0634\u0627\u0631\u0643 \u0627\u0644\u062E\u0628\u0631", shareText), follow], [{ text: "\u{1F50E} \u0634\u0627\u0647\u062F \u0627\u0644\u062A\u062D\u0644\u064A\u0644 \u0627\u0644\u0643\u0627\u0645\u0644", url: siteUrl("radar") }]] };
}
var MKTS = [["sydney", "\u0633\u064A\u062F\u0646\u064A", "Australia/Sydney", 7, 16], ["tokyo", "\u0637\u0648\u0643\u064A\u0648", "Asia/Tokyo", 9, 18], ["london", "\u0644\u0646\u062F\u0646", "Europe/London", 8, 17], ["newyork", "\u0646\u064A\u0648\u064A\u0648\u0631\u0643", "America/New_York", 8, 17]];
function localHM(iso, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", weekday: "short", hour12: false }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return { h: +p.hour % 24, m: +p.minute, wd: p.weekday };
}
function bgdAt(nowIso, tz, hh) {
  const d = new Date(nowIso);
  for (let off = -12; off <= 14; off++) {
    const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), hh - off, 0));
    if (localHM(t.toISOString(), tz).h === hh) return baghdadTime(t.toISOString());
  }
  return "";
}
function sessionsStatus(nowIso) {
  return MKTS.map(([k, ar, tz, o, c]) => {
    const L = localHM(nowIso, tz), wk = L.wd === "Sat" || L.wd === "Sun", mins = L.h * 60 + L.m;
    return { k, ar, open: !wk && mins >= o * 60 && mins < c * 60, opens: bgdAt(nowIso, tz, o), closes: bgdAt(nowIso, tz, c) };
  });
}
var RANK2 = { critical: 4, high: 3, medium: 2, analysis: 1, general: 0 };
function nowPlan(items, prices, nowIso, { ch } = {}) {
  const t = Date.parse(nowIso), xs = (items || []).filter((x) => x.title_ar && autoPublishable(x, t, { maxAgeH: 3 }).ok).sort((a, b) => RANK2[b.level] - RANK2[a.level] || Date.parse(b.date) - Date.parse(a.date)).slice(0, 4);
  if (xs.length < 2) return { skip: "\u0645\u0627\u0643\u0648 \u0623\u062E\u0628\u0627\u0631 \u0645\u0624\u0643\u062F\u0629 \u0643\u0627\u0641\u064A\u0629 \u0622\u062E\u0631 3 \u0633\u0627\u0639\u0627\u062A" };
  const g = prices?.["XAU/USD"];
  const html = [
    `${RLM3}<b>\u{1F4E1} \u0645\u0627\u0630\u0627 \u064A\u062D\u062F\u062B \u0627\u0644\u0622\u0646\u061F</b>`,
    "",
    ...xs.map((x) => `${RLM3}${PUB[pubClass(x)].icon} ${esc3(x.title_ar)} <i>(${esc3(x.source_name || "")} \xB7 ${baghdadTime(x.date)})</i>`),
    ...g ? ["", `${RLM3}\u{1F947} \u0627\u0644\u0630\u0647\u0628 \u0627\u0644\u062D\u064A\u0646: <code>${f22(g.last)}</code> (${sign2((g.last - g.ref) / g.ref * 100)}% \u062E\u0644\u0627\u0644 24 \u0633\u0627\u0639\u0629)`] : [],
    "",
    foot2(ch)
  ].join("\n");
  return {
    kind: "now",
    template: "now",
    level: "medium",
    campaign: "radar-news",
    html,
    data: { time: T_BGD(nowIso), items: xs.map((x) => ({ t: x.title_ar, v: baghdadTime(x.date), col: { breaking: "#E8434F", high: "#F0A040", medium: "#E9BF4F", analysis: "#6FA8FF" }[pubClass(x)] })), gold: g?.last, gold_pct: g ? (g.last - g.ref) / g.ref * 100 : null, source: "\u0627\u0644\u0645\u0635\u0627\u062F\u0631: " + [...new Set(xs.map((x) => x.source_name).filter(Boolean))].slice(0, 3).join(" \xB7 ") }
  };
}
function whyPlan(mv, items, { ch, windowMin = 60 } = {}) {
  if (!mv || mv.stale) return { skip: "\u0645\u0627\u0643\u0648 \u062D\u0631\u0643\u0629 \u0630\u0647\u0628 \u062D\u062F\u064A\u062B\u0629" };
  const up = mv.delta > 0, to = Date.parse(mv.to);
  const rs = (items || []).filter((x) => x.title_ar && ["official", "confirmed"].includes(x.verify) && ["critical", "high", "medium"].includes(x.level) && (x.markets || []).some((m) => ["gold", "usd"].includes(m)) && to - Date.parse(x.date) >= -5 * 6e4 && to - Date.parse(x.date) <= windowMin * 6e4).sort((a, b) => RANK2[b.level] - RANK2[a.level]).slice(0, 3);
  const head = up ? "\u0644\u0645\u0627\u0630\u0627 \u0627\u0631\u062A\u0641\u0639 \u0627\u0644\u0630\u0647\u0628\u061F" : "\u0644\u0645\u0627\u0630\u0627 \u0647\u0628\u0637 \u0627\u0644\u0630\u0647\u0628\u061F";
  const html = [
    `${RLM3}<b>${up ? "\u{1F4C8}" : "\u{1F4C9}"} ${head}</b>`,
    "",
    `${RLM3}\u0627\u0644\u0630\u0647\u0628 ${up ? "\u0635\u0639\u062F" : "\u0646\u0632\u0644"} <b>${sign2(mv.delta)}$</b> (${sign2(mv.pct)}%) \u0645\u0646 <code>${f22(mv.prev)}</code> \u0625\u0644\u0649 <code>${f22(mv.now)}</code> \u0628\u064A\u0646 ${baghdadTime(mv.from)} \u0648${baghdadTime(mv.to)}.`,
    "",
    ...rs.length ? [`${RLM3}<b>\u0623\u062D\u062F\u0627\u062B \u0645\u0624\u0643\u062F\u0629 \u062A\u0632\u0627\u0645\u0646\u062A \u0645\u0639 \u0627\u0644\u062D\u0631\u0643\u0629:</b>`, ...rs.map((x) => `${RLM3}\u2022 ${esc3(x.title_ar)} <i>(${esc3(x.source_name || "")} \xB7 ${baghdadTime(x.date)})</i>`), "", `${RLM3}<i>\u0627\u0644\u062A\u0632\u0627\u0645\u0646 \u0645\u0627 \u064A\u062B\u0628\u062A \u0627\u0644\u0633\u0628\u0628\u061B \u0647\u0630\u064A \u0627\u0644\u0623\u062D\u062F\u0627\u062B \u0627\u0644\u0645\u0624\u0643\u062F\u0629 \u0627\u0644\u0648\u062D\u064A\u062F\u0629 \u0628\u0646\u0641\u0633 \u0627\u0644\u062A\u0648\u0642\u064A\u062A.</i>`] : [`${RLM3}\u0645\u0627 \u0631\u0635\u062F\u0646\u0627 \u062E\u0628\u0631 \u0645\u0624\u0643\u062F \u0628\u0646\u0641\u0633 \u0627\u0644\u062A\u0648\u0642\u064A\u062A. \u0627\u0644\u062D\u0631\u0643\u0629 \u0645\u0645\u0643\u0646 \u062A\u0643\u0648\u0646 \u0641\u0646\u064A\u0629 \u0623\u0648 \u0645\u0646 \u062A\u062F\u0641\u0642\u0627\u062A \u0645\u0627 \u0625\u0644\u0647\u0627 \u062E\u0628\u0631 \u0645\u0639\u0644\u0646\u060C \u0648\u0645\u0627 \u0646\u0646\u0633\u0628\u0647\u0627 \u0644\u0633\u0628\u0628 \u063A\u064A\u0631 \u0645\u0624\u0643\u062F.`],
    "",
    foot2(ch)
  ].join("\n");
  return {
    kind: up ? "why_up" : "why_down",
    template: up ? "why_up" : "why_down",
    level: "medium",
    campaign: "radar-gold",
    html,
    data: {
      time: T_BGD(mv.to),
      prev: mv.prev,
      now: mv.now,
      delta: mv.delta,
      pct: mv.pct,
      window: `${baghdadTime(mv.from)}\u2013${baghdadTime(mv.to)}`,
      series: mv.series,
      up,
      reasons: rs.map((x) => ({ t: x.title_ar, v: baghdadTime(x.date), src: x.source_name })),
      source: "\u0623\u0633\u0639\u0627\u0631 XAU/USD \u0645\u0646 \u0645\u062D\u0631\u0643 \u0641\u064A\u0643\u0633\u0648\u0631\u0627" + (rs.length ? " \xB7 " + [...new Set(rs.map((x) => x.source_name))].join(" \xB7 ") : "")
    }
  };
}
function trumpSaidPlan(p, { ch } = {}) {
  if (!p?.text_en || !p?.title_ar || !p?.link || !p?.date) return { skip: "\u0627\u0644\u0646\u0635 \u0627\u0644\u0623\u0635\u0644\u064A \u0623\u0648 \u0627\u0644\u0631\u0627\u0628\u0637 \u0646\u0627\u0642\u0635" };
  const html = [
    `${RLM3}<b>\u{1F1FA}\u{1F1F8} \u0645\u0627\u0630\u0627 \u0642\u0627\u0644 \u062A\u0631\u0627\u0645\u0628\u061F</b>`,
    "",
    `${RLM3}\u{1F5E3} \xAB${esc3(p.title_ar)}\xBB`,
    "",
    `<i>"${esc3(p.text_en.slice(0, 400))}"</i>`,
    "",
    `${RLM3}\u{1F550} ${T_BGD(p.date)} \xB7 <a href="${esc3(p.link)}">\u0627\u0644\u0646\u0635 \u0627\u0644\u0623\u0635\u0644\u064A</a>`,
    `${RLM3}<i>\u0627\u0644\u062A\u0631\u062C\u0645\u0629 \u0628\u062A\u0635\u0631\u0651\u0641 \u0644\u0644\u0645\u0639\u0646\u0649\u060C \u0648\u0627\u0644\u0646\u0635 \u0627\u0644\u0625\u0646\u062C\u0644\u064A\u0632\u064A \u0647\u0648 \u0627\u0644\u0645\u0631\u062C\u0639.</i>`,
    "",
    foot2(ch)
  ].join("\n");
  return {
    kind: "trump_said",
    template: "trump_said",
    level: "medium",
    campaign: "radar-trump",
    html,
    data: { time: T_BGD(p.date), head: p.head || "\u0645\u0627\u0630\u0627 \u0642\u0627\u0644 \u062A\u0631\u0627\u0645\u0628\u061F", quote: p.title_ar, quote_en: p.text_en, topics: p.topics || [], source: "\u0627\u0644\u0645\u0635\u062F\u0631: " + (p.source_name || "Truth Social") }
  };
}
function goldTodayPlan(events, h1, last, nowIso, { ch } = {}) {
  if (!isFinite(last)) return { skip: "\u0645\u0627 \u0623\u0643\u0648 \u0633\u0639\u0631 \u0630\u0647\u0628 \u0645\u062D\u062F\u0651\u062B" };
  const d0 = bgdKey(nowIso), evs = eventsBetween(events, nowIso, new Date(Date.parse(d0 + "T21:00:00Z")).toISOString()), lv = levels24h(h1);
  const html = [
    `${RLM3}<b>\u{1F947} \u0645\u0627\u0630\u0627 \u064A\u0646\u062A\u0638\u0631 \u0627\u0644\u0630\u0647\u0628 \u0627\u0644\u064A\u0648\u0645\u061F</b>`,
    "",
    `${RLM3}\u0627\u0644\u0633\u0639\u0631 \u0627\u0644\u062D\u064A\u0646: <code>${f22(last)}</code>`,
    ...lv.map((l) => `${RLM3}\u2022 <code>${f22(l.p)}</code> ${l.why}`),
    "",
    ...evs.length ? [`${RLM3}<b>\u0623\u062D\u062F\u0627\u062B \u0627\u0644\u064A\u0648\u0645 \u0627\u0644\u0645\u0647\u0645\u0629 (\u0628\u062A\u0648\u0642\u064A\u062A \u0628\u063A\u062F\u0627\u062F):</b>`, ...evs.slice(0, 6).map((e) => `${RLM3}\u2022 <code>${baghdadTime(e.at)}</code> ${esc3(e.title_ar || e.title)}${e.forecast ? ` \xB7 \u0627\u0644\u0645\u062A\u0648\u0642\u0639 <code>${esc3(e.forecast)}</code>` : ""}`)] : [`${RLM3}\u0645\u0627\u0643\u0648 \u0623\u062D\u062F\u0627\u062B \u0639\u0627\u0644\u064A\u0629 \u0627\u0644\u062A\u0623\u062B\u064A\u0631 \u0628\u0627\u0642\u064A \u0627\u0644\u064A\u0648\u0645.`],
    "",
    foot2(ch)
  ].join("\n");
  return {
    kind: "gold_today",
    template: "gold_today",
    level: "medium",
    campaign: "radar-gold",
    html,
    data: { time: T_BGD(nowIso), now: last, hi: lv[0]?.p, lo: lv[1]?.p, events: evs.slice(0, 5).map((e) => ({ name: e.title_ar || e.title, when: baghdadTime(e.at), high: true })), source: "\u0623\u0633\u0639\u0627\u0631 \u0641\u064A\u0643\u0633\u0648\u0631\u0627 \xB7 \u0627\u0644\u062A\u0642\u0648\u064A\u0645 \u0627\u0644\u0627\u0642\u062A\u0635\u0627\u062F\u064A" }
  };
}
function preEventPlan(events, nowIso, { ch, minBefore = 25, maxBefore = 35 } = {}) {
  const t = Date.parse(nowIso), e = (events || []).filter((x) => x.impact === "High").find((x) => {
    const d = (Date.parse(x.at) - t) / 6e4;
    return d >= minBefore && d <= maxBefore;
  });
  if (!e) return { skip: "\u0645\u0627\u0643\u0648 \u062E\u0628\u0631 \u0645\u0647\u0645 \u0628\u0639\u062F 30 \u062F\u0642\u064A\u0642\u0629" };
  const mins = Math.round((Date.parse(e.at) - t) / 6e4), name = e.title_ar || e.title;
  const html = [
    `${RLM3}<b>\u23F3 \u0628\u0639\u062F ${mins} \u062F\u0642\u064A\u0642\u0629: ${esc3(name)}</b>`,
    "",
    `${RLM3}\u{1F550} \u0627\u0644\u0645\u0648\u0639\u062F: <code>${baghdadTime(e.at)}</code> \u0628\u062A\u0648\u0642\u064A\u062A \u0628\u063A\u062F\u0627\u062F`,
    e.forecast ? `${RLM3}\u{1F3AF} \u0627\u0644\u0645\u062A\u0648\u0642\u0639: <code>${esc3(e.forecast)}</code>` : null,
    e.previous ? `${RLM3}\u21A9\uFE0F \u0627\u0644\u0633\u0627\u0628\u0642: <code>${esc3(e.previous)}</code>` : null,
    "",
    `${RLM3}\u0635\u0648\u0651\u062A \u062A\u062D\u062A: \u0634\u0646\u0648 \u062A\u062A\u0648\u0642\u0639 \u062A\u0623\u062B\u064A\u0631\u0647 \u0639\u0644\u0649 \u0627\u0644\u0630\u0647\u0628\u061F \u0627\u0644\u0646\u062A\u064A\u062C\u0629 \u062A\u0646\u0632\u0644 \u0631\u062F \u0639\u0644\u0649 \u0647\u0630\u0627 \u0627\u0644\u0645\u0646\u0634\u0648\u0631 \u0628\u0639\u062F \u0627\u0644\u062E\u0628\u0631.`,
    "",
    foot2(ch)
  ].filter((x) => x !== null).join("\n");
  return {
    kind: "pre_event",
    template: "pre_event",
    level: "high",
    campaign: "radar-poll",
    html,
    event_at: e.at,
    poll: { kind: "impact", question: `${name}: \u0634\u0646\u0648 \u062A\u062A\u0648\u0642\u0639 \u062A\u0623\u062B\u064A\u0631\u0647 \u0639\u0644\u0649 \u0627\u0644\u0630\u0647\u0628\u061F`.slice(0, 300), options: ["\u{1F4C8} \u064A\u0631\u0641\u0639 \u0627\u0644\u0630\u0647\u0628", "\u{1F4C9} \u064A\u0646\u0632\u0644 \u0627\u0644\u0630\u0647\u0628", "\u2194\uFE0F \u062A\u0623\u062B\u064A\u0631 \u0645\u062D\u062F\u0648\u062F (\u0623\u0642\u0644 \u0645\u0646 5$)"], closes_at: new Date(Date.parse(e.at) + 30 * 6e4).toISOString(), event: { at: e.at, name } },
    data: { time: T_BGD(nowIso), head: `\u0628\u0639\u062F ${mins} \u062F\u0642\u064A\u0642\u0629: ${name}`, mins, when: baghdadTime(e.at), forecast: e.forecast || "\u2014", previous: e.previous || "\u2014", country: e.country, source: "\u0627\u0644\u062A\u0642\u0648\u064A\u0645 \u0627\u0644\u0627\u0642\u062A\u0635\u0627\u062F\u064A" }
  };
}
function reactionPlan(ev, bars, nowIso, { ch, actual = null } = {}) {
  const t0 = Date.parse(ev.at) / 1e3, before = (bars || []).filter((b) => b[0] < t0).pop(), last = (bars || [])[(bars || []).length - 1];
  if (!before || !last || last[0] < t0) return { skip: "\u0645\u0627\u0643\u0648 \u0623\u0633\u0639\u0627\u0631 \u0628\u0639\u062F \u0627\u0644\u062E\u0628\u0631 \u0628\u0639\u062F" };
  const d = last[4] - before[4], pct = d / before[4] * 100, name = ev.title_ar || ev.title;
  const html = [
    `${RLM3}<b>\u26A1 \u0631\u062F \u0641\u0639\u0644 \u0627\u0644\u0623\u0633\u0648\u0627\u0642: ${esc3(name)}</b>`,
    "",
    ...actual ? [`${RLM3}\u{1F4CA} \u0627\u0644\u0641\u0639\u0644\u064A <b>${esc3(actual)}</b> \u0645\u0642\u0627\u0628\u0644 \u0627\u0644\u0645\u062A\u0648\u0642\u0639 <code>${esc3(ev.forecast || "\u2014")}</code> (\u0627\u0644\u0633\u0627\u0628\u0642 <code>${esc3(ev.previous || "\u2014")}</code>)`] : [],
    `${RLM3}\u{1F947} \u0627\u0644\u0630\u0647\u0628 \u0642\u0628\u0644 \u0627\u0644\u062E\u0628\u0631: <code>${f22(before[4])}</code> (${baghdadTime(new Date(before[0] * 1e3).toISOString())})`,
    `${RLM3}\u{1F947} \u0627\u0644\u0630\u0647\u0628 \u0627\u0644\u062D\u064A\u0646: <code>${f22(last[4])}</code> (${baghdadTime(new Date((last[0] + 300) * 1e3).toISOString())})`,
    `${RLM3}\u2195\uFE0F \u0627\u0644\u062A\u063A\u064A\u0631: <b>${sign2(d)}$ (${sign2(pct)}%)</b>`,
    "",
    `${RLM3}<i>\u0631\u062F \u0627\u0644\u0641\u0639\u0644 \u0627\u0644\u0623\u0648\u0644\u064A \u0645\u0645\u0643\u0646 \u064A\u062A\u063A\u064A\u0631 \u062E\u0644\u0627\u0644 \u0627\u0644\u062C\u0644\u0633\u0629.</i>`,
    "",
    foot2(ch)
  ].join("\n");
  return {
    kind: "reaction",
    template: "reaction",
    level: "high",
    campaign: "radar-news",
    html,
    data: { time: T_BGD(nowIso), head: `\u0631\u062F \u0641\u0639\u0644 \u0627\u0644\u0630\u0647\u0628 \u0639\u0644\u0649 ${name}`, before: before[4], now: last[4], delta: d, pct, actual, forecast: ev.forecast, previous: ev.previous, series: (bars || []).filter((b) => b[0] >= t0 - 1800).map((b) => b[4]), source: "\u0623\u0633\u0639\u0627\u0631 XAU/USD \u0645\u0646 \u0645\u062D\u0631\u0643 \u0641\u064A\u0643\u0633\u0648\u0631\u0627 \xB7 \u0627\u0644\u062A\u0642\u0648\u064A\u0645 \u0627\u0644\u0627\u0642\u062A\u0635\u0627\u062F\u064A" }
  };
}
function worldMapPlan(nowIso, prices, { ch } = {}) {
  const S = sessionsStatus(nowIso), ps = Object.entries(prices || {}).filter(([, p]) => isFinite(p.last) && isFinite(p.ref));
  const html = [
    `${RLM3}<b>\u{1F5FA} \u062E\u0631\u064A\u0637\u0629 \u0627\u0644\u0623\u0633\u0648\u0627\u0642 \u0627\u0644\u0639\u0627\u0644\u0645\u064A\u0629</b>`,
    "",
    ...S.map((s) => `${RLM3}${s.open ? "\u{1F7E2}" : "\u26AB\uFE0F"} ${s.ar}: ${s.open ? "\u0645\u0641\u062A\u0648\u062D\u0629" : "\u0645\u0633\u0643\u0651\u0631\u0629"} <i>(${s.opens}\u2013${s.closes} \u0628\u063A\u062F\u0627\u062F)</i>`),
    ...ps.length ? ["", ...ps.map(([k, p]) => `${RLM3}${p.last >= p.ref ? "\u{1F7E2}" : "\u{1F534}"} ${esc3(p.name || k)}: <code>${f22(p.last, p.dec ?? 2)}</code> (${sign2((p.last - p.ref) / p.ref * 100)}%)`)] : [],
    "",
    foot2(ch)
  ].join("\n");
  return {
    kind: "world_map",
    template: "world_map",
    level: "medium",
    campaign: "radar-news",
    html,
    data: { time: T_BGD(nowIso), sessions: S, markets: ps.map(([k, p]) => ({ name: p.name || k, pct: (p.last - p.ref) / p.ref * 100, last: p.last })), source: "\u0623\u0648\u0642\u0627\u062A \u0627\u0644\u062C\u0644\u0633\u0627\u062A \u0627\u0644\u0645\u062D\u0644\u064A\u0629 \xB7 \u0623\u0633\u0639\u0627\u0631 \u0641\u064A\u0643\u0633\u0648\u0631\u0627" }
  };
}
function marketsPerfPlan(prices, nowIso, { ch, source = "\u0623\u0633\u0639\u0627\u0631 \u0641\u064A\u0643\u0633\u0648\u0631\u0627" } = {}) {
  const ms = Object.entries(prices || {}).filter(([, p]) => isFinite(p.last) && isFinite(p.ref ?? NaN) || isFinite(p.pct)).map(([k, p]) => ({ name: p.name || k, last: p.last, pct: isFinite(p.pct) ? +p.pct : (p.last - p.ref) / p.ref * 100, dec: p.dec ?? 2 }));
  if (ms.length < 3) return { skip: "\u0623\u0642\u0644 \u0645\u0646 3 \u0623\u0633\u0648\u0627\u0642 \u0628\u0623\u0633\u0639\u0627\u0631 \u0645\u062D\u062F\u0651\u062B\u0629" };
  const sorted = [...ms].sort((a, b) => b.pct - a.pct);
  const html = [
    `${RLM3}<b>\u{1F5FA} \u062E\u0631\u064A\u0637\u0629 \u0623\u062F\u0627\u0621 \u0627\u0644\u0623\u0633\u0648\u0627\u0642</b>`,
    "",
    ...sorted.map((m) => `${RLM3}${m.pct >= 0 ? "\u{1F7E2}" : "\u{1F534}"} ${esc3(m.name)}: <b>${sign2(m.pct)}%</b>${isFinite(m.last) ? ` \xB7 <code>${f22(m.last, m.dec)}</code>` : ""}`),
    "",
    `${RLM3}<i>\u0627\u0644\u0623\u0642\u0648\u0649: ${esc3(sorted[0].name)} \xB7 \u0627\u0644\u0623\u0636\u0639\u0641: ${esc3(sorted[sorted.length - 1].name)}</i>`,
    "",
    foot2(ch)
  ].join("\n");
  return { kind: "markets_perf", template: "markets_perf", level: "medium", campaign: "radar-wrap", html, data: { time: T_BGD(nowIso), markets: sorted.slice(0, 9).map((m) => ({ name: m.name, pct: m.pct, last: m.last })), source: "\u0627\u0644\u0645\u0635\u062F\u0631: " + source } };
}
function weekTopPlan(items, nowIso, { ch, n: n2 = 5 } = {}) {
  const t = Date.parse(nowIso), xs = (items || []).filter((x) => x.title_ar && pubClass(x) !== "internal" && t - Date.parse(x.date) < 7 * 864e5 && RANK2[x.level] >= 3).sort((a, b) => RANK2[b.level] - RANK2[a.level] || Date.parse(b.date) - Date.parse(a.date));
  const seen = /* @__PURE__ */ new Set(), pick = [];
  for (const x of xs) {
    if (pick.length >= n2) break;
    if ([...seen].some((s) => sameStory(s, x).same)) continue;
    seen.add(x);
    pick.push(x);
  }
  if (pick.length < 3) return { skip: "\u0623\u062D\u062F\u0627\u062B \u0627\u0644\u0623\u0633\u0628\u0648\u0639 \u0627\u0644\u0645\u0624\u0643\u062F\u0629 \u0623\u0642\u0644 \u0645\u0646 3" };
  const DAY = ["\u0627\u0644\u0623\u062D\u062F", "\u0627\u0644\u0627\u062B\u0646\u064A\u0646", "\u0627\u0644\u062B\u0644\u0627\u062B\u0627\u0621", "\u0627\u0644\u0623\u0631\u0628\u0639\u0627\u0621", "\u0627\u0644\u062E\u0645\u064A\u0633", "\u0627\u0644\u062C\u0645\u0639\u0629", "\u0627\u0644\u0633\u0628\u062A"], day = (x) => DAY[new Date(Date.parse(x.date) + 3 * 36e5).getUTCDay()];
  const html = [`${RLM3}<b>\u{1F3C6} \u0623\u0642\u0648\u0649 \u0623\u062D\u062F\u0627\u062B \u0627\u0644\u0623\u0633\u0628\u0648\u0639</b>`, "", ...pick.map((x, i) => `${RLM3}${i + 1}. ${esc3(x.title_ar)} <i>(${day(x)} \xB7 ${esc3(x.source_name || "")})</i>`), "", foot2(ch)].join("\n");
  return {
    kind: "week_top",
    template: "week_top",
    level: "medium",
    campaign: "radar-wrap",
    html,
    data: { time: T_BGD(nowIso), items: pick.map((x) => ({ t: x.title_ar, v: day(x), col: x.level === "critical" ? "#E8434F" : "#F0A040" })), source: "\u0645\u0635\u0627\u062F\u0631 \u0627\u0644\u0631\u0627\u062F\u0627\u0631 \u0627\u0644\u0645\u0648\u062B\u0642\u0629" }
  };
}
function factCheckVerdict(claim, officials) {
  const kc = eventKey([claim.title, claim.title_en].filter(Boolean).join(" "));
  if (!kc) return null;
  const [inst] = kc.split(":");
  for (const o of officials || []) {
    if (o.verify !== "official") continue;
    if (claim.date && o.date && Math.abs(Date.parse(o.date) - Date.parse(claim.date)) > 72 * 36e5) continue;
    const ko = eventKey([o.title, o.title_en].filter(Boolean).join(" "));
    if (!ko) continue;
    if (ko === kc) return { verdict: "true", official: o };
    if (ko.split(":")[0] === inst) return { verdict: "false", official: o };
  }
  return null;
}
function factCheckPlan(claim, officials, nowIso, { ch } = {}) {
  const v = factCheckVerdict(claim, officials);
  if (!v) return { skip: "\u0645\u0627 \u0623\u0643\u0648 \u0645\u0635\u062F\u0631 \u0631\u0633\u0645\u064A \u064A\u062D\u0633\u0645 \u0627\u0644\u0627\u062F\u0639\u0627\u0621 \u2014 \u064A\u0628\u0642\u0649 \u0644\u0644\u0645\u0631\u0627\u062C\u0639\u0629 \u0627\u0644\u062F\u0627\u062E\u0644\u064A\u0629" };
  const ok = v.verdict === "true", o = v.official;
  const html = [
    `${RLM3}<b>\u{1F50D} \u062D\u0642\u064A\u0642\u0629 \u0623\u0645 \u0634\u0627\u0626\u0639\u0629\u061F</b>`,
    "",
    `${RLM3}\u2754 \u0627\u0644\u0645\u062A\u062F\u0627\u0648\u0644: \xAB${esc3(claim.title_ar || claim.title)}\xBB`,
    "",
    `${RLM3}${ok ? "\u2705 <b>\u0635\u062D\u064A\u062D</b>" : "\u274C <b>\u063A\u064A\u0631 \u0635\u062D\u064A\u062D</b>"}`,
    `${RLM3}\u{1F4CC} \u0627\u0644\u0631\u0633\u0645\u064A: ${esc3(o.title_ar || o.title)} <i>(${esc3(o.source_name || "")} \xB7 ${T_BGD(o.date)})</i>`,
    `${RLM3}\u{1F517} <a href="${esc3(o.link)}">\u0627\u0644\u0645\u0635\u062F\u0631 \u0627\u0644\u0631\u0633\u0645\u064A</a>`,
    "",
    foot2(ch)
  ].join("\n");
  return {
    kind: "fact_check",
    template: "fact_check",
    level: "medium",
    campaign: "radar-news",
    html,
    data: { time: T_BGD(nowIso), head: claim.title_ar || claim.title, verdict: v.verdict, truth: o.title_ar || o.title, source: "\u0627\u0644\u0645\u0635\u062F\u0631 \u0627\u0644\u0631\u0633\u0645\u064A: " + (o.source_name || ""), bgText: o.title }
  };
}
function vsActualPlan(items, events, nowIso, { ch } = {}) {
  const t = Date.parse(nowIso), rows = (items || []).filter((x) => t - Date.parse(x.date) < 8 * 36e5).map((x) => ({ x, v: parseVs(x.title) })).filter((z) => z.v).slice(0, 5);
  if (!rows.length) return { skip: "\u0645\u0627\u0643\u0648 \u0628\u064A\u0627\u0646\u0627\u062A \u0635\u062F\u0631\u062A \u0628\u0623\u0631\u0642\u0627\u0645 \u0648\u0627\u0636\u062D\u0629" };
  const num = (s) => parseFloat(String(s).replace(/[^\d.+−-]/g, "").replace("\u2212", "-"));
  const prev = (x) => (events || []).find((e) => Math.abs(Date.parse(e.at) - Date.parse(x.date)) < 36e5 && (e.title_ar === x.title_ar || (e.title || "").split(" ")[0] && (x.title || "").includes((e.title || "").split(" ")[0])))?.previous || x.previous || "\u2014";
  const R = rows.map(({ x, v }) => {
    const a = num(v.actual), f = num(v.forecast);
    return { name: x.title_ar || v.name, actual: v.actual, forecast: v.forecast, previous: prev(x), beat: isFinite(a) && isFinite(f) ? Math.sign(a - f) : 0 };
  });
  const html = [
    `${RLM3}<b>\u{1F4CA} \u0627\u0644\u062A\u0648\u0642\u0639\u0627\u062A \u0645\u0642\u0627\u0628\u0644 \u0627\u0644\u0646\u062A\u0627\u0626\u062C \u0627\u0644\u0641\u0639\u0644\u064A\u0629</b>`,
    "",
    ...R.map((r) => `${RLM3}${r.beat > 0 ? "\u2B06\uFE0F" : r.beat < 0 ? "\u2B07\uFE0F" : "\u23FA"} ${esc3(r.name)}: \u0627\u0644\u0641\u0639\u0644\u064A <b>${esc3(r.actual)}</b> \xB7 \u0627\u0644\u0645\u062A\u0648\u0642\u0639 <code>${esc3(r.forecast)}</code> \xB7 \u0627\u0644\u0633\u0627\u0628\u0642 <code>${esc3(r.previous)}</code>`),
    "",
    `${RLM3}<i>\u2B06\uFE0F \u0623\u0639\u0644\u0649 \u0645\u0646 \u0627\u0644\u0645\u062A\u0648\u0642\u0639 \xB7 \u2B07\uFE0F \u0623\u0642\u0644 \u0645\u0646 \u0627\u0644\u0645\u062A\u0648\u0642\u0639. \xAB\u0623\u0639\u0644\u0649\xBB \u0645\u0648 \u062F\u0627\u0626\u0645\u0627\u064B \u0625\u064A\u062C\u0627\u0628\u064A (\u0645\u062B\u0644 \u0637\u0644\u0628\u0627\u062A \u0627\u0644\u0628\u0637\u0627\u0644\u0629).</i>`,
    "",
    foot2(ch)
  ].join("\n");
  return { kind: "vs_actual", template: "vs_actual", level: "high", campaign: "radar-news", html, data: { time: T_BGD(nowIso), rows: R, source: "\u0627\u0644\u0645\u0635\u0627\u062F\u0631: " + [...new Set(rows.map((r) => r.x.source_name).filter(Boolean))].join(" \xB7 ") } };
}
function gold15Plan(mv, { ch } = {}) {
  if (!mv || mv.stale) return { skip: "\u0645\u0627\u0643\u0648 \u062D\u0631\u0643\u0629" };
  const up = mv.delta > 0;
  const html = [
    `${RLM3}<b>\u23F1 \u0627\u0644\u0630\u0647\u0628 \u062E\u0644\u0627\u0644 \u0622\u062E\u0631 15 \u062F\u0642\u064A\u0642\u0629</b>`,
    "",
    `${RLM3}${up ? "\u{1F4C8}" : "\u{1F4C9}"} <code>${f22(mv.prev)}</code> \u2190 <code>${f22(mv.now)}</code>`,
    `${RLM3}\u26A1 <b>${sign2(mv.delta)}$ (${sign2(mv.pct)}%)</b> \u0628\u064A\u0646 ${baghdadTime(mv.from)} \u0648${baghdadTime(mv.to)}`,
    `${RLM3}\u2195\uFE0F \u0645\u062F\u0649 \u0627\u0644\u062D\u0631\u0643\u0629: <code>${f22(mv.lo)}</code> \u2013 <code>${f22(mv.hi)}</code>`,
    "",
    foot2(ch)
  ].join("\n");
  return {
    kind: "gold_15m",
    template: "gold_15m",
    level: "high",
    campaign: "radar-gold",
    html,
    data: { time: T_BGD(mv.to), prev: mv.prev, now: mv.now, delta: mv.delta, pct: mv.pct, hi: mv.hi, lo: mv.lo, series: mv.series, up, window: `${baghdadTime(mv.from)}\u2013${baghdadTime(mv.to)}`, source: "\u0623\u0633\u0639\u0627\u0631 XAU/USD \u0645\u0646 \u0645\u062D\u0631\u0643 \u0641\u064A\u0643\u0633\u0648\u0631\u0627 \xB7 \u0634\u0645\u0648\u0639 5 \u062F\u0642\u0627\u0626\u0642" }
  };
}
function challenge2Plan(ref, nowIso, { ch, band = 10, closeBgd = "23:00" } = {}) {
  if (!isFinite(ref)) return { skip: "\u0645\u0627 \u0623\u0643\u0648 \u0633\u0639\u0631 \u0645\u0631\u062C\u0639\u064A" };
  const d0 = bgdKey(nowIso), [hh, mm] = closeBgd.split(":").map(Number), closes = new Date(Date.parse(d0 + "T00:00:00Z") + ((hh - 3) * 60 + mm) * 6e4).toISOString();
  if (Date.parse(closes) - Date.parse(nowIso) < 36e5) return { skip: "\u0627\u0644\u0648\u0642\u062A \u0642\u0631\u064A\u0628 \u0645\u0646 \u0627\u0644\u0625\u063A\u0644\u0627\u0642" };
  const hi = Math.round((ref + band) * 100) / 100, lo = Math.round((ref - band) * 100) / 100;
  const options = [`\u{1F7E2} \u0623\u0639\u0644\u0649 \u0645\u0646 ${f22(hi)}`, `\u{1F534} \u0623\u0642\u0644 \u0645\u0646 ${f22(lo)}`, `\u{1F7E1} \u0642\u0631\u064A\u0628: \u0628\u064A\u0646 ${f22(lo)} \u0648${f22(hi)}`];
  const html = [
    `${RLM3}<b>\u{1F4E1} \u062A\u062D\u062F\u064A \u0627\u0644\u0630\u0647\u0628 \u0627\u0644\u064A\u0648\u0645</b>`,
    "",
    `${RLM3}\u0628\u0631\u0623\u064A\u0643 \u0648\u064A\u0646 \u0631\u0627\u062D \u064A\u0643\u0648\u0646 \u0627\u0644\u0630\u0647\u0628 \u0627\u0644\u0633\u0627\u0639\u0629 <b>${closeBgd}</b> \u0628\u062A\u0648\u0642\u064A\u062A \u0628\u063A\u062F\u0627\u062F\u061F`,
    "",
    `${RLM3}\u{1F4CC} \u0627\u0644\u0633\u0639\u0631 \u0627\u0644\u0645\u0631\u062C\u0639\u064A: <code>${f22(ref)}</code> (${baghdadTime(nowIso)})`,
    `${RLM3}\u{1F7E2} \u0623\u0639\u0644\u0649 \u0645\u0646 \u0627\u0644\u0633\u0639\u0631 \u0627\u0644\u062D\u0627\u0644\u064A: \u0641\u0648\u0642 <code>${f22(hi)}</code>`,
    `${RLM3}\u{1F534} \u0623\u0642\u0644 \u0645\u0646 \u0627\u0644\u0633\u0639\u0631 \u0627\u0644\u062D\u0627\u0644\u064A: \u062A\u062D\u062A <code>${f22(lo)}</code>`,
    `${RLM3}\u{1F7E1} \u0642\u0631\u064A\u0628 \u0645\u0646 \u0627\u0644\u0633\u0639\u0631 \u0627\u0644\u062D\u0627\u0644\u064A: \u0628\u064A\u0646 <code>${f22(lo)}</code> \u0648<code>${f22(hi)}</code>`,
    "",
    `${RLM3}\u0627\u0644\u0646\u062A\u064A\u062C\u0629 \u062A\u0646\u0632\u0644 \u0631\u062F \u0639\u0644\u0649 \u0647\u0630\u0627 \u0627\u0644\u0645\u0646\u0634\u0648\u0631 \u0628\u0627\u0644\u0633\u0639\u0631 \u0627\u0644\u0641\u0639\u0644\u064A \u0648\u0639\u062F\u062F \u0627\u0644\u0623\u0635\u0648\u0627\u062A \u0627\u0644\u062D\u0642\u064A\u0642\u064A.`,
    "",
    foot2(ch)
  ].join("\n");
  return {
    kind: "challenge",
    template: "challenge",
    level: "general",
    campaign: "radar-challenge",
    html,
    poll: { kind: "gold_challenge", question: `\u0648\u064A\u0646 \u064A\u0643\u0648\u0646 \u0627\u0644\u0630\u0647\u0628 \u0627\u0644\u0633\u0627\u0639\u0629 ${closeBgd} \u0628\u063A\u062F\u0627\u062F\u061F (\u0627\u0644\u0645\u0631\u062C\u0639 ${f22(ref)})`, options, bounds: [lo, hi], order: ["above", "below", "near"], ref_price: ref, closes_at: closes },
    data: { title: "\u062A\u062D\u062F\u064A \u0627\u0644\u0630\u0647\u0628 \u0627\u0644\u064A\u0648\u0645", time: T_BGD(nowIso), question: `\u0628\u0631\u0623\u064A\u0643 \u0648\u064A\u0646 \u064A\u0643\u0648\u0646 \u0627\u0644\u0630\u0647\u0628 \u0627\u0644\u0633\u0627\u0639\u0629 ${closeBgd}\u061F`, options: [`\u0641\u0648\u0642 ${f22(hi, 0)}`, `\u062A\u062D\u062A ${f22(lo, 0)}`, `\u0628\u064A\u0646 ${f22(lo, 0)} \u0648${f22(hi, 0)}`], ref, deadline: `\u0627\u0644\u0645\u0631\u062C\u0639 ${f22(ref)} \xB7 \u0627\u0644\u0625\u063A\u0644\u0627\u0642 ${closeBgd} \u0628\u063A\u062F\u0627\u062F`, source: "\u062A\u062D\u062F\u064A \u0627\u0644\u0645\u062A\u0627\u0628\u0639\u064A\u0646" }
  };
}
function challenge2Correct(bounds, close) {
  const [lo, hi] = bounds;
  return close > hi ? 0 : close < lo ? 1 : 2;
}
function preNyPlan(nowIso, ref, { ch, nyBgd } = {}) {
  if (!isFinite(ref) || !nyBgd) return { skip: "\u0645\u0627 \u0623\u0643\u0648 \u0633\u0639\u0631 \u0623\u0648 \u0645\u0648\u0639\u062F" };
  const d0 = bgdKey(nowIso), [h, m] = nyBgd.split(":").map(Number), open = Date.parse(d0 + "T00:00:00Z") + ((h - 3) * 60 + m) * 6e4;
  const html = [`${RLM3}<b>\u{1F1FA}\u{1F1F8} \u0633\u0624\u0627\u0644 \u0642\u0628\u0644 \u0627\u0641\u062A\u062A\u0627\u062D \u0646\u064A\u0648\u064A\u0648\u0631\u0643</b>`, "", `${RLM3}\u0627\u0644\u0627\u0641\u062A\u062A\u0627\u062D \u0627\u0644\u0633\u0627\u0639\u0629 <code>${nyBgd}</code> \u0628\u062A\u0648\u0642\u064A\u062A \u0628\u063A\u062F\u0627\u062F. \u0634\u0646\u0648 \u062A\u062A\u0648\u0642\u0639 \u0644\u0644\u0630\u0647\u0628 \u0628\u0623\u0648\u0644 \u0633\u0627\u0639\u0629\u061F`, `${RLM3}\u{1F4CC} \u0627\u0644\u0645\u0631\u062C\u0639: <code>${f22(ref)}</code> \xB7 \u0627\u0644\u062D\u0633\u0645 \u0628\u0633\u0639\u0631 \u0627\u0644\u0633\u0627\u0639\u0629 ${baghdadTime(new Date(open + 36e5).toISOString())}`, "", foot2(ch)].join("\n");
  return {
    kind: "pre_ny",
    template: "challenge",
    level: "general",
    campaign: "radar-poll",
    html,
    poll: { kind: "pre_ny", question: "\u0627\u0644\u0630\u0647\u0628 \u0628\u0623\u0648\u0644 \u0633\u0627\u0639\u0629 \u0645\u0646 \u0627\u0641\u062A\u062A\u0627\u062D \u0646\u064A\u0648\u064A\u0648\u0631\u0643\u061F", options: ["\u{1F4C8} \u064A\u0635\u0639\u062F \u0623\u0643\u062B\u0631 \u0645\u0646 5$", "\u{1F4C9} \u064A\u0646\u0632\u0644 \u0623\u0643\u062B\u0631 \u0645\u0646 5$", "\u2194\uFE0F \u064A\u0628\u0642\u0649 \u0636\u0645\u0646 \xB15$"], ref_price: ref, bounds: [ref - 5, ref + 5], closes_at: new Date(open + 36e5).toISOString() },
    data: { title: "\u0633\u0624\u0627\u0644 \u0642\u0628\u0644 \u0627\u0641\u062A\u062A\u0627\u062D \u0646\u064A\u0648\u064A\u0648\u0631\u0643", time: T_BGD(nowIso), question: "\u0634\u0646\u0648 \u062A\u062A\u0648\u0642\u0639 \u0644\u0644\u0630\u0647\u0628 \u0628\u0623\u0648\u0644 \u0633\u0627\u0639\u0629 \u0645\u0646 \u0627\u0641\u062A\u062A\u0627\u062D \u0646\u064A\u0648\u064A\u0648\u0631\u0643\u061F", options: ["\u064A\u0635\u0639\u062F +5$", "\u064A\u0646\u0632\u0644 \u22125$", "\u0636\u0645\u0646 \xB15$"], deadline: `\u0627\u0644\u0645\u0631\u062C\u0639 ${f22(ref)}`, source: "\u062A\u062D\u062F\u064A \u0627\u0644\u0645\u062A\u0627\u0628\u0639\u064A\u0646" }
  };
}
function pollResultPlan(poll, results, { ch, correct = null, close = null, explanation = null } = {}) {
  const tot = (results || []).reduce((s, r) => s + (r.voter_count || 0), 0), pct = (i) => tot ? Math.round((results[i]?.voter_count || 0) / tot * 100) : 0;
  const title = { gold_challenge: "\u{1F3C1} \u0646\u062A\u064A\u062C\u0629 \u062A\u062D\u062F\u064A \u0627\u0644\u0630\u0647\u0628", pre_ny: "\u{1F3C1} \u0646\u062A\u064A\u062C\u0629 \u0633\u0624\u0627\u0644 \u0627\u0641\u062A\u062A\u0627\u062D \u0646\u064A\u0648\u064A\u0648\u0631\u0643", impact: "\u{1F3C1} \u0646\u062A\u064A\u062C\u0629 \u062A\u0648\u0642\u0639 \u062A\u0623\u062B\u064A\u0631 \u0627\u0644\u062E\u0628\u0631", quiz: "\u2705 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0627\u0644\u0635\u062D\u064A\u062D\u0629", opinion: "\u{1F4CA} \u0646\u062A\u064A\u062C\u0629 \u0627\u0644\u062A\u0635\u0648\u064A\u062A" }[poll.kind] || "\u{1F4CA} \u0646\u062A\u064A\u062C\u0629 \u0627\u0644\u062A\u0635\u0648\u064A\u062A";
  const html = [
    `${RLM3}<b>${title}</b>`,
    "",
    ...close != null ? [`${RLM3}\u0627\u0644\u0633\u0639\u0631 \u0627\u0644\u0641\u0639\u0644\u064A: <code>${f22(close)}</code>`] : [],
    ...correct != null ? [`${RLM3}\u0627\u0644\u062C\u0648\u0627\u0628 \u0627\u0644\u0635\u062D\u064A\u062D: <b>${esc3(poll.options[correct])}</b>`] : [],
    ...explanation ? [`${RLM3}\u{1F4A1} ${esc3(explanation)}`] : [],
    "",
    ...(poll.options || []).map((o, i) => `${RLM3}${correct === i ? "\u2705" : "\u25AB\uFE0F"} ${esc3(o)}: <b>${pct(i)}%</b>`),
    "",
    `${RLM3}\u{1F465} \u0639\u062F\u062F \u0627\u0644\u0645\u0634\u0627\u0631\u0643\u064A\u0646: <b>${tot}</b>`,
    ...tot === 0 ? [`${RLM3}<i>\u0645\u0627 \u0635\u0648\u0651\u062A \u0623\u062D\u062F \u0647\u0627\u0644\u0645\u0631\u0629.</i>`] : [],
    "",
    foot2(ch)
  ].join("\n");
  return { kind: poll.kind === "quiz" ? "quiz_answer" : poll.kind === "gold_challenge" ? "challenge_result" : "poll_result", template: null, level: "general", campaign: "radar-poll", html, reply_to: poll.tg_message_id || null, total: tot, correct };
}
function resolveCorrect(poll, { close, before } = {}) {
  if (poll.kind === "quiz") return poll.correct_option ?? null;
  if (poll.kind === "gold_challenge" && isFinite(close)) return poll.outcome?.order ? challenge2Correct(poll.outcome.bounds, close) : close > poll.outcome.bounds[1] ? 0 : close >= poll.outcome.bounds[0] ? 1 : 2;
  if (poll.kind === "pre_ny" && isFinite(close) && isFinite(poll.ref_price)) {
    const d = close - poll.ref_price;
    return d > 5 ? 0 : d < -5 ? 1 : 2;
  }
  if (poll.kind === "impact" && isFinite(close) && isFinite(before)) {
    const d = close - before;
    return d > 5 ? 0 : d < -5 ? 1 : 2;
  }
  return null;
}
var SMART_SCHEDULE = [
  { at: "09:00", kind: "morning", ar: "\u0635\u0628\u0627\u062D \u0627\u0644\u0623\u0633\u0648\u0627\u0642" },
  { at: "10:00", kind: "gold_today", ar: "\u0623\u0647\u0645 \u0623\u062D\u062F\u0627\u062B \u0627\u0644\u064A\u0648\u0645" },
  { at: "13:00", kind: "quiz", ar: "\u0633\u0624\u0627\u0644 \u0623\u0648 \u0627\u062E\u062A\u0628\u0627\u0631 \u062A\u0641\u0627\u0639\u0644\u064A" },
  { at: "19:00", kind: "challenge", ar: "\u062A\u062D\u062F\u064A \u0627\u0644\u0630\u0647\u0628" },
  { at: "22:00", kind: "daily_wrap", ar: "\u062D\u0635\u064A\u0644\u0629 \u0627\u0644\u0623\u0633\u0648\u0627\u0642" },
  { at: "23:00", kind: "next_day", ar: "\u0627\u0633\u062A\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u063A\u062F" }
];
var DAILY_DEFAULT = 6;
var PRIORITY = { breaking: 100, reaction: 80, pre_event: 75, gold_15m: 70, why_up: 65, why_down: 65, challenge_result: 60, poll_result: 60, quiz_answer: 55, london_open: 50, ny_open: 50, gold_today: 45, challenge: 40, daily_wrap: 40, now: 35, vs_actual: 60, quiz: 30, morning: 30, next_day: 25, world_map: 20, week_top: 20, fact_check: 50, trump_said: 45 };
function budgetOk(kind, pub, sentToday, cfgMax = DAILY_DEFAULT) {
  if (pub === "breaking") return { ok: true };
  const max = Math.min(7, Math.max(5, +cfgMax || DAILY_DEFAULT));
  if (sentToday >= max) return { ok: false, why: `\u0648\u0635\u0644 \u0627\u0644\u062D\u062F \u0627\u0644\u064A\u0648\u0645\u064A (${max})` };
  if (sentToday >= max - 1 && (PRIORITY[kind] || 0) < 50) return { ok: false, why: "\u0622\u062E\u0631 \u0645\u0646\u0634\u0648\u0631 \u0628\u0627\u0644\u064A\u0648\u0645 \u0645\u062D\u062C\u0648\u0632 \u0644\u0644\u0623\u0647\u0645" };
  return { ok: true };
}
function notEmpty(plan) {
  if (!plan || plan.skip) return false;
  const d = plan.data || {};
  if (!plan.html || plan.html.replace(/<[^>]+>/g, "").trim().length < 40) return false;
  if (["now", "week_top", "daily_wrap"].includes(plan.kind)) return (d.items || []).length >= 2;
  if (["gold_today"].includes(plan.kind)) return isFinite(d.now);
  if (plan.kind === "vs_actual") return (d.rows || []).length >= 1;
  return true;
}

// radar/core/guard.mjs
var ALLOWED_KINDS = /* @__PURE__ */ new Set([
  "news",
  "breaking",
  "trump",
  "trump_said",
  "now",
  "why_up",
  "why_down",
  "gold_move",
  "gold_15m",
  "gold_today",
  "gold_radar",
  "pre_event",
  "reaction",
  "world_map",
  "week_top",
  "fact_check",
  "vs_actual",
  "us_data",
  "agenda",
  "next_day",
  "upcoming",
  "london_open",
  "ny_open",
  "markets_move",
  "markets_perf",
  "morning",
  "daily_wrap",
  "weekly_wrap",
  "whales",
  "analysts",
  "quiz",
  "quiz_answer",
  "challenge",
  "challenge_result",
  "pre_ny",
  "impact_poll",
  "poll_result",
  "slot"
]);
var FORBIDDEN_KINDS = /* @__PURE__ */ new Set([
  "results",
  "signal",
  "signals",
  "trade",
  "trades",
  "trade_result",
  "trade_results",
  "tp_hit",
  "sl_hit",
  "breakeven",
  "vip",
  "copier",
  "daily_summary",
  "weekly_summary",
  "signal_summary",
  "performance",
  "ranking",
  "analyst_ranking",
  "win_rate"
]);
var FORBIDDEN_TEMPLATES = /* @__PURE__ */ new Set(["results"]);
var N = "[0-9\u0660-\u0669][0-9\u0660-\u0669.,]*";
var PATTERNS = [
  ["\u062F\u062E\u0648\u0644 \u0628\u0633\u0639\u0631", new RegExp(`(\u0646\u0642\u0637\u0629|\u0645\u0646\u0637\u0642\u0629|\u0633\u0639\u0631)\\s*(\u0627\u0644)?\u062F\u062E\u0648\u0644\\s*[:\uFF1A]?\\s*${N}|\\bentry\\s*(price|zone)?\\s*[:@]?\\s*${N}`, "i")],
  ["\u0647\u062F\u0641 \u0628\u0633\u0639\u0631", new RegExp(`(\u0627\u0644)?(\u0647\u062F\u0641|\u0623\u0647\u062F\u0627\u0641|\u0627\u0644\u0647\u062F\u0641)\\s*(\u0627\u0644\u0623\u0648\u0644|\u0627\u0644\u062B\u0627\u0646\u064A|\u0627\u0644\u062B\u0627\u0644\u062B|[0-9\u0660-\u0669])?\\s*[:\uFF1A]\\s*${N}|\\bTP\\s*[0-9]?\\s*[:@=]?\\s*${N}|take\\s*profit\\s*[:@]?\\s*${N}`, "i")],
  ["\u0648\u0642\u0641 \u0628\u0633\u0639\u0631", new RegExp(`(\u0627\u0644)?(\u0648\u0642\u0641|\u0633\u062A\u0648\u0628)\\s*(\u0627\u0644)?(\u062E\u0633\u0627\u0631\u0629)?\\s*[:\uFF1A]\\s*${N}|\\bSL\\s*[:@=]?\\s*${N}|stop\\s*loss\\s*[:@]?\\s*${N}`, "i")],
  ["\u062A\u0623\u0645\u064A\u0646 \u0635\u0641\u0642\u0629", /تأمين\s*(ال)?صفق|نقل\s*(ال)?وقف\s*(إلى|لـ?)\s*(ال)?دخول|\bbreak\s*-?even\b|\bBE\b\s*✅/i],
  ["\u0646\u062A\u064A\u062C\u0629 \u0628\u0627\u0644\u0640R", /[+−-]\s*[0-9]+(\.[0-9]+)?\s*R\b/],
  ["\u0646\u0642\u0627\u0637/\u0628\u064A\u0628\u0633 \u0631\u0628\u062D", /[+−-]\s*[0-9]+\s*(نقطة|نقاط|pips?\b)/i],
  ["\u0646\u0633\u0628\u0629 \u0646\u062C\u0627\u062D", /(نسبة|معدل)\s*(ال)?(نجاح|فوز|ربح)\s*(ال)?(استراتيجي|صفقات|توصيات)?[^\n]{0,20}[0-9]+\s*%|\bwin\s*rate\b/i],
  ["\u0646\u062A\u0627\u0626\u062C \u0635\u0641\u0642\u0627\u062A", /(نتائج|ملخص|حصيلة|سجل)\s*(ال)?(صفقات|توصيات|إشارات)|(صفقات|توصيات)\s*(ال)?(يوم|أسبوع|شهر)\s*[:：]|صفقة\s*(رابحة|خاسرة)/],
  ["\u062A\u0648\u0635\u064A\u0629 \u0634\u0631\u0627\u0621/\u0628\u064A\u0639", new RegExp(`(\u062A\u0648\u0635\u064A\u0629|\u0625\u0634\u0627\u0631\u0629|\u0627\u0634\u0627\u0631\u0629)\\s*(\u0634\u0631\u0627\u0621|\u0628\u064A\u0639)|\\b(buy|sell)\\s*(now|signal|limit|stop)\\b|(\u0627\u0634\u062A\u0631\u064A|\u0628\u064A\u0639)\\s*(\u0627\u0644\u0622\u0646|\u0647\u0633\u0647|\u0645\u0646)\\s*${N}`, "i")],
  ["VIP/\u0627\u0644\u0646\u0627\u0633\u062E", /\bVIP\b|الناسخ|نسخ\s*الصفقات|copy\s*trad|\bcopier\b/i],
  ["\u0623\u0631\u0628\u0627\u062D/\u062E\u0633\u0627\u0626\u0631 \u0627\u0644\u0635\u0641\u0642\u0627\u062A", /(أرباح|خسائر|ربح|خسارة)\s*(ال)?(صفقة|صفقات|توصية|توصيات|القناة|المشتركين)/],
  ["\u062A\u0631\u062A\u064A\u0628 \u0627\u0644\u0645\u062D\u0644\u0644\u064A\u0646", /ترتيب\s*(ال)?محللين|أفضل\s*(ال)?محللين\s*(حسب|بال)\s*(ال)?(نتائج|أرباح)/]
];
function contentGuard(text) {
  const t = String(text || "").replace(/<[^>]+>/g, " ").replace(/&[a-z]+;/g, " ");
  const why = PATTERNS.filter(([, re]) => re.test(t)).map(([n2]) => n2);
  return { ok: !why.length, why };
}
function radarGuard(post) {
  const kind = String(post?.kind || ""), why = [];
  const base = kind.replace(/^slot:/, "");
  if (FORBIDDEN_KINDS.has(base)) why.push(`\u0646\u0648\u0639 \u0645\u0645\u0646\u0648\u0639: ${base}`);
  else if (!ALLOWED_KINDS.has(base)) why.push(`\u0646\u0648\u0639 \u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641: ${base}`);
  if (post?.template && FORBIDDEN_TEMPLATES.has(post.template)) why.push(`\u0642\u0627\u0644\u0628 \u0645\u0645\u0646\u0648\u0639: ${post.template}`);
  const parts = [
    post?.body_html ?? post?.html,
    JSON.stringify(post?.kb || ""),
    post?.poll ? [post.poll.question, ...post.poll.options || [], post.poll.explanation].join("\n") : "",
    post?.data ? JSON.stringify(post.data, (k, v) => k === "series" ? void 0 : v) : ""
  ];
  for (const p of parts) why.push(...contentGuard(p).why);
  return { ok: !why.length, why: [...new Set(why)] };
}
var norm = (c) => String(c || "").trim().toLowerCase().replace(/^https?:\/\/t\.me\//, "@").replace(/^@?/, c && /^-?\d+$/.test(String(c).trim()) ? "" : "@");
function destinationGuard(radarChat, signalChats = []) {
  const r = norm(radarChat);
  if (!r || r === "@") return { ok: false, why: "\u0642\u0646\u0627\u0629 \u0627\u0644\u0631\u0627\u062F\u0627\u0631 \u063A\u064A\u0631 \u0645\u062D\u062F\u062F\u0629" };
  const bad = (signalChats || []).filter(Boolean).map(norm).filter((x) => x === r);
  return bad.length ? { ok: false, why: "\u0642\u0646\u0627\u0629 \u0627\u0644\u0631\u0627\u062F\u0627\u0631 \u0645\u0633\u062C\u0651\u0644\u0629 \u0643\u0642\u0646\u0627\u0629 \u062A\u0648\u0635\u064A\u0627\u062A \u2014 \u0627\u0644\u0646\u0634\u0631 \u0645\u0648\u0642\u0648\u0641" } : { ok: true };
}

// radar/core/sources.mjs
var SOURCE_GROUPS = { us: "\u0627\u0644\u0645\u0635\u0627\u062F\u0631 \u0627\u0644\u0623\u0645\u0631\u064A\u0643\u064A\u0629", gold: "\u0627\u0644\u0630\u0647\u0628 \u0648\u0627\u0644\u0623\u0633\u0648\u0627\u0642", cb: "\u0627\u0644\u0628\u0646\u0648\u0643 \u0627\u0644\u0645\u0631\u0643\u0632\u064A\u0629 \u0648\u0627\u0644\u0645\u0624\u0633\u0633\u0627\u062A", world: "\u0623\u062E\u0628\u0627\u0631 \u0639\u0627\u0644\u0645\u064A\u0629", ru: "\u0627\u0644\u0645\u062D\u0644\u0644\u0648\u0646 \u0627\u0644\u0631\u0648\u0633", trump: "\u062A\u0635\u0631\u064A\u062D\u0627\u062A \u062A\u0631\u0627\u0645\u0628" };
var SOURCES = [
  // ===== الأمريكية =====
  { key: "fed", name: "Federal Reserve", group: "cb", region: "us", kind: "rss", tier: "official", url: "https://www.federalreserve.gov/feeds/press_all.xml", status: "ok", http: 200, items: 20, use: "public", note: "\u0645\u0648\u062C\u0648\u062F \u062C\u0632\u0626\u064A\u0627\u064B \u0628\u0646\u0638\u0627\u0645 \u0627\u0644\u0623\u062E\u0628\u0627\u0631 \u0627\u0644\u062D\u0627\u0644\u064A (monetary + speeches). \u0647\u0630\u0627 \u064A\u063A\u0637\u064A \u0643\u0644 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A." },
  { key: "whitehouse", name: "White House", group: "us", region: "us", kind: "rss", tier: "official", url: "https://www.whitehouse.gov/news/feed/", status: "ok", http: 200, items: 30, use: "public", note: "\u0627\u0644\u0645\u0644\u0641 \u0643\u0628\u064A\u0631 (~600KB): \u0646\u0642\u0631\u0623 \u0623\u0648\u0644 20 \u0639\u0646\u0635\u0631 \u0628\u0633." },
  { key: "truth", name: "Truth Social \u2014 @realDonaldTrump", group: "trump", region: "us", kind: "rss", tier: "official", url: "https://truthsocial.com/@realDonaldTrump.rss", status: "blocked", http: 403, use: "blocked", note: "Cloudflare \u064A\u0631\u0641\u0636 \u0627\u0644\u062E\u0648\u0627\u062F\u0645 (Just a moment). \u0645\u0627 \u0646\u062A\u062C\u0627\u0648\u0632 \u0627\u0644\u062D\u0645\u0627\u064A\u0629." },
  { key: "trumpstruth", name: "Trump's Truth (\u0623\u0631\u0634\u064A\u0641 \u0639\u0627\u0645 \u0644\u0645\u0646\u0634\u0648\u0631\u0627\u062A Truth Social)", group: "trump", region: "us", kind: "rss", tier: "media", url: "https://trumpstruth.org/feed", status: "ok", http: 200, items: 100, use: "headline", note: "\u0623\u0631\u0634\u064A\u0641 \u063A\u064A\u0631 \u0631\u0633\u0645\u064A \u064A\u0646\u0642\u0644 \u0627\u0644\u0645\u0646\u0634\u0648\u0631\u0627\u062A \u062D\u0631\u0641\u064A\u0627\u064B \u0645\u0639 \u0627\u0644\u0648\u0642\u062A. \u0646\u0639\u0631\u0636 \u062A\u0631\u062C\u0645\u0629 \u0628\u062A\u0635\u0631\u0651\u0641 + \u0631\u0627\u0628\u0637. \u0646\u0639\u0627\u0645\u0644\u0647 \xAB\u0645\u0646\u0642\u0648\u0644\xBB \u0645\u0648 \xAB\u0631\u0633\u0645\u064A\xBB." },
  { key: "bls", name: "BLS (\u0622\u062E\u0631 \u0627\u0644\u0625\u0635\u062F\u0627\u0631\u0627\u062A)", group: "us", region: "us", kind: "rss", tier: "official", url: "https://www.bls.gov/feed/bls_latest.rss", status: "ok", http: 200, hdr: "legacy", use: "public", note: "\u064A\u0634\u062A\u063A\u0644 \u0628\u0646\u0641\u0633 \u062A\u0631\u0648\u064A\u0633\u0629 \u0646\u0638\u0627\u0645 \u0627\u0644\u0623\u062E\u0628\u0627\u0631 \u0627\u0644\u0642\u062F\u064A\u0645 (\u0641\u062D\u0635 17-12 \u0645\u0633\u0627\u0621\u064B). \u0628\u062F\u0648\u0646\u0647\u0627 \u064A\u0631\u062C\u0639 403. \u0646\u0638\u0627\u0645 BLS \u0627\u0644\u0642\u062F\u064A\u0645 \u0645\u0648 \u0645\u0639\u0637\u0651\u0644: \u0622\u062E\u0631 \u062E\u0628\u0631 CPI \u0627\u0646\u0634\u0627\u0641 10-12 \u062D\u0633\u0628 \u0645\u0648\u0639\u062F \u0627\u0644\u0625\u0635\u062F\u0627\u0631." },
  { key: "bea", name: "BEA", group: "us", region: "us", kind: "rss", tier: "official", url: "https://apps.bea.gov/rss/rss.xml", status: "ok", http: 200, hdr: "none", items: 51, use: "public", note: "\u064A\u0634\u062A\u063A\u0644 \u0628\u062F\u0648\u0646 \u062A\u0631\u0648\u064A\u0633\u0627\u062A (\u0623\u064A User-Agent \u0645\u062E\u0635\u0635 \u064A\u0631\u062C\u0651\u0639 400)." },
  { key: "treasury", name: "US Treasury (\u0628\u064A\u0627\u0646\u0627\u062A \u0635\u062D\u0641\u064A\u0629)", group: "us", region: "us", kind: "web", tier: "official", url: "https://home.treasury.gov/news/press-releases", status: "error", http: 404, use: "public", note: "\u0631\u0627\u0628\u0637 RSS \u0627\u0646\u0634\u0627\u0644 (404)\u060C \u0648\u0627\u0644\u0635\u0641\u062D\u0629 \u0627\u0644\u062C\u062F\u064A\u062F\u0629 \u062A\u062D\u0645\u0651\u0644 \u0627\u0644\u0642\u0627\u0626\u0645\u0629 \u0628\u062C\u0627\u0641\u0627\u0633\u0643\u0631\u0628\u062A (\u0645\u0627 \u0628\u064A\u0647\u0627 \u0639\u0646\u0627\u0648\u064A\u0646 \u0628\u0627\u0644\u0640 HTML). \u0627\u0644\u0628\u062F\u0627\u0626\u0644 \u0627\u0644\u0631\u0633\u0645\u064A\u0629: Fiscal Data API \u0648 Federal Register \u0648\u0627\u0644\u0639\u0648\u0627\u0626\u062F \u0627\u0644\u064A\u0648\u0645\u064A\u0629 \u0645\u0646 \u0645\u0648\u0642\u0639 \u0627\u0644\u062E\u0632\u0627\u0646\u0629." },
  { key: "fiscaldata", name: "US Treasury Fiscal Data", group: "us", region: "us", kind: "json", tier: "official", url: "https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v2/accounting/od/avg_interest_rates?page%5Bsize%5D=1&sort=-record_date", status: "ok", http: 200, use: "data", note: "API \u0645\u062C\u0627\u0646\u064A \u0628\u062F\u0648\u0646 \u0645\u0641\u062A\u0627\u062D." },
  { key: "fred", name: "FRED", group: "us", region: "us", kind: "csv", tier: "official", url: "https://fred.stlouisfed.org/graph/fredgraph.csv?id=DGS10", status: "error", http: null, use: "data", note: "\u062E\u0637\u0623 HTTP/2 \u0645\u0646 \u0627\u0644\u062E\u0627\u062F\u0645. \u0627\u0644\u0628\u062F\u064A\u0644 \u0627\u0644\u0631\u0633\u0645\u064A: FRED API \u0628\u0645\u0641\u062A\u0627\u062D \u0645\u062C\u0627\u0646\u064A (\u064A\u062D\u062A\u0627\u062C \u062A\u0633\u062C\u064A\u0644 \u0645\u0646\u0643)." },
  { key: "cftc", name: "CFTC (\u062A\u0642\u0631\u064A\u0631 COT)", group: "us", region: "us", kind: "json", tier: "official", url: "https://publicreporting.cftc.gov/resource/6dca-aqww.json?$limit=1", status: "ok", http: 200, use: "data", note: "\u0645\u0633\u062A\u062E\u062F\u0645 \u0623\u0635\u0644\u0627\u064B \u0628\u0640 cot_tick. \u0646\u0639\u064A\u062F \u0627\u0633\u062A\u062E\u062F\u0627\u0645\u0647 \u0644\u062A\u0628\u0648\u064A\u0628 \xAB\u062A\u062D\u0631\u0643\u0627\u062A \u0627\u0644\u0623\u0645\u0648\u0627\u0644 \u0627\u0644\u0643\u0628\u064A\u0631\u0629\xBB." },
  { key: "fedwatch", name: "CME FedWatch", group: "us", region: "us", kind: "web", tier: "media", url: "https://www.cmegroup.com/markets/interest-rates/cme-fedwatch-tool.html", status: "blocked", http: 403, use: "blocked", note: "CME \u064A\u062D\u062C\u0628 \u0627\u0644\u062C\u0644\u0628 \u0627\u0644\u0622\u0644\u064A\u060C \u0648\u0627\u0644\u0640 API \u0645\u062F\u0641\u0648\u0639. \u0645\u0627 \u0646\u0639\u064A\u062F \u0646\u0634\u0631 \u0623\u0631\u0642\u0627\u0645\u0647." },
  // ===== الذهب والأسواق =====
  { key: "wgc", name: "World Gold Council", group: "gold", region: "world", kind: "web", tier: "official", url: "https://www.gold.org/goldhub/news", status: "error", http: 404, use: "blocked", note: "\u0645\u0627\u0643\u0648 RSS \u0639\u0627\u0645\u060C \u0648\u0634\u0631\u0648\u0637 \u0627\u0644\u0645\u0648\u0642\u0639 \u062A\u0645\u0646\u0639 \u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u0646\u0634\u0631. \u0646\u0643\u062A\u0641\u064A \u0628\u0631\u0627\u0628\u0637 \u0644\u062A\u0642\u0627\u0631\u064A\u0631\u0647\u0645." },
  { key: "lbma", name: "LBMA Gold Price", group: "gold", region: "world", kind: "json", tier: "official", url: "https://prices.lbma.org.uk/json/gold_pm.json", status: "blocked", http: 403, use: "blocked", note: "\u0645\u062D\u062C\u0648\u0628 \u0644\u0644\u062E\u0648\u0627\u062F\u0645\u060C \u0648\u0625\u0639\u0627\u062F\u0629 \u062A\u0648\u0632\u064A\u0639 \u0633\u0639\u0631 LBMA \u062A\u062D\u062A\u0627\u062C \u062A\u0631\u062E\u064A\u0635." },
  { key: "kitco", name: "Kitco News", group: "gold", region: "world", kind: "web", tier: "media", url: "https://www.kitco.com/news/category/commodities/gold", status: "blocked", http: 404, use: "blocked", note: "Kitco \u0634\u0627\u0644 RSS \u0646\u0647\u0627\u0626\u064A\u0627\u064B. \u0645\u0627 \u0646\u0642\u0631\u0623 \u0635\u0641\u062D\u0627\u062A\u0647\u0645 (\u0645\u062D\u062A\u0648\u0649 \u0645\u062D\u0645\u064A). \u0627\u0644\u0628\u062F\u064A\u0644: \u0623\u062E\u0628\u0627\u0631 \u0627\u0644\u0630\u0647\u0628 \u0645\u0646 Investing \u0648 ForexLive \u0648\u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0631\u0633\u0645\u064A\u0629." },
  { key: "investing", name: "Investing.com (\u0633\u0644\u0639)", group: "gold", region: "world", kind: "rss", tier: "media", url: "https://www.investing.com/rss/news_11.rss", status: "ok", http: 200, items: 10, use: "headline", note: "\u0639\u0646\u0648\u0627\u0646 + \u0645\u0644\u062E\u0635 \u0628\u0643\u0644\u0645\u0627\u062A\u0646\u0627 + \u0631\u0627\u0628\u0637." },
  { key: "forexlive", name: "ForexLive / investingLive", group: "gold", region: "world", kind: "rss", tier: "media", url: "https://www.forexlive.com/feed/news", status: "ok", http: 200, items: 25, use: "headline", note: "\u0633\u0631\u064A\u0639 \u062C\u062F\u0627\u064B \u0628\u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0627\u0642\u062A\u0635\u0627\u062F\u064A\u0629. \u0639\u0646\u0648\u0627\u0646 + \u0645\u0644\u062E\u0635 + \u0631\u0627\u0628\u0637." },
  { key: "ffcal", name: "Forex Factory (\u062A\u0642\u0648\u064A\u0645)", group: "gold", region: "world", kind: "json", tier: "media", url: "https://nfs.faireconomy.media/ff_calendar_thisweek.json", status: "ok", http: 200, use: "data", note: "\u0645\u0633\u062A\u062E\u062F\u0645 \u0623\u0635\u0644\u0627\u064B (news_provider=forexfactory). \u0646\u0639\u064A\u062F \u0627\u0633\u062A\u062E\u062F\u0627\u0645 econ_events." },
  { key: "fxstreet", name: "FXStreet (EN + AR)", group: "gold", region: "world", kind: "rss", tier: "media", url: "https://www.fxstreet.com/rss/news", status: "blocked", http: 403, use: "blocked", note: "Cloudflare \u064A\u062D\u062C\u0628 \u0627\u0644\u0625\u0646\u062C\u0644\u064A\u0632\u064A \u0648\u0627\u0644\u0639\u0631\u0628\u064A. \u0627\u0646\u062A\u0628\u0627\u0647: \u0645\u0635\u062F\u0631 \xABFXStreet \u0639\u0631\u0628\u064A\xBB \u0628\u0646\u0638\u0627\u0645 \u0627\u0644\u0623\u062E\u0628\u0627\u0631 \u0627\u0644\u0642\u062F\u064A\u0645 \u0641\u0627\u0634\u0644 \u0645\u0646 \u0641\u062A\u0631\u0629 (1290 \u0645\u062D\u0627\u0648\u0644\u0629 403)." },
  { key: "tradingecon", name: "Trading Economics", group: "gold", region: "world", kind: "rss", tier: "media", url: "https://tradingeconomics.com/rss/news.aspx", status: "blocked", http: 403, use: "blocked", note: "\u0645\u062D\u062C\u0648\u0628\u060C \u0648\u0627\u0644\u0640 API \u0645\u062F\u0641\u0648\u0639." },
  // ===== البنوك المركزية والمؤسسات =====
  { key: "ecb", name: "ECB", group: "cb", region: "eu", kind: "rss", tier: "official", url: "https://www.ecb.europa.eu/rss/press.xml", status: "ok", http: 200, items: 15, use: "public", note: "\u0645\u0648\u062C\u0648\u062F \u0628\u0627\u0644\u0646\u0638\u0627\u0645 \u0627\u0644\u062D\u0627\u0644\u064A." },
  { key: "boe", name: "Bank of England", group: "cb", region: "uk", kind: "rss", tier: "official", url: "https://www.bankofengland.co.uk/rss/news", status: "ok", http: 200, items: 50, use: "public" },
  { key: "boj", name: "Bank of Japan", group: "cb", region: "jp", kind: "rss", tier: "official", url: "https://www.boj.or.jp/en/rss/whatsnew.xml", status: "ok", http: 200, items: 43, use: "public" },
  { key: "imf", name: "IMF", group: "cb", region: "world", kind: "rss", tier: "official", url: "https://www.imf.org/en/News/rss?language=eng", status: "blocked", http: 403, use: "blocked", note: "Akamai \u064A\u062D\u062C\u0628 \u0627\u0644\u062E\u0648\u0627\u062F\u0645 \u0628\u0623\u064A \u062A\u0631\u0648\u064A\u0633\u0629 (403/400). \u0623\u062E\u0628\u0627\u0631\u0647 \u062A\u0648\u0635\u0644 \u0639\u0628\u0631 \u0627\u0644\u0648\u0643\u0627\u0644\u0627\u062A." },
  { key: "bis", name: "BIS", group: "cb", region: "world", kind: "rss", tier: "official", url: "https://www.bis.org/doclist/all_pressrels.rss", status: "ok", http: 200, items: 7, use: "public" },
  { key: "opec", name: "OPEC", group: "cb", region: "world", kind: "web", tier: "official", url: "https://www.opec.org/opec_web/en/press_room/28.htm", status: "blocked", http: 403, use: "blocked", note: "Cloudflare. \u0623\u062E\u0628\u0627\u0631 \u0623\u0648\u0628\u0643 \u062A\u0648\u0635\u0644\u0646\u0627 \u0639\u0628\u0631 \u0627\u0644\u0648\u0643\u0627\u0644\u0627\u062A (\u0639\u0646\u0648\u0627\u0646 + \u0631\u0627\u0628\u0637)." },
  { key: "eia", name: "EIA (Today in Energy)", group: "cb", region: "us", kind: "rss", tier: "official", url: "https://www.eia.gov/rss/todayinenergy.xml", status: "ok", http: 200, hdr: "none", items: 19, use: "public", note: "\u064A\u0634\u062A\u063A\u0644 \u0628\u062F\u0648\u0646 \u062A\u0631\u0648\u064A\u0633\u0627\u062A." },
  { key: "pboc", name: "\u0628\u0646\u0643 \u0627\u0644\u0634\u0639\u0628 \u0627\u0644\u0635\u064A\u0646\u064A", group: "cb", region: "cn", kind: "web", tier: "official", url: "http://www.pbc.gov.cn/en/3688110/3688172/index.html", status: "partial", http: 200, use: "public", note: "\u0635\u0641\u062D\u0629 HTML \u0628\u062F\u0648\u0646 RSS (\u0645\u0645\u0643\u0646 \u0646\u0642\u0631\u0623 \u0627\u0644\u0639\u0646\u0627\u0648\u064A\u0646 \u0644\u0627\u062D\u0642\u0627\u064B). \u0645\u0627 \u0645\u0641\u0639\u0651\u0644 \u0628\u0627\u0644\u0645\u0631\u062D\u0644\u0629 \u0627\u0644\u0623\u0648\u0644\u0649." },
  { key: "cbr", name: "\u0627\u0644\u0628\u0646\u0643 \u0627\u0644\u0645\u0631\u0643\u0632\u064A \u0627\u0644\u0631\u0648\u0633\u064A", group: "cb", region: "ru", kind: "rss", tier: "official", url: "https://www.cbr.ru/rss/RssNews", status: "ok", http: 200, items: 100, lang: "ru", use: "public" },
  { key: "snb", name: "Swiss National Bank", group: "cb", region: "ch", kind: "rss", tier: "official", url: "https://www.snb.ch/public/en/rss/news", status: "ok", http: 200, items: 20, use: "public" },
  { key: "rba", name: "Reserve Bank of Australia", group: "cb", region: "au", kind: "rss", tier: "official", url: "https://www.rba.gov.au/rss/rss-cb-media-releases.xml", status: "ok", http: 200, hdr: "legacy", use: "public", note: "\u064A\u0634\u062A\u063A\u0644 \u0628\u062A\u0631\u0648\u064A\u0633\u0629 \u0627\u0644\u0646\u0638\u0627\u0645 \u0627\u0644\u0642\u062F\u064A\u0645." },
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
  { key: "tg_selfinv", name: "\u0421\u0430\u043C \u0442\u044B \u0438\u043D\u0432\u0435\u0441\u0442\u043E\u0440!", group: "ru", region: "ru", kind: "tg", tier: "social", url: "https://t.me/s/selfinvestor", status: "ok", http: 200, items: 20, lang: "ru", use: "summary" },
  // ===== بدائل رسمية مجانية (فحص 17-12 مساءً) =====
  { key: "dol", name: "US Department of Labor (\u0637\u0644\u0628\u0627\u062A \u0625\u0639\u0627\u0646\u0629 \u0627\u0644\u0628\u0637\u0627\u0644\u0629 \u0627\u0644\u0623\u0633\u0628\u0648\u0639\u064A\u0629)", group: "us", region: "us", kind: "rss", tier: "official", url: "https://www.dol.gov/rss/releases.xml", status: "ok", http: 200, hdr: "legacy", items: 10, use: "public", note: "\u0627\u0644\u0645\u0635\u062F\u0631 \u0627\u0644\u0631\u0633\u0645\u064A \u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u062E\u0645\u064A\u0633." },
  { key: "wh_actions", name: "White House \u2014 Presidential Actions", group: "trump", region: "us", kind: "rss", tier: "official", url: "https://www.whitehouse.gov/presidential-actions/feed/", status: "ok", http: 200, hdr: "legacy", items: 30, use: "public", note: "\u0627\u0644\u0642\u0631\u0627\u0631\u0627\u062A \u0627\u0644\u0631\u0633\u0645\u064A\u0629 \u0644\u0644\u0631\u0626\u064A\u0633 (\u0631\u0633\u0648\u0645\u060C \u0623\u0648\u0627\u0645\u0631 \u062A\u0646\u0641\u064A\u0630\u064A\u0629). \u0645\u0635\u062F\u0631 \u0631\u0633\u0645\u064A \u064A\u0623\u0643\u062F \u062A\u0635\u0631\u064A\u062D\u0627\u062A \u062A\u0631\u0627\u0645\u0628." },
  { key: "fedreg_pres", name: "Federal Register \u2014 Presidential Documents", group: "trump", region: "us", kind: "fedreg", tier: "official", url: "https://www.federalregister.gov/api/v1/documents.json?conditions%5Btype%5D%5B%5D=PRESDOCU&order=newest&per_page=20", status: "ok", http: 200, hdr: "legacy", use: "public", note: "API \u0631\u0633\u0645\u064A \u0645\u062C\u0627\u0646\u064A: \u0627\u0644\u0625\u0639\u0644\u0627\u0646\u0627\u062A \u0627\u0644\u0631\u0626\u0627\u0633\u064A\u0629 \u0648\u0627\u0644\u0631\u0633\u0648\u0645 \u0628\u0646\u0635\u0647\u0627 \u0627\u0644\u0631\u0633\u0645\u064A." },
  { key: "gnews_trump", name: "Google News \u2014 Trump/tariffs/Fed (\u0639\u0646\u0627\u0648\u064A\u0646)", group: "trump", region: "us", kind: "rss", tier: "media", url: "https://news.google.com/rss/search?q=Trump+(tariff+OR+Fed+OR+China+OR+Russia+OR+Iran+OR+oil+OR+gold)+when:1d&hl=en-US&gl=US&ceid=US:en", status: "ok", http: 200, hdr: "legacy", items: 61, use: "headline", confirmOnly: true, note: "\u0644\u0644\u062A\u0623\u0643\u064A\u062F \u0628\u0633: \u064A\u0631\u0641\u0639 \u062E\u0628\u0631 \u062A\u0631\u0627\u0645\u0628 \u0644\u0640\xAB\u0645\u0624\u0643\u062F\xBB \u0625\u0630\u0627 \u0646\u0642\u0644\u062A\u0647 \u0648\u0643\u0627\u0644\u0627\u062A. \u0646\u0641\u0633 \u0646\u0648\u0639 \u0627\u0644\u0645\u0635\u062F\u0631 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645 \u0628\u0646\u0638\u0627\u0645 \u0627\u0644\u0623\u062E\u0628\u0627\u0631 \u0627\u0644\u0642\u062F\u064A\u0645." },
  // ===== المرحلة 3: مصادر رسمية/مجانية إضافية (كلها مطفية افتراضياً لحد تجربتها من الخادم) =====
  { key: "fed_speeches", name: "Federal Reserve \u2014 \u062E\u0637\u0627\u0628\u0627\u062A \u0627\u0644\u0623\u0639\u0636\u0627\u0621", group: "cb", region: "us", kind: "rss", tier: "official", url: "https://www.federalreserve.gov/feeds/speeches.xml", status: "ok", http: 200, hdr: "legacy", use: "public", note: "\u062A\u0635\u0631\u064A\u062D\u0627\u062A \u0631\u0633\u0645\u064A\u0629 \u0644\u0623\u0639\u0636\u0627\u0621 \u0627\u0644\u0641\u064A\u062F\u0631\u0627\u0644\u064A (\u0641\u064F\u062D\u0635 18-12: \u0622\u062E\u0631 \u0639\u0646\u0635\u0631 16-12)." },
  { key: "cbr_events", name: "\u0627\u0644\u0628\u0646\u0643 \u0627\u0644\u0645\u0631\u0643\u0632\u064A \u0627\u0644\u0631\u0648\u0633\u064A \u2014 \u0627\u0644\u0623\u062D\u062F\u0627\u062B", group: "cb", region: "ru", kind: "rss", tier: "official", url: "https://www.cbr.ru/rss/eventrss", status: "ok", http: 200, lang: "ru", use: "public", note: "\u0627\u0644\u0623\u062E\u0628\u0627\u0631 \u0627\u0644\u0627\u0642\u062A\u0635\u0627\u062F\u064A\u0629 \u0627\u0644\u0631\u0648\u0633\u064A\u0629 \u0627\u0644\u0631\u0633\u0645\u064A\u0629 (\u0641\u064F\u062D\u0635 18-12)." },
  { key: "sec_press", name: "SEC \u2014 \u0628\u064A\u0627\u0646\u0627\u062A \u0635\u062D\u0641\u064A\u0629", group: "us", region: "us", kind: "rss", tier: "official", url: "https://www.sec.gov/news/pressreleases.rss", status: "ok", http: 200, hdr: "legacy", use: "public", note: "\u062A\u062D\u0631\u0643\u0627\u062A \u0627\u0644\u0645\u0624\u0633\u0633\u0627\u062A \u0648\u0627\u0644\u0635\u0646\u0627\u062F\u064A\u0642 \u0648\u062A\u0646\u0638\u064A\u0645 \u0627\u0644\u0639\u0645\u0644\u0627\u062A \u0627\u0644\u0631\u0642\u0645\u064A\u0629 (\u0641\u064F\u062D\u0635 18-12). SEC \u062A\u0637\u0644\u0628 User-Agent \u0648\u0627\u0636\u062D." },
  { key: "gnews_pboc_gold", name: "Google News \u2014 \u0627\u062D\u062A\u064A\u0627\u0637\u064A \u0627\u0644\u0635\u064A\u0646 \u0645\u0646 \u0627\u0644\u0630\u0647\u0628 (\u062A\u0623\u0643\u064A\u062F)", group: "cb", region: "cn", kind: "rss", tier: "media", url: "https://news.google.com/rss/search?q=PBOC+gold+reserves+when:7d&hl=en-US&gl=US&ceid=US:en", status: "unknown", hdr: "legacy", use: "headline", confirmOnly: true, note: "\u0627\u0644\u0631\u0642\u0645 \u0627\u0644\u0631\u0633\u0645\u064A \u064A\u0635\u062F\u0631 \u0645\u0646 SAFE \u0634\u0647\u0631\u064A\u0627\u064B \u0628\u062F\u0648\u0646 RSS\u061B \u0647\u0630\u0627 \u0644\u0644\u062A\u0623\u0643\u064A\u062F \u0641\u0642\u0637. \u0645\u0627 \u0627\u0646\u0641\u062D\u0635 \u0645\u0646 \u0647\u0646\u0627." },
  { key: "cointelegraph", name: "Cointelegraph \u2014 \u0627\u0644\u0639\u0645\u0644\u0627\u062A \u0627\u0644\u0631\u0642\u0645\u064A\u0629 (\u0639\u0646\u0627\u0648\u064A\u0646)", group: "world", region: "world", kind: "rss", tier: "media", url: "https://cointelegraph.com/rss", status: "unknown", hdr: "legacy", use: "headline", note: "\u0639\u0646\u0627\u0648\u064A\u0646 \u0648\u0631\u0648\u0627\u0628\u0637 \u0641\u0642\u0637. \u0645\u0627 \u0627\u0646\u0641\u062D\u0635 \u0645\u0646 \u0647\u0646\u0627." },
  { key: "coindesk", name: "CoinDesk RSS", group: "world", region: "world", kind: "rss", tier: "media", url: "https://www.coindesk.com/arc/outboundfeeds/rss/", status: "error", http: 400, use: "headline", note: "\u0631\u0641\u0636 \u0627\u0644\u0637\u0644\u0628 \u0628\u0627\u0644\u0641\u062D\u0635 (18-12)." },
  { key: "gld_holdings", name: "SPDR GLD \u2014 \u062D\u064A\u0627\u0632\u0627\u062A \u0627\u0644\u0635\u0646\u062F\u0648\u0642", group: "gold", region: "us", kind: "csv", tier: "official", url: "https://www.spdrgoldshares.com/assets/dynamic/GLD/GLD_US_archive_EN.csv", status: "blocked", use: "blocked", note: "robots.txt \u064A\u0645\u0646\u0639 \u0627\u0644\u062C\u0644\u0628 \u0627\u0644\u0622\u0644\u064A \u2014 \u0645\u0627 \u0646\u062A\u062C\u0627\u0648\u0632\u0647." },
  { key: "ecb_speeches", name: "ECB \u2014 \u062E\u0637\u0627\u0628\u0627\u062A", group: "cb", region: "eu", kind: "rss", tier: "official", url: "https://www.ecb.europa.eu/rss/speeches.html", status: "error", use: "public", note: "\u0627\u0644\u0631\u0627\u0628\u0637 \u0631\u062C\u0651\u0639 \u062E\u0637\u0623 \u0628\u0627\u0644\u0641\u062D\u0635\u061B \u062E\u0637\u0627\u0628\u0627\u062A ECB \u062A\u062C\u064A \u0636\u0645\u0646 press.xml." },
  { key: "sec_13f", name: "SEC EDGAR \u2014 \u0645\u0644\u0641\u0627\u062A 13F", group: "us", region: "us", kind: "rss", tier: "official", url: "https://www.sec.gov/cgi-bin/browse-edgar?action=getcurrent&type=13F-HR&output=atom", status: "blocked", use: "blocked", note: "robots.txt \u064A\u0645\u0646\u0639 \u0647\u0630\u0627 \u0627\u0644\u0645\u0633\u0627\u0631 \u2014 \u0645\u0627 \u0646\u062A\u062C\u0627\u0648\u0632\u0647." },
  { key: "nyfed_effr", name: "NY Fed \u2014 \u0633\u0639\u0631 \u0627\u0644\u0641\u0627\u0626\u062F\u0629 \u0627\u0644\u0641\u0639\u0644\u064A EFFR", group: "us", region: "us", kind: "data", tier: "official", url: "https://markets.newyorkfed.org/api/rates/unsecured/effr/last/5.json", status: "ok", http: 200, hdr: "legacy", use: "data", note: "\u0628\u062F\u064A\u0644 \u0631\u0633\u0645\u064A \u0645\u062C\u0627\u0646\u064A \u0644\u062C\u0632\u0621 \u0645\u0646 FedWatch (\u0627\u0644\u0633\u0639\u0631 \u0627\u0644\u0641\u0639\u0644\u064A\u060C \u0645\u0648 \u0627\u0644\u0627\u062D\u062A\u0645\u0627\u0644\u0627\u062A)." },
  { key: "ust_yield", name: "US Treasury \u2014 \u0639\u0648\u0627\u0626\u062F \u0627\u0644\u0633\u0646\u062F\u0627\u062A \u0627\u0644\u064A\u0648\u0645\u064A\u0629", group: "us", region: "us", kind: "data", tier: "official", url: "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value_month={YYYYMM}", status: "ok", http: 200, hdr: "legacy", use: "data", note: "\u0639\u0648\u0627\u0626\u062F 2 \u064810 \u0633\u0646\u0648\u0627\u062A \u0627\u0644\u0631\u0633\u0645\u064A\u0629." },
  { key: "bls_api", name: "BLS Public API v1 (CPI)", group: "us", region: "us", kind: "data", tier: "official", url: "https://api.bls.gov/publicAPI/v1/timeseries/data/CUUR0000SA0", status: "ok", http: 200, use: "data", note: "\u0628\u062F\u0648\u0646 \u062A\u0633\u062C\u064A\u0644. \u0623\u0631\u0642\u0627\u0645 \u0627\u0644\u062A\u0636\u062E\u0645 \u0627\u0644\u0631\u0633\u0645\u064A\u0629 \u0644\u0644\u0628\u0637\u0627\u0642\u0627\u062A." }
];
var HEADERS = { legacy: { "User-Agent": "Mozilla/5.0 (GoldenAITrader news bot)", Accept: "application/rss+xml, application/xml, text/xml" }, none: {} };
var headersFor = (s) => HEADERS[s.hdr || "legacy"] || HEADERS.legacy;

// radar/core/index.mjs
var RADAR_CORE_VERSION = "radar-core-2026-12-18.3";
export {
  ALLOWED_KINDS,
  BG_BASE,
  BG_CATS,
  BRAND,
  CHANNEL,
  CHANNEL_HOME,
  CTA,
  DAILY_DEFAULT,
  DEFAULT_SCHEDULE,
  FORBIDDEN_KINDS,
  FORBIDDEN_TEMPLATES,
  HEADERS,
  LEVELS,
  MARKET_AR,
  PRIORITY,
  PUB,
  QUIZ,
  RADAR_CORE_VERSION,
  SITE,
  SITE_HOME,
  SMART_SCHEDULE,
  SOURCES,
  SOURCE_GROUPS,
  TRUMP_AR,
  TRUMP_TOPICS,
  VERIFY_AR,
  agendaPlan,
  analystsPlan,
  autoPublishable,
  baghdadTime,
  bgByCat,
  bgCategory,
  bgSiblings,
  bgdDow,
  bgdKey,
  budgetOk,
  buildSchedule,
  buttons,
  buttonsFor,
  canPost,
  challenge2Correct,
  challenge2Plan,
  challengePlan,
  challengeResultPlan,
  cluster,
  consensus,
  consensusPoll,
  consensusPost,
  contentGuard,
  creditLine,
  ctaFor,
  decodeEntities,
  dedupe,
  destinationGuard,
  detectLang,
  dueSlot,
  enrich,
  evaluateCall,
  eventKey,
  eventsBetween,
  extractCall,
  factCheckPlan,
  factCheckVerdict,
  fingerprint,
  fitCaption,
  footLinks,
  gold15Plan,
  goldMove,
  goldMovePlan,
  goldMovePost,
  goldTodayPlan,
  hashCall,
  headersFor,
  impactOf,
  inviteName,
  isAd,
  isOpinion,
  jaccard,
  levels24h,
  marketsOf,
  marketsPerfPlan,
  marketsPlan,
  nearEvent,
  newsPost,
  nextDayPlan,
  normalize,
  notEmpty,
  nowPlan,
  parseDate,
  parseFedReg,
  parseFeed,
  parseSource,
  parseTelegram,
  parseViews,
  parseVs,
  pickBackground,
  pollResultPlan,
  preEventPlan,
  preNyPlan,
  processSource,
  pubClass,
  quizPlan,
  radarGuard,
  rankAnalysts,
  reactionPlan,
  resolveCorrect,
  revise,
  sameStory,
  scenarios,
  sessionOpens,
  sessionsBaghdad,
  sessionsStatus,
  shortSummary,
  slotNow,
  slotReady,
  staleCheck,
  stripHtml,
  tabOf,
  tokens,
  topicsOf,
  trackUrl,
  trumpMarketRelevant,
  trumpPost,
  trumpSaidPlan,
  trumpTopics,
  upcomingPlan,
  usDataPlan,
  verifyLevel,
  vsActualPlan,
  weekTopPlan,
  whyPlan,
  withFooter,
  worldMapPlan,
  wrapPlan
};
