/* VEXORA 3D · خلفيات الصفحات الداخلية  (بصري فقط).
   يضيف body.vx3d على الصفحات الداخلية فقط (لا الرئيسية). لا يمس القائمة الجانبية.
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

  function run() { try { mode(); } catch (e) { /* بصري فقط */ } }

  document.addEventListener("visibilitychange", function () { document.documentElement.classList.toggle("vx3d-paused", document.hidden); });
  addEventListener("hashchange", run);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run); else run();
})();
