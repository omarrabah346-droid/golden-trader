/* VEXORA 3D · Premium visual layer (visual only).
   - Replaces flat line illustrations in page headers with layered 3D SVG scenes (gold metal / matte black / glass).
   - Replaces sidebar group icons with 3D tiles.
   - Adds body.vx3d on internal pages only (never on the public home), pauses animation when the tab is hidden.
   No network requests, no data access, no handlers touched. */
(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";

  /* ---------- is this an internal page? (public home is never styled) ---------- */
  function internal() {
    var p = location.pathname.split("/").pop() || "index.html";
    if (/^app(\.html)?$/.test(p)) return true;
    if (/^(index(\.html)?|)$/.test(p)) { var h = (location.hash || "").replace(/^#\/?/, ""); return h !== "" && h !== "home"; }
    return false;
  }
  function mode() { document.body.classList.toggle("vx3d", internal()); }

  /* ---------- shared defs ---------- */
  var DEFS = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
    '<linearGradient id="v3g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3c8"/><stop offset=".28" stop-color="#ecc968"/><stop offset=".62" stop-color="#b98b22"/><stop offset="1" stop-color="#6e4d0b"/></linearGradient>' +
    '<linearGradient id="v3gt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffbe6"/><stop offset="1" stop-color="#e2b955"/></linearGradient>' +
    '<linearGradient id="v3gs" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a6512"/><stop offset="1" stop-color="#4a3306"/></linearGradient>' +
    '<linearGradient id="v3k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#34302a"/><stop offset=".5" stop-color="#171512"/><stop offset="1" stop-color="#0a0908"/></linearGradient>' +
    '<linearGradient id="v3scr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a1710"/><stop offset="1" stop-color="#050504"/></linearGradient>' +
    '<linearGradient id="v3gl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".5" stop-color="#fff" stop-opacity=".08"/><stop offset="1" stop-color="#fff" stop-opacity=".02"/></linearGradient>' +
    '<linearGradient id="v3gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6fe3a8"/><stop offset="1" stop-color="#16885a"/></linearGradient>' +
    '<linearGradient id="v3rd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8d8d"/><stop offset="1" stop-color="#b3282f"/></linearGradient>' +
    '<radialGradient id="v3glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#e9bf4f" stop-opacity=".42"/><stop offset="1" stop-color="#e9bf4f" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="v3rock" cx=".5" cy=".3" r=".8"><stop offset="0" stop-color="#2b2822"/><stop offset="1" stop-color="#0b0a08"/></radialGradient>' +
    '<filter id="v3sh" x="-20%" y="-20%" width="150%" height="160%"><feDropShadow dx="0" dy="4" stdDeviation="3.2" flood-color="#000" flood-opacity=".7"/></filter>' +
    '<filter id="v3gl2" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="0" stdDeviation="3" flood-color="#e9bf4f" flood-opacity=".55"/></filter>' +
    '</defs></svg>';
  function defs() {
    if (document.getElementById("vx3dDefs")) return;
    var d = document.createElement("div"); d.id = "vx3dDefs"; d.setAttribute("aria-hidden", "true"); d.innerHTML = DEFS; document.body.appendChild(d);
  }

  /* ---------- 3D primitives (viewBox 240x160) ---------- */
  var S = function (inner) { return '<svg viewBox="0 0 240 160" aria-hidden="true">' + inner + '</svg>'; };
  var floor = function (cx, rx) {
    cx = cx || 120; rx = rx || 92;
    return '<ellipse cx="' + cx + '" cy="132" rx="' + (rx + 22) + '" ry="22" fill="url(#v3glow)"/>' +
      '<ellipse cx="' + cx + '" cy="140" rx="' + rx + '" ry="13" fill="url(#v3rock)" stroke="#e9bf4f" stroke-opacity=".5" stroke-width="1"/>' +
      '<ellipse cx="' + cx + '" cy="137" rx="' + (rx - 14) + '" ry="8" fill="none" stroke="#e9bf4f" stroke-opacity=".25"/>';
  };
  /* isometric gold bar: front, top, side */
  var bar = function (x, y, w, h, d, f) {
    d = d || 9; f = f || "url(#v3g)";
    return '<g filter="url(#v3sh)"><path d="M' + (x + w) + ' ' + y + 'l' + d + ' -' + (d * .7) + 'V' + (y + h - d * .7) + 'l-' + d + ' ' + d * .7 + 'z" fill="url(#v3gs)"/>' +
      '<path d="M' + x + ' ' + y + 'l' + d + ' -' + (d * .7) + 'h' + w + 'l-' + d + ' ' + d * .7 + 'z" fill="url(#v3gt)"/>' +
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + f + '"/>' +
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + Math.min(5, h) + '" fill="#fff" opacity=".25"/></g>';
  };
  var blk = function (x, y, w, h, d) { return bar(x, y, w, h, d, "url(#v3k)"); };
  var screen = function (x, y, w, h, inner) {
    return '<g filter="url(#v3sh)"><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="5" fill="url(#v3k)" stroke="url(#v3g)" stroke-width="2"/>' +
      '<rect x="' + (x + 4) + '" y="' + (y + 4) + '" width="' + (w - 8) + '" height="' + (h - 8) + '" rx="3" fill="url(#v3scr)"/>' + (inner || "") +
      '<path d="M' + (x + 4) + ' ' + (y + 4) + 'h' + (w - 8) + 'v' + (h * .35) + 'L' + (x + 4) + ' ' + (y + h * .6) + 'z" fill="url(#v3gl)"/></g>';
  };
  var candles = function (x, y, w, h) {
    var s = "", n = 7, i, cw = w / n, v = [[.55, .8, 1], [.4, .7, 1], [.5, .85, 0], [.3, .6, 1], [.35, .55, 1], [.15, .45, 1], [.05, .3, 1]];
    for (i = 0; i < n; i++) {
      var a = v[i], cx = x + cw * i + cw / 2, t = y + h * a[0], b = y + h * a[1];
      s += '<path d="M' + cx + ' ' + (t - 4) + 'V' + (b + 4) + '" stroke="' + (a[2] ? "#6fe3a8" : "#ff8d8d") + '" stroke-width="1.2"/><rect x="' + (cx - cw * .28) + '" y="' + t + '" width="' + cw * .56 + '" height="' + (b - t) + '" rx="1" fill="' + (a[2] ? "url(#v3gr)" : "url(#v3rd)") + '"/>';
    }
    return s;
  };
  var laptop = function (x, y) {
    return '<g transform="translate(' + x + ' ' + y + ')">' +
      '<path d="M-6 74h112l12 10H-18z" fill="url(#v3k)" stroke="url(#v3g)" stroke-width="1.4" filter="url(#v3sh)"/>' +
      screen(0, 0, 100, 68, candles(10, 12, 80, 46)) + '</g>';
  };
  var lens = function (cx, cy, r) {
    return '<g filter="url(#v3sh)"><path d="M' + (cx + r * .7) + ' ' + (cy + r * .7) + 'l' + r * .9 + ' ' + r * .9 + '" stroke="url(#v3g)" stroke-width="' + r * .3 + '" stroke-linecap="round"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="#0b0a08" fill-opacity=".55" stroke="url(#v3g)" stroke-width="' + r * .18 + '"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r - 3) + '" fill="url(#v3gl)"/></g>';
  };
  var ring = function (cx, cy, r, sw) { return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="url(#v3g)" stroke-width="' + (sw || 4) + '"/>'; };
  var line = function (d, c, w) { return '<path d="' + d + '" fill="none" stroke="' + (c || "url(#v3g)") + '" stroke-width="' + (w || 3) + '" stroke-linecap="round" stroke-linejoin="round"/>'; };
  var txt = function (x, y, t, s) { return '<text x="' + x + '" y="' + y + '" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="' + (s || 16) + '" fill="url(#v3gt)">' + t + '</text>'; };
  var coins = function (x, y, n) {
    var s = "", i; for (i = 0; i < n; i++) { var yy = y - i * 6; s += '<ellipse cx="' + x + '" cy="' + (yy + 4) + '" rx="16" ry="6" fill="url(#v3gs)"/><rect x="' + (x - 16) + '" y="' + yy + '" width="32" height="4" fill="url(#v3g)"/><ellipse cx="' + x + '" cy="' + yy + '" rx="16" ry="6" fill="url(#v3gt)"/>'; }
    return '<g filter="url(#v3sh)">' + s + '</g>';
  };
  var shield = function (x, y, s) {
    s = s || 1;
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')" filter="url(#v3sh)"><path d="M0 -44 36 -30v24c0 24-15 40-36 50C-21 34-36 18-36 -6v-24z" fill="url(#v3g)"/><path d="M0 -36 28 -25v19c0 18-11 31-28 39-17-8-28-21-28-39v-19z" fill="url(#v3k)"/><path d="M-14 -4l10 10 20-22" fill="none" stroke="url(#v3gt)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></g>';
  };
  var book = function (x, y, w, c) {
    return '<g filter="url(#v3sh)"><rect x="' + x + '" y="' + y + '" width="' + w + '" height="14" rx="2" fill="' + (c || "url(#v3k)") + '" stroke="url(#v3g)" stroke-width="1.4"/><rect x="' + (x + 4) + '" y="' + (y + 3) + '" width="' + (w - 12) + '" height="2" fill="url(#v3g)"/><rect x="' + (x + w - 6) + '" y="' + (y + 1) + '" width="5" height="12" fill="#e8dcc0"/></g>';
  };
  var cap = function (cx, cy) {
    return '<g filter="url(#v3sh)"><path d="M' + (cx - 44) + ' ' + cy + 'L' + cx + ' ' + (cy - 20) + 'L' + (cx + 44) + ' ' + cy + 'L' + cx + ' ' + (cy + 20) + 'z" fill="url(#v3k)" stroke="url(#v3g)" stroke-width="2"/>' +
      '<path d="M' + (cx - 26) + ' ' + (cy + 10) + 'v18c14 10 38 10 52 0V' + (cy + 10) + 'L' + cx + ' ' + (cy + 20) + 'z" fill="url(#v3k)" stroke="url(#v3g)" stroke-width="1.6"/>' +
      '<path d="M' + (cx + 40) + ' ' + (cy + 2) + 'v26" stroke="url(#v3g)" stroke-width="2.4"/><circle cx="' + (cx + 40) + '" cy="' + (cy + 31) + '" r="4" fill="url(#v3g)"/></g>';
  };
  var medal = function (cx, cy, r) {
    return '<g filter="url(#v3sh)"><path d="M' + (cx - 10) + ' ' + (cy - r - 22) + 'l8 22M' + (cx + 10) + ' ' + (cy - r - 22) + 'l-8 22" stroke="#c0343e" stroke-width="7"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="url(#v3g)"/><circle cx="' + cx + '" cy="' + cy + '" r="' + (r - 5) + '" fill="none" stroke="#7a5810" stroke-width="1.5"/>' +
      '<path d="m' + cx + ' ' + (cy - r * .5) + ' ' + r * .18 + ' ' + r * .36 + ' ' + r * .4 + ' .05-' + r * .3 + ' ' + r * .28 + ' ' + r * .1 + ' ' + r * .4 + '-' + r * .38 + '-' + r * .2 + '-' + r * .38 + ' ' + r * .2 + ' ' + r * .1 + '-' + r * .4 + '-' + r * .3 + '-' + r * .28 + ' ' + r * .4 + '-.05z" fill="#fff4cf"/></g>';
  };
  var wave = function (y, a, ph, c, w) {
    var d = "M20 " + y, i; for (i = 0; i <= 40; i++) { d += " L" + (20 + i * 5.5) + " " + (y + Math.sin(i / 3.2 + ph) * a); } return line(d, c || "url(#v3g)", w || 2.4);
  };
  var gear = function (cx, cy, r) {
    var s = "", i; for (i = 0; i < 8; i++) { s += '<rect x="' + (cx - 6) + '" y="' + (cy - r - 7) + '" width="12" height="14" rx="3" fill="url(#v3g)" transform="rotate(' + i * 45 + ' ' + cx + ' ' + cy + ')"/>'; }
    return '<g filter="url(#v3sh)">' + s + '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="url(#v3g)"/><circle cx="' + cx + '" cy="' + cy + '" r="' + (r * .45) + '" fill="url(#v3k)" stroke="#7a5810"/></g>';
  };
  var card = function (x, y, w, h, crown) {
    return '<g filter="url(#v3sh)"><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="9" fill="url(#v3k)" stroke="url(#v3g)" stroke-width="2"/>' +
      '<path d="M' + (x + 4) + ' ' + (y + 4) + 'h' + (w - 8) + 'v' + h * .3 + 'q-' + w * .45 + ' ' + h * .2 + ' -' + (w - 8) + ' 0z" fill="url(#v3gl)"/>' +
      '<rect x="' + (x + 12) + '" y="' + (y + h - 22) + '" width="' + w * .4 + '" height="4" rx="2" fill="url(#v3g)"/><rect x="' + (x + 12) + '" y="' + (y + h - 13) + '" width="' + w * .25 + '" height="3" rx="1.5" fill="#6e4d0b"/>' +
      (crown ? '<path d="M' + (x + 14) + ' ' + (y + 30) + 'l4-14 8 8 8-12 8 12 8-8 4 14z" fill="url(#v3g)"/>' : '<circle cx="' + (x + 26) + '" cy="' + (y + 26) + '" r="10" fill="url(#v3g)"/>') + '</g>';
  };
  var headset = function (cx, cy) {
    return '<g filter="url(#v3sh)"><path d="M' + (cx - 34) + ' ' + (cy + 6) + 'v-8a34 34 0 0 1 68 0v8" fill="none" stroke="url(#v3g)" stroke-width="7" stroke-linecap="round"/>' +
      '<rect x="' + (cx - 44) + '" y="' + (cy - 2) + '" width="18" height="34" rx="9" fill="url(#v3k)" stroke="url(#v3g)" stroke-width="2.4"/><rect x="' + (cx + 26) + '" y="' + (cy - 2) + '" width="18" height="34" rx="9" fill="url(#v3k)" stroke="url(#v3g)" stroke-width="2.4"/>' +
      '<path d="M' + (cx + 35) + ' ' + (cy + 32) + 'c0 14-14 14-30 14" fill="none" stroke="url(#v3g)" stroke-width="3.4" stroke-linecap="round"/><rect x="' + (cx - 8) + '" y="' + (cy + 41) + '" width="14" height="9" rx="4.5" fill="url(#v3g)"/></g>';
  };
  var trophy = function (cx, cy) {
    return '<g filter="url(#v3sh)"><path d="M' + (cx - 26) + ' ' + (cy - 30) + 'h52v22c0 18-12 28-26 28s-26-10-26-28z" fill="url(#v3g)"/>' +
      '<path d="M' + (cx - 26) + ' ' + (cy - 24) + 'h-12c0 14 8 20 18 21M' + (cx + 26) + ' ' + (cy - 24) + 'h12c0 14-8 20-18 21" fill="none" stroke="url(#v3g)" stroke-width="4"/>' +
      '<rect x="' + (cx - 5) + '" y="' + (cy + 18) + '" width="10" height="14" fill="#b98b22"/><path d="M' + (cx - 24) + ' ' + (cy + 46) + 'h48l-6-14h-36z" fill="url(#v3g)"/>' +
      '<path d="M' + (cx - 17) + ' ' + (cy - 26) + 'h8v26c-6-3-8-10-8-26z" fill="#fff" opacity=".35"/></g>';
  };
  var paper = function (x, y, w, h) {
    return '<g filter="url(#v3sh)"><path d="M' + x + ' ' + y + 'h' + w + 'v' + h + 'H' + x + 'z" fill="#ece3cf"/><path d="M' + (x + w) + ' ' + y + 'l8-6v' + h + 'l-8 6z" fill="#b9ad8f"/>' +
      '<rect x="' + (x + 8) + '" y="' + (y + 8) + '" width="' + (w - 16) + '" height="10" fill="url(#v3k)"/><rect x="' + (x + 8) + '" y="' + (y + 24) + '" width="' + (w * .4) + '" height="22" fill="url(#v3rd)" opacity=".85"/>' +
      '<path d="M' + (x + w * .55) + ' ' + (y + 26) + 'h' + (w * .35) + 'M' + (x + w * .55) + ' ' + (y + 33) + 'h' + (w * .35) + 'M' + (x + w * .55) + ' ' + (y + 40) + 'h' + (w * .35) + 'M' + (x + 8) + ' ' + (y + 54) + 'h' + (w - 16) + 'M' + (x + 8) + ' ' + (y + 61) + 'h' + (w - 30) + '" stroke="#5a4a24" stroke-width="2.2"/></g>';
  };

  /* ---------- one scene per section key ---------- */
  var A = {};
  A.trades = A.signals = A.record = A.bi = S(floor() + bar(60, 96, 26, 36) + bar(98, 74, 26, 58) + bar(136, 52, 26, 80) + bar(174, 30, 26, 102) + line("M62 82 100 62l38-22 52-20", "url(#v3gt)", 3.2) + '<path d="m184 14 14 6-8 12z" fill="url(#v3gt)"/>');
  A.deep = A.chart = A.analysis = S(floor() + laptop(36, 28) + lens(168, 74, 22));
  A.ai = S(floor() + '<g filter="url(#v3gl2)">' + '<path d="M92 50h-16M92 70h-16M92 90h-16M148 50h16M148 70h16M148 90h16M104 36v-14M120 36v-14M136 36v-14M104 104v14M120 104v14M136 104v14" stroke="url(#v3g)" stroke-width="4" stroke-linecap="round"/></g>' + blk(88, 40, 64, 64, 12) + '<rect x="96" y="48" width="48" height="48" rx="8" fill="url(#v3k)" stroke="url(#v3g)" stroke-width="2"/>' + txt(120, 82, "AI", 26));
  A.strategy = S(floor() + line("M70 62v14h100V62M120 76v14", "#e9bf4f", 3) + blk(44, 38, 52, 26, 8) + bar(144, 38, 52, 26, 8) + bar(94, 92, 52, 26, 8, "url(#v3gr)") + txt(70, 56, "◇", 14) + txt(170, 56, "▢", 14));
  A.scanner = S(floor() + blk(56, 78, 128, 40, 14) + '<rect x="66" y="86" width="108" height="8" rx="4" fill="#050504" stroke="#e9bf4f" stroke-opacity=".6"/>' + '<path d="M70 90h100" stroke="#6fe3a8" stroke-width="3" opacity=".9"/><path d="M80 90 66 40h108l-14 50z" fill="#6fe3a8" opacity=".14"/>' + ring(120, 56, 18, 3) + '<circle cx="120" cy="56" r="4" fill="url(#v3gt)"/>');
  A.risk = S(floor() + shield(120, 82, 1.35));
  A.rewards = A.challenge = S(floor() + trophy(104, 70) + medal(168, 104, 16) + '<g filter="url(#v3sh)"><rect x="36" y="100" width="34" height="28" rx="3" fill="url(#v3g)"/><rect x="50" y="100" width="6" height="28" fill="#c0343e"/><path d="M53 100c-8-14-20-10-16-2zM53 100c8-14 20-10 16-2z" fill="#c0343e"/></g>');
  A.news = A.calendar = S(floor() + paper(66, 38, 84, 76) + '<g filter="url(#v3sh)"><rect x="150" y="62" width="44" height="50" rx="5" fill="url(#v3k)" stroke="url(#v3g)" stroke-width="2"/><rect x="150" y="62" width="44" height="12" rx="5" fill="url(#v3g)"/><path d="M158 84h8M172 84h8M158 94h8M172 94h8M158 104h8" stroke="url(#v3gt)" stroke-width="3" stroke-linecap="round"/></g>');
  A.forecast = S(floor() + blk(52, 44, 92, 70, 12) + '<rect x="58" y="52" width="80" height="14" fill="url(#v3g)"/>' + line("M62 100l20-14 18 8 22-24 14 8", "#6fe3a8", 3) + bar(158, 70, 12, 44) + bar(176, 56, 12, 58) + bar(194, 40, 12, 74));
  A.brief = S(floor() + '<g filter="url(#v3gl2)"><circle cx="120" cy="86" r="28" fill="url(#v3g)"/></g>' + '<path d="M120 36v-10M120 146v0M70 86H58M182 86h12M84 50l-8-8M156 50l8-8" stroke="url(#v3g)" stroke-width="4" stroke-linecap="round"/>' + '<path d="M48 114h144" stroke="#e9bf4f" stroke-width="3"/>' + bar(96, 106, 48, 14, 6, "url(#v3k)"));
  A.academy = A.courses = A.tools2 = S(floor() + book(54, 108, 132) + book(62, 94, 116) + book(48, 80, 124) + cap(112, 52) + screen(150, 30, 56, 38, candles(158, 38, 40, 24)));
  A.certs = S(floor() + '<g filter="url(#v3sh)"><rect x="46" y="36" width="116" height="80" rx="6" fill="#ece3cf"/><rect x="52" y="42" width="104" height="68" rx="3" fill="none" stroke="#b98b22" stroke-width="1.6"/><path d="M70 62h68M78 74h52M86 86h36" stroke="#6e4d0b" stroke-width="3" stroke-linecap="round"/></g>' + medal(168, 98, 20));
  A.path = S(floor() + line("M34 120C70 90 60 60 110 70s60-30 96-46", "#e9bf4f", 3.5) + '<g filter="url(#v3sh)"><circle cx="34" cy="120" r="9" fill="url(#v3gr)"/><circle cx="110" cy="70" r="9" fill="url(#v3g)"/><path d="M206 22v28" stroke="url(#v3g)" stroke-width="3"/><path d="M206 22l22 8-22 8z" fill="url(#v3rd)"/></g>');
  A.mentor = A.coach = S(floor() + ring(120, 78, 44, 6) + ring(120, 78, 26, 3) + '<g filter="url(#v3sh)"><path d="M120 78 156 40" stroke="url(#v3gt)" stroke-width="5" stroke-linecap="round"/><circle cx="120" cy="78" r="7" fill="url(#v3rd)"/></g>' + '<path d="M120 28v8M120 120v8M70 78h8M162 78h8" stroke="url(#v3g)" stroke-width="4" stroke-linecap="round"/>');
  A.plans = A.join = A.profile = S(floor() + '<g transform="rotate(-8 90 90)">' + card(40, 48, 120, 72, true) + '</g>' + '<g transform="rotate(7 160 90)">' + card(96, 40, 120, 72, false) + '</g>');
  A.partners = S(floor() + card(36, 52, 92, 62, false) + card(112, 40, 92, 62, true) + coins(190, 118, 3));
  A.copier = S(floor() + screen(36, 38, 90, 64, candles(44, 46, 74, 46)) + screen(118, 52, 90, 64, candles(126, 60, 74, 46)) + line("M104 118h40m-10-9 10 9-10 9", "#6fe3a8", 4));
  A.journal = S(floor() + '<g filter="url(#v3sh)"><rect x="66" y="30" width="96" height="100" rx="6" fill="url(#v3k)" stroke="url(#v3g)" stroke-width="2.4"/><rect x="66" y="30" width="16" height="100" rx="5" fill="url(#v3g)"/><path d="M96 56h52M96 72h52M96 88h34" stroke="url(#v3gt)" stroke-width="3.4" stroke-linecap="round" opacity=".8"/><path d="M104 108l8 8 18-20" stroke="#6fe3a8" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>' + '<g filter="url(#v3sh)"><path d="M178 128 206 52l8 4-24 78z" fill="url(#v3g)"/></g>');
  A.radar = S(floor() + '<g filter="url(#v3sh)"><ellipse cx="120" cy="96" rx="76" ry="30" fill="url(#v3k)" stroke="url(#v3g)" stroke-width="3"/></g>' + '<ellipse cx="120" cy="94" rx="52" ry="20" fill="none" stroke="#e9bf4f" stroke-opacity=".5"/><ellipse cx="120" cy="94" rx="26" ry="10" fill="none" stroke="#e9bf4f" stroke-opacity=".5"/><path d="M120 94 176 76" stroke="#6fe3a8" stroke-width="3"/><path d="M120 94 176 76l-6 24z" fill="#6fe3a8" opacity=".25"/><circle cx="150" cy="88" r="3.5" fill="#ff8d8d"/><circle cx="98" cy="100" r="3" fill="url(#v3gt)"/>');
  A.zones = S(floor() + '<g filter="url(#v3sh)"><rect x="40" y="38" width="160" height="26" rx="4" fill="url(#v3rd)" opacity=".55"/><rect x="40" y="92" width="160" height="26" rx="4" fill="url(#v3gr)" opacity=".55"/></g>' + line("M46 112l30-30 26 16 34-48 30 22 28-24", "url(#v3g)", 4));
  A.winrate = S(floor() + '<g filter="url(#v3sh)"><circle cx="120" cy="78" r="46" fill="none" stroke="#25221c" stroke-width="16"/><path d="M120 32a46 46 0 1 1-40 69" fill="none" stroke="url(#v3g)" stroke-width="16" stroke-linecap="round"/></g>' + txt(120, 88, "%", 30));
  A.indicators = S(floor() + wave(86, 20, 0, "url(#v3g)", 4) + wave(96, 14, 1.6, "#6fe3a8", 2.4) + bar(30, 110, 10, 18) + bar(46, 104, 10, 24) + bar(62, 114, 10, 14));
  A.lab = S(floor() + '<g filter="url(#v3sh)"><path d="M104 28h32v10h-5v30l36 52c4 6 0 12-8 12H81c-8 0-12-6-8-12l36-52V38h-5z" fill="url(#v3gl)" stroke="url(#v3g)" stroke-width="3"/><path d="M82 112h76l8 12c3 5 0 8-6 8H80c-6 0-9-3-6-8z" fill="url(#v3gr)"/></g>' + '<circle cx="108" cy="122" r="3" fill="#d8ffef"/><circle cx="130" cy="118" r="2.4" fill="#d8ffef"/>' + screen(176, 54, 44, 34, candles(180, 58, 36, 22)));
  A.tools = S(floor() + '<g filter="url(#v3sh)"><path d="M60 118 150 40" stroke="url(#v3g)" stroke-width="10" stroke-linecap="round"/><path d="M148 40a16 16 0 1 1 20 20l-8-4-4-8z" fill="url(#v3g)"/></g>' + '<g filter="url(#v3sh)"><rect x="150" y="88" width="42" height="34" rx="5" fill="url(#v3k)" stroke="url(#v3g)" stroke-width="2.2"/><path d="M158 98h26M158 106h26M158 114h14" stroke="url(#v3gt)" stroke-width="3" stroke-linecap="round"/></g>');
  A.live = S(floor() + '<g filter="url(#v3sh)"><rect x="50" y="52" width="100" height="68" rx="9" fill="url(#v3k)" stroke="url(#v3g)" stroke-width="3"/><path d="M150 76l44-22v70l-44-22z" fill="url(#v3g)"/><circle cx="68" cy="70" r="6" fill="url(#v3rd)"/></g>' + '<path d="M60 92l24-14 20 10 28-20" stroke="#6fe3a8" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>');
  A.support = A.help = S(floor() + headset(120, 62));
  A.inbox = S(floor() + '<g filter="url(#v3sh)"><rect x="52" y="52" width="136" height="76" rx="8" fill="url(#v3g)"/><path d="M54 56 120 100 186 56" fill="none" stroke="#6e4d0b" stroke-width="4"/><rect x="52" y="52" width="136" height="22" rx="8" fill="#fff" opacity=".22"/><circle cx="186" cy="52" r="12" fill="url(#v3rd)" stroke="#2a0f12" stroke-width="2"/></g>');
  A.settings = S(floor() + gear(104, 78, 30) + gear(158, 98, 18));
  A.marketing = S(floor() + '<g filter="url(#v3sh)"><path d="M56 70h34l62-34v100L90 100H56z" fill="url(#v3g)"/><rect x="62" y="100" width="22" height="30" rx="5" fill="url(#v3k)" stroke="url(#v3g)" stroke-width="2"/></g>' + line("M168 66c12 8 12 30 0 38M180 54c20 16 20 52 0 68", "#e9bf4f", 3.4));
  A.crm = S(floor() + '<g filter="url(#v3sh)"><circle cx="96" cy="64" r="18" fill="url(#v3g)"/><path d="M62 124c2-26 16-38 34-38s32 12 34 38z" fill="url(#v3g)"/><circle cx="156" cy="70" r="14" fill="url(#v3k)" stroke="url(#v3g)" stroke-width="3"/><path d="M130 124c2-20 12-30 26-30s24 10 26 30z" fill="url(#v3k)" stroke="url(#v3g)" stroke-width="3"/></g>');
  A.ops = S(floor() + shield(120, 82, 1.3).replace(/<path d="M-14 -4[^>]*>/, '<path d="M-26 0h14l6-14 10 28 8-18h18" fill="none" stroke="url(#v3gt)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>'));
  A.compliance = S(floor() + '<g filter="url(#v3sh)"><path d="M120 34v88" stroke="url(#v3g)" stroke-width="7"/><path d="M82 126h76" stroke="url(#v3g)" stroke-width="8" stroke-linecap="round"/><path d="M62 52h116" stroke="url(#v3g)" stroke-width="5" stroke-linecap="round"/><path d="M70 52 52 92a18 18 0 0 0 36 0zM170 52l-18 40a18 18 0 0 0 36 0z" fill="url(#v3g)"/></g>');

  function install() { var T = window.VXS_ART; if (!T) return; Object.keys(A).forEach(function (k) { T[k] = A[k]; }); }

  /* ---------- sidebar group icons (3D tiles) ---------- */
  var T48 = function (inner) {
    return '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="1.5" y="1.5" width="45" height="45" rx="13" fill="url(#v3k)" stroke="url(#v3g)" stroke-width="1.6"/><path d="M8 3h32a8 8 0 0 1 6 5v6C30 11 17 11 2 16V8a8 8 0 0 1 6-5z" fill="url(#v3gl)"/><g filter="url(#v3sh)">' + inner + '</g></svg>';
  };
  var GI = {
    home: T48('<path d="M24 9 8 22h5v15h22V22h5z" fill="url(#v3g)"/><rect x="20" y="27" width="8" height="10" rx="1.5" fill="#241a05"/>'),
    trade: T48('<path d="M13 12v5M13 31v5M24 9v5M24 29v8M35 14v4M35 32v4" stroke="#e9bf4f" stroke-width="2" stroke-linecap="round"/><rect x="9" y="17" width="8" height="14" rx="2" fill="url(#v3gr)"/><rect x="20" y="14" width="8" height="15" rx="2" fill="url(#v3rd)"/><rect x="31" y="18" width="8" height="14" rx="2" fill="url(#v3g)"/>'),
    analysis: T48('<circle cx="21" cy="21" r="11" fill="#0b0a08" fill-opacity=".6" stroke="url(#v3g)" stroke-width="4"/><path d="M29 29 39 39" stroke="url(#v3g)" stroke-width="5" stroke-linecap="round"/><path d="M15 25l4-5 4 3 5-7" fill="none" stroke="#6fe3a8" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>'),
    edu: T48('<path d="M24 10 5 20l19 10 19-10z" fill="url(#v3g)"/><path d="M13 25v8c6 5 16 5 22 0v-8l-11 5.5z" fill="#1b1710" stroke="url(#v3g)" stroke-width="1.4"/><path d="M41 21v11" stroke="#e9bf4f" stroke-width="2"/>'),
    me: T48('<circle cx="24" cy="17" r="7.5" fill="url(#v3g)"/><path d="M9 40c1-9 7-13 15-13s14 4 15 13z" fill="url(#v3g)"/><path d="M14 36c2-5 6-7 10-7" stroke="#fff" stroke-opacity=".35" stroke-width="2" fill="none"/>'),
    help: T48('<path d="M12 27v-4a12 12 0 0 1 24 0v4" fill="none" stroke="url(#v3g)" stroke-width="3.6" stroke-linecap="round"/><rect x="8.5" y="25" width="7" height="12" rx="3.4" fill="url(#v3g)"/><rect x="32.5" y="25" width="7" height="12" rx="3.4" fill="url(#v3g)"/><path d="M36 37c0 4-4 5-9 5" stroke="url(#v3g)" stroke-width="2.4" fill="none" stroke-linecap="round"/>'),
    ops: T48('<circle cx="24" cy="24" r="10" fill="url(#v3g)"/><circle cx="24" cy="24" r="4.4" fill="#1a1406"/><path d="M24 7v5M24 36v5M7 24h5M36 24h5M12 12l3.5 3.5M32.5 32.5 36 36M36 12l-3.5 3.5M15.5 32.5 12 36" stroke="url(#v3g)" stroke-width="3.2" stroke-linecap="round"/>')
  };
  var MAP = [[/الرئيسية|home/i, "home"], [/التداول|منصة/, "trade"], [/التحليل/, "analysis"], [/التعليم|الأكاديمية|التعلّم/, "edu"], [/حساب|صورتي|الحساب/, "me"], [/الدعم/, "help"], [/الإدارة|التشغيل/, "ops"]];
  function restore() {
    document.querySelectorAll(".vxgl[data-v3o]").forEach(function (el) { el.innerHTML = el.dataset.v3o; delete el.dataset.v3o; delete el.dataset.v3; });
  }
  function icons() {
    if (!internal()) { restore(); return; }
    document.querySelectorAll(".vxgl:not([data-v3])").forEach(function (el) {
      var host = el.closest(".vxg-h,button,a") || el.parentElement; var t = host ? (host.textContent || "") : "";
      var hit = MAP.filter(function (m) { return m[0].test(t); })[0];
      el.dataset.v3 = "1"; if (hit) { el.dataset.v3o = el.innerHTML; el.innerHTML = GI[hit[1]]; }
    });
  }

  /* ---------- run ---------- */
  function refresh() {
    document.querySelectorAll(".vxs-art").forEach(function (a) { var ph = a.closest(".hx-ph"); if (ph) delete ph.dataset.vxs; var b = a.parentElement; if (b && b.classList) b.classList.remove("vxs-has-art"); a.remove(); });
  }
  function run() { try { if (!internal()) { mode(); return; } defs(); install(); mode(); icons(); refresh(); if (window.VXS_after) { window.VXS_after(); setTimeout(window.VXS_after, 400); } } catch (e) { /* visual only */ } }
  document.addEventListener("visibilitychange", function () { document.documentElement.classList.toggle("vx3d-paused", document.hidden); });
  addEventListener("hashchange", function () { var was = document.body.classList.contains("vx3d"); mode(); if (!was && internal()) run(); setTimeout(icons, 400); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run); else run();
  [600, 1800, 4000].forEach(function (ms) { setTimeout(function () { try { icons(); } catch (e) {} }, ms); });
  window.VX3D = { art: A, icons: GI };
})();
