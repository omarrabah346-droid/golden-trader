/* VEXORA مونتاج الفيديو — محرر يعمل بالكامل داخل متصفح الشريك (بدون خادم وبدون تكلفة).
   الرندر: Canvas 2D + WebAudio + MediaRecorder. لا يرفع أي ملف إلى أي مكان؛ الملفات تبقى على جهاز المستخدم.
   لا ينشر شيئاً: ينتج ملف فيديو يُحمَّل على الجهاز فقط. */
(function () {
  "use strict";
  var FF = "'IBM Plex Sans Arabic','Noto Sans Arabic',Tajawal,Cairo,Tahoma,sans-serif";
  var FORMATS = { "9:16": [1080, 1920], "16:9": [1920, 1080], "1:1": [1080, 1080] };
  var QUAL = { "720": 720, "1080": 1080 };
  var TYPES = [["text", "نص حركي"], ["image", "صورة"], ["clip", "مقطع فيديو"], ["logo", "شعار"], ["cards", "بطاقات"], ["event", "بطولة / جائزة مستهدفة"], ["cta", "دعوة للإجراء"]];
  var BGS = [["aurora", "شفق"], ["bokeh", "بوكيه"], ["grid", "شبكة"], ["rays", "أشعة"], ["plain", "سادة"]];
  var TRANS = [["fade", "تلاشي"], ["zoom", "تقريب"], ["whip", "سحب"], ["rise", "صعود"], ["dip", "عبر الأسود"]];
  var TR = .45, MAXFILE = 80e6;
  // عبارات ممنوعة (وعود أرباح / ضمانات) — تمنع التصدير حتى تُعدَّل
  var RISK = /(ضمان\s*(?:ال)?(?:ربح|أرباح|ارباح)|أرباح\s*مضمونة|ارباح\s*مضمونة|ربح\s*مضمون|اربح\s*(?:\d|ملايين|بسرعة|يومياً|يوميا)|مليونير|بدون\s*خسارة|دون\s*مخاطر|بلا\s*مخاطر|100\s*%|guarantee|risk[- ]?free|get rich|double your)/i;
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function btn(t, fn, c) { var b = el("button", c || "btn", t); b.type = "button"; b.onclick = fn; return b; }
  function inp(type, v) { var i = el("input", "f"); i.type = type || "text"; if (v != null) i.value = v; return i; }
  function sel(o, v) { var s = el("select", "f"); o.forEach(function (x) { s.add(new Option(x[1], x[0])); }); if (v != null) s.value = v; return s; }
  function row(l, i) { var x = el("label", "", l); x.appendChild(i); return x; }
  function note(host, t) { var p = el("p", "label", t); p.setAttribute("role", "status"); host.appendChild(p); return p; }
  function rng(seed) { var s = seed >>> 0 || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return (s % 100000) / 100000; }; }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function ease(x) { x = clamp(x, 0, 1); return 1 - Math.pow(1 - x, 3); }
  function back(x) { x = clamp(x, 0, 1); var c = 1.70158; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); }
  function isAr(s) { return /[؀-ۿ]/.test(s || ""); }
  function hexA(h, a) { var m = /^#?([0-9a-f]{6})$/i.exec(h || ""); if (!m) return "rgba(212,175,55," + a + ")"; var n = parseInt(m[1], 16); return "rgba(" + (n >> 16) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")"; }

  /* ───────── نموذج المشروع ───────── */
  function mkScene(type, o) { return Object.assign({ id: "s" + Math.random().toString(36).slice(2, 7), type: type, dur: 3, text: "", sub: "", caption: "", bg: "aurora", seed: Math.floor(Math.random() * 90) + 1, trans: "zoom", items: "", vol: 1, trim: 0, amount: "", label: "الجائزة المستهدفة", badge: "تبدأ قريباً", url: "", media: null }, o || {}); }
  var TEMPLATES = {
    ad15: ["إعلان سريع 15 ثانية", function () { return [mkScene("text", { dur: 3, text: "ابدأ رحلتك في التداول", sub: "بخطوات واضحة", caption: "تعلّم مع فيكسورا" }), mkScene("cards", { dur: 5, text: "كل ما تحتاجه", items: "دورات تعليمية\nأدوات مجانية\nمجتمع متداولين", bg: "grid", trans: "whip" }), mkScene("logo", { dur: 3, text: "VEXORA", sub: "فيكسورا", bg: "bokeh" }), mkScene("cta", { dur: 4, text: "ابدأ الآن", url: "albashafx.com", bg: "rays", trans: "rise" })]; }],
    academy30: ["أكاديمية 30 ثانية", function () { return [mkScene("text", { dur: 4, text: "تعلّم التداول", sub: "من الصفر وبخطوات منظمة" }), mkScene("logo", { dur: 4, text: "VEXORA", sub: "أكاديمية التداول", bg: "bokeh", trans: "fade" }), mkScene("cards", { dur: 7, text: "ماذا ستجد؟", items: "دورات عربية\nأدوات حساب مجانية\nمقالات تعليمية\nمجتمع داعم", bg: "grid", trans: "whip" }), mkScene("text", { dur: 5, text: "إدارة المخاطر أولاً", sub: "التداول ينطوي على مخاطر", bg: "rays", trans: "zoom" }), mkScene("cta", { dur: 5, text: "ابدأ الآن", url: "albashafx.com", bg: "aurora", trans: "rise" })]; }],
    arena15: ["بطولة 15 ثانية", function () { return [mkScene("text", { dur: 3, text: "بطولة التداول", bg: "grid" }), mkScene("event", { dur: 7, text: "VEXORA ARENA", sub: "بطولة المتداولين", amount: "5000", bg: "bokeh", trans: "zoom" }), mkScene("cta", { dur: 5, text: "تبدأ قريباً", url: "albashafx.com", bg: "rays", trans: "rise" })]; }]
  };
  function total(sc) { return sc.reduce(function (a, s) { return a + s.dur; }, 0); }
  function locate(sc, t) { var a = 0; for (var i = 0; i < sc.length; i++) { if (t < a + sc[i].dur || i === sc.length - 1) return { i: i, t: t - a, start: a }; a += sc[i].dur; } return { i: 0, t: 0, start: 0 }; }

  /* ───────── الرسم ───────── */
  function drawBG(g, W, H, s, t, P) {
    var c1 = P.c1, c2 = P.c2; g.fillStyle = c2; g.fillRect(0, 0, W, H);
    var R = rng(s.seed), k, x, y, r;
    if (s.media && s.bg === "image" && s.media.kind === "image") return;
    if (s.bg === "aurora") { for (k = 0; k < 4; k++) { x = (R() + Math.sin(t * .35 + k * 1.7) * .12) * W; y = (R() * .8 + .1 + Math.cos(t * .3 + k) * .08) * H; r = (.45 + R() * .35) * Math.max(W, H) * .6; var gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, hexA(c1, .32 - k * .04)); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, W, H); } }
    else if (s.bg === "bokeh") { for (k = 0; k < 26; k++) { x = R() * W; y = ((R() + t * (.02 + R() * .03)) % 1) * H; r = (.012 + R() * .04) * Math.min(W, H) * 1.6; var gg = g.createRadialGradient(x, y, 0, x, y, r); gg.addColorStop(0, hexA(c1, .28)); gg.addColorStop(.7, hexA(c1, .1)); gg.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gg; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }
    else if (s.bg === "grid") { g.strokeStyle = hexA(c1, .22); g.lineWidth = Math.max(1, W / 700); var hz = H * .42, off = (t * .35) % 1; for (k = -14; k <= 14; k++) { g.beginPath(); g.moveTo(W / 2 + k * W * .03, hz); g.lineTo(W / 2 + k * W * .22, H); g.stroke(); } for (k = 0; k < 14; k++) { var p = Math.pow((k + off) / 14, 2.2); y = hz + (H - hz) * p; g.globalAlpha = .25 + p * .75; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } g.globalAlpha = 1; var gh = g.createLinearGradient(0, hz - H * .2, 0, hz + H * .1); gh.addColorStop(0, "rgba(0,0,0,0)"); gh.addColorStop(.6, hexA(c1, .18)); gh.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gh; g.fillRect(0, hz - H * .2, W, H * .3); }
    else if (s.bg === "rays") { g.save(); g.translate(W / 2, H * .38); g.rotate(t * .06); for (k = 0; k < 14; k++) { g.rotate(Math.PI * 2 / 14); var rg = g.createLinearGradient(0, 0, 0, -Math.max(W, H)); rg.addColorStop(0, hexA(c1, .26)); rg.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = rg; g.beginPath(); g.moveTo(0, 0); g.lineTo(-W * .05, -Math.max(W, H)); g.lineTo(W * .05, -Math.max(W, H)); g.closePath(); g.fill(); } g.restore(); }
  }
  function cover(g, im, W, H, z, px, py) { var iw = im.videoWidth || im.width, ih = im.videoHeight || im.height; if (!iw || !ih) return; var sc = Math.max(W / iw, H / ih) * z, w = iw * sc, h = ih * sc; g.drawImage(im, (W - w) / 2 + px, (H - h) / 2 + py, w, h); }
  function wrapW(g, words, maxW) { var lines = [], cur = []; words.forEach(function (w) { var t = cur.concat([w]).join(" "); if (g.measureText(t).width > maxW && cur.length) { lines.push(cur); cur = [w]; } else cur.push(w); }); if (cur.length) lines.push(cur); return lines; }
  /* نص حركي كلمة بكلمة؛ يعيد الارتفاع المستهلك */
  function kin(g, text, cx, y, maxW, size, color, t, W, o) {
    o = o || {}; if (!text) return 0; var ar = isAr(text), words = text.split(/\s+/).filter(Boolean);
    g.font = "800 " + size + "px " + FF; g.textBaseline = "middle"; g.direction = ar ? "rtl" : "ltr";
    var lines = wrapW(g, words, maxW), lh = size * 1.32, idx = 0, step = o.step || .16, d0 = o.delay || 0, sp = g.measureText(" ").width;
    lines.forEach(function (ln, li) {
      var ws = ln.map(function (w) { return g.measureText(w).width; }), tot = ws.reduce(function (a, b) { return a + b; }, 0) + sp * (ln.length - 1), x = ar ? cx + tot / 2 : cx - tot / 2;
      ln.forEach(function (w, wi) {
        var p = ease((t - d0 - idx * step) / .5), a = clamp(p, 0, 1); idx++; if (a <= 0) { x += ar ? -(ws[wi] + sp) : ws[wi] + sp; return; }
        g.save(); g.globalAlpha = (o.alpha == null ? 1 : o.alpha) * a; var yy = y + li * lh + (1 - p) * size * .5; g.textAlign = ar ? "right" : "left";
        if (o.glow) { g.shadowColor = hexA(o.glow, .55); g.shadowBlur = size * .35; }
        g.fillStyle = color; g.fillText(w, x, yy); g.restore(); x += ar ? -(ws[wi] + sp) : ws[wi] + sp;
      });
    });
    return lines.length * lh;
  }
  function pill(g, x, y, w, h, fill, stroke) { var r = h / 2; g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = Math.max(2, h * .035); g.stroke(); } }
  function fmtAmt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }

  function drawScene(g, W, H, s, t, P) {
    var U = Math.min(W, H) / 1080, cx = W / 2, z = 1 + .035 * (t / Math.max(s.dur, 1));
    g.save(); g.translate(cx, H / 2); g.scale(z, z); g.translate(-cx, -H / 2);
    drawBG(g, W, H, s, t, P);
    if (s.type === "image" && s.media && s.media.kind === "image") { cover(g, s.media.el, W, H, 1.08 + .06 * (t / s.dur), -W * .02 * (t / s.dur), 0); g.fillStyle = "rgba(0,0,0,.45)"; g.fillRect(0, 0, W, H); }
    if (s.type === "clip" && s.media && s.media.kind === "video") { cover(g, s.media.el, W, H, 1, 0, 0); g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(0, 0, W, H); }
    var big = (H > W ? 128 : 112) * U, mid = 56 * U;
    if (s.type === "text" || s.type === "image" || s.type === "clip") {
      var yy = s.type === "text" ? H * .43 : H * .62, h = kin(g, s.text, cx, yy, W * .84, big * (s.type === "text" ? 1 : .8), "#f5f5f5", t, W, { glow: P.c1 });
      if (s.sub) { var a = ease((t - .8) / .6); g.save(); g.globalAlpha = a; g.fillStyle = P.c1; g.font = "600 " + mid + "px " + FF; g.textAlign = "center"; g.direction = isAr(s.sub) ? "rtl" : "ltr"; g.fillText(s.sub, cx, yy + h + 30 * U + (1 - a) * 30); g.restore(); }
      if (s.type === "text" && s.text) { var lw = ease((t - .5) / .7) * W * .22; g.fillStyle = P.c1; g.fillRect(cx - lw / 2, yy - big * .95, lw, 5 * U); }
    } else if (s.type === "logo") {
      var p = back(t / .8), r = Math.min(W, H) * .17 * p;
      if (P.logo) { var gl = g.createRadialGradient(cx, H * .4, 0, cx, H * .4, r * 2.2); gl.addColorStop(0, hexA(P.c1, .35 * clamp(p, 0, 1))); gl.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gl; g.fillRect(0, 0, W, H); var lw2 = P.logo.width, lh2 = P.logo.height, sc = r * 2 / Math.max(lw2, lh2); g.save(); g.globalAlpha = clamp(p, 0, 1); g.drawImage(P.logo, cx - lw2 * sc / 2, H * .4 - lh2 * sc / 2, lw2 * sc, lh2 * sc); g.restore(); }
      var h2 = kin(g, s.text, cx, H * (P.logo ? .6 : .45), W * .8, 100 * U, P.c1, t, W, { delay: .5, step: .08 });
      if (s.sub) { g.save(); g.globalAlpha = ease((t - 1.1) / .6); g.fillStyle = "#f5f5f5"; g.font = "600 " + 52 * U + "px " + FF; g.textAlign = "center"; g.direction = isAr(s.sub) ? "rtl" : "ltr"; g.fillText(s.sub, cx, H * (P.logo ? .6 : .45) + h2 + 26 * U); g.restore(); }
    } else if (s.type === "cards") {
      kin(g, s.text, cx, H * .22, W * .84, 100 * U, "#f5f5f5", t, W, { glow: P.c1 });
      var items = (s.items || "").split("\n").map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 5), ch = 150 * U, gap = 28 * U, y0 = H * .34;
      items.forEach(function (it, i) { var p = ease((t - .5 - i * .35) / .5); if (p <= 0) return; var w = W * .78, x = cx - w / 2 + (1 - p) * W * .2 * (i % 2 ? 1 : -1), y = y0 + i * (ch + gap); g.save(); g.globalAlpha = p; pill(g, x, y, w, ch, "rgba(255,255,255,.06)", hexA(P.c1, .55)); g.fillStyle = P.c1; g.beginPath(); g.arc(isAr(it) ? x + w - ch / 2 : x + ch / 2, y + ch / 2, ch * .14, 0, 7); g.fill(); g.fillStyle = "#f5f5f5"; g.font = "700 " + 54 * U + "px " + FF; g.textBaseline = "middle"; g.direction = isAr(it) ? "rtl" : "ltr"; g.textAlign = isAr(it) ? "right" : "left"; g.fillText(it, isAr(it) ? x + w - ch * .8 : x + ch * .8, y + ch / 2); g.restore(); });
    } else if (s.type === "event") {
      kin(g, s.text, cx, H * .24, W * .86, 112 * U, P.c1, t, W, { glow: P.c1, step: .1 });
      if (s.sub) { g.save(); g.globalAlpha = ease((t - .6) / .6); g.fillStyle = "#f5f5f5"; g.font = "600 " + 58 * U + "px " + FF; g.textAlign = "center"; g.direction = "rtl"; g.fillText(s.sub, cx, H * .24 + 120 * U); g.restore(); }
      var amt = parseFloat(String(s.amount).replace(/[^\d.]/g, "")) || 0, ap = ease((t - 1) / .6);
      if (amt) { g.save(); g.globalAlpha = clamp(ap * 3, 0, 1); g.shadowColor = hexA(P.c1, .6); g.shadowBlur = 40 * U; g.fillStyle = P.c1; g.font = "900 " + 200 * U + "px " + FF; g.textAlign = "center"; g.direction = "ltr"; g.fillText("$" + fmtAmt(amt), cx, H * .5); /* المبلغ ثابت: تلاشي فقط بلا عدّاد */ g.restore(); }
      var lp = ease((t - 1.8) / .5); g.save(); g.globalAlpha = lp; g.textAlign = "center"; g.direction = "rtl"; g.font = "700 " + 54 * U + "px " + FF; var lw3 = g.measureText("الجائزة المستهدفة").width + 90 * U; pill(g, cx - lw3 / 2, H * .5 + 130 * U, lw3, 96 * U, "rgba(212,175,55,.08)", hexA(P.c1, .8)); g.fillStyle = "#f5f5f5"; g.textBaseline = "middle"; g.fillText("الجائزة المستهدفة", cx, H * .5 + 178 * U); g.restore();   // العبارة ثابتة بقرار المالك
      if (s.badge) { var bp = ease((t - 2.4) / .5); g.save(); g.globalAlpha = bp; g.font = "700 " + 58 * U + "px " + FF; g.textAlign = "center"; g.direction = "rtl"; var bw = g.measureText(s.badge).width + 120 * U; pill(g, cx - bw / 2, H * .66, bw, 110 * U, "#b3262e", null); g.fillStyle = "#fff"; g.textBaseline = "middle"; g.fillText(s.badge, cx, H * .66 + 57 * U); g.restore(); }
    } else if (s.type === "cta") {
      var hh = kin(g, s.text, cx, H * .38, W * .84, 120 * U, P.c1, t, W, { glow: P.c1 });
      if (P.logo) { var ls = 110 * U / Math.max(P.logo.width, P.logo.height); g.save(); g.globalAlpha = ease(t / .6); g.drawImage(P.logo, cx - P.logo.width * ls / 2, H * .2 - P.logo.height * ls / 2, P.logo.width * ls, P.logo.height * ls); g.restore(); }
      if (s.url) { var up = back((t - .7) / .6); g.save(); g.globalAlpha = clamp(up, 0, 1); g.font = "700 " + 62 * U + "px " + FF; g.textAlign = "center"; g.direction = "ltr"; var uw = g.measureText(s.url).width + 120 * U, ph = 124 * U, pulse = 1 + Math.sin(t * 4) * .015; g.translate(cx, H * .38 + hh + 60 * U); g.scale(pulse * (.8 + .2 * clamp(up, 0, 1)), pulse * (.8 + .2 * clamp(up, 0, 1))); pill(g, -uw / 2, 0, uw, ph, "rgba(212,175,55,.1)", P.c1); g.fillStyle = "#f5f5f5"; g.textBaseline = "middle"; g.fillText(s.url, 0, ph / 2); g.restore(); }
      if (s.sub) { g.save(); g.globalAlpha = ease((t - 1.2) / .6); g.fillStyle = "#cfc9b5"; g.font = "500 " + 44 * U + "px " + FF; g.textAlign = "center"; g.direction = isAr(s.sub) ? "rtl" : "ltr"; g.fillText(s.sub, cx, H * .38 + hh + 240 * U); g.restore(); }
    }
    g.restore();
  }
  function drawFrame(g, W, H, proj, t, P) {
    var sc = proj.scenes; if (!sc.length) { g.fillStyle = P.c2; g.fillRect(0, 0, W, H); return; }
    var L = locate(sc, t), s = sc[L.i], U = Math.min(W, H) / 1080;
    g.save(); g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
    if (L.i > 0 && L.t < TR) {
      var p = ease(L.t / TR), prev = sc[L.i - 1], tr = s.trans || "fade";
      g.save(); // السابق
      if (tr === "zoom") { g.translate(W / 2, H / 2); g.scale(1 + p * .25, 1 + p * .25); g.translate(-W / 2, -H / 2); g.globalAlpha = 1 - p; }
      else if (tr === "whip") { g.translate(-p * W, 0); }
      else if (tr === "rise") { g.translate(0, -p * H * .25); g.globalAlpha = 1 - p; }
      else if (tr === "dip") { g.globalAlpha = clamp(1 - p * 2, 0, 1); }
      else g.globalAlpha = 1 - p;
      drawScene(g, W, H, prev, prev.dur + L.t, P); g.restore();
      g.save();
      if (tr === "zoom") { g.translate(W / 2, H / 2); g.scale(.85 + p * .15, .85 + p * .15); g.translate(-W / 2, -H / 2); g.globalAlpha = p; }
      else if (tr === "whip") { g.translate((1 - p) * W, 0); }
      else if (tr === "rise") { g.translate(0, (1 - p) * H * .3); g.globalAlpha = p; }
      else if (tr === "dip") { g.globalAlpha = clamp(p * 2 - 1, 0, 1); }
      else g.globalAlpha = p;
      drawScene(g, W, H, s, L.t, P); g.restore();
      if (tr === "whip") { g.fillStyle = hexA(P.c1, .25 * (1 - Math.abs(p - .5) * 2)); g.fillRect(0, 0, W, H); }
    } else drawScene(g, W, H, s, L.t, P);
    var vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.max(W, H) * .75); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.55)"); g.fillStyle = vg; g.fillRect(0, 0, W, H);
    if (s.caption && proj.captions) { g.save(); g.globalAlpha = ease(L.t / .3) * clamp((s.dur - L.t) / .25, 0, 1); g.font = "600 " + 46 * U + "px " + FF; g.textAlign = "center"; g.direction = isAr(s.caption) ? "rtl" : "ltr"; g.textBaseline = "middle"; var cw = g.measureText(s.caption).width + 70 * U, cy = H - (H > W ? H * .09 : H * .1); pill(g, W / 2 - cw / 2, cy - 44 * U, cw, 88 * U, "rgba(0,0,0,.6)", null); g.fillStyle = "#f5f5f5"; g.fillText(s.caption, W / 2, cy); g.restore(); }
    if (proj.disclaimer) { g.save(); g.fillStyle = "rgba(245,245,245,.55)"; g.font = "500 " + 26 * U + "px " + FF; g.textAlign = "center"; g.direction = "rtl"; g.textBaseline = "middle"; g.fillText("التداول ينطوي على مخاطر. المحتوى تعليمي وليس نصيحة استثمارية.", W / 2, H - 28 * U); g.restore(); }
    if (proj.watermark && P.logo) { var ws = 70 * U / Math.max(P.logo.width, P.logo.height); g.save(); g.globalAlpha = .75; g.drawImage(P.logo, W - 40 * U - P.logo.width * ws, 40 * U, P.logo.width * ws, P.logo.height * ws); g.restore(); }
    g.restore();
  }

  /* ───────── الصوت ───────── */
  function noiseBuf(ac, sec) { var b = ac.createBuffer(1, Math.floor(ac.sampleRate * sec), ac.sampleRate), d = b.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
  function scheduleAudio(ac, dest, proj, B, from) {
    var now = ac.currentTime + .08, dur = total(proj.scenes), stops = [];
    function at(t) { return now + (t - from); }
    var master = ac.createGain(); master.gain.value = 1; master.connect(dest); var voice = B.voice;
    if (voice) { var vs = ac.createBufferSource(); vs.buffer = voice; var vg = ac.createGain(); vg.gain.value = proj.voiceVol; vs.connect(vg).connect(master); var off = Math.max(0, from - proj.voiceAt), when = at(Math.max(from, proj.voiceAt)); if (off < voice.duration) { vs.start(when, off); stops.push(vs); } }
    var accT = 0; proj.scenes.forEach(function (s) { if (s.type === "clip" && s.media && s.media.audio && s.vol > 0 && accT + s.dur > from) { var cs = ac.createBufferSource(); cs.buffer = s.media.audio; var cg = ac.createGain(), a0 = at(Math.max(from, accT)), a1 = at(accT + s.dur + (s === proj.scenes[proj.scenes.length - 1] ? 0 : TR)); cg.gain.setValueAtTime(s.vol, Math.max(a0, now)); cg.gain.setValueAtTime(s.vol, Math.max(a0, a1 - .2)); cg.gain.linearRampToValueAtTime(0, Math.max(a1, a0 + .01)); cs.connect(cg).connect(master); var o0 = (s.trim || 0) + Math.max(0, from - accT); if (o0 < s.media.audio.duration) { cs.start(Math.max(a0, now), o0); cs.stop(Math.max(a1, a0 + .02)); stops.push(cs); } } accT += s.dur; });
    var hasClipAudio = proj.scenes.some(function (s) { return s.type === "clip" && s.media && s.media.audio && s.vol > 0; });
    var mv = proj.musicVol * (voice ? .55 : 1) * (hasClipAudio ? .6 : 1);
    if (proj.music === "upload" && B.music) { var ms = ac.createBufferSource(); ms.buffer = B.music; ms.loop = true; var mg = ac.createGain(); mg.gain.setValueAtTime(0, now); mg.gain.linearRampToValueAtTime(mv, now + .8); mg.gain.setValueAtTime(mv, at(Math.max(from, dur - 1.5))); mg.gain.linearRampToValueAtTime(0, at(dur)); ms.connect(mg).connect(master); ms.start(now, from % B.music.duration); stops.push(ms); }
    else if (proj.music === "gen") {
      var bpm = 100, beat = 60 / bpm, ch = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], fr = function (m) { return 440 * Math.pow(2, (m - 69) / 12); };
      for (var bar = 0; bar * beat * 4 < dur; bar++) {
        var t0 = bar * beat * 4, ts = Math.max(t0, from); if (t0 + beat * 4 < from) continue;
        ch[bar % 4].forEach(function (m) { [-4, 4].forEach(function (dt) { var o = ac.createOscillator(); o.type = "sawtooth"; o.frequency.value = fr(m); o.detune.value = dt; var lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 900; var gn = ac.createGain(), a = at(t0), e = at(t0 + beat * 4); gn.gain.setValueAtTime(0, Math.max(a, now)); gn.gain.linearRampToValueAtTime(mv * .07, Math.max(a, now) + .4); gn.gain.linearRampToValueAtTime(0, e); o.connect(lp).connect(gn).connect(master); o.start(Math.max(a, now)); o.stop(e + .1); stops.push(o); }); });
        for (var k = 0; k < 4; k++) { var kt = t0 + k * beat; if (kt < from || kt > dur - .5) continue; var ko = ac.createOscillator(), kg = ac.createGain(); ko.frequency.setValueAtTime(120, at(kt)); ko.frequency.exponentialRampToValueAtTime(42, at(kt) + .12); kg.gain.setValueAtTime(mv * .5, at(kt)); kg.gain.exponentialRampToValueAtTime(.001, at(kt) + .18); ko.connect(kg).connect(master); ko.start(at(kt)); ko.stop(at(kt) + .2); stops.push(ko); }
      }
      var fade = ac.createGain(); fade.gain.value = 1; // إنهاء ناعم
      master.gain.setValueAtTime(1, at(Math.max(from, dur - 1.2))); master.gain.linearRampToValueAtTime(0, at(dur));
    }
    if (proj.sfx) { var acc = 0; proj.scenes.forEach(function (s, i) { if (i > 0 && acc >= from - .3) { var ns = ac.createBufferSource(); ns.buffer = B.noise || (B.noise = noiseBuf(ac, 1)); var bp = ac.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 1.2; var ts = Math.max(at(acc), now); bp.frequency.setValueAtTime(300, ts); bp.frequency.exponentialRampToValueAtTime(5000, ts + .4); var sg = ac.createGain(); sg.gain.setValueAtTime(0, ts); sg.gain.linearRampToValueAtTime(.22, ts + .18); sg.gain.linearRampToValueAtTime(0, ts + .45); ns.connect(bp).connect(sg).connect(master); ns.start(ts, 0, .5); stops.push(ns); } acc += s.dur; }); }
    return function () { stops.forEach(function (n) { try { n.stop(); } catch (e) { } }); try { master.disconnect(); } catch (e) { } };
  }


  /* ───────── تصدير دقيق (WebCodecs + مولّد WebM مدمج): إطارات كاملة 30fps بلا إسقاط، لا يعتمد على بقاء النافذة ظاهرة ───────── */
  function cat(arr) { var n = 0, i; for (i = 0; i < arr.length; i++) n += arr[i].length; var o = new Uint8Array(n), p = 0; for (i = 0; i < arr.length; i++) { o.set(arr[i], p); p += arr[i].length; } return o; }
  function vsize(n) { var l = 1; while (l < 8 && n >= Math.pow(2, 7 * l) - 1) l++; var o = new Uint8Array(l), v = n; for (var i = l - 1; i >= 0; i--) { o[i] = v % 256; v = Math.floor(v / 256); } o[0] |= 1 << (8 - l); return o; }
  function E(id, data) { var idb = []; for (var h = id; h > 0; h = Math.floor(h / 256)) idb.unshift(h % 256); return cat([new Uint8Array(idb), vsize(data.length), data]); }
  function U(n) { var b = []; do { b.unshift(n % 256); n = Math.floor(n / 256); } while (n > 0); return new Uint8Array(b); }
  function F64(x) { var b = new Uint8Array(8); new DataView(b.buffer).setFloat64(0, x); return b; }
  function F32(x) { var b = new Uint8Array(4); new DataView(b.buffer).setFloat32(0, x); return b; }
  function S(x) { return new TextEncoder().encode(x); }
  function buildWebM(vch, ach, W, H, durMs, opusHead) {
    var hdr = E(0x1A45DFA3, cat([E(0x4286, U(1)), E(0x42F7, U(1)), E(0x42F2, U(4)), E(0x42F3, U(8)), E(0x4282, S("webm")), E(0x4287, U(4)), E(0x4285, U(2))]));
    var info = E(0x1549A966, cat([E(0x2AD7B1, U(1000000)), E(0x4489, F64(durMs)), E(0x4D80, S("VEXORA Editor")), E(0x5741, S("VEXORA Editor"))]));
    var vt = E(0xAE, cat([E(0xD7, U(1)), E(0x73C5, U(1)), E(0x83, U(1)), E(0x86, S("V_VP9")), E(0xE0, cat([E(0xB0, U(W)), E(0xBA, U(H))]))]));
    var tracks = [vt]; if (ach.length) tracks.push(E(0xAE, cat([E(0xD7, U(2)), E(0x73C5, U(2)), E(0x83, U(2)), E(0x86, S("A_OPUS")), E(0x63A2, opusHead), E(0xE1, cat([E(0xB5, F64(48000)), E(0x9F, U(2))]))])));
    var tr = E(0x1654AE6B, cat(tracks));
    var blocks = vch.map(function (c) { return { tr: 1, ms: Math.round(c.ts / 1000), key: c.key, d: c.d }; }).concat(ach.map(function (c) { return { tr: 2, ms: Math.round(c.ts / 1000), key: true, d: c.d }; }));
    blocks.sort(function (a, b) { return a.ms - b.ms || a.tr - b.tr; });
    var clusters = [], cues = [], cur = null, curT = 0, pos = 0, base = info.length + tr.length;
    function flush() { if (!cur) return; var cl = E(0x1F43B675, cat([E(0xE7, U(curT))].concat(cur))); clusters.push(cl); pos += cl.length; cur = null; }
    blocks.forEach(function (b) { if (!cur || (b.tr === 1 && b.key && b.ms - curT > 1500) || b.ms - curT > 30000) { flush(); cur = []; curT = b.ms; if (b.tr === 1 && b.key) cues.push({ t: b.ms, pos: base + pos }); }
      var h = new Uint8Array(4); h[0] = 0x80 | b.tr; new DataView(h.buffer).setInt16(1, b.ms - curT); h[3] = b.key ? 0x80 : 0; cur.push(E(0xA3, cat([h, b.d]))); });
    flush();
    var cuesEl = E(0x1C53BB6B, cat(cues.map(function (c) { return E(0xBB, cat([E(0xB3, U(c.t)), E(0xB7, cat([E(0xF7, U(1)), E(0xF1, U(c.pos))]))])); })));
    return new Blob([hdr, E(0x18538067, cat([info, tr].concat(clusters).concat([cuesEl])))], { type: "video/webm" });
  }

  /* ───────── مولّد MP4 (H.264 + AAC/Opus) ───────── */
  function u32(n) { return new Uint8Array([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]); }
  function u16(n) { return new Uint8Array([(n >> 8) & 255, n & 255]); }
  function u8(n) { return new Uint8Array([n & 255]); }
  function z(n) { return new Uint8Array(n); }
  function bx(type, parts) { var body = cat(parts), h = new Uint8Array(8); new DataView(h.buffer).setUint32(0, body.length + 8); h.set(S(type), 4); return cat([h, body]); }
  function fbx(type, ver, flags, parts) { return bx(type, [u8(ver), new Uint8Array([(flags >> 16) & 255, (flags >> 8) & 255, flags & 255])].concat(parts)); }
  function rle(arr) { var o = [], i; for (i = 0; i < arr.length; i++) { if (o.length && o[o.length - 1][1] === arr[i]) o[o.length - 1][0]++; else o.push([1, arr[i]]); } return o; }
  function buildMP4(vch, ach, W, H, durSec, vDesc, aKind, aDesc) {
    var VT = 90000, AT = 48000, hasA = ach.length > 0 && aDesc;
    var vdts = vch.map(function (c) { return Math.round(c.ts * VT / 1e6); }), vdur = vdts.map(function (t, i) { return i < vdts.length - 1 ? vdts[i + 1] - t : (i ? vdts[i] - vdts[i - 1] : 3000); });
    var adts = ach.map(function (c) { return Math.round(c.ts * AT / 1e6); }), adur = adts.map(function (t, i) { return i < adts.length - 1 ? adts[i + 1] - t : (i ? adts[i] - adts[i - 1] : 1024); });
    var smp = vch.map(function (c, i) { return { tr: 1, ts: c.ts, d: c.d, i: i }; }).concat(hasA ? ach.map(function (c, i) { return { tr: 2, ts: c.ts, d: c.d, i: i }; }) : []);
    smp.sort(function (a, b) { return a.ts - b.ts || a.tr - b.tr; });
    var ftyp = bx("ftyp", [S("isom"), u32(512), S("isom"), S("iso2"), S("avc1"), S("mp41")]);
    function moov(base) {
      var off = base, offs = { 1: [], 2: [] }; smp.forEach(function (x) { offs[x.tr][x.i] = off; off += x.d.length; });
      function stbl(tr, entry, n, durs, sizes, sync) {
        var parts = [fbx("stsd", 0, 0, [u32(1), entry]), fbx("stts", 0, 0, [u32(rle(durs).length)].concat(rle(durs).map(function (r) { return cat([u32(r[0]), u32(r[1])]); }))),
          fbx("stsc", 0, 0, [u32(1), u32(1), u32(1), u32(1)]), fbx("stsz", 0, 0, [u32(0), u32(n)].concat(sizes.map(u32))), fbx("stco", 0, 0, [u32(n)].concat(offs[tr].map(u32)))];
        if (sync) parts.splice(2, 0, fbx("stss", 0, 0, [u32(sync.length)].concat(sync.map(function (i) { return u32(i + 1); }))));
        return bx("stbl", parts);
      }
      var avc1 = bx("avc1", [z(6), u16(1), z(16), u16(W), u16(H), u32(0x480000), u32(0x480000), u32(0), u16(1), z(32), u16(0x18), u16(0xFFFF), bx("avcC", [vDesc])]);
      var vsync = []; vch.forEach(function (c, i) { if (c.key) vsync.push(i); });
      var vdurT = Math.round(durSec * 1000), mdhdV = fbx("mdhd", 0, 0, [u32(0), u32(0), u32(VT), u32(vdts.length ? vdts[vdts.length - 1] + vdur[vdur.length - 1] : 0), u16(0x55C4), u16(0)]);
      var vtrak = bx("trak", [fbx("tkhd", 0, 3, [u32(0), u32(0), u32(1), u32(0), u32(vdurT), z(8), u16(0), u16(0), u16(0), u16(0), u32(0x10000), z(12), u32(0x10000), z(12), u32(0x40000000), u32(W * 65536), u32(H * 65536)]),
        bx("mdia", [mdhdV, fbx("hdlr", 0, 0, [u32(0), S("vide"), z(12), S("VideoHandler"), u8(0)]), bx("minf", [fbx("vmhd", 0, 1, [z(8)]), bx("dinf", [fbx("dref", 0, 0, [u32(1), fbx("url ", 0, 1, [])])]), stbl(1, avc1, vch.length, vdur, vch.map(function (c) { return c.d.length; }), vsync)])])]);
      var traks = [vtrak];
      if (hasA) {
        var ent;
        if (aKind === "aac") { var asc = aDesc, esds = fbx("esds", 0, 0, [u8(3), u8(23 + asc.length), u16(2), u8(0), u8(4), u8(15 + asc.length), u8(0x40), u8(0x15), z(3), u32(0), u32(0), u8(5), u8(asc.length), asc, u8(6), u8(1), u8(2)]);
          ent = bx("mp4a", [z(6), u16(1), z(8), u16(2), u16(16), u16(0), u16(0), u32(AT * 65536), esds]); }
        else { var oh = aDesc, dv = new DataView(oh.buffer, oh.byteOffset), dops = bx("dOps", [u8(0), u8(oh[9]), u16(dv.getUint16(10, true)), u32(dv.getUint32(12, true)), u16(dv.getInt16(16, true)), u8(oh[18])]);
          ent = bx("Opus", [z(6), u16(1), z(8), u16(2), u16(16), u16(0), u16(0), u32(AT * 65536), dops]); }
        var atot = adts[adts.length - 1] + adur[adur.length - 1];
        traks.push(bx("trak", [fbx("tkhd", 0, 3, [u32(0), u32(0), u32(2), u32(0), u32(vdurT), z(8), u16(0), u16(0), u16(0x100), u16(0), u32(0x10000), z(12), u32(0x10000), z(12), u32(0x40000000), u32(0), u32(0)]),
          bx("mdia", [fbx("mdhd", 0, 0, [u32(0), u32(0), u32(AT), u32(atot), u16(0x55C4), u16(0)]), fbx("hdlr", 0, 0, [u32(0), S("soun"), z(12), S("SoundHandler"), u8(0)]), bx("minf", [fbx("smhd", 0, 0, [z(4)]), bx("dinf", [fbx("dref", 0, 0, [u32(1), fbx("url ", 0, 1, [])])]), stbl(2, ent, ach.length, adur, ach.map(function (c) { return c.d.length; }), null)])])]));
      }
      var mvhd = fbx("mvhd", 0, 0, [u32(0), u32(0), u32(1000), u32(vdurT), u32(0x10000), u16(0x100), z(10), u32(0x10000), z(12), u32(0x10000), z(12), u32(0x40000000), z(24), u32(3)]);
      return bx("moov", [mvhd].concat(traks));
    }
    var m0 = moov(0), base = ftyp.length + m0.length + 8, m1 = moov(base), mdatHead = new Uint8Array(8), total = 8; smp.forEach(function (x) { total += x.d.length; }); new DataView(mdatHead.buffer).setUint32(0, total); mdatHead.set(S("mdat"), 4);
    return new Blob([ftyp, m1, mdatHead].concat(smp.map(function (x) { return x.d; })), { type: "video/mp4" });
  }
  function accurateSupported(W, H) { return !!(window.VideoEncoder && window.AudioEncoder && window.VideoFrame && window.AudioData && window.OfflineAudioContext && window.TextEncoder); }
  function encodeAccurate(proj, B, P, W, H, T, bitrate, onProg, isCancelled, fmt) {
    var oc = document.createElement("canvas"); oc.width = W; oc.height = H; var og = oc.getContext("2d"), FPS = 30, N = Math.ceil(T * FPS), vch = [], ach = [], err = null, opusHead = null, vDesc = null, aKind = "opus", aAsc = null, mp4 = fmt === "mp4";
    var venc = new VideoEncoder({ output: function (c, m) { var d = new Uint8Array(c.byteLength); c.copyTo(d); vch.push({ ts: c.timestamp, key: c.type === "key", d: d }); if (!vDesc && m && m.decoderConfig && m.decoderConfig.description) { var ds0 = m.decoderConfig.description; vDesc = new Uint8Array(ds0.buffer ? ds0.buffer.slice(ds0.byteOffset, ds0.byteOffset + ds0.byteLength) : ds0); } }, error: function (e) { err = e; } });
    var aenc = new AudioEncoder({ output: function (c, m) { var d = new Uint8Array(c.byteLength); c.copyTo(d); ach.push({ ts: c.timestamp, d: d }); if (m && m.decoderConfig && m.decoderConfig.description) { var ds = m.decoderConfig.description, copy = new Uint8Array(ds.buffer ? ds.buffer.slice(ds.byteOffset, ds.byteOffset + ds.byteLength) : ds); if (aKind === "aac") { if (!aAsc) aAsc = copy; } else if (!opusHead) opusHead = copy; } }, error: function (e) { err = e; } });
    var codecs = mp4 ? ["avc1.640028", "avc1.4d0028", "avc1.640032", "avc1.4d001f"] : ["vp09.00.40.08", "vp09.00.50.08", "vp09.00.10.08"], cfg;
    function pick(i) { if (i >= codecs.length) return Promise.reject(new Error(mp4 ? "no-h264" : "no-vp9")); var c = { codec: codecs[i], width: W, height: H, bitrate: bitrate, framerate: FPS, latencyMode: mp4 ? "realtime" : "quality" }; if (mp4) c.avc = { format: "avc" }; return VideoEncoder.isConfigSupported(c).then(function (r) { return r.supported ? c : pick(i + 1); }); }
    var rendAudio = proj.scenes.length ? new OfflineAudioContext(2, Math.ceil(48000 * T), 48000) : null;
    return pick(0).then(function (c) { cfg = c; venc.configure(cfg); var aac = { codec: "mp4a.40.2", sampleRate: 48000, numberOfChannels: 2, bitrate: 128000, aac: { format: "aac" } }, op = { codec: "opus", sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 };
      if (!mp4) return AudioEncoder.isConfigSupported(op).then(function (r) { return r.supported ? op : null; });
      return AudioEncoder.isConfigSupported(aac).then(function (r) { if (r.supported) { aKind = "aac"; return aac; } return AudioEncoder.isConfigSupported(op).then(function (r2) { return r2.supported ? op : null; }); });
    }).then(function (acfg) {
      var hasAudio = !!acfg; if (hasAudio) aenc.configure(acfg);
      scheduleAudio(rendAudio, rendAudio.destination, proj, B, 0);
      return rendAudio.startRendering().then(function (buf) { return { buf: buf, hasAudio: hasAudio }; });
    }).then(function (ra) {
      var i = 0;
      function seekAll(t) { var L = locate(proj.scenes, t), ps = []; proj.scenes.forEach(function (x, k) { if (x.type === "clip" && x.media && x.media.kind === "video" && (k === L.i || (k === L.i - 1 && L.t < TR))) { var v = x.media.el, loc = locate(proj.scenes, t), local = (k === L.i ? L.t : x.dur + L.t), want = Math.min((x.trim || 0) + local, Math.max(0, (v.duration || 1) - .05)); if (Math.abs(v.currentTime - want) > .001) ps.push(new Promise(function (res) { var done = false, fin = function () { if (!done) { done = true; v.removeEventListener("seeked", fin); res(); } }; v.addEventListener("seeked", fin); setTimeout(fin, 700); try { v.currentTime = want; } catch (e) { fin(); } })); } }); return Promise.all(ps); }
      function step() {
        if (err) return Promise.reject(err); if (isCancelled()) return Promise.reject(new Error("cancel"));
        var n = 0; function one() {
          if (i >= N) return Promise.resolve(); var t = Math.min(i / FPS, T - .001);
          return seekAll(t).then(function () { drawFrame(og, W, H, proj, t, P); var f = new VideoFrame(oc, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); venc.encode(f, { keyFrame: i % 60 === 0 }); f.close(); i++; n++;
            if (venc.encodeQueueSize > 6 || n >= 8) return new Promise(function (r) { setTimeout(r, 0); }); return one(); });
        }
        return one().then(function () { onProg(Math.min(.9, i / N * .9)); return i < N ? step() : null; });
      }
      return step().then(function () {
        if (ra.hasAudio) { var L = ra.buf.getChannelData(0), Rr = ra.buf.numberOfChannels > 1 ? ra.buf.getChannelData(1) : L, CH = 4800; for (var o = 0; o < L.length; o += CH) { var n2 = Math.min(CH, L.length - o), pl = new Float32Array(n2 * 2); pl.set(L.subarray(o, o + n2), 0); pl.set(Rr.subarray(o, o + n2), n2); aenc.encode(new AudioData({ format: "f32-planar", sampleRate: 48000, numberOfFrames: n2, numberOfChannels: 2, timestamp: Math.round(o / 48000 * 1e6), data: pl })); } }
        return venc.flush().then(function () { return ra.hasAudio ? aenc.flush() : null; });
      }).then(function () {
        if (err) throw err; onProg(.97);
        if (ra.hasAudio && !opusHead) { opusHead = new Uint8Array(19); opusHead.set(S("OpusHead")); opusHead[8] = 1; opusHead[9] = 2; new DataView(opusHead.buffer).setUint16(10, 312, true); new DataView(opusHead.buffer).setUint32(12, 48000, true); }
        var blob; if (mp4) { if (!vDesc) throw new Error("no-avcC"); blob = buildMP4(vch, ra.hasAudio ? ach : [], W, H, T, vDesc, aKind, aKind === "aac" ? aAsc : opusHead); } else blob = buildWebM(vch, ra.hasAudio ? ach : [], W, H, T * 1000, opusHead); try { venc.close(); aenc.close(); } catch (e) { } return { blob: blob, ext: mp4 ? "mp4" : "webm", audio: ra.hasAudio ? (mp4 ? aKind : "opus") : "none" };
      });
    });
  }

  /* ───────── اللوحة ───────── */
  function panel(view, ctx) {
    var root = el("div"); view.replaceChildren(root);
    var acc = ctx && ctx.access; if (!acc || !(acc.owner || acc.partner === true || (acc.scopes || []).indexOf("studio") >= 0)) { root.append(el("p", "label", "ليست لديك صلاحية استوديو الفيديو.")); return root; }
    var hd = el("section", "panel"); hd.append(el("h3", "", "مونتاج الفيديو · داخل متصفحك"));
    hd.append(el("p", "label", "ابنِ فيديو من مشاهد جاهزة (نص، صورة، مقطع، شعار، بطاقات، بطولة، دعوة) مع انتقالات وموسيقى وتعليق صوتي ترفعه أنت، ثم صدّره. كل شيء يتم على جهازك: لا رفع لأي ملف، ولا نشر تلقائي. في وضع «دقيق» (الافتراضي) يمكنك ترك النافذة أثناء التصدير؛ وضع «مباشر» يحتاج إبقاءها ظاهرة."));
    root.append(hd);
    var proj = { fmt: "9:16", scenes: TEMPLATES.ad15[1](), c1: "#D4AF37", c2: "#08090D", music: "gen", musicVol: .6, voiceVol: 1, voiceAt: .3, sfx: true, captions: true, disclaimer: true, watermark: false }, B = { voice: null, music: null, noise: null }, P = { c1: proj.c1, c2: proj.c2, logo: null };
    var sc0 = el("section", "panel"); root.append(sc0);
    var tpl = sel(Object.keys(TEMPLATES).map(function (k) { return [k, TEMPLATES[k][0]]; }), "ad15"), fmt = sel(Object.keys(FORMATS).map(function (k) { return [k, k]; }), "9:16"), qual = sel([["720", "720p (أسرع)"], ["1080", "1080p (Full HD)"]], "1080"),
      fmtSel = sel([["mp4", "MP4 (H.264) — أوسع توافق"], ["webm", "WebM (VP9)"]], "mp4"), modeSel = sel([["accurate", "دقيق: 30 إطاراً كاملة — أسرع وأضمن"], ["live", "مباشر: تسجيل بالزمن الحقيقي (MP4 إن توفر)"]], "accurate"), c1 = inp("color", "#D4AF37"), c2 = inp("color", "#08090D"), logoIn = inp("file"), voiceIn = inp("file"), musicIn = inp("file"), musicSel = sel([["none", "بدون موسيقى"], ["gen", "موسيقى مولّدة (بدون حقوق)"], ["upload", "ملف موسيقى أرفعه أنا"]], "gen"),
      mvol = inp("range", .6), vvol = inp("range", 1), vat = inp("number", .3);
    [mvol, vvol].forEach(function (r) { r.min = "0"; r.max = "1"; r.step = ".05"; }); vat.step = ".1"; vat.min = "0"; logoIn.accept = "image/*"; voiceIn.accept = "audio/*"; musicIn.accept = "audio/*";
    var chk = function (k, label) { var c = inp("checkbox"); c.checked = proj[k]; c.onchange = function () { proj[k] = c.checked; }; return row(label, c); };
    var form = el("div", "k-form"); form.append(row("قالب جاهز", tpl), btn("تحميل القالب", function () { ask("سيستبدل القالب مشاهدك الحالية. متابعة؟", function () { proj.scenes = TEMPLATES[tpl.value][1](); drawList(); resetT(); }); }), row("الأبعاد", fmt), row("جودة التصدير", qual), row("صيغة الملف", fmtSel), row("طريقة التصدير", modeSel), row("لون التمييز", c1), row("لون الخلفية", c2), row("الشعار (PNG/JPG)", logoIn),
      row("الموسيقى", musicSel), row("ملف الموسيقى", musicIn), row("صوت الموسيقى", mvol), row("ملف التعليق الصوتي", voiceIn), row("صوت التعليق", vvol), row("بداية التعليق (ث)", vat), chk("sfx", "مؤثر سحب عند كل انتقال"), chk("captions", "إظهار سطر الترجمة"), chk("disclaimer", "تنويه المخاطر أسفل الفيديو"), chk("watermark", "شعار صغير في الزاوية"));
    sc0.append(form);
    function ask(msg, fn) { var ov = el("div"); ov.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.7);display:flex;align-items:center;justify-content:center;z-index:99"; var b = el("div", "panel"); b.style.maxWidth = "420px"; b.append(el("p", "", msg)); var r = el("div"); r.style.cssText = "display:flex;gap:10px;margin-top:10px"; r.append(btn("نعم", function () { ov.remove(); fn(); }, "btn primary"), btn("إلغاء", function () { ov.remove(); })); b.append(r); ov.append(b); document.body.append(ov); }
    var msg = note(sc0, "");
    fmt.onchange = function () { proj.fmt = fmt.value; size(); }; c1.oninput = function () { P.c1 = proj.c1 = c1.value; }; c2.oninput = function () { P.c2 = proj.c2 = c2.value; }; musicSel.onchange = function () { proj.music = musicSel.value; };
    mvol.oninput = function () { proj.musicVol = +mvol.value; }; vvol.oninput = function () { proj.voiceVol = +vvol.value; }; vat.oninput = function () { proj.voiceAt = Math.max(0, +vat.value || 0); };
    function okFile(f, max) { if (!f) return false; if (f.size > (max || MAXFILE)) { msg.textContent = "الملف أكبر من الحد المسموح (" + Math.round((max || MAXFILE) / 1e6) + "MB)."; return false; } return true; }
    function loadImg(f, cb) { var u = URL.createObjectURL(f), im = new Image(); im.onload = function () { var m = 1920, sc = Math.min(1, m / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * sc); c.height = Math.round(im.height * sc); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); cb(c); }; im.onerror = function () { msg.textContent = "تعذر قراءة الصورة."; }; im.src = u; }
    logoIn.onchange = function () { var f = logoIn.files[0]; if (!okFile(f, 4e6)) return; loadImg(f, function (c) { P.logo = c; msg.textContent = "تم تحميل الشعار."; }); };
    (function () { var im = new Image(); im.onload = function () { if (!P.logo) P.logo = im; }; im.src = "vexora-logo-full.png"; })();   // شعار فيكسورا افتراضي (من نفس الموقع)
    var AC = window.AudioContext || window.webkitAudioContext, decCtx = null;
    function decode(f, cb) { if (!AC) { msg.textContent = "المتصفح لا يدعم معالجة الصوت."; return; } decCtx = decCtx || new AC(); f.arrayBuffer().then(function (ab) { return decCtx.decodeAudioData(ab); }).then(cb).catch(function () { msg.textContent = "تعذر قراءة ملف الصوت."; }); }
    voiceIn.onchange = function () { var f = voiceIn.files[0]; if (!okFile(f)) return; decode(f, function (b) { B.voice = b; msg.textContent = "تم تحميل التعليق (" + b.duration.toFixed(1) + " ث)."; }); };
    musicIn.onchange = function () { var f = musicIn.files[0]; if (!okFile(f)) return; decode(f, function (b) { B.music = b; musicSel.value = proj.music = "upload"; msg.textContent = "تم تحميل الموسيقى."; }); };

    /* المعاينة */
    var pv = el("section", "panel"); root.append(pv); var cv = el("canvas"); cv.style.cssText = "max-width:100%;max-height:70vh;width:auto;height:auto;border:1px solid rgba(212,175,55,.35);border-radius:12px;background:#000;display:block;margin:0 auto"; pv.append(cv);
    var g = cv.getContext("2d"), tm = 0, playing = false, tStart = 0, stopAudio = null, acPrev = null, raf = 0;
    var bar = inp("range", 0); bar.min = "0"; bar.step = ".05"; bar.style.width = "100%"; var tl = el("p", "label", "");
    function size() { var d = FORMATS[proj.fmt], k = Math.min(1, 720 / Math.min(d[0], d[1])); cv.width = Math.round(d[0] * k); cv.height = Math.round(d[1] * k); show(); }
    function sync(t) { var L = locate(proj.scenes, t), s = proj.scenes[L.i]; proj.scenes.forEach(function (x) { if (x.type === "clip" && x.media && x.media.kind === "video") { var v = x.media.el; if (x === s && L.t < x.dur + TR) { var want = (x.trim || 0) + L.t; if (!playing || Math.abs(v.currentTime - want) > .4) try { v.currentTime = want; } catch (e) { } if (playing && v.paused) v.play().catch(function () { }); } else if (!v.paused) v.pause(); } }); }
    function show() { var T = total(proj.scenes); bar.max = String(Math.max(T, .1)); bar.value = tm; tl.textContent = tm.toFixed(1) + " / " + T.toFixed(1) + " ث"; sync(tm); drawFrame(g, cv.width, cv.height, proj, tm, P); }
    function resetT() { stopPlay(); tm = 0; show(); }
    function stopPlay() { playing = false; cancelAnimationFrame(raf); if (stopAudio) { stopAudio(); stopAudio = null; } if (acPrev) { try { acPrev.close(); } catch (e) { } acPrev = null; } proj.scenes.forEach(function (x) { if (x.media && x.media.kind === "video") x.media.el.pause(); }); playBtn.textContent = "▶ تشغيل"; }
    function play() { var T = total(proj.scenes); if (!T) return; if (tm >= T - .05) tm = 0; playing = true; playBtn.textContent = "⏸ إيقاف"; if (AC) { acPrev = new AC(); stopAudio = scheduleAudio(acPrev, acPrev.destination, proj, B, tm); } tStart = performance.now() - tm * 1000; (function loop() { if (!playing) return; tm = (performance.now() - tStart) / 1000; if (tm >= T) { tm = T; show(); stopPlay(); return; } show(); raf = requestAnimationFrame(loop); })(); }
    var playBtn = btn("▶ تشغيل", function () { playing ? stopPlay() : play(); }, "btn primary");
    bar.oninput = function () { var was = playing; stopPlay(); tm = +bar.value; show(); if (was) play(); };
    pv.append(bar, tl); var ctl = el("div"); ctl.style.cssText = "display:flex;gap:8px;flex-wrap:wrap"; ctl.append(playBtn, btn("⏮ من البداية", function () { resetT(); })); pv.append(ctl);

    /* المشاهد */
    var sl = el("section", "panel"); root.append(sl); sl.append(el("h3", "", "المشاهد")); var list = el("div"), tot = el("p", "label", ""); sl.append(list);
    function drawList() {
      list.replaceChildren(); proj.scenes.forEach(function (s, i) {
        var r = el("div", "k-form"); r.style.cssText = "border-top:1px solid rgba(212,175,55,.2);padding-top:10px;margin-top:10px";
        var t = sel(TYPES, s.type), d = inp("number", s.dur), tx = inp("text", s.text), sb = inp("text", s.sub), cp = inp("text", s.caption), bg = sel(BGS, s.bg), tr = sel(TRANS, s.trans);
        d.min = "1"; d.max = "60"; d.step = ".5"; t.onchange = function () { s.type = t.value; drawList(); show(); }; d.oninput = function () { s.dur = clamp(+d.value || 1, 1, 60); T(); show(); }; tx.oninput = function () { s.text = tx.value; show(); }; sb.oninput = function () { s.sub = sb.value; show(); }; cp.oninput = function () { s.caption = cp.value; show(); }; bg.onchange = function () { s.bg = bg.value; show(); }; tr.onchange = function () { s.trans = tr.value; show(); };
        r.append(row("المشهد " + (i + 1), t), row("المدة (ث)", d), row("النص الرئيسي", tx), row("نص ثانوي", sb), row("سطر الترجمة السفلي", cp), row("الخلفية", bg), i ? row("الانتقال إلى هذا المشهد", tr) : el("span"));
        if (s.type === "cards") { var it = el("textarea", "f"); it.rows = 4; it.value = s.items; it.oninput = function () { s.items = it.value; show(); }; r.append(row("البطاقات (سطر لكل بطاقة)", it)); }
        if (s.type === "event") { var am = inp("text", s.amount), bd = inp("text", s.badge); am.placeholder = "مثال: 5000"; am.oninput = function () { s.amount = am.value; show(); }; bd.oninput = function () { s.badge = bd.value; show(); }; r.append(row("مبلغ الجائزة المستهدفة (بالدولار) — يُكتب فقط بتفويض من المالك", am), row("الشارة", bd)); }
        if (s.type === "cta" || s.type === "logo") { var u = inp("text", s.url); u.oninput = function () { s.url = u.value; show(); }; if (s.type === "cta") r.append(row("الرابط", u)); }
        if (s.type === "image" || s.type === "clip") { var f = inp("file"); f.accept = s.type === "image" ? "image/*" : "video/*"; var st = el("span", "label", s.media ? "تم الرفع ✓" : "لم يُرفع ملف");
          f.onchange = function () { var fl = f.files[0]; if (!okFile(fl)) return; if (s.type === "image") loadImg(fl, function (c) { s.media = { kind: "image", el: c }; st.textContent = "تم الرفع ✓"; show(); }); else { var v = document.createElement("video"); v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = URL.createObjectURL(fl); v.onloadeddata = function () { s.media = { kind: "video", el: v, audio: null }; st.textContent = "تم الرفع ✓ (" + v.duration.toFixed(1) + " ث) — جارٍ قراءة صوت المقطع…"; show(); if (!AC) return; decCtx = decCtx || new AC(); fl.arrayBuffer().then(function (ab) { return decCtx.decodeAudioData(ab); }).then(function (b) { s.media.audio = b; st.textContent = "تم الرفع ✓ (" + v.duration.toFixed(1) + " ث) — صوت المقطع مدمج ويمكنك التحكم بمستواه"; }).catch(function () { st.textContent = "تم الرفع ✓ (" + v.duration.toFixed(1) + " ث) — لا يوجد صوت في هذا المقطع"; }); }; v.onerror = function () { msg.textContent = "تعذر قراءة المقطع (جرّب MP4 أو WebM)."; }; } };
          r.append(row(s.type === "image" ? "الصورة" : "المقطع", f), st);
          if (s.type === "clip") { var vo = inp("range", s.vol), tr0 = inp("number", s.trim || 0); vo.min = "0"; vo.max = "1.5"; vo.step = ".05"; tr0.min = "0"; tr0.step = ".5"; vo.oninput = function () { s.vol = +vo.value; }; tr0.oninput = function () { s.trim = Math.max(0, +tr0.value || 0); show(); }; r.append(row("مستوى صوت المقطع (0 = كتم)", vo), row("بداية القص من المقطع (ث)", tr0)); } }
        var rr = el("div"); rr.style.cssText = "display:flex;gap:6px;flex-wrap:wrap"; rr.append(btn("▲", function () { if (i) { proj.scenes.splice(i - 1, 0, proj.scenes.splice(i, 1)[0]); drawList(); show(); } }), btn("▼", function () { if (i < proj.scenes.length - 1) { proj.scenes.splice(i + 1, 0, proj.scenes.splice(i, 1)[0]); drawList(); show(); } }), btn("نسخ", function () { var c = Object.assign({}, s, { id: mkScene("text").id }); proj.scenes.splice(i + 1, 0, c); drawList(); show(); }), btn("حذف", function () { proj.scenes.splice(i, 1); drawList(); show(); })); r.append(rr); list.append(r);
      }); T();
    }
    function T() { var s = total(proj.scenes); tot.textContent = "المجموع: " + s.toFixed(1) + " ثانية · " + proj.scenes.length + " مشهد"; bar.max = String(Math.max(s, .1)); }
    var addRow = el("div"); addRow.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"; TYPES.forEach(function (ty) { addRow.append(btn("＋ " + ty[1], function () { proj.scenes.push(mkScene(ty[0], { text: ty[0] === "cta" ? "ابدأ الآن" : "نص جديد", trans: "zoom" })); drawList(); show(); })); }); sl.append(addRow, tot);

    /* الحفظ والتصدير */
    var ex = el("section", "panel"); root.append(ex); ex.append(el("h3", "", "الحفظ والتصدير")); var em = note(ex, ""), prog = el("progress"); prog.max = 100; prog.value = 0; prog.style.cssText = "width:100%;display:none"; ex.append(prog); var out = el("div"); ex.append(out);
    function serial() { return JSON.stringify({ v: 1, fmt: proj.fmt, c1: proj.c1, c2: proj.c2, music: proj.music, musicVol: proj.musicVol, voiceVol: proj.voiceVol, voiceAt: proj.voiceAt, sfx: proj.sfx, captions: proj.captions, disclaimer: proj.disclaimer, watermark: proj.watermark, scenes: proj.scenes.map(function (s) { var o = Object.assign({}, s); delete o.media; return o; }) }); }
    function compliance() { var bad = []; proj.scenes.forEach(function (s, i) { [s.text, s.sub, s.caption, s.items, s.badge].forEach(function (x) { var m = RISK.exec(x || ""); if (m) bad.push("المشهد " + (i + 1) + ": «" + m[0] + "»"); }); }); return bad; }
    var expBtn = btn("تصدير الفيديو", function () { doExport(); }, "btn primary"), exporting = false;
    function dl(name, blob) { var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); }
    function doExport() {
      if (exporting) return; stopPlay(); var bad = compliance(); if (bad.length) { em.textContent = "لا يمكن التصدير: توجد عبارات ممنوعة (وعود أرباح/ضمانات). عدّلها أولاً → " + bad.join("، "); return; }
      var T = total(proj.scenes); if (!T) { em.textContent = "أضف مشهداً أولاً."; return; } if (T > 120) { em.textContent = "الحد الأقصى للتصدير 120 ثانية."; return; }
      if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) { em.textContent = "هذا المتصفح لا يدعم تسجيل الفيديو. استعمل Chrome أو Edge على الحاسوب."; return; }
      var d = FORMATS[proj.fmt], k = QUAL[qual.value] / Math.min(d[0], d[1]), W = Math.round(d[0] * k / 2) * 2, H = Math.round(d[1] * k / 2) * 2, oc = document.createElement("canvas"); oc.width = W; oc.height = H; var og = oc.getContext("2d");
      if (modeSel.value === "accurate" && accurateSupported(W, H)) {
        exporting = true; expBtn.disabled = true; out.replaceChildren(); prog.style.display = "block"; prog.value = 0; em.textContent = "جارٍ التصدير الدقيق (" + W + "×" + H + ")… يمكنك ترك النافذة.";
        var cancelled = false, cb = btn("إلغاء", function () { cancelled = true; }); out.append(cb); var tS = performance.now(), br = W * H > 1.2e6 ? 8e6 : 5e6;
        function fin(r) {
          prog.style.display = "none"; exporting = false; expBtn.disabled = false; out.replaceChildren(); var blob = r.blob, ext = r.ext;
          em.textContent = "اكتمل التصدير: " + (blob.size / 1e6).toFixed(1) + " MB (" + ext.toUpperCase() + " · " + W + "×" + H + " · 30fps) خلال " + ((performance.now() - tS) / 1000).toFixed(0) + " ث. الملف على جهازك فقط ولم يُنشر.";
          var v = document.createElement("video"); v.controls = true; v.src = URL.createObjectURL(blob); v.style.cssText = "max-width:100%;max-height:60vh;display:block;margin:10px auto"; out.append(v, btn("تنزيل الفيديو", function () { dl("vexora-video." + ext, blob); }, "btn primary"));
          var nt = ext === "mp4" ? (r.audio === "aac" ? "MP4 (H.264 + AAC): أوسع توافق مع الهواتف والمنصات." : r.audio === "opus" ? "MP4 (H.264) لكن الصوت Opus لأن هذا المتصفح لا يرمّز AAC: يعمل في Chrome وFirefox وVLC وقد لا يعمل في آيفون وبعض المنصات. للتوافق الأوسع جرّب Chrome على ويندوز/ماك أو اختر WebM." : "MP4 (H.264) بدون صوت.") : "WebM يعمل في المتصفحات وتيليجرام ومعظم المحررات. للحصول على MP4 اختر صيغة MP4.";
          out.append(el("p", "label", nt));
        }
        function fail(e, retried) { prog.style.display = "none"; exporting = false; expBtn.disabled = false; out.replaceChildren(); em.textContent = (e && e.message === "cancel") ? "أُلغي التصدير." : "تعذر التصدير الدقيق على هذا المتصفح (" + (e && e.message || "خطأ") + "). جرّب «مباشر»."; }
        encodeAccurate(proj, B, P, W, H, T, br, function (x) { prog.value = x * 100; }, function () { return cancelled; }, fmtSel.value).then(fin).catch(function (e) {
          if (fmtSel.value === "mp4" && e && /h264|avcC|Encoding|Codec|NotSupported/i.test(String(e.message || e.name))) { em.textContent = "هذا المتصفح لا يرمّز H.264 — جارٍ التصدير بصيغة WebM بدلاً منها…"; prog.value = 0; encodeAccurate(proj, B, P, W, H, T, br, function (x) { prog.value = x * 100; }, function () { return cancelled; }, "webm").then(fin).catch(fail); }
          else fail(e);
        });
        return;
      }
      var mimes = ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4;codecs=avc1,mp4a.40.2", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"], mime = mimes.filter(function (m) { return MediaRecorder.isTypeSupported(m); })[0]; if (!mime) { em.textContent = "لا يوجد ترميز مدعوم في هذا المتصفح."; return; }
      exporting = true; expBtn.disabled = true; out.replaceChildren(); prog.style.display = "block"; prog.value = 0; em.textContent = "جارٍ التسجيل (" + T.toFixed(0) + " ثانية). أبقِ هذه النافذة ظاهرة ولا تبدّل التبويب.";
      var ac = AC ? new AC() : null, dst = ac ? ac.createMediaStreamDestination() : null, stream = oc.captureStream(30); if (dst) dst.stream.getAudioTracks().forEach(function (t2) { stream.addTrack(t2); });
      var chunks = [], rec; try { rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: W * H > 1e6 ? 9e6 : 6e6, audioBitsPerSecond: 160000 }); } catch (e) { exporting = false; expBtn.disabled = false; em.textContent = "تعذر بدء المسجّل."; return; }
      rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onstop = function () { if (stop2) stop2(); if (ac) ac.close(); proj.scenes.forEach(function (x) { if (x.media && x.media.kind === "video") x.media.el.pause(); }); var ext = /mp4/.test(mime) ? "mp4" : "webm", blob = new Blob(chunks, { type: mime.split(";")[0] }); prog.style.display = "none"; exporting = false; expBtn.disabled = false;
        if (!blob.size) { em.textContent = "فشل التصدير (ملف فارغ)."; return; } em.textContent = "اكتمل التصدير: " + (blob.size / 1e6).toFixed(1) + " MB (" + ext.toUpperCase() + "). الملف على جهازك فقط ولم يُنشر."; var v = document.createElement("video"); v.controls = true; v.src = URL.createObjectURL(blob); v.style.cssText = "max-width:100%;max-height:60vh;display:block;margin:10px auto"; out.append(v, btn("تنزيل الفيديو", function () { dl("vexora-video." + ext, blob); }, "btn primary")); if (ext === "webm") out.append(el("p", "label", "ملاحظة: هذا المتصفح أنتج WebM. تيليجرام ومعظم المنصات تقبله؛ للحصول على MP4 استعمل Chrome حديثاً.")); };
      var stop2 = ac ? scheduleAudio(ac, dst, proj, B, 0) : null, t0 = performance.now(); sync(0);
      proj.scenes.forEach(function (x) { if (x.media && x.media.kind === "video") x.media.el.pause(); });
      rec.start(500); (function loop() { var t = (performance.now() - t0) / 1000; if (t >= T) { drawFrame(og, W, H, proj, T - .001, P); setTimeout(function () { rec.stop(); }, 350); return; } playing = true; sync(t); playing = false; drawFrame(og, W, H, proj, t, P); prog.value = t / T * 100; requestAnimationFrame(loop); })();
    }
    var r2 = el("div"); r2.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;margin:10px 0";
    r2.append(expBtn, btn("حفظ المشروع (ملف)", function () { dl("vexora-editor-project.json", new Blob([serial()], { type: "application/json" })); }),
      btn("فتح مشروع", function () { var fi = inp("file"); fi.accept = ".json"; fi.onchange = function () { var f = fi.files[0]; if (!f || f.size > 500000) { em.textContent = "ملف غير صالح."; return; } f.text().then(function (x) { try { var j = JSON.parse(x); if (j.v !== 1 || !Array.isArray(j.scenes) || j.scenes.length > 60) throw 0; var okT = TYPES.map(function (a) { return a[0]; }); proj.scenes = j.scenes.filter(function (s) { return okT.indexOf(s.type) >= 0; }).map(function (s) { return mkScene(s.type, { dur: clamp(+s.dur || 3, 1, 60), text: String(s.text || "").slice(0, 200), sub: String(s.sub || "").slice(0, 200), caption: String(s.caption || "").slice(0, 200), bg: BGS.some(function (b) { return b[0] === s.bg; }) ? s.bg : "aurora", seed: +s.seed || 1, trans: TRANS.some(function (b) { return b[0] === s.trans; }) ? s.trans : "fade", items: String(s.items || "").slice(0, 600), vol: clamp(+s.vol >= 0 ? +s.vol : 1, 0, 1.5), trim: Math.max(0, +s.trim || 0), amount: String(s.amount || "").slice(0, 12), badge: String(s.badge || "").slice(0, 40), url: String(s.url || "").slice(0, 100) }); }); if (/^#[0-9a-f]{6}$/i.test(j.c1)) { P.c1 = proj.c1 = c1.value = j.c1; } if (/^#[0-9a-f]{6}$/i.test(j.c2)) { P.c2 = proj.c2 = c2.value = j.c2; } if (FORMATS[j.fmt]) { proj.fmt = fmt.value = j.fmt; } drawList(); size(); em.textContent = "تم فتح المشروع. أعد رفع الصور/المقاطع/الصوت (لا تُحفظ داخل الملف)."; } catch (e) { em.textContent = "ملف المشروع غير صالح."; } }); }; fi.click(); }));
    if (ctx && ctx.api && ctx.api.rpc) r2.append(btn("حفظ مسودة في المكتبة", function () { var body = "[مشروع مونتاج — هيكل فقط، بدون ملفات]\n\n---VEXORA-EDITOR-PROJECT---\n" + serial(); if (body.length > 60000) { em.textContent = "المشروع كبير على المسودة."; return; } ctx.api.rpc("vx_marketing_items", { section: "studio", changes: { id: null, title: "مونتاج · " + (proj.scenes[0] && proj.scenes[0].text || "مشروع").slice(0, 60), channel: "", campaign_code: "", source_url: "", scheduled_at: null, status: "draft", published_url: "", body: body } }).then(function () { em.textContent = "حُفظت مسودة في المكتبة (لم يُنشر)."; }).catch(function (e) { em.textContent = e && e.message || "تعذر الحفظ."; }); }));
    ex.append(r2); ex.append(el("p", "label", "الحدود الصادقة: الجودة أبسط من المحرك السينمائي على الخادم، وسرعة التصدير تعتمد على جهازك (التصدير الدقيق يحتاج Chrome/Edge حديثاً). لا يوجد تعليق صوتي آلي هنا: ارفع تسجيلك الخاص. الصور والمقاطع المرفوعة يجب أن تكون ملكك أو مسموحاً باستخدامها."));
    drawList(); size(); return root;
  }
  window.VexoraEditor = { _buildMP4: buildMP4, panel: panel, _scheduleAudio: scheduleAudio, _locate: locate, _drawFrame: drawFrame, _total: total, _mkScene: mkScene, _RISK: RISK };
})();
