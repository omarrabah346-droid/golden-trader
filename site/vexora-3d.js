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
    '<radialGradient id="v3gs" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fffbe6"/><stop offset=".35" stop-color="#f0cf72"/><stop offset=".75" stop-color="#a97a1a"/><stop offset="1" stop-color="#5c3f08"/></radialGradient>' +
    '<linearGradient id="v3e" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9ffe0"/><stop offset=".35" stop-color="#2fd18a"/><stop offset="1" stop-color="#05603f"/></linearGradient>' +
    '<linearGradient id="v3r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffc2b8"/><stop offset=".35" stop-color="#ef4b3c"/><stop offset="1" stop-color="#7a110c"/></linearGradient>' +
    '<linearGradient id="v3d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a4234"/><stop offset="1" stop-color="#14110b"/></linearGradient>' +
    '<filter id="v3gw" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="3.2"/></filter>' +
    '</defs></svg>';
  function defs() {
    if (document.getElementById("vx3dDefs")) return;
    var d = document.createElement("div"); d.id = "vx3dDefs"; d.setAttribute("aria-hidden", "true"); d.innerHTML = DEFS; document.body.appendChild(d);
  }

  /* أيقونات ذهبية مجسّمة (بدون إطار): تدرّج معدني + لمعة علوية + ظل */
  var I = function (inner) { return '<svg viewBox="0 0 48 48" aria-hidden="true"><g filter="url(#v3sh)">' + inner + '</g></svg>'; };
  var HL = 'fill="#fff" opacity=".4"';
  var G='fill="url(#v3g)"',E='fill="url(#v3e)"',R='fill="url(#v3r)"',D='fill="url(#v3d)"';
  var GI = {
    /* الرئيسية: بيت معدني بباب زمردي */
    home: I('<path d="M24 4 2.5 22.5h6V42h31V22.5h6z" ' + G + '/><path d="M24 4 2.5 22.5h6L24 9.5l15.5 13h6z" fill="#fff6d2" opacity=".55"/><rect x="9" y="22" width="30" height="3" fill="#6e4d0b" opacity=".45"/><rect x="18.5" y="27" width="11" height="15" rx="2" ' + E + '/><circle cx="27" cy="35" r="1.1" fill="#fff"/><rect x="11" y="27" width="4.5" height="5" rx="1" ' + D + '/><rect x="32.5" y="27" width="4.5" height="5" rx="1" ' + D + '/>'),
    /* التداول: شموع خضراء/حمراء بإطار ذهبي */
    trade: I('<rect x="3" y="3" width="42" height="42" rx="10" ' + D + ' stroke="url(#v3g)" stroke-width="2.6"/><path d="M13 9v6M13 31v6M24 8v5M24 33v7M35 11v5M35 32v5" stroke="url(#v3g)" stroke-width="2.4" stroke-linecap="round"/><rect x="9" y="15" width="8" height="16" rx="2" ' + E + '/><rect x="20" y="13" width="8" height="20" rx="2" ' + R + '/><rect x="31" y="16" width="8" height="15" rx="2" ' + E + '/><rect x="10" y="16" width="2.4" height="13" rx="1.2" fill="#fff" opacity=".5"/><rect x="21" y="14" width="2.4" height="17" rx="1.2" fill="#fff" opacity=".45"/><rect x="32" y="17" width="2.4" height="12" rx="1.2" fill="#fff" opacity=".5"/>'),
    /* التحليل: عدسة مكبّرة بمنحنى زمردي */
    analysis: I('<path d="M30 31 43 44" stroke="url(#v3g)" stroke-width="8" stroke-linecap="round"/><circle cx="20" cy="20" r="15" ' + G + '/><circle cx="20" cy="20" r="10.5" fill="#15110a"/><circle cx="20" cy="20" r="10.5" fill="url(#v3gs)" opacity=".16"/><path d="M12 25l5-6 4 3 7-9" fill="none" stroke="url(#v3e)" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="28" cy="13" r="2.4" fill="#7dffc4"/><path d="M9 14a12 12 0 0 1 11-7" stroke="#fff" stroke-opacity=".7" stroke-width="2.2" fill="none" stroke-linecap="round"/>'),
    /* التعليم: قبعة تخرج ذهبية وكتاب */
    edu: I('<path d="M5 33 24 28l19 5v8L24 46 5 41z" ' + D + ' stroke="url(#v3g)" stroke-width="2"/><path d="M24 28v18" stroke="url(#v3g)" stroke-width="2"/><path d="M24 4 2 15l22 11 22-11z" ' + G + '/><path d="M24 4 2 15l22 11z" fill="#fff6d2" opacity=".45"/><path d="M11 21v8c8 5 18 5 26 0v-8l-13 6z" ' + G + '/><path d="M44 16v13" stroke="url(#v3g)" stroke-width="2.6" stroke-linecap="round"/><circle cx="44" cy="32" r="3" ' + E + '/>'),
    /* حسابي: درع مع شخص */
    me: I('<path d="M24 3 6 9v14c0 11 7.5 18.5 18 22 10.5-3.5 18-11 18-22V9z" ' + G + '/><path d="M24 3 6 9v14c0 3 .6 5.6 1.600 8L24 10z" fill="#fff6d2" opacity=".4"/><path d="M24 7 10 11.600V23c0 8.800 5.600 15 14 18.200 8.400-3.200 14-9.400 14-18.200V11.600z" ' + D + '/><circle cx="24" cy="19" r="5.600" ' + G + '/><path d="M13.500 33c1.500-6 5.500-8.500 10.500-8.500s9 2.500 10.500 8.500c-3 3.600-6.600 5.400-10.500 6.600-3.900-1.200-7.500-3-10.500-6.600z" ' + G + '/>'),
    /* الدعم: سماعة مع شارة خضراء */
    help: I('<path d="M8 28v-4a16 16 0 0 1 32 0v4" fill="none" stroke="url(#v3g)" stroke-width="5.400" stroke-linecap="round"/><rect x="3.500" y="25" width="11" height="17" rx="5.500" ' + G + '/><rect x="33.500" y="25" width="11" height="17" rx="5.500" ' + G + '/><rect x="6.500" y="28.500" width="5" height="10" rx="2.500" ' + D + '/><rect x="36.500" y="28.500" width="5" height="10" rx="2.500" ' + D + '/><path d="M39 42c0 4-5 5-12 5" fill="none" stroke="url(#v3g)" stroke-width="3" stroke-linecap="round"/><circle cx="24" cy="46" r="3.200" ' + E + '/>'),
    /* الإدارة: ترس معدني بمحور داكن */
    ops: I('<path d="M21 3h6l1 5.200 3.600 1.500 4.400-3 4.200 4.200-3 4.400L38.700 19l5.300 1v6l-5.300 1-1.500 3.600 3 4.400-4.200 4.200-4.400-3L28 38.200 27 43.500h-6L20 38.200l-3.600-1.500-4.400 3-4.200-4.200 3-4.400L9.300 27 4 26v-6l5.300-1 1.500-3.600-3-4.400 4.200-4.200 4.400 3L20 8.200z" ' + G + '/><path d="M21 3h6l1 5.200L20 8.200z" fill="#fff6d2" opacity=".5"/><circle cx="24" cy="23" r="9.500" ' + D + ' stroke="url(#v3g)" stroke-width="1.800"/><circle cx="24" cy="23" r="4.600" ' + E + '/><circle cx="22.400" cy="21.400" r="1.500" fill="#fff" opacity=".8"/>')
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
