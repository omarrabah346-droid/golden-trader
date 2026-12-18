// VEXORA · رادار السوق · خط المعالجة: مصدر → عناصر → (ترجمة) → تصنيف → تجميع ومنع تكرار → جاهز للعرض/المراجعة
import { parseSource } from "./feeds.mjs";
import { detectLang, fingerprint, cluster, staleCheck, verifyLevel, sameStory, isAd } from "./text.mjs";
import { topicsOf, marketsOf, impactOf, tabOf, trumpTopics, trumpMarketRelevant, scenarios } from "./classify.mjs";
import { extractCall } from "./analysts.mjs";

/** عنصر خام من مصدر → عنصر رادار (قبل الترجمة) */
export function normalize(raw, src, { now = Date.now() } = {}) {
  const lang = src.lang || detectLang(`${raw.title} ${raw.desc || ""}`);
  return {
    source: src.key, source_name: src.name, confirm_only: !!src.confirmOnly, group: src.group, tier: src.tier, region: src.region || "world",
    link: raw.link, guid: raw.guid || raw.link, date: raw.date, lang,
    title: raw.title, desc: (raw.desc || "").slice(0, 1500), views: raw.views ?? null,
    fp: fingerprint(raw.title + " " + (raw.desc || "").slice(0, 200)), fetched_at: new Date(now).toISOString(),
  };
}

/**
 * translate(items) => Promise<[{title_ar, summary_ar, title_en}]> (اختياري). بدونها العناصر العربية تكمل، والباقي ينتظر ترجمة (pending_tr).
 * seenLookup(fp) => {at} | null (اختياري) لكشف المعاد تداوله.
 */
export async function processSource(src, body, { now = Date.now(), translate = null, seenLookup = null, limit = 20 } = {}) {
  const t0 = Date.now();
  const raws = parseSource(src.kind, body, { limit });
  const items = raws.map(r => normalize(r, src, { now })).filter(x => x.title);
  const stats = { source: src.key, parsed: raws.length, kept: 0, stale: 0, ms_parse: Date.now() - t0, ms_translate: 0 };
  const fresh = [];
  for (const it of items) {
    const st = staleCheck(it, { now, maxAgeH: src.maxAgeH || 36, seen: seenLookup ? seenLookup(it.fp) : null });
    if (st.stale) { it.rejected = "قديم: " + st.why.join("، "); stats.stale++; }
    else if (isAd(it)) { it.rejected = "إعلان / رابط إحالة"; stats.ads = (stats.ads || 0) + 1; }
    else if (src.confirmOnly) { it.rejected = "مصدر تأكيد فقط (ما ينعرض لحاله)"; it.confirm_only = true; }
    else if (src.group === "trump" && /^RT @/.test(it.title)) it.rejected = "إعادة نشر لحساب ثاني (مو تصريح ترامب نفسه)";
    else if (src.group === "trump" && /^(Quote|Video|Image) post from/i.test(it.title)) it.rejected = "منشور صورة/فيديو بدون نص";
    fresh.push(it);
  }
  const need = fresh.filter(x => !x.rejected && x.lang !== "ar");
  if (translate && need.length) {
    const t1 = Date.now();
    try {
      const tr = await translate(need);
      need.forEach((x, i) => Object.assign(x, tr[i] || {}));
    } catch (e) { need.forEach(x => { x.pending_tr = true; x.tr_error = String(e.message || e).slice(0, 200); }); }
    stats.ms_translate = Date.now() - t1;
  }
  for (const x of fresh) {
    if (x.lang === "ar") { x.title_ar = x.title; x.summary_ar ||= shortSummary(x.desc || x.title); }
    if (!x.title_ar) x.pending_tr = true;
    enrich(x, { now });
  }
  stats.kept = fresh.filter(x => !x.rejected).length;
  return { items: fresh, stats };
}

/** تصنيف وأسواق ومستوى ثقة وتبويب (يُعاد بعد التجميع لأن عدد المصادر يغيّر الثقة) */
export function enrich(x, { now = Date.now(), sourcesCount = 1 } = {}) {
  x.topics = topicsOf(x);
  x.verify = verifyLevel(x, { tier: x.tier, sourcesCount });
  x.level = impactOf(x, { verify: x.verify, now, topics: x.topics });
  x.markets = marketsOf(x, x.topics);
  x.scenarios = ["critical", "high"].includes(x.level) ? scenarios(x.topics) : [];
  x.tab = tabOf(x, { sourceGroup: x.group, topics: x.topics, level: x.level });
  // أرشيف ترامب لحاله ما يكفي لخبر «عاجل»: لازم تأكيد من مصدر رسمي (البيت الأبيض / السجل الفدرالي) أو مصدر ثاني
  const srcs = x.sources || [x.source];
  if (x.level === "critical" && srcs.every(k => k === "trumpstruth")) x.level = "high";
  if (x.group === "trump") { x.trump_topics = trumpTopics(`${x.title} ${x.desc}`); x.market_relevant = trumpMarketRelevant(`${x.title} ${x.desc}`); if (!x.market_relevant && x.level !== "general") x.level = "general"; }
  if (x.group === "ru") x.call = extractCall(`${x.title}\n${x.desc}`, { analyst: x.source_name, source: x.source, link: x.link, at: x.date });
  return x;
}

/** يدمج دفعة جديدة ويّا اللي انحفظ (recent): المكرر يرتبط بالأصل ويزيد عدد المصادر، وممكن يرفع الثقة لـ«مؤكد» */
export function dedupe(newItems, recent = [], { now = Date.now() } = {}) {
  const out = [], dups = [];
  const pool = [...recent];
  for (const it of newItems.filter(x => !x.rejected || x.confirm_only)) {
    const m = pool.find(p => p.source !== it.source && sameStory(p, it).same) || pool.find(p => p.guid === it.guid || p.link === it.link);
    if (m) {
      if (m.guid === it.guid || m.link === it.link) continue;            // نفس الرابط: نتجاهله تماماً
      m.sources = [...new Set([...(m.sources || [m.source]), it.source])];
      const before = m.verify; enrich(m, { now, sourcesCount: m.sources.length });
      dups.push({ dup: it, of: m.guid, upgraded: before !== m.verify ? `${before}→${m.verify}` : null });
      continue;
    }
    if (it.confirm_only) continue;                                       // مصدر تأكيد بس: يرفع ثقة خبر موجود وما ينشر لحاله
    it.sources = [it.source]; pool.push(it); out.push(it);
  }
  return { fresh: out, dups };
}

export const shortSummary = s => { const t = String(s || "").replace(/\s+/g, " ").trim(); if (t.length <= 220) return t; const cut = t.slice(0, 220); const i = Math.max(cut.lastIndexOf("."), cut.lastIndexOf("،"), cut.lastIndexOf("؛")); return (i > 120 ? cut.slice(0, i + 1) : cut.replace(/\s+\S*$/, "") + "…"); };
export { cluster };
