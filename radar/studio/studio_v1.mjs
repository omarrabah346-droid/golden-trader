// النسخة الأولى (المرحلة 1) — محفوظة للمقارنة «القديم مقابل الجديد» فقط، ما يستخدمها الخادم.
// VEXORA · رادار السوق · استوديو الصور الإخبارية (SVG → PNG/WebP بـ resvg، نفس الكود بالخادم والمعاينة)
// تصميم: أسود فاخر، تفاصيل ذهبية، إضاءة هادئة، خط Cairo عربي، أرقام كبيرة، رسم بياني من بيانات حقيقية، وقت بغداد، اسم الرادار ورابط القناة.
// ما نستخدم صور فوتوغرافية توحي بحدث حقيقي: كل الرسومات أشكال متجهة أصلية (عملة، مبنى بنك، منصة خطابة، كرة أرضية…).
// measure(text, {size, weight}) => عرض النص بالبكسل (يجي من resvg getBBox). كل النص العربي ينرسم كلمة كلمة من اليمين (لأن resvg ما يطبق اتجاه الفقرة).

export const SIZES = { square: [1080, 1080], portrait: [1080, 1350], story: [1080, 1920] };
export const C = { bg: "#060608", bg2: "#0d0d12", gold: "#E9BF4F", gold2: "#B98B22", goldHi: "#FFF1BD", txt: "#F4F1EA", mute: "#A9A49A", dim: "#6E6A62", up: "#22C687", down: "#F0606F", warn: "#F0A040", blue: "#6FA8FF" };
const LV = { critical: [C.down, "عاجل جداً"], high: [C.warn, "تأثير مرتفع"], medium: [C.gold, "تأثير متوسط"], analysis: [C.blue, "تحليل اقتصادي"], general: [C.mute, "خبر عام"] };
const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const isLatin = w => /[A-Za-z]/.test(w) && !/[\u0600-\u06FF]/.test(w);
const MIR = { "(": ")", ")": "(", "«": "»", "»": "«", "[": "]", "]": "[" };
/** كلمة عربية تنرسم كنص مستقل باتجاه LTR (resvg ما يطبق اتجاه الفقرة): علامات الترقيم بالطرفين تتبادل وتنعكس حتى تطلع بمكانها الصحيح بالقراءة من اليمين */
export function rtlWord(w) {
  if (!/[\u0600-\u06FF]/.test(w)) {   // رقم بنهاية جملة عربية: النقطة/الفاصلة تروح لليسار
    const m2 = /^([^A-Za-z]*?)([.,،؛:!?؟…]+)$/.exec(w); return m2 && !/[A-Za-z]/.test(w) ? m2[2] + m2[1] : w;
  }
  const m = /^([(«\[]*)(.*?)([.,،؛:!?؟…)»\]%]*)$/u.exec(w); if (!m) return w;
  const mir = x => [...x].map(c => MIR[c] || c).join("");
  return mir([...m[3]].reverse().join("")) + m[2] + mir([...m[1]].reverse().join(""));
}

/* ===== تخطيط النص ===== */
export function makeLayout(measure) {
  const cache = new Map();
  const W = (t, size, weight) => { const k = `${size}|${weight}|${t}`; if (!cache.has(k)) cache.set(k, measure(t, { size, weight })); return cache.get(k); };
  const space = (size, weight) => W("ا ا", size, weight) - W("اا", size, weight);
  /** يقسم الأسطر حسب العرض. الكلمات اللاتينية المتتالية تنحسب كتلة وحدة (حتى تنعرض LTR بمكانها الصحيح) */
  function lines(text, { size, weight = 700, maxW, maxLines = 9 }) {
    const words = String(text || "").replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
    const blocks = []; for (const w of words) { const last = blocks[blocks.length - 1]; if (last && isLatin(w) && isLatin(last.t.split(" ").pop())) last.t += " " + w; else blocks.push({ t: w }); }
    const sp = space(size, weight), out = []; let cur = [], cw = 0;
    for (const b of blocks) {
      const bw = W(b.t, size, weight);
      if (cur.length && cw + sp + bw > maxW) { out.push(cur); cur = []; cw = 0; }
      cur.push({ t: b.t, w: bw }); cw += (cur.length > 1 ? sp : 0) + bw;
    }
    if (cur.length) out.push(cur);
    if (out.length > maxLines) { const keep = out.slice(0, maxLines), l = keep[maxLines - 1]; l.push({ t: "…", w: W("…", size, weight) }); return { lines: keep, sp, cut: true }; }
    return { lines: out, sp, cut: false };
  }
  /** يرسم فقرة من اليمين (right = الحافة اليمنى). align: right | center */
  function para(text, { x, y, maxW, size, weight = 700, fill = C.txt, lh = 1.45, maxLines, align = "right", font = "Cairo" }) {
    const L = lines(text, { size, weight, maxW, maxLines }); let svg = "", yy = y;
    for (const ln of L.lines) {
      const tw = ln.reduce((s, b) => s + b.w, 0) + L.sp * (ln.length - 1);
      let cx = align === "center" ? x + tw / 2 : x;   // x = الحافة اليمنى (أو المركز)
      for (const b of ln) { cx -= b.w; svg += `<text x="${cx.toFixed(1)}" y="${yy.toFixed(1)}" font-family="${font}" font-weight="${weight}" font-size="${size}" fill="${fill}">${esc(rtlWord(b.t))}</text>`; cx -= L.sp; }
      yy += size * lh;
    }
    return { svg, h: L.lines.length * size * lh, n: L.lines.length };
  }
  return { para, lines, W };
}

/* ===== عناصر مشتركة ===== */
function defs() {
  return `<defs>
  <radialGradient id="glow" cx="78%" cy="12%" r="75%"><stop offset="0" stop-color="#3A2A08" stop-opacity=".95"/><stop offset=".45" stop-color="#16110A" stop-opacity=".6"/><stop offset="1" stop-color="#060608" stop-opacity="0"/></radialGradient>
  <radialGradient id="glow2" cx="10%" cy="100%" r="60%"><stop offset="0" stop-color="#2A1E06" stop-opacity=".7"/><stop offset="1" stop-color="#060608" stop-opacity="0"/></radialGradient>
  <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF1BD"/><stop offset=".35" stop-color="#E9BF4F"/><stop offset=".7" stop-color="#B98B22"/><stop offset="1" stop-color="#7A5810"/></linearGradient>
  <linearGradient id="goldH" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7A5810" stop-opacity="0"/><stop offset=".5" stop-color="#E9BF4F"/><stop offset="1" stop-color="#7A5810" stop-opacity="0"/></linearGradient>
  <linearGradient id="card" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#15141A" stop-opacity=".92"/><stop offset="1" stop-color="#0B0B0F" stop-opacity=".92"/></linearGradient>
  <linearGradient id="fillUp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22C687" stop-opacity=".35"/><stop offset="1" stop-color="#22C687" stop-opacity="0"/></linearGradient>
  <linearGradient id="fillDn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F0606F" stop-opacity=".35"/><stop offset="1" stop-color="#F0606F" stop-opacity="0"/></linearGradient>
  <linearGradient id="fillGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E9BF4F" stop-opacity=".35"/><stop offset="1" stop-color="#E9BF4F" stop-opacity="0"/></linearGradient>
  <pattern id="grid" width="54" height="54" patternUnits="userSpaceOnUse"><path d="M54 0H0V54" fill="none" stroke="#FFFFFF" stroke-opacity=".035" stroke-width="1"/></pattern>
  </defs>`;
}
function background(w, h) {
  return `<rect width="${w}" height="${h}" fill="${C.bg}"/><rect width="${w}" height="${h}" fill="url(#grid)"/><rect width="${w}" height="${h}" fill="url(#glow)"/><rect width="${w}" height="${h}" fill="url(#glow2)"/>
  <rect x="18" y="18" width="${w - 36}" height="${h - 36}" rx="28" fill="none" stroke="url(#gold)" stroke-opacity=".55" stroke-width="2"/>
  <rect x="30" y="30" width="${w - 60}" height="${h - 60}" rx="20" fill="none" stroke="#E9BF4F" stroke-opacity=".12" stroke-width="1"/>`;
}
/** شعار الرادار (متجه): دائرة رادار ذهبية */
function radarMark(x, y, s = 64) {
  const r = s / 2;
  return `<g transform="translate(${x},${y})"><circle cx="${r}" cy="${r}" r="${r}" fill="#0F0D08" stroke="url(#gold)" stroke-width="3"/>
  <circle cx="${r}" cy="${r}" r="${r * .62}" fill="none" stroke="#E9BF4F" stroke-opacity=".5" stroke-width="2"/><circle cx="${r}" cy="${r}" r="${r * .28}" fill="none" stroke="#E9BF4F" stroke-opacity=".35" stroke-width="2"/>
  <path d="M${r} ${r} L${r + r * .85} ${r - r * .45} A${r * .96} ${r * .96} 0 0 1 ${r + r * .96} ${r + r * .1} Z" fill="#E9BF4F" opacity=".55"/><circle cx="${r}" cy="${r}" r="${s * .06}" fill="#FFF1BD"/>
  <circle cx="${r + r * .45}" cy="${r - r * .3}" r="${s * .045}" fill="#22C687"/></g>`;
}
function header(L, w, { level, kicker, time }) {
  const [col, lab] = LV[level] || [C.gold, kicker || ""];
  const label = kicker || lab;
  let s = radarMark(w - 70 - 64, 62, 64);
  s += L.para("رادار السوق", { x: w - 70 - 64 - 18, y: 92, maxW: 400, size: 34, weight: 900, fill: C.gold }).svg;
  s += `<text x="${w - 70 - 64 - 18}" y="124" font-family="Cairo" font-weight="700" font-size="18" fill="${C.mute}" letter-spacing="4" text-anchor="end">MARKET RADAR</text>`;
  if (label) {
    const tw = L.W(label, 28, 800) + 56;
    s += `<rect x="70" y="66" width="${tw}" height="54" rx="27" fill="${col}" fill-opacity=".14" stroke="${col}" stroke-width="2"/><circle cx="${70 + tw - 26}" cy="93" r="7" fill="${col}"/>`;
    s += L.para(label, { x: 70 + tw - 42, y: 103, maxW: tw, size: 28, weight: 800, fill: col }).svg;
  }
  if (time) { const tl = L.lines(time, { size: 22, weight: 700, maxW: 900 }).lines[0] || [], tw2 = tl.reduce((a, b) => a + b.w, 0) + 8 * tl.length; s += L.para(time, { x: 70 + tw2, y: 160, maxW: 900, size: 22, weight: 700, fill: C.mute }).svg; }
  s += `<rect x="70" y="182" width="${w - 140}" height="2" fill="url(#goldH)" opacity=".6"/>`;
  return s;
}
function footer(L, w, h, { channel = "t.me/vexoranews123", site = "albashafx.com", note }) {
  let s = `<rect x="70" y="${h - 150}" width="${w - 140}" height="2" fill="url(#goldH)" opacity=".5"/>`;
  if (note) s += L.para(note, { x: w - 70, y: h - 168, maxW: w - 140, size: 20, weight: 400, fill: C.dim, maxLines: 1 }).svg;
  s += `<rect x="70" y="${h - 122}" width="${w - 140}" height="66" rx="33" fill="#0E0C07" stroke="#E9BF4F" stroke-opacity=".45" stroke-width="1.5"/>`;
  s += L.para("تابع رادار السوق", { x: w - 110, y: h - 78, maxW: 360, size: 26, weight: 800, fill: C.txt }).svg;
  s += `<text x="110" y="${h - 79}" font-family="Cairo" font-weight="800" font-size="26" fill="${C.gold}">${esc(channel)}</text>`;
  s += `<text x="${w / 2}" y="${h - 30}" font-family="Cairo" font-weight="700" font-size="18" fill="${C.dim}" text-anchor="middle" letter-spacing="2">${esc(site)}</text>`;
  return s;
}
function card(x, y, w, h, { stroke = "#E9BF4F", op = .28 } = {}) { return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="26" fill="url(#card)" stroke="${stroke}" stroke-opacity="${op}" stroke-width="1.5"/>`; }
/** رسم بياني خطي من أرقام حقيقية (أقدم ← أحدث) */
function chart(L, vals, { x, y, w, h, color = C.gold, fill = "fillGold", marks = [], dec = 2 }) {
  if (!vals || vals.length < 2) return "";
  const lo = Math.min(...vals), hi = Math.max(...vals), r = hi - lo || 1, px = i => x + i / (vals.length - 1) * w, py = v => y + h - (v - lo) / r * h;
  const pts = vals.map((v, i) => `${px(i).toFixed(1)},${py(v).toFixed(1)}`).join(" ");
  let s = `<polygon points="${x},${y + h} ${pts} ${x + w},${y + h}" fill="url(#${fill})"/><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>`;
  s += `<circle cx="${px(vals.length - 1)}" cy="${py(vals[vals.length - 1])}" r="9" fill="${color}"/><circle cx="${px(vals.length - 1)}" cy="${py(vals[vals.length - 1])}" r="18" fill="${color}" opacity=".22"/>`;
  for (const m of marks) if (m.v >= lo && m.v <= hi) s += `<line x1="${x}" x2="${x + w}" y1="${py(m.v)}" y2="${py(m.v)}" stroke="${m.c || C.mute}" stroke-dasharray="8 8" stroke-opacity=".55" stroke-width="2"/>` + L.para(m.label, { x: x + w, y: py(m.v) - 10, maxW: w, size: 20, weight: 700, fill: m.c || C.mute }).svg;
  s += L.para(`أعلى ${fmt(hi, dec)} · أدنى ${fmt(lo, dec)}`, { x: x + w, y: y + h + 32, maxW: w, size: 19, weight: 700, fill: C.dim }).svg;
  return s;
}
/* أيقونات متجهة أصلية */
const ICON = {
  coin: (x, y, s) => `<g transform="translate(${x},${y}) scale(${s / 200})"><circle cx="100" cy="100" r="96" fill="url(#gold)"/><circle cx="100" cy="100" r="78" fill="none" stroke="#7A5810" stroke-width="5"/><path d="M60 72h80l-40-24z" fill="#7A5810"/><rect x="62" y="78" width="76" height="8" fill="#7A5810"/><g fill="#7A5810"><rect x="68" y="90" width="10" height="44"/><rect x="88" y="90" width="10" height="44"/><rect x="108" y="90" width="10" height="44"/><rect x="126" y="90" width="10" height="44"/></g><rect x="58" y="138" width="84" height="10" fill="#7A5810"/><ellipse cx="72" cy="56" rx="26" ry="10" fill="#FFF6D2" opacity=".5" transform="rotate(-30 72 56)"/></g>`,
  bars: (x, y, s) => `<g transform="translate(${x},${y}) scale(${s / 200})"><path d="M20 150l30-40h70l-30 40z" fill="#B98B22"/><path d="M90 150l30-40h70l-30 40z" fill="#E9BF4F"/><path d="M55 104l30-40h70l-30 40z" fill="#FFF1BD"/><path d="M20 150h70v14H20zM90 150h70v14H90z" fill="#7A5810"/><path d="M55 104h70v12H55z" fill="#B98B22"/></g>`,
  bank: (x, y, s) => `<g transform="translate(${x},${y}) scale(${s / 200})"><path d="M100 18L18 62h164z" fill="url(#gold)"/><rect x="26" y="66" width="148" height="10" fill="#B98B22"/><g fill="url(#gold)"><rect x="38" y="82" width="18" height="78"/><rect x="72" y="82" width="18" height="78"/><rect x="110" y="82" width="18" height="78"/><rect x="144" y="82" width="18" height="78"/></g><rect x="20" y="162" width="160" height="14" fill="#B98B22"/><rect x="10" y="178" width="180" height="12" fill="#7A5810"/><circle cx="100" cy="46" r="8" fill="#060608"/></g>`,
  podium: (x, y, s) => `<g transform="translate(${x},${y}) scale(${s / 200})"><rect x="88" y="20" width="24" height="54" rx="12" fill="url(#gold)"/><path d="M78 60a22 22 0 0 0 44 0" fill="none" stroke="#E9BF4F" stroke-width="6"/><rect x="97" y="82" width="6" height="22" fill="#E9BF4F"/><path d="M40 104h120l-14 86H54z" fill="#15141A" stroke="url(#gold)" stroke-width="5"/><g fill="#F0606F" opacity=".9"><rect x="62" y="122" width="76" height="8"/><rect x="62" y="146" width="76" height="8"/></g><rect x="62" y="122" width="30" height="32" fill="#6FA8FF"/><circle cx="77" cy="138" r="4" fill="#fff"/></g>`,
  globe: (x, y, s) => `<g transform="translate(${x},${y}) scale(${s / 200})"><circle cx="100" cy="100" r="88" fill="#0F0D08" stroke="url(#gold)" stroke-width="6"/><ellipse cx="100" cy="100" rx="40" ry="88" fill="none" stroke="#E9BF4F" stroke-width="4" opacity=".7"/><path d="M12 100h176M24 56h152M24 144h152" stroke="#E9BF4F" stroke-width="4" opacity=".6"/><circle cx="140" cy="64" r="10" fill="#22C687"/><circle cx="64" cy="132" r="8" fill="#F0606F"/></g>`,
  whale: (x, y, s) => `<g transform="translate(${x},${y}) scale(${s / 200})"><path d="M20 112c0-40 40-62 88-62 40 0 66 20 72 46l14-20 4 40-38 4 14-14c-10 30-40 48-78 48-44 0-76-16-76-42z" fill="url(#gold)"/><circle cx="62" cy="100" r="7" fill="#060608"/><path d="M40 128c30 14 80 14 118-4" stroke="#7A5810" stroke-width="5" fill="none"/><path d="M84 46c-4-14 2-26 12-30M96 44c2-14 12-22 24-22" stroke="#6FA8FF" stroke-width="5" fill="none" stroke-linecap="round"/></g>`,
  vs: (x, y, s) => `<g transform="translate(${x},${y}) scale(${s / 200})"><circle cx="100" cy="100" r="90" fill="#0F0D08" stroke="url(#gold)" stroke-width="6"/><text x="100" y="128" font-family="Cairo" font-weight="900" font-size="84" fill="url(#gold)" text-anchor="middle">VS</text></g>`,
  trophy: (x, y, s) => `<g transform="translate(${x},${y}) scale(${s / 200})"><path d="M56 20h88v44c0 30-20 50-44 50s-44-20-44-50z" fill="url(#gold)"/><path d="M56 32H24c0 30 14 44 36 46M144 32h32c0 30-14 44-36 46" fill="none" stroke="#E9BF4F" stroke-width="8"/><rect x="90" y="112" width="20" height="34" fill="#B98B22"/><path d="M58 176l12-30h60l12 30z" fill="url(#gold)"/><rect x="50" y="174" width="100" height="14" rx="4" fill="#7A5810"/></g>`,
  calendar: (x, y, s) => `<g transform="translate(${x},${y}) scale(${s / 200})"><rect x="20" y="34" width="160" height="150" rx="18" fill="#15141A" stroke="url(#gold)" stroke-width="6"/><rect x="20" y="34" width="160" height="40" rx="18" fill="url(#gold)"/><rect x="52" y="18" width="12" height="34" rx="6" fill="#E9BF4F"/><rect x="136" y="18" width="12" height="34" rx="6" fill="#E9BF4F"/><g fill="#E9BF4F" opacity=".85"><rect x="44" y="94" width="26" height="22" rx="4"/><rect x="88" y="94" width="26" height="22" rx="4"/><rect x="132" y="94" width="26" height="22" rx="4" fill="#F0606F"/><rect x="44" y="134" width="26" height="22" rx="4"/><rect x="88" y="134" width="26" height="22" rx="4"/></g></g>`,
  bolt: (x, y, s) => `<g transform="translate(${x},${y}) scale(${s / 200})"><circle cx="100" cy="100" r="90" fill="#1A0A0C" stroke="#F0606F" stroke-width="6"/><path d="M112 24L56 112h40l-12 64 60-92h-42z" fill="url(#gold)"/></g>`,
  question: (x, y, s) => `<g transform="translate(${x},${y}) scale(${s / 200})"><circle cx="100" cy="100" r="90" fill="#0F0D08" stroke="url(#gold)" stroke-width="6"/><text x="100" y="140" font-family="Cairo" font-weight="900" font-size="120" fill="url(#gold)" text-anchor="middle">؟</text></g>`,
  chartUp: (x, y, s, dn) => `<g transform="translate(${x},${y}) scale(${s / 200})"><circle cx="100" cy="100" r="90" fill="#0F0D08" stroke="${dn ? "#F0606F" : "#22C687"}" stroke-width="6"/><path d="${dn ? "M40 70l40 36 26-22 54 54" : "M40 140l40-36 26 22 54-54"}" fill="none" stroke="${dn ? "#F0606F" : "#22C687"}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><path d="${dn ? "M126 140h34v-34" : "M126 72h34v34"}" fill="none" stroke="${dn ? "#F0606F" : "#22C687"}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/></g>`,
};
const pill = (L, x, y, text, col) => { const tw = L.W(text, 24, 800) + 40; return { w: tw, svg: `<rect x="${x - tw}" y="${y}" width="${tw}" height="46" rx="23" fill="${col}" fill-opacity=".12" stroke="${col}" stroke-opacity=".7" stroke-width="1.5"/>` + L.para(text, { x: x - 20, y: y + 32, maxW: tw, size: 24, weight: 800, fill: col }).svg }; };
function pills(L, items, { x, y, maxW, col = C.gold }) { let cx = x, cy = y, s = ""; for (const t of items) { const p = pill(L, cx, cy, t, col); if (x - (cx - p.w) > maxW) { cx = x; cy += 60; } const q = pill(L, cx, cy, t, col); s += q.svg; cx -= q.w + 14; } return { svg: s, h: cy - y + 46 }; }
const fmt = (v, d = 2) => (+v).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

/* ===== القوالب الـ12 ===== */
// كل قالب: (L, d, w, h) → محتوى الوسط (بين الترويسة والتذييل). d = بيانات حقيقية جاهزة.
const body = {
  breaking(L, d, w, h) {
    const tall = h > 1100; let y = tall ? 300 : 260, s = "";
    s += ICON.bolt(w - 70 - (tall ? 190 : 150), y - 40, tall ? 190 : 150);
    const t = L.para(d.title, { x: w - 70 - (tall ? 220 : 180), y: y + 20, maxW: w - 140 - (tall ? 220 : 180), size: tall ? 60 : 52, weight: 900, fill: C.txt, lh: 1.32, maxLines: 4 });
    s += t.svg; y += Math.max(t.h, tall ? 170 : 130) + 40;
    s += card(70, y, w - 140, tall ? 300 : 210); const b = L.para(d.summary, { x: w - 110, y: y + 62, maxW: w - 220, size: tall ? 34 : 30, weight: 500, fill: C.mute, maxLines: tall ? 5 : 3 }); s += b.svg; y += (tall ? 300 : 210) + 34;
    s += L.para("الأسواق التي قد تتأثر", { x: w - 70, y: y + 10, maxW: 600, size: 28, weight: 800, fill: C.gold }).svg; s += pills(L, d.markets || [], { x: w - 70, y: y + 34, maxW: w - 140 }).svg;
    return s;
  },
  trump(L, d, w, h) {
    const tall = h > 1100; let y = tall ? 270 : 230, s = "";
    s += ICON.podium(70, y - 10, tall ? 220 : 170);
    s += L.para("تصريح ترامب", { x: w - 70, y: y + 50, maxW: 600, size: 54, weight: 900, fill: C.gold }).svg;
    if (d.topics?.length) s += pills(L, d.topics, { x: w - 70, y: y + 84, maxW: w - 380, col: C.blue }).svg;
    y += tall ? 270 : 210;
    s += card(70, y, w - 140, tall ? 560 : 380, { stroke: C.gold, op: .4 });
    s += `<text x="${w - 104}" y="${y + 100}" font-family="Cairo" font-weight="900" font-size="120" fill="#E9BF4F" opacity=".25" text-anchor="end">”</text>`;
    s += L.para(d.quote, { x: w - 120, y: y + 90, maxW: w - 260, size: tall ? 42 : 36, weight: 700, fill: C.txt, lh: 1.5, maxLines: tall ? 8 : 5 }).svg;
    s += L.para("ترجمة بتصرّف للمعنى · النص الأصلي هو المرجع", { x: w - 120, y: y + (tall ? 520 : 350), maxW: w - 260, size: 20, weight: 500, fill: C.dim }).svg;
    return s;
  },
  gold_move(L, d, w, h) {
    const up = d.now >= d.prev, col = up ? C.up : C.down, tall = h > 1100, story = h > 1500; let y = tall ? 240 : 210, s = "";
    s += ICON.coin(70, y, tall ? 160 : 128);
    s += L.para(up ? "الذهب يصعد" : "الذهب ينزل", { x: w - 70, y: y + 56, maxW: 700, size: 58, weight: 900, fill: col }).svg;
    s += L.para(d.window || "آخر 15 دقيقة", { x: w - 70, y: y + 106, maxW: 700, size: 28, weight: 600, fill: C.mute }).svg;
    y += tall ? 200 : 150;
    const big = story ? 150 : tall ? 128 : 110;
    s += `<text x="${w / 2}" y="${y + big * .86}" font-family="Cairo" font-weight="900" font-size="${big}" fill="url(#gold)" text-anchor="middle">${fmt(d.now)}</text>`;
    const delta = `${up ? "+" : "−"}${fmt(Math.abs(d.now - d.prev))}$  (${up ? "+" : "−"}${fmt(Math.abs((d.now - d.prev) / d.prev * 100))}%)`;
    s += `<text x="${w / 2}" y="${y + big * .86 + 58}" font-family="Cairo" font-weight="800" font-size="42" fill="${col}" text-anchor="middle">${esc(delta)}</text>`;
    s += L.para(`السعر السابق ${fmt(d.prev)} · XAU/USD`, { x: w / 2, y: y + big * .86 + 102, maxW: w - 140, size: 26, weight: 600, fill: C.mute, align: "center" }).svg;
    y += big * .86 + 128;
    if (d.event) { s += L.para("الحدث المتزامن: " + d.event, { x: w / 2, y: y + 10, maxW: w - 140, size: 26, weight: 700, fill: C.txt, maxLines: 2, align: "center" }).svg; y += 44; }
    const ch = Math.max(140, h - 205 - y - 60 - 20);
    s += card(70, y, w - 140, ch + 60); s += chart(L, d.series, { x: 110, y: y + 22, w: w - 220, h: ch - 20, color: col, fill: up ? "fillUp" : "fillDn", marks: d.levels || [] });
    return s;
  },
  fed(L, d, w, h) {
    const tall = h > 1100; let y = tall ? 270 : 230, s = "";
    s += ICON.bank(70, y - 20, tall ? 200 : 160);
    s += L.para(d.bank || "الاحتياطي الفيدرالي", { x: w - 70, y: y + 30, maxW: w - 340, size: 36, weight: 800, fill: C.gold }).svg;
    const t = L.para(d.title, { x: w - 70, y: y + 100, maxW: w - 340, size: tall ? 54 : 48, weight: 900, fill: C.txt, lh: 1.3, maxLines: 3 }); s += t.svg;
    y += Math.max(t.h + 90, tall ? 230 : 190) + 20;
    const cw = (w - 140 - 28) / 2, ch = tall ? 230 : 180;
    for (const [i, k] of [["القرار", d.decision], ["قبله", d.previous]].entries()) {
      const x = w - 70 - cw - i * (cw + 28); s += card(x, y, cw, ch, { stroke: i ? C.mute : C.gold, op: i ? .25 : .55 });
      s += L.para(k[0], { x: x + cw - 30, y: y + 52, maxW: cw - 60, size: 26, weight: 700, fill: C.mute }).svg;
      s += `<text x="${x + cw / 2}" y="${y + ch - 46}" font-family="Cairo" font-weight="900" font-size="${tall ? 96 : 80}" fill="${i ? C.mute : "url(#gold)"}" text-anchor="middle">${esc(k[1] ?? "—")}</text>`;
    }
    y += ch + 34;
    if (d.expected) s += L.para(`المتوقع كان ${d.expected}`, { x: w - 70, y: y + 10, maxW: w - 140, size: 28, weight: 700, fill: C.mute }).svg;
    if (d.summary) s += L.para(d.summary, { x: w - 70, y: y + 64, maxW: w - 140, size: 28, weight: 500, fill: C.txt, maxLines: tall ? 5 : 2 }).svg;
    return s;
  },
  economy(L, d, w, h) {
    const tall = h > 1100; let y = tall ? 260 : 220, s = "";
    s += L.para(d.title, { x: w - 70, y: y + 40, maxW: w - 140, size: tall ? 52 : 46, weight: 900, fill: C.txt, lh: 1.3, maxLines: 2 }).svg;
    y += tall ? 170 : 140;
    const rows = d.rows || []; const rh = tall ? 150 : 120;
    for (const [i, r] of rows.slice(0, tall ? 5 : 4).entries()) {
      const yy = y + i * (rh + 16); const beat = r.beat; const col = beat === 1 ? C.up : beat === -1 ? C.down : C.gold;
      s += card(70, yy, w - 140, rh, { stroke: col, op: .35 });
      s += L.para(r.name, { x: w - 105, y: yy + 52, maxW: w - 520, size: 30, weight: 800, fill: C.txt, maxLines: 1 }).svg;
      s += L.para(r.country || "", { x: w - 105, y: yy + 94, maxW: 400, size: 22, weight: 600, fill: C.dim }).svg;
      s += `<text x="110" y="${yy + 62}" font-family="Cairo" font-weight="900" font-size="46" fill="${col}">${esc(r.actual)}</text>`;
      s += L.para(`المتوقع ${r.forecast}`, { x: 360, y: yy + 98, maxW: 280, size: 22, weight: 600, fill: C.mute }).svg;
    }
    return s;
  },
  whales(L, d, w, h) {
    const tall = h > 1100; let y = tall ? 260 : 220, s = "";
    s += ICON.whale(70, y - 20, tall ? 210 : 170);
    s += L.para("تحركات الأموال الكبيرة", { x: w - 70, y: y + 40, maxW: w - 320, size: 46, weight: 900, fill: C.gold }).svg;
    s += L.para(d.sub || "", { x: w - 70, y: y + 96, maxW: w - 320, size: 26, weight: 600, fill: C.mute, maxLines: 2 }).svg;
    y += tall ? 240 : 190;
    const up = d.change >= 0;
    s += card(70, y, w - 140, tall ? 230 : 190);
    s += L.para("صافي مراكز المضاربين الكبار (عقود)", { x: w - 110, y: y + 54, maxW: w - 220, size: 26, weight: 700, fill: C.mute }).svg;
    s += `<text x="${w / 2}" y="${y + (tall ? 170 : 145)}" font-family="Cairo" font-weight="900" font-size="${tall ? 104 : 88}" fill="url(#gold)" text-anchor="middle">${esc(fmt(d.net, 0))}</text>`;
    y += (tall ? 230 : 190) + 24;
    s += L.para(`${up ? "زادت" : "نقصت"} ${fmt(Math.abs(d.change), 0)} عقد عن الأسبوع السابق`, { x: w / 2, y: y + 20, maxW: w - 140, size: 32, weight: 800, fill: up ? C.up : C.down, align: "center" }).svg;
    y += 50; const ch = tall ? 330 : 150; s += card(70, y, w - 140, ch + 60); s += chart(L, d.series, { x: 110, y: y + 26, w: w - 220, h: ch - 20, color: C.gold, dec: 0 });
    return s;
  },
  analysts_vs(L, d, w, h) {
    const tall = h > 1100; let y = tall ? 250 : 215, s = "";
    s += L.para(d.title || "ماذا يتوقع المحللون للذهب؟", { x: w / 2, y: y + 40, maxW: w - 140, size: tall ? 54 : 46, weight: 900, fill: C.txt, align: "center" }).svg;
    y += tall ? 110 : 80;
    const cw = (w - 140 - 140) / 2, ch = tall ? 420 : 300;
    const side = (x, col, lab, n) => card(x, y, cw, ch, { stroke: col, op: .6 }) + L.para(lab, { x: x + cw / 2, y: y + 62, maxW: cw, size: 34, weight: 800, fill: col, align: "center" }).svg
      + `<text x="${x + cw / 2}" y="${y + ch / 2 + 60}" font-family="Cairo" font-weight="900" font-size="${tall ? 170 : 130}" fill="${col}" text-anchor="middle">${n}</text>` + L.para("محلل", { x: x + cw / 2, y: y + ch - 34, maxW: cw, size: 26, weight: 700, fill: C.mute, align: "center" }).svg;
    s += side(w - 70 - cw, C.up, "صعود", d.up) + side(70, C.down, "هبوط", d.down);
    s += ICON.vs(w / 2 - 60, y + ch / 2 - 60, 120);
    y += ch + 40;
    s += L.para(`بانتظار التأكيد: ${d.wait} · التوافق ${d.agreement}% من ${d.n} محللين`, { x: w / 2, y: y + 10, maxW: w - 140, size: 30, weight: 700, fill: C.gold, align: "center" }).svg;
    s += L.para("إنت شنو تتوقع؟ صوّت بالقناة", { x: w / 2, y: y + 70, maxW: w - 140, size: 36, weight: 900, fill: C.txt, align: "center" }).svg;
    s += L.para("التوافق ما يضمن نجاح الصفقة", { x: w / 2, y: y + 116, maxW: w - 140, size: 22, weight: 500, fill: C.dim, align: "center" }).svg;
    return s;
  },
  results(L, d, w, h) {
    const tall = h > 1100; let y = tall ? 250 : 215, s = "";
    s += ICON.trophy(70, y - 20, tall ? 180 : 140);
    s += L.para(d.title || "نتائج صفقات الأسبوع", { x: w - 70, y: y + 50, maxW: w - 300, size: 48, weight: 900, fill: C.gold }).svg;
    s += L.para(d.period || "", { x: w - 70, y: y + 100, maxW: w - 300, size: 26, weight: 600, fill: C.mute }).svg;
    y += tall ? 210 : 160;
    const k = [["الصفقات", d.n], ["رابحة", d.wins], ["خاسرة", d.losses], ["الصافي", (d.net >= 0 ? "+" : "") + fmt(d.net) + "R"]];
    const cw = (w - 140 - 3 * 20) / 4;
    k.forEach(([lab, v], i) => { const x = w - 70 - cw - i * (cw + 20); const col = lab === "الصافي" ? (d.net >= 0 ? C.up : C.down) : lab === "خاسرة" ? C.down : lab === "رابحة" ? C.up : C.gold; s += card(x, y, cw, 170, { stroke: col, op: .45 }); s += L.para(lab, { x: x + cw / 2, y: y + 50, maxW: cw, size: 24, weight: 700, fill: C.mute, align: "center" }).svg; s += `<text x="${x + cw / 2}" y="${y + 132}" font-family="Cairo" font-weight="900" font-size="54" fill="${col}" text-anchor="middle">${esc(v)}</text>`; });
    y += 200;
    for (const [i, r] of (d.rows || []).slice(0, tall ? 7 : 3).entries()) {
      const yy = y + i * 84, col = r.r > 0 ? C.up : r.r < 0 ? C.down : C.mute;
      s += `<rect x="70" y="${yy}" width="${w - 140}" height="70" rx="16" fill="#111015" stroke="${col}" stroke-opacity=".3"/>`;
      s += L.para(`${r.sym} · ${r.side === "buy" ? "شراء" : "بيع"} · ${r.label}`, { x: w - 100, y: yy + 46, maxW: w - 380, size: 26, weight: 700, fill: C.txt, maxLines: 1 }).svg;
      s += `<text x="100" y="${yy + 47}" font-family="Cairo" font-weight="900" font-size="30" fill="${col}">${r.r == null ? "—" : (r.r > 0 ? "+" : "") + fmt(r.r) + "R"}</text>`;
    }
    return s;
  },
  challenge(L, d, w, h) {
    const tall = h > 1100; let y = tall ? 260 : 220, s = "";
    s += ICON.question(w / 2 - (tall ? 110 : 85), y, tall ? 220 : 170);
    y += tall ? 290 : 220;
    s += L.para(d.title || "تحدي المتابعين", { x: w / 2, y, maxW: w - 140, size: 46, weight: 900, fill: C.gold, align: "center" }).svg;
    s += L.para(d.question, { x: w / 2, y: y + 80, maxW: w - 180, size: tall ? 46 : 40, weight: 800, fill: C.txt, align: "center", lh: 1.4, maxLines: 4 }).svg;
    y += tall ? 330 : 230;
    const opts = d.options || []; const ow = (w - 140 - (opts.length - 1) * 20) / opts.length;
    opts.forEach((o, i) => { const x = w - 70 - ow - i * (ow + 20); s += card(x, y, ow, 110, { stroke: C.gold, op: .5 }); s += L.para(o, { x: x + ow / 2, y: y + 70, maxW: ow - 20, size: 32, weight: 800, fill: C.txt, align: "center", maxLines: 1 }).svg; });
    s += L.para(d.deadline ? `النتيجة ${d.deadline}` : "النتيجة تنعلن بالقناة", { x: w / 2, y: y + 170, maxW: w - 140, size: 26, weight: 600, fill: C.mute, align: "center" }).svg;
    return s;
  },
  daily_wrap(L, d, w, h) {
    const tall = h > 1100; let y = tall ? 250 : 215, s = "";
    s += L.para(d.title || "حصيلة اليوم", { x: w - 70, y: y + 40, maxW: w - 140, size: 54, weight: 900, fill: C.gold }).svg;
    s += L.para(d.date || "", { x: w - 70, y: y + 90, maxW: w - 140, size: 26, weight: 600, fill: C.mute }).svg;
    y += 130;
    for (const [i, it] of (d.items || []).slice(0, tall ? 7 : 4).entries()) {
      const rh = tall ? 140 : 112, yy = y + i * (rh + 14), col = it.col || C.gold;
      s += card(70, yy, w - 140, rh, { stroke: col, op: .3 }); s += `<rect x="${w - 82}" y="${yy + 20}" width="6" height="${rh - 40}" rx="3" fill="${col}"/>`;
      s += L.para(it.t, { x: w - 104, y: yy + 50, maxW: w - 300, size: tall ? 30 : 27, weight: 800, fill: C.txt, maxLines: 2, lh: 1.3 }).svg;
      if (it.v) s += `<text x="104" y="${yy + rh / 2 + 14}" font-family="Cairo" font-weight="900" font-size="36" fill="${col}">${esc(it.v)}</text>`;
    }
    return s;
  },
  week_ahead(L, d, w, h) {
    const tall = h > 1100; let y = tall ? 250 : 215, s = "";
    s += ICON.calendar(70, y - 20, tall ? 170 : 130);
    s += L.para(d.title || "توقعات الأسبوع", { x: w - 70, y: y + 46, maxW: w - 300, size: 50, weight: 900, fill: C.gold }).svg;
    s += L.para(d.range || "", { x: w - 70, y: y + 96, maxW: w - 300, size: 26, weight: 600, fill: C.mute }).svg;
    y += tall ? 200 : 150;
    for (const [i, e] of (d.events || []).slice(0, tall ? 8 : 5).entries()) {
      const rh = tall ? 120 : 96, yy = y + i * (rh + 12);
      s += card(70, yy, w - 140, rh, { stroke: e.high ? C.down : C.gold, op: .3 });
      s += L.para(e.name, { x: w - 100, y: yy + rh / 2 + 10, maxW: w - 470, size: 28, weight: 800, fill: C.txt, maxLines: 1 }).svg;
      s += `<text x="100" y="${yy + rh / 2 + 12}" font-family="Cairo" font-weight="800" font-size="28" fill="${C.gold}">${esc(e.when)}</text>`;
      if (e.high) s += `<circle cx="${w - 84}" cy="${yy + 22}" r="7" fill="${C.down}"/>`;
    }
    return s;
  },
};
body.gold_up = (L, d, w, h) => body.gold_move(L, { ...d }, w, h);
body.gold_down = (L, d, w, h) => body.gold_move(L, { ...d }, w, h);

export const TEMPLATES = [
  { id: "breaking", ar: "الأخبار العاجلة" }, { id: "trump", ar: "تصريحات ترامب" }, { id: "gold_up", ar: "ارتفاع الذهب" }, { id: "gold_down", ar: "انخفاض الذهب" },
  { id: "fed", ar: "أخبار الفيدرالي والبنوك" }, { id: "economy", ar: "الأخبار الاقتصادية" }, { id: "whales", ar: "تحركات الأموال الكبيرة" }, { id: "analysts_vs", ar: "مواجهة المحللين" },
  { id: "results", ar: "نتائج التداول" }, { id: "challenge", ar: "تحديات المتابعين" }, { id: "daily_wrap", ar: "حصيلة اليوم" }, { id: "week_ahead", ar: "توقعات الأسبوع" },
];
const KICK = { trump: "تصريح", gold_up: "رادار الذهب", gold_down: "رادار الذهب", fed: "البنوك المركزية", economy: "بيانات اقتصادية", whales: "تقرير COT", analysts_vs: "المحللون", results: "الشفافية", challenge: "تحدي", daily_wrap: "حصيلة", week_ahead: "الأسبوع القادم" };

/** يبني صورة SVG كاملة. d.time = نص الوقت (بتوقيت بغداد)، d.level للعاجل */
export function renderSVG(id, d, size = "square", { measure, bbox, channel, site, note } = {}) {
  const [w, h] = SIZES[size]; const L = makeLayout(measure);
  const fn = body[id]; if (!fn) throw new Error("قالب غير معروف: " + id);
  const lvl = id === "breaking" ? (d.level || "critical") : null;
  let mid = fn(L, d, w, h);
  // توسيط المحتوى عمودياً بين الترويسة والتذييل (مهم للستوري 1080×1920 حتى ما يبقى فراغ تحت)
  if (bbox) {
    const b = bbox(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${defs()}${mid}</svg>`), top = 205, bot = h - 195;
    if (b && b.height > 0) { const dy = Math.round((top + bot) / 2 - (b.y + b.height / 2)); const lim = Math.min(dy, bot - (b.y + b.height)); if (lim > 8) mid = `<g transform="translate(0 ${lim})">${mid}</g>`; }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${defs()}${background(w, h)}${header(L, w, { level: lvl, kicker: lvl ? null : KICK[id], time: d.time })}${mid}${footer(L, w, h, { channel, site, note: note ?? d.source })}</svg>`;
}
