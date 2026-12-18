// VEXORA · رادار السوق · قراءة المصادر (RSS 2.0 / RDF / Atom / صفحات تيليجرام العامة t.me/s/…)
// بدون DOM: يشتغل بـ Deno (الدالة على الخادم) و Node (الاختبارات) والمتصفح. يتحمّل الملفات المقطوعة (يقرأ العناصر الكاملة بس).

const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", mdash: "—", ndash: "–", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“" };
export function decodeEntities(s) {
  return String(s || "").replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === "#") { const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return isFinite(n) ? String.fromCodePoint(n) : m; }
    return ENT[e.toLowerCase()] ?? m;
  });
}
const cdata = s => String(s || "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
/** نص صافي: يشيل الوسوم ويحوّل <br> لسطر جديد */
export function stripHtml(s) {
  return decodeEntities(cdata(s).replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|li|h\d)>/gi, "\n").replace(/<[^>]+>/g, " "))
    .replace(/[ \t\u00a0]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}
function tag(block, names) {
  for (const n of names) {
    const re = new RegExp(`<${n}(?:\\s[^>]*)?>([\\s\\S]*?)</${n}>`, "i"), m = re.exec(block);
    if (m) return m[1];
  }
  return "";
}
function attrLink(block) {
  // Atom: <link rel="alternate" href="…"/> (نفضّل alternate أو بدون rel)
  const all = [...block.matchAll(/<link\b([^>]*?)\/?>/gi)].map(m => m[1]);
  for (const a of all) { const h = /href="([^"]+)"/i.exec(a); const rel = /rel="([^"]+)"/i.exec(a); if (h && (!rel || rel[1] === "alternate")) return h[1]; }
  return "";
}
/** تاريخ → ISO أو null (يقبل RFC 822 و ISO 8601) */
export function parseDate(s) {
  const t = Date.parse(String(s || "").trim());
  return isFinite(t) ? new Date(t).toISOString() : null;
}

/** يقرأ RSS 2.0 و RDF (RSS 1.0) و Atom. يرجع [{title, link, date, desc, guid}] */
export function parseFeed(xml, { limit = 30 } = {}) {
  const s = String(xml || "").replace(/^\uFEFF/, "");
  const blocks = [...s.matchAll(/<(item|entry)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/gi)].map(m => m[2]).slice(0, limit);
  return blocks.map(b => {
    const title = stripHtml(tag(b, ["title"])).replace(/\s+/g, " ");
    let link = decodeEntities(cdata(tag(b, ["link"])).trim()) || attrLink(b);
    const guid = decodeEntities(cdata(tag(b, ["guid", "id"])).trim());
    if (!link && /^https?:/.test(guid)) link = guid;
    const date = parseDate(cdata(tag(b, ["pubDate", "dc:date", "published", "updated", "a10:updated"])));
    const desc = stripHtml(tag(b, ["description", "summary", "content:encoded", "content"])).slice(0, 2000);
    return { title, link: link.trim(), date, desc, guid: guid || link };
  }).filter(x => x.title || x.desc);
}

/** صفحة القناة العامة https://t.me/s/<name>: نص المنشور ورابطه ووقته والمشاهدات (للقراءة والتلخيص مع ذكر المصدر، مو للنسخ) */
export function parseTelegram(html, { limit = 20 } = {}) {
  const s = String(html || "");
  const parts = s.split(/<div class="tgme_widget_message_wrap/).slice(1);
  const out = [];
  for (const p of parts) {
    const post = /data-post="([^"]+)"/.exec(p)?.[1];
    if (!post) continue;
    // النص: من div الرسالة لحد نهاية الـ div (نوقف عند الفوتر)
    const ti = p.indexOf('class="tgme_widget_message_text');
    let text = "";
    if (ti >= 0) { const st = p.indexOf(">", ti) + 1, end = p.indexOf('<div class="tgme_widget_message_footer', st); text = stripHtml(p.slice(st, end > 0 ? end : st + 8000)); }
    text = text.replace(/\n?(views|просмотров)\s*$/i, "").trim();
    const date = parseDate(/<time datetime="([^"]+)"/.exec(p)?.[1]);
    const views = /tgme_widget_message_views">([^<]+)</.exec(p)?.[1] || null;
    const hasPhoto = /tgme_widget_message_photo/.test(p);
    out.push({ title: text.split("\n")[0].slice(0, 200), desc: text.slice(0, 4000), link: "https://t.me/" + post, guid: "tg:" + post, date, views: parseViews(views), photo: hasPhoto });
  }
  return out.slice(-limit);
}
export function parseViews(v) {
  if (!v) return null; const m = /^([\d.]+)\s*([KM]?)/i.exec(v.trim()); if (!m) return null;
  return Math.round(+m[1] * (m[2].toUpperCase() === "K" ? 1e3 : m[2].toUpperCase() === "M" ? 1e6 : 1));
}

/** Federal Register API (وثائق رئاسية رسمية) */
export function parseFedReg(json, { limit = 20 } = {}) {
  let j; try { j = typeof json === "string" ? JSON.parse(json) : json; } catch (_) { return []; }
  return (j?.results || []).slice(0, limit).map(r => ({ title: String(r.title || "").trim(), link: r.html_url, guid: "fr:" + r.document_number, date: parseDate(r.publication_date + "T12:00:00Z"), desc: String(r.abstract || "").slice(0, 1500) })).filter(x => x.title && x.link);
}
/** يقرر شلون يقرأ حسب نوع المصدر */
export function parseSource(kind, body, opts) {
  if (kind === "tg") return parseTelegram(body, opts);
  if (kind === "rss") return parseFeed(body, opts);
  if (kind === "fedreg") return parseFedReg(body, opts);
  if (kind === "json") { try { return JSON.parse(body); } catch (_) { return []; } }
  return [];
}
