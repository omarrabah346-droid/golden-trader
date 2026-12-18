// VEXORA · رادار السوق · استوديو الصور الإخبارية — الإصدار 2 (تصميم سينمائي حسب النماذج المعتمدة)
// صورة فوتوغرافية حقيقية مرخّصة بكامل الخلفية + تدرج أسود من الأسفل + عنوان أبيض كبير بخط ذهبي عمودي يمين
// + عنوان فرعي ذهبي + شعار «رادار السوق» أعلى اليمين + تصنيف أعلى اليسار + خط ذهبي + تيليجرام والرابط بالأسفل.
// الخلفية تُمرَّر جاهزة (data URI) من المستدعي: bg = {href, credit, focus}. بدون خلفية يرسم خلفية سوداء ذهبية متجهة.
// الأرقام والرسوم البيانية كلها من البيانات الحقيقية الممررة بـ d. resvg ما يطبق اتجاه الفقرة، فالعربي ينرسم كلمة كلمة من اليمين.

export const SIZES = { square: [1080, 1080], portrait: [1080, 1350], story: [1080, 1920] };
export const C = { bg: "#050507", gold: "#E9BF4F", gold2: "#B98B22", goldHi: "#FFE7A3", txt: "#FFFFFF", mute: "#C9C3B6", dim: "#8A857B", up: "#26C77E", down: "#E8434F", red: "#D9232E", green: "#1C8A4C", warn: "#F0A040" };
const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const isLatin = w => /[A-Za-z0-9$%]/.test(w) && !/[\u0600-\u06FF]/.test(w);
const MIR = { "(": ")", ")": "(", "[": "]", "]": "[" };   // «» ما تنعكس: بالعربي « تبقى يمين الكلمة
export function rtlWord(w) {
  if (!/[\u0600-\u06FF]/.test(w)) { const m2 = /^([^A-Za-z]*?)([.,،؛:!?؟…]+)$/.exec(w); return m2 && !/[A-Za-z]/.test(w) ? m2[2] + m2[1] : w; }
  const m = /^([(«\[]*)(.*?)([.,،:!?…)»\]%]*)([؟؛]*)$/u.exec(w); if (!m) return w;
  const mir = x => [...x].map(c => MIR[c] || c).join("");
  return mir([...m[3]].reverse().join("")) + m[2] + m[4] + mir([...m[1]].reverse().join(""));
}
export function makeLayout(measure) {
  const cache = new Map();
  const W = (t, size, weight) => { const k = `${size}|${weight}|${t}`; if (!cache.has(k)) cache.set(k, measure(t, { size, weight })); return cache.get(k); };
  const space = (size, weight) => Math.max(size * .22, W("ا ا", size, weight) - W("اا", size, weight));
  function lines(text, { size, weight = 700, maxW, maxLines = 9 }) {
    const words = String(text || "").replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
    const blocks = []; for (const w of words) { const last = blocks[blocks.length - 1]; if (last && isLatin(w) && isLatin(last.t.split(" ").pop())) last.t += " " + w; else blocks.push({ t: w }); }
    const sp = space(size, weight), out = []; let cur = [], cw = 0;
    for (const b of blocks) { const bw = W(b.t, size, weight); if (cur.length && cw + sp + bw > maxW) { out.push(cur); cur = []; cw = 0; } cur.push({ t: b.t, w: bw }); cw += (cur.length > 1 ? sp : 0) + bw; }
    if (cur.length) out.push(cur);
    if (out.length > maxLines) { const keep = out.slice(0, maxLines); keep[maxLines - 1].push({ t: "…", w: W("…", size, weight) }); return { lines: keep, sp, cut: true }; }
    return { lines: out, sp, cut: false };
  }
  const lineW = (ln, sp) => ln.reduce((s, b) => s + b.w, 0) + sp * (ln.length - 1);
  function para(text, { x, y, maxW, size, weight = 700, fill = C.txt, lh = 1.4, maxLines, align = "right", extra = "" }) {
    const L = lines(text, { size, weight, maxW, maxLines }); let svg = "", yy = y, wMax = 0;
    for (const ln of L.lines) {
      const tw = lineW(ln, L.sp); wMax = Math.max(wMax, tw);
      let cx = align === "center" ? x + tw / 2 : align === "left" ? x + tw : x;
      for (const b of ln) { cx -= b.w; svg += `<text x="${cx.toFixed(1)}" y="${yy.toFixed(1)}" font-family="Cairo" font-weight="${weight}" font-size="${size}" fill="${fill}"${extra}>${esc(rtlWord(b.t))}</text>`; cx -= L.sp; }
      yy += size * lh;
    }
    return { svg, h: L.lines.length * size * lh, n: L.lines.length, w: wMax };
  }
  return { para, lines, W };
}

const fmt = (v, d = 2) => (+v).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const sgn = v => (v > 0 ? "+" : v < 0 ? "−" : "") ;

/* ===== عناصر الهوية ===== */
function defs(w, h, tint) {
  const t = tint || "#000000";
  return `<defs>
  <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF1BD"/><stop offset=".4" stop-color="#E9BF4F"/><stop offset="1" stop-color="#9A7016"/></linearGradient>
  <linearGradient id="goldV" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE7A3"/><stop offset="1" stop-color="#B98B22"/></linearGradient>
  <linearGradient id="goldLine" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#B98B22" stop-opacity=".25"/><stop offset=".5" stop-color="#E9BF4F"/><stop offset="1" stop-color="#B98B22" stop-opacity=".25"/></linearGradient>
  <linearGradient id="shadeTop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".72"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>
  <linearGradient id="shadeBot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050507" stop-opacity="0"/><stop offset=".45" stop-color="#050507" stop-opacity=".82"/><stop offset="1" stop-color="#050507" stop-opacity="1"/></linearGradient>
  <radialGradient id="tint" cx="92%" cy="48%" r="55%"><stop offset="0" stop-color="${t}" stop-opacity=".55"/><stop offset="1" stop-color="${t}" stop-opacity="0"/></radialGradient>
  <radialGradient id="vign" cx="50%" cy="42%" r="75%"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>
  <linearGradient id="glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16151B" stop-opacity=".78"/><stop offset="1" stop-color="#0A0A0E" stop-opacity=".86"/></linearGradient>
  <filter id="glow" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="9" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <filter id="soft"><feGaussianBlur stdDeviation="22"/></filter>
  <filter id="ts" x="-10%" y="-30%" width="120%" height="160%"><feDropShadow dx="0" dy="3" stdDeviation="6" flood-color="#000" flood-opacity=".75"/></filter>
  <pattern id="grid" width="54" height="54" patternUnits="userSpaceOnUse"><path d="M54 0H0V54" fill="none" stroke="#E9BF4F" stroke-opacity=".05" stroke-width="1"/></pattern>
  </defs>`;
}
/** شعار الرادار: أقواس ذهبية متحدة المركز + مؤشر (نفس روح النماذج) */
function radarLogo(cx, cy, r) {
  const arc = (rr, a0, a1, sw, op) => { const p = a => [cx + rr * Math.cos(a * Math.PI / 180), cy + rr * Math.sin(a * Math.PI / 180)]; const [x0, y0] = p(a0), [x1, y1] = p(a1); return `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)} A${rr} ${rr} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" fill="none" stroke="url(#gold)" stroke-width="${sw}" stroke-linecap="round" opacity="${op}"/>`; };
  return `<g filter="url(#ts)"><circle cx="${cx}" cy="${cy}" r="${r}" fill="#0B0A07" fill-opacity=".55" stroke="url(#gold)" stroke-width="${r * .09}"/>`
    + arc(r * .7, 200, 340, r * .1, 1) + arc(r * .45, 210, 330, r * .1, .9)
    + `<line x1="${cx}" y1="${cy}" x2="${cx + r * .62}" y2="${cy - r * .5}" stroke="url(#gold)" stroke-width="${r * .1}" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="${r * .14}" fill="#FFE7A3"/></g>`;
}
const plane = (x, y, s, fill) => `<g transform="translate(${x},${y}) scale(${s / 24})"><path d="M22 2.5 1.8 10.3c-1 .4-1 1.8.1 2.1l5 1.6 1.9 6c.3.9 1.4 1.2 2.1.5l2.8-2.6 5 3.7c.8.6 2 .1 2.2-.9L24 3.9c.3-1.1-.9-1.9-2-1.4ZM8.6 13.6l9.6-6.1-7.6 7.4-.3 3.5-1.7-4.8Z" fill="${fill}"/></g>`;

const CAT = {
  now: ["الآن", C.red, "#fff", null], why_up: ["الذهب", C.green, "#fff", "#1FBF6A"], why_down: ["الذهب", C.red, "#fff", "#E0303B"], trump_said: ["تصريحات", "gold", "#111", "#B98B22"],
  gold_today: ["الذهب اليوم", "gold", "#111", null], pre_event: ["قبل الخبر", "gold", "#111", null], reaction: ["رد الفعل", C.red, "#fff", null], world_map: ["الأسواق العالمية", "gold", "#111", null],
  week_top: ["الأسبوع", "gold", "#111", null], fact_check: ["حقيقة أم شائعة؟", "gold", "#111", null], vs_actual: ["البيانات", "gold", "#111", null], gold_15m: ["آخر 15 دقيقة", C.green, "#fff", null],
  breaking: ["عاجل", C.red, "#fff", "#D9232E"], trump: ["تصريحات", "gold", "#111", "#B98B22"], gold_up: ["الذهب", C.green, "#fff", "#1FBF6A"], gold_down: ["الذهب", C.red, "#fff", "#E0303B"],
  fed: ["البنوك المركزية", "gold", "#111", null], economy: ["بيانات اقتصادية", "gold", "#111", null], whales: ["الأموال الكبيرة", "gold", "#111", null], analysts_vs: ["مواجهة المحللين", "gold", "#111", null],
  markets_perf: ["أداء الأسواق", "gold", "#111", null], challenge: ["تحدي اليوم", "gold", "#111", null], daily_wrap: ["حصيلة اليوم", "gold", "#111", null], week_ahead: ["الأسبوع القادم", "gold", "#111", null],
};

/* ===== لوحات البيانات (تنرسم فوق التدرج الأسود) ===== */
function chips(L, items, { x, y, w, h = 138, gap = 18 }) {
  const n = items.length, cw = (w - gap * (n - 1)) / n; let s = "";
  items.forEach((it, i) => {
    const cx = x + w - cw - i * (cw + gap), col = it.c || C.gold;
    s += `<rect x="${cx}" y="${y}" width="${cw}" height="${h}" rx="18" fill="url(#glass)" stroke="${col}" stroke-opacity=".55" stroke-width="1.6"/>`;
    s += L.para(it.l, { x: cx + cw / 2, y: y + 42, maxW: cw - 20, size: 26, weight: 700, fill: C.mute, align: "center", maxLines: 1 }).svg;
    const vs = Math.min(it.vs || 60, (cw - 24) / Math.max(1, String(it.v).length) * 1.75);
    s += `<text x="${cx + cw / 2}" y="${y + h - 26}" font-family="Cairo" font-weight="900" font-size="${vs.toFixed(0)}" fill="${col === "gold" ? "url(#gold)" : col}" text-anchor="middle">${esc(rtlWord(String(it.v)))}</text>`;
  });
  return { svg: s, h };
}
function rows(L, items, { x, y, w, rh = 70, gap = 10, size = 28 }) {
  let s = "";
  items.forEach((it, i) => {
    const yy = y + i * (rh + gap), col = it.c || C.gold;
    s += `<rect x="${x}" y="${yy}" width="${w}" height="${rh}" rx="14" fill="url(#glass)"/><rect x="${x + w - 7}" y="${yy + 12}" width="5" height="${rh - 24}" rx="2.5" fill="${col}"/>`;
    const vW = it.v ? Math.max(L.W(String(it.v), size + 2, 900), it.sub ? L.W(it.sub, 19, 700) : 0) + 40 : 0;
    s += L.para(it.t, { x: x + w - 26, y: yy + rh / 2 + size * .36, maxW: w - 52 - vW, size, weight: 800, fill: C.txt, maxLines: 1 }).svg;
    if (it.v) s += `<text x="${x + 24}" y="${yy + (it.sub ? rh / 2 + 2 : rh / 2 + size * .38)}" font-family="Cairo" font-weight="900" font-size="${size + 2}" fill="${col}">${esc(rtlWord(String(it.v)))}</text>`;
    if (it.sub) s += L.para(it.sub, { x: x + 24, y: yy + rh / 2 + 28, maxW: vW, size: 19, weight: 700, fill: C.dim, align: "left", maxLines: 1 }).svg;
  });
  return { svg: s, h: items.length * (rh + gap) - gap };
}
function pills(L, items, { x, y, maxW, col = C.gold, size = 24 }) {
  let s = "", cx = x; for (const t of items) { const tw = L.W(t, size, 800) + 36; if (x - cx + tw > maxW) break; s += `<rect x="${cx - tw}" y="${y}" width="${tw}" height="${size * 1.9}" rx="${size * .95}" fill="${col}" fill-opacity=".16" stroke="${col}" stroke-opacity=".8" stroke-width="1.5"/>` + L.para(t, { x: cx - 18, y: y + size * 1.32, maxW: tw, size, weight: 800, fill: col }).svg; cx -= tw + 12; }
  return { svg: s, h: size * 1.9 };
}
function versus(L, d, { x, y, w, h = 150 }) {
  const tot = Math.max(1, (d.up || 0) + (d.down || 0) + (d.wait || 0)), segs = [[d.up, C.up, "صعود"], [d.wait, C.gold, "انتظار"], [d.down, C.down, "هبوط"]];
  let s = "", cx = x + w;
  for (const [n, col, lab] of segs) { if (!n) continue; const sw = w * n / tot; s += `<rect x="${cx - sw + 3}" y="${y + 56}" width="${sw - 6}" height="34" rx="10" fill="${col}"/>`; s += L.para(`${lab} ${n}`, { x: cx - sw / 2, y: y + 38, maxW: sw, size: 28, weight: 900, fill: col, align: "center", maxLines: 1 }).svg; cx -= sw; }
  s += L.para(`التوافق ${d.agreement}% من ${d.n} محللين · التوافق ما يضمن النتيجة`, { x: x + w / 2, y: y + 132, maxW: w, size: 24, weight: 700, fill: C.mute, align: "center", maxLines: 1 }).svg;
  return { svg: s, h };
}
function tiles(L, items, { x, y, w, cols = 3, th = 124, gap = 12 }) {
  const n = items.length, rowsN = Math.ceil(n / cols), tw = (w - gap * (cols - 1)) / cols; let s = "";
  items.forEach((it, i) => {
    const r = Math.floor(i / cols), c = i % cols, tx = x + w - tw - c * (tw + gap), ty = y + r * (th + gap), p = +it.pct || 0, a = Math.min(.85, .25 + Math.abs(p) / 2);
    const col = p > 0 ? C.up : p < 0 ? C.down : C.mute;
    s += `<rect x="${tx}" y="${ty}" width="${tw}" height="${th}" rx="16" fill="${p > 0 ? "#0F5E3A" : p < 0 ? "#6E1820" : "#2A2A30"}" fill-opacity="${a.toFixed(2)}" stroke="${col}" stroke-opacity=".7" stroke-width="1.6"/>`;
    s += L.para(it.name, { x: tx + tw / 2, y: ty + 38, maxW: tw - 16, size: 26, weight: 800, fill: C.txt, align: "center", maxLines: 1 }).svg;
    s += `<text x="${tx + tw / 2}" y="${ty + th - 22}" font-family="Cairo" font-weight="900" font-size="${th > 130 ? 52 : 44}" fill="#fff" text-anchor="middle">${esc(rtlWord(`${p > 0 ? "+" : p < 0 ? "−" : ""}${fmt(Math.abs(p))}%`))}</text>`;
  });
  return { svg: s, h: rowsN * (th + gap) - gap };
}
function table3(L, rws, { x, y, w, rh = 72, size = 26 }) {
  const cw = 150, hdr = 40; let s = "";
  const cols = [["الفعلي", "actual"], ["المتوقع", "forecast"], ["السابق", "previous"]];
  cols.forEach(([t], i) => { s += L.para(t, { x: x + 20 + cw * (2 - i) + cw / 2, y: y + 28, maxW: cw, size: 22, weight: 700, fill: C.mute, align: "center" }).svg; });
  rws.forEach((r, i) => {
    const yy = y + hdr + i * (rh + 8), col = r.beat > 0 ? C.up : r.beat < 0 ? C.down : C.gold;
    s += `<rect x="${x}" y="${yy}" width="${w}" height="${rh}" rx="14" fill="url(#glass)"/><rect x="${x + w - 7}" y="${yy + 12}" width="5" height="${rh - 24}" rx="2.5" fill="${col}"/>`;
    s += L.para(r.name, { x: x + w - 24, y: yy + rh / 2 + size * .36, maxW: w - 24 - cw * 3 - 40, size, weight: 800, fill: C.txt, maxLines: 1 }).svg;
    cols.forEach(([, k], j) => { s += `<text x="${x + 20 + cw * (2 - j) + cw / 2}" y="${yy + rh / 2 + 12}" font-family="Cairo" font-weight="900" font-size="${j ? 28 : 34}" fill="${j ? C.mute : col}" text-anchor="middle">${esc(rtlWord(String(r[k] ?? "—")))}</text>`; });
  });
  return { svg: s, h: hdr + rws.length * (rh + 8) - 8 };
}
function sessions(L, ss, { x, y, w, th = 150, gap = 12 }) {
  const n = ss.length, tw = (w - gap * (n - 1)) / n; let s = "";
  ss.forEach((it, i) => {
    const tx = x + w - tw - i * (tw + gap), col = it.open ? C.up : C.dim;
    s += `<rect x="${tx}" y="${y}" width="${tw}" height="${th}" rx="16" fill="url(#glass)" stroke="${col}" stroke-opacity=".8" stroke-width="2"/>`;
    s += `<circle cx="${tx + tw - 24}" cy="${y + 28}" r="9" fill="${col}"${it.open ? ' filter="url(#glow)"' : ""}/>`;
    s += L.para(it.ar, { x: tx + tw / 2, y: y + 62, maxW: tw - 16, size: 30, weight: 900, fill: C.txt, align: "center", maxLines: 1 }).svg;
    s += L.para(it.open ? "مفتوحة" : "مسكّرة", { x: tx + tw / 2, y: y + 102, maxW: tw, size: 26, weight: 800, fill: it.open ? C.up : C.mute, align: "center" }).svg;
    s += `<text x="${tx + tw / 2}" y="${y + th - 16}" font-family="Cairo" font-weight="700" font-size="20" fill="${C.dim}" text-anchor="middle">${esc(`${it.opens}–${it.closes}`)}</text>`;
  });
  return { svg: s, h: th };
}
function stamp(L, verdict, { x, y, w }) {
  const ok = verdict === "true", col = ok ? C.up : C.down, t = ok ? "صحيح" : "غير صحيح", tw = L.W(t, 64, 900) + 90;
  const cx = x + w / 2;
  return { svg: `<g transform="rotate(-4 ${cx} ${y + 60})"><rect x="${cx - tw / 2}" y="${y}" width="${tw}" height="116" rx="18" fill="${col}" fill-opacity=".18" stroke="${col}" stroke-width="5"/>`
    + L.para(t, { x: cx, y: y + 82, maxW: tw, size: 64, weight: 900, fill: col, align: "center" }).svg + `</g>`, h: 124 };
}
function quoteBox(L, en, { x, y, w, size = 24, maxLines = 3 }) {
  // النص الإنجليزي ينلف كلمة كلمة (lines() تعتبر الكلمات اللاتينية المتتالية كتلة وحدة)
  const words = String(en).split(/\s+/).filter(Boolean), sp = L.W("a a", size, 400) - L.W("aa", size, 400), maxW = w - 60, out = []; let cur = "";
  for (const wd of words) { const t = cur ? cur + " " + wd : wd; if (cur && L.W(t, size, 400) > maxW) { out.push(cur); cur = wd; if (out.length === maxLines) break; } else cur = t; }
  if (out.length < maxLines && cur) out.push(cur); else if (cur && out.length === maxLines) out[maxLines - 1] = out[maxLines - 1].replace(/\s*\S+$/, "") + " …";
  const h = out.length * size * 1.4 + 36;
  let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="16" fill="url(#glass)" stroke="#E9BF4F" stroke-opacity=".35"/>`, yy = y + 18 + size;
  for (const l of out) { s += `<text x="${x + 30}" y="${yy}" font-family="Cairo" font-weight="400" font-size="${size}" fill="${C.mute}">${esc(l)}</text>`; yy += size * 1.4; }
  return { svg: s, h };
}
const stack = (...ps) => (L, x, y, w, tall) => { let s = "", yy = y; for (const p of ps) { const r = p && p(L, x, yy, w, tall); if (!r) continue; s += r.svg; yy += r.h + 14; } return { svg: s, h: Math.max(0, yy - y - 14) }; };
/** خط سعر حقيقي متوهج بالخلفية (مثل نموذج الذهب) */
function glowChart(vals, { x, y, w, h, col }) {
  if (!vals || vals.length < 2) return "";
  const lo = Math.min(...vals), hi = Math.max(...vals), r = hi - lo || 1;
  const pts = vals.map((v, i) => `${(x + i / (vals.length - 1) * w).toFixed(1)},${(y + h - (v - lo) / r * h).toFixed(1)}`).join(" ");
  const last = pts.split(" ").pop().split(",");
  return `<g opacity=".9"><polyline points="${pts}" fill="none" stroke="${col}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round" filter="url(#glow)" opacity=".85"/>
  <circle cx="${last[0]}" cy="${last[1]}" r="12" fill="${col}" filter="url(#glow)"/></g>`;
}

/* ===== محتوى كل قالب: يرجع {kicker?, head, sub, subLatin?, panel(L,x,y,w,tall) , chart?} ===== */
const shortSent = t => { const s = String(t || "").split(/(?<=[.!؟?])\s/)[0]; return s.length > 140 ? s.slice(0, 138) + "…" : s; };
const T = {
  breaking: d => ({ head: d.head || d.title, sub: d.sub || shortSent(d.summary), panel: (L, x, y, w) => d.markets?.length ? pills(L, ["قد يتأثر:"].concat(d.markets), { x: x + w, y, maxW: w, col: C.gold }) : null }),
  trump: d => ({ head: d.head || (d.topics?.length ? `ترامب عن ${d.topics.join(" و")}` : "ماذا قال ترامب؟"), sub: d.sub || `«${shortSent(d.quote).replace(/[.،]$/, "")}»`, panel: (L, x, y, w) => d.topics?.length ? pills(L, d.topics, { x: x + w, y, maxW: w, col: C.gold }) : null }),
  gold_move: d => {
    const up = d.now >= d.prev, diff = d.now - d.prev, pct = diff / d.prev * 100;
    return {
      head: d.head || `الذهب ${up ? "يصعد" : "ينزل"} ${fmt(Math.abs(diff))}$ ${d.window || "خلال 15 دقيقة"}`, sub: d.sub || `XAU/USD  •  ${fmt(d.now)}`,
      chart: { vals: d.series, col: up ? "#2EE68A" : "#FF4B57" },
      panel: (L, x, y, w) => chips(L, [{ l: "السعر الآن", v: fmt(d.now), c: "gold" }, { l: "التغير", v: `${sgn(diff)}${fmt(Math.abs(diff))}$`, c: up ? C.up : C.down }, { l: "النسبة", v: `${sgn(diff)}${fmt(Math.abs(pct))}%`, c: up ? C.up : C.down }], { x, y, w, h: 136 }),
    };
  },
  fed: d => ({ head: d.head || d.title, sub: d.sub || d.bank, panel: (L, x, y, w) => chips(L, [{ l: "القرار", v: d.decision ?? "—", c: "gold" }, { l: "السابق", v: d.previous ?? "—", c: C.mute }].concat(d.expected ? [{ l: "المتوقع", v: d.expected, c: C.mute }] : []), { x, y, w, h: 136 }) }),
  economy: d => ({ head: d.head || d.title, headMax: 2, sub: d.sub || "الفعلي مقابل المتوقع", panel: (L, x, y, w, tall) => rows(L, (d.rows || []).slice(0, tall ? 5 : 3).map(r => ({ t: r.name, v: r.actual, sub: `المتوقع ${r.forecast}`, c: r.beat === 1 ? C.up : r.beat === -1 ? C.down : C.gold })), { x, y, w, rh: 78 }) }),
  whales: d => { const up = d.change >= 0; return { head: d.head || `المضاربون الكبار ${up ? "يزيدون" : "يقلّصون"} رهاناتهم على الذهب`, sub: d.sub, chart: { vals: d.series, col: "#F2C94C" },
    panel: (L, x, y, w) => chips(L, [{ l: "صافي المراكز (عقد)", v: fmt(d.net, 0), c: "gold" }, { l: "التغير الأسبوعي", v: `${sgn(d.change)}${fmt(Math.abs(d.change), 0)}`, c: up ? C.up : C.down }], { x, y, w, h: 136 }) }; },
  analysts_vs: d => ({ head: d.head || d.title || "ماذا يتوقع المحللون للذهب؟", sub: d.sub || "إنت شنو تتوقع؟ صوّت بالقناة", panel: (L, x, y, w) => versus(L, d, { x, y, w }) }),
  markets_perf: d => ({ head: d.head || "خريطة أداء الأسواق", headMax: 1, sub: d.sub || "التغير خلال 24 ساعة", panel: (L, x, y, w, tall) => tiles(L, d.markets || [], { x, y, w, cols: 3, th: tall ? 150 : 124 }) }),
  challenge: d => ({ head: d.head || d.question, headMax: 3, headScale: .86, sub: d.sub || (d.deadline ? `النتيجة ${d.deadline}` : d.title),
    panel: (L, x, y, w) => chips(L, (d.options || []).map((o, i) => ({ l: ["الخيار 1", "الخيار 2", "الخيار 3", "الخيار 4"][i], v: o, c: "gold", vs: 34 })), { x, y, w, h: 112 }) }),
  daily_wrap: d => ({ head: d.head || d.title || "حصيلة اليوم", headMax: 2, sub: d.sub || d.date, panel: (L, x, y, w, tall) => rows(L, (d.items || []).slice(0, tall ? 6 : 4).map(it => ({ t: it.t, v: it.v, c: it.col })), { x, y, w, rh: tall ? 78 : 66, size: tall ? 28 : 26 }) }),
  week_ahead: d => ({ head: d.head || d.title || "أهم أحداث الأسبوع", headMax: 1, sub: d.sub || d.range, panel: (L, x, y, w, tall) => rows(L, (d.events || []).slice(0, tall ? 6 : 4).map(e => ({ t: e.name, v: e.when, c: e.high ? C.down : C.gold })), { x, y, w, rh: tall ? 76 : 64, size: tall ? 27 : 25 }) }),
};
T.gold_up = T.gold_move; T.gold_down = T.gold_move;
const pctS = v => `${v > 0 ? "+" : v < 0 ? "−" : ""}${fmt(Math.abs(v))}%`, usd = v => `${sgn(v)}${fmt(Math.abs(v))}$`;
Object.assign(T, {
  now: d => ({ head: d.head || "ماذا يحدث الآن؟", headMax: 1, sub: d.sub || (d.gold ? `الذهب ${fmt(d.gold)} · ${pctS(d.gold_pct || 0)} خلال 24 ساعة` : null),
    panel: (L, x, y, w, tall) => rows(L, (d.items || []).slice(0, tall ? 4 : 3), { x, y, w, rh: tall ? 84 : 72, size: tall ? 28 : 26 }) }),
  why_up: d => T.why(d), why_down: d => T.why(d),
  why: d => { const up = d.delta >= 0; return { head: d.head || (up ? "لماذا ارتفع الذهب؟" : "لماذا هبط الذهب؟"), headMax: 1, sub: `${usd(d.delta)} (${pctS(d.pct)}) · ${d.window || ""}`,
    chart: { vals: d.series, col: up ? "#2EE68A" : "#FF4B57" },
    panel: stack((L, x, y, w) => chips(L, [{ l: "قبل", v: fmt(d.prev), c: C.mute }, { l: "الحين", v: fmt(d.now), c: "gold" }, { l: "التغير", v: usd(d.delta), c: up ? C.up : C.down }], { x, y, w, h: 132 }),
      (L, x, y, w, tall) => rows(L, (d.reasons || []).length ? d.reasons.slice(0, tall ? 3 : 2).map(r => ({ t: r.t, v: r.v, c: C.gold })) : [{ t: "ما أكو خبر مؤكد بنفس التوقيت", v: "فنية؟", c: C.dim }], { x, y, w, rh: 68, size: 25 })) }; },
  trump_said: d => ({ head: d.head || "ماذا قال ترامب؟", headMax: 2, sub: d.quote ? `«${shortSent(d.quote).replace(/[.،]$/, "")}»` : null,
    panel: (L, x, y, w, tall) => d.quote_en ? quoteBox(L, `"${d.quote_en}"`, { x, y, w, maxLines: tall ? 4 : 2 }) : null }),
  gold_today: d => ({ head: d.head || "ماذا ينتظر الذهب اليوم؟", headMax: 1, sub: `XAU/USD  •  ${fmt(d.now)}`,
    panel: stack((L, x, y, w) => chips(L, [{ l: "السعر الآن", v: fmt(d.now), c: "gold" }].concat(d.hi ? [{ l: "أعلى 24 ساعة", v: fmt(d.hi), c: C.up }] : []).concat(d.lo ? [{ l: "أدنى 24 ساعة", v: fmt(d.lo), c: C.down }] : []), { x, y, w, h: 132 }),
      (L, x, y, w, tall) => (d.events || []).length ? rows(L, d.events.slice(0, tall ? 4 : 2).map(e => ({ t: e.name, v: e.when, c: C.down })), { x, y, w, rh: 64, size: 25 }) : null) }),
  pre_event: d => ({ head: d.head, headMax: 2, headScale: .9, sub: `الموعد ${d.when} بتوقيت بغداد · صوّت بالقناة`,
    panel: (L, x, y, w) => chips(L, [{ l: "المتبقي", v: `${d.mins} د`, c: "gold" }, { l: "المتوقع", v: d.forecast, c: C.txt }, { l: "السابق", v: d.previous, c: C.mute }], { x, y, w, h: 140 }) }),
  reaction: d => { const up = d.delta >= 0; return { head: d.head, headMax: 2, headScale: .9, sub: d.actual ? `الفعلي ${d.actual} مقابل المتوقع ${d.forecast || "—"}` : "رد الفعل الأولي للذهب", chart: { vals: d.series, col: up ? "#2EE68A" : "#FF4B57" },
    panel: (L, x, y, w) => chips(L, [{ l: "قبل الخبر", v: fmt(d.before), c: C.mute }, { l: "الحين", v: fmt(d.now), c: "gold" }, { l: "التغير", v: usd(d.delta), c: up ? C.up : C.down }], { x, y, w, h: 140 }) }; },
  world_map: d => ({ head: d.head || "خريطة الأسواق العالمية", headMax: 1, sub: d.sub || "الجلسات بتوقيت بغداد",
    panel: stack((L, x, y, w, tall) => sessions(L, d.sessions || [], { x, y, w, th: tall ? 170 : 150 }), (L, x, y, w, tall) => tall && (d.markets || []).length ? tiles(L, d.markets.slice(0, 3), { x, y, w, cols: 3, th: 120 }) : null) }),
  week_top: d => ({ head: d.head || "أقوى أحداث الأسبوع", headMax: 1, sub: d.sub || d.range, panel: (L, x, y, w, tall) => rows(L, (d.items || []).slice(0, tall ? 5 : 4).map((it, i) => ({ t: `${i + 1}. ${it.t}`, v: it.v, c: it.col })), { x, y, w, rh: tall ? 76 : 64, size: tall ? 27 : 25 }) }),
  fact_check: d => ({ head: `«${d.head}»`, headMax: 2, headScale: .82, sub: `الرسمي: ${d.truth}`, panel: (L, x, y, w) => stamp(L, d.verdict, { x, y, w }) }),
  vs_actual: d => ({ head: d.head || "التوقعات مقابل النتائج", headMax: 1, sub: d.sub || "الفعلي · المتوقع · السابق", panel: (L, x, y, w, tall) => table3(L, (d.rows || []).slice(0, tall ? 5 : 3), { x, y, w, rh: tall ? 80 : 70 }) }),
  gold_15m: d => { const up = d.delta >= 0; return { head: d.head || "الذهب خلال آخر 15 دقيقة", headMax: 2, sub: `${usd(d.delta)} (${pctS(d.pct)}) · ${d.window || ""}`, chart: { vals: d.series, col: up ? "#2EE68A" : "#FF4B57" },
    panel: (L, x, y, w) => chips(L, [{ l: "قبل 15 دقيقة", v: fmt(d.prev), c: C.mute }, { l: "الحين", v: fmt(d.now), c: "gold" }, { l: "التغير", v: usd(d.delta), c: up ? C.up : C.down, vs: 66 }], { x, y, w, h: 146 }) }; },
});

export const TEMPLATES = [
  { id: "breaking", ar: "الأخبار العاجلة" }, { id: "trump", ar: "تصريحات ترامب" }, { id: "gold_up", ar: "ارتفاع الذهب" }, { id: "gold_down", ar: "انخفاض الذهب" },
  { id: "fed", ar: "أخبار الفيدرالي والبنوك" }, { id: "economy", ar: "الأخبار الاقتصادية" }, { id: "whales", ar: "تحركات الأموال الكبيرة" }, { id: "analysts_vs", ar: "مواجهة المحللين" },
  { id: "markets_perf", ar: "خريطة أداء الأسواق" }, { id: "challenge", ar: "تحديات المتابعين" }, { id: "daily_wrap", ar: "حصيلة اليوم" }, { id: "week_ahead", ar: "توقعات الأسبوع" },
  { id: "now", ar: "ماذا يحدث الآن؟", p3: 1 }, { id: "why_up", ar: "لماذا ارتفع الذهب؟", p3: 1 }, { id: "why_down", ar: "لماذا هبط الذهب؟", p3: 1 }, { id: "trump_said", ar: "ماذا قال ترامب؟", p3: 1 },
  { id: "gold_today", ar: "ماذا ينتظر الذهب اليوم؟", p3: 1 }, { id: "pre_event", ar: "قبل الخبر الاقتصادي بـ30 دقيقة", p3: 1 }, { id: "reaction", ar: "رد فعل الأسواق بعد الخبر", p3: 1 }, { id: "world_map", ar: "خريطة الأسواق العالمية", p3: 1 },
  { id: "week_top", ar: "أقوى أحداث الأسبوع", p3: 1 }, { id: "fact_check", ar: "حقيقة أم شائعة؟", p3: 1 }, { id: "vs_actual", ar: "مقارنة التوقعات بالنتائج الفعلية", p3: 1 }, { id: "gold_15m", ar: "الذهب خلال آخر 15 دقيقة", p3: 1 },
];

/**
 * يبني الصورة. opts.bg = {href (data URI), credit}. d.time = الوقت بتوقيت بغداد، d.kicker يغيّر نص التصنيف.
 * المقاسات: square 1080×1080 · portrait 1080×1350 · story 1080×1920.
 */
export function renderSVG(id, d, size = "square", { measure, channel = "t.me/vexoranews123", bg = null, note } = {}) {
  const [w, h] = SIZES[size]; const L = makeLayout(measure); const spec = T[id]; if (!spec) throw new Error("قالب غير معروف: " + id);
  const c = spec(d), [catLabel, catFill, catTxt, tintCol] = CAT[id];
  const tall = h > 1100, story = h > 1500, pad = 60;
  let tint = tintCol; if (["whales", "challenge", "markets_perf"].includes(id)) tint = null;
  if (["gold_15m", "why_up", "why_down", "reaction"].includes(id) && d.delta != null) tint = d.delta >= 0 ? "#1FBF6A" : "#E0303B";
  let pFill = catFill, pTxt = catTxt;
  if (id === "breaking" && d.level && d.level !== "critical") { tint = null; pFill = "gold"; pTxt = "#111"; }
  if (["gold_15m", "reaction"].includes(id) && d.delta != null) { pFill = d.delta >= 0 ? C.green : C.red; pTxt = "#fff"; }   // خبر مهم مو عاجل: تصنيف ذهبي بدون إضاءة حمراء
  // ---- الخلفية ----
  const photoH = story ? 1360 : h;
  let s = `<rect width="${w}" height="${h}" fill="${C.bg}"/>`;
  if (bg?.href) s += `<image href="${bg.href}" x="0" y="0" width="${w}" height="${photoH}" preserveAspectRatio="xMidYMid slice"/>`;
  else s += `<rect width="${w}" height="${photoH}" fill="#0C0B0A"/><rect width="${w}" height="${photoH}" fill="url(#grid)"/>`;
  s += `<rect width="${w}" height="${photoH}" fill="url(#vign)"/>`;
  if (tint) s += `<rect width="${w}" height="${photoH}" fill="url(#tint)"/>`;
  if (c.chart) s += glowChart(c.chart.vals, { x: -10, y: h * (story ? .16 : .17), w: w + 20, h: h * (story ? .3 : .3), col: c.chart.col });
  s += `<rect width="${w}" height="${Math.round(h * .26)}" fill="url(#shadeTop)"/>`;
  // ---- الحاشية السفلية ----
  const lineY = h - 112, footY = h - 52;
  // ---- المحتوى من الأسفل للأعلى ----
  const maxTextW = w - pad * 2 - 34, headSize = Math.round((story ? 82 : tall ? 76 : 70) * (c.headScale || 1)), subSize = story ? 40 : 36;
  let bottom = lineY - (bg?.credit ? 92 : 60);
  let panelSvg = "";
  if (c.panel) { const probe = c.panel(L, pad, 0, w - pad * 2, tall); if (probe) { const ph = probe.h; const py = bottom - ph; panelSvg = c.panel(L, pad, py, w - pad * 2, tall).svg; bottom = py - (story ? 46 : 34); } }
  const sub = c.sub ? L.lines(c.sub, { size: subSize, weight: 800, maxW: maxTextW, maxLines: 2 }) : null;
  const subH = sub ? sub.lines.length * subSize * 1.35 : 0;
  const hl = L.lines(c.head, { size: headSize, weight: 900, maxW: maxTextW, maxLines: c.headMax || 3 });
  const headH = hl.lines.length * headSize * 1.22;
  const headTop = bottom - subH - (sub ? 14 : 0) - headH;
  // تدرج أسود يبدأ فوق العنوان بمسافة
  const gTop = Math.max(story ? 700 : h * .3, headTop - (story ? 380 : 300));
  s += `<rect y="${gTop}" width="${w}" height="${h - gTop}" fill="url(#shadeBot)"/>`;
  if (story) s += `<rect y="${photoH}" width="${w}" height="${h - photoH}" fill="${C.bg}"/>`;
  // العنوان + الخط الذهبي العمودي
  const xr = w - pad - 30;
  s += `<rect x="${w - pad - 9}" y="${headTop + headSize * .12}" width="9" height="${headH - headSize * .32}" rx="4.5" fill="url(#goldV)"/>`;
  s += `<g filter="url(#ts)">` + L.para(c.head, { x: xr, y: headTop + headSize * .92, maxW: maxTextW, size: headSize, weight: 900, fill: C.txt, lh: 1.22, maxLines: c.headMax || 3 }).svg + `</g>`;
  if (sub) s += `<g filter="url(#ts)">` + L.para(c.sub, { x: xr, y: headTop + headH + 14 + subSize * .95, maxW: maxTextW, size: subSize, weight: 800, fill: C.gold, lh: 1.35, maxLines: 2 }).svg + `</g>`;
  s += panelSvg;
  // ---- الترويسة: الشعار يمين، التصنيف يسار ----
  const lr = 44, lcx = w - pad - lr, lcy = pad + lr + 4;
  s += radarLogo(lcx, lcy, lr);
  s += `<g filter="url(#ts)">` + L.para("رادار السوق", { x: lcx - lr - 18, y: lcy + 18, maxW: 400, size: 50, weight: 900, fill: C.txt }).svg + `</g>`;
  const label = d.kicker || catLabel, lw = L.W(label, 36, 900) + 64, ph = 74;
  const pillFill = pFill === "gold" ? "url(#gold)" : pFill;
  s += `<rect x="${pad}" y="${lcy - ph / 2}" width="${lw}" height="${ph}" rx="16" fill="${pillFill}" filter="url(#ts)"/>`;
  s += L.para(label, { x: pad + lw / 2, y: lcy + 13, maxW: lw, size: 36, weight: 900, fill: pTxt, align: "center" }).svg;
  // ---- الحاشية ----
  if (bg?.credit) s += `<text x="${w - pad}" y="${lineY - 14}" font-family="Cairo" font-weight="400" font-size="16" fill="#FFFFFF" fill-opacity=".5" text-anchor="end">${esc(bg.credit)}</text>`;
  const srcNote = note ?? d.source; if (srcNote) s += L.para(srcNote, { x: w - pad, y: lineY - (bg?.credit ? 44 : 20), maxW: w - pad * 2, size: 24, weight: 700, fill: C.mute, maxLines: 1 }).svg;
  s += `<rect x="${pad}" y="${lineY}" width="${w - pad * 2}" height="2.4" fill="url(#goldLine)"/>`;
  s += plane(pad, footY - 34, 44, C.gold) + `<text x="${pad + 60}" y="${footY}" font-family="Cairo" font-weight="700" font-size="38" fill="${C.goldHi}">${esc(channel)}</text>`;
  if (d.time) s += L.para(d.time, { x: w - pad, y: footY - 2, maxW: w / 2 - 20, size: 30, weight: 800, fill: C.txt, maxLines: 1 }).svg;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${defs(w, h, tint)}${s}</svg>`;
}
