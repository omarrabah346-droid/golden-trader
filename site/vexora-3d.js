/* VEXORA 3D · خلفيات الصفحات الداخلية + أيقونات القائمة الجانبية (بصري فقط).
   يضيف body.vx3d على الصفحات الداخلية فقط (لا الرئيسية)، ويستبدل أيقونات المجموعات بأيقونات ذهبية 3D.
   لا طلبات شبكة، لا بيانات، لا معالجات أحداث موجودة تُمَس. */
(function () {
  "use strict";
  var INTERNAL = /^(app|arena|business|growth|partners|challenge|clips|quiz|live|sponsors|u|verify)(\.html)?$/;
  function internal() {
    var p = location.pathname.split("/").pop() || "index.html";
    if (INTERNAL.test(p)) return true;
    if (/^(index(\.html)?|)$/.test(p)) { var h = (location.hash || "").replace(/^#\/?/, ""); return h !== "" && h !== "home"; }
    return false;
  }
  function mode() { document.body.classList.toggle("vx3d", internal()); }

  var DEFS = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
    '<linearGradient id="v3g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3c8"/><stop offset=".3" stop-color="#ecc968"/><stop offset=".65" stop-color="#b98b22"/><stop offset="1" stop-color="#6e4d0b"/></linearGradient>' +
    '<linearGradient id="v3gt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffbe6"/><stop offset="1" stop-color="#e2b955"/></linearGradient>' +
    '<filter id="v3sh" x="-25%" y="-25%" width="160%" height="170%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="1.4" result="b"/><feSpecularLighting in="b" surfaceScale="5" specularConstant="1.15" specularExponent="22" lighting-color="#fff4cf" result="sp"><fePointLight x="10" y="-6" z="60"/></feSpecularLighting><feComposite in="sp" in2="SourceAlpha" operator="in" result="spc"/><feComposite in="SourceGraphic" in2="spc" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="lit"/><feDropShadow in="lit" dx="0" dy="2.6" stdDeviation="1.8" flood-color="#000" flood-opacity=".8"/></filter>' +
    '<filter id="v3gw" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="3.2"/></filter>' +
    '</defs></svg>';
  function defs() {
    if (document.getElementById("vx3dDefs")) return;
    var d = document.createElement("div"); d.id = "vx3dDefs"; d.setAttribute("aria-hidden", "true"); d.innerHTML = DEFS; document.body.appendChild(d);
  }

  /* أيقونات ذهبية مجسّمة (بدون إطار): تدرّج معدني + لمعة علوية + ظل */
  var I = function (inner) { return '<svg viewBox="0 0 48 48" aria-hidden="true"><g filter="url(#v3sh)">' + inner + '</g></svg>'; };
  var HL = 'fill="#fff" opacity=".4"';
  var GI = {
    home: I('<path d="M24 5 3.5 23h6.5v18h28V23h6.5z" fill="url(#v3g)"/><path d="M24 5 3.5 23h6.5L24 10.6 38 23h6.5z" fill="#fff6d2" opacity=".5"/><rect x="19.5" y="28" width="9" height="13" rx="1.5" fill="#241a05"/>'),
    trade: I('<path d="M11 6v6M11 33v8M24 4v6M24 31v11M37 8v6M37 33v8" stroke="url(#v3g)" stroke-width="3" stroke-linecap="round"/><rect x="6" y="12" width="10" height="21" rx="2.4" fill="url(#v3g)"/><rect x="19" y="10" width="10" height="21" rx="2.4" fill="url(#v3g)"/><rect x="32" y="14" width="10" height="19" rx="2.4" fill="url(#v3g)"/><rect x="7" y="13" width="3" height="19" rx="1.5" ' + HL + '/><rect x="20" y="11" width="3" height="19" rx="1.5" ' + HL + '/><rect x="33" y="15" width="3" height="17" rx="1.5" ' + HL + '/>'),
    analysis: I('<circle cx="20" cy="20" r="13" fill="#0b0a08" fill-opacity=".55" stroke="url(#v3g)" stroke-width="5"/><path d="M30 30 42 42" stroke="url(#v3g)" stroke-width="6.5" stroke-linecap="round"/><path d="M12.5 24l5-6 4.5 3.5 6-8" fill="none" stroke="url(#v3gt)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 12a11 11 0 0 1 13-3" stroke="#fff" stroke-opacity=".5" stroke-width="2" fill="none" stroke-linecap="round"/>'),
    edu: I('<path d="M24 6 3 17l21 11 21-11z" fill="url(#v3g)"/><path d="M24 6 3 17l21 11z" fill="#fff6d2" opacity=".4"/><path d="M12 23v10c7 6.5 17 6.5 24 0V23l-12 6z" fill="url(#v3g)"/><path d="M43 18v14" stroke="url(#v3g)" stroke-width="2.6" stroke-linecap="round"/><circle cx="43" cy="35" r="3" fill="url(#v3g)"/>'),
    me: I('<circle cx="24" cy="15" r="9.5" fill="url(#v3g)"/><path d="M5 43c1.5-11 8.5-16 19-16s17.5 5 19 16z" fill="url(#v3g)"/><path d="M19 9a8 8 0 0 1 9-1.5" stroke="#fff" stroke-opacity=".5" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M10 38c2-6 7-9 13-9" stroke="#fff" stroke-opacity=".3" stroke-width="2.4" fill="none" stroke-linecap="round"/>'),
    help: I('<path d="M8 29v-5a16 16 0 0 1 32 0v5" fill="none" stroke="url(#v3g)" stroke-width="5" stroke-linecap="round"/><rect x="4" y="27" width="10" height="16" rx="5" fill="url(#v3g)"/><rect x="34" y="27" width="10" height="16" rx="5" fill="url(#v3g)"/><path d="M38 42c0 4-5 5-12 5" fill="none" stroke="url(#v3g)" stroke-width="3.2" stroke-linecap="round"/><rect x="21" y="44.5" width="8" height="4.2" rx="2.1" fill="url(#v3g)"/>'),
    ops: I('<circle cx="24" cy="24" r="12" fill="url(#v3g)"/><circle cx="24" cy="24" r="5.2" fill="#1a1406"/><path d="M24 4v7M24 37v7M4 24h7M37 24h7M9.8 9.8l5 5M33.2 33.2l5 5M38.2 9.8l-5 5M14.8 33.2l-5 5" stroke="url(#v3g)" stroke-width="4.4" stroke-linecap="round"/>')
  };
  var MAP = [[/الرئيسية/, "home"], [/التداول|منصة/, "trade"], [/التحليل/, "analysis"], [/التعليم|الأكاديمية|التعلّم/, "edu"], [/حساب|الحساب/, "me"], [/الدعم/, "help"], [/الإدارة|التشغيل/, "ops"]];

  function restore() {
    document.querySelectorAll(".vxgl[data-v3o]").forEach(function (el) { el.innerHTML = el.dataset.v3o; delete el.dataset.v3o; delete el.dataset.v3; });
  }
  function icons() {
    if (!internal()) { restore(); return; }
    defs(); homeIcon();
    document.querySelectorAll(".vxgl:not([data-v3])").forEach(function (el) {
      var host = el.closest(".vxg-h,button,a") || el.parentElement; var t = host ? (host.textContent || "") : "";
      var hit = MAP.filter(function (m) { return m[0].test(t); })[0];
      el.dataset.v3 = "1"; if (hit) { el.dataset.v3o = el.innerHTML; el.innerHTML = GI[hit[1]]; }
    });
  }
  function homeIcon() {
    var a = document.querySelector('#gside .gi[data-g="h:"]'); if (!a || a.closest(".vxg")) return;
    var g = a.querySelector(".gic"); if (!g || g.dataset.v3) return;
    g.dataset.v3 = "1"; g.dataset.v3o = g.innerHTML; g.classList.add("vxgl"); g.innerHTML = GI.home;
  }
  function run() { try { mode(); icons(); } catch (e) { /* بصري فقط */ } }

  document.addEventListener("visibilitychange", function () { document.documentElement.classList.toggle("vx3d-paused", document.hidden); });
  addEventListener("hashchange", function () { run(); setTimeout(icons, 400); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run); else run();
  [600, 1800, 4000].forEach(function (ms) { setTimeout(function () { try { icons(); } catch (e) {} }, ms); });
})();
