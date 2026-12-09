/* VEXORA — التقاط UTM (للصفحات العامة فقط)
 * - يحفظ مصدر الزيارة بـ sessionStorage فقط (يختفي بإغلاق التبويب)، وما يرسله لأي جهة.
 * - ما يلمس أبداً مفاتيح الإحالة والحملات والفريق: vx_c / vx_p / vx_t ولا marketing-attribution.js.
 * - البارامترات تتنظف وتنحصر بأنماط آمنة؛ أي قيمة غريبة تنتجاهل.
 */
(function () {
  "use strict";
  if (window.VexoraUTM) return;
  var KEY = "vx_utm", OK = /^[a-z0-9][a-z0-9_.\-+ ]{0,59}$/i;
  var ALIAS = { fb: "facebook", facebook: "facebook", meta: "facebook", ig: "instagram", instagram: "instagram", tiktok: "tiktok", tt: "tiktok", telegram: "telegram", tg: "telegram", youtube: "youtube", yt: "youtube", google: "google", whatsapp: "whatsapp", wa: "whatsapp" };
  var HOSTS = [[/(^|\.)facebook\.com$|(^|\.)fb\.com$/, "facebook"], [/(^|\.)instagram\.com$/, "instagram"], [/(^|\.)tiktok\.com$/, "tiktok"], [/(^|\.)t\.me$|(^|\.)telegram\.(org|me)$/, "telegram"], [/(^|\.)youtube\.com$|(^|\.)youtu\.be$/, "youtube"], [/(^|\.)google\./, "google"]];
  function val(p, k) { var v = p.get(k); return v && OK.test(v) ? v.toLowerCase().trim() : ""; }
  function fromReferrer() {
    try {
      if (!document.referrer) return "";
      var h = new URL(document.referrer).hostname;
      if (h === location.hostname) return "";
      for (var i = 0; i < HOSTS.length; i++) if (HOSTS[i][0].test(h)) return HOSTS[i][1];
    } catch (e) {}
    return "";
  }
  function capture() {
    var p = new URLSearchParams(location.search), o = {};
    var s = val(p, "utm_source"), m = val(p, "utm_medium"), c = val(p, "utm_campaign"), ct = val(p, "utm_content"), tm = val(p, "utm_term");
    if (s) o.source = ALIAS[s] || s;
    if (m) o.medium = m;
    if (c) o.campaign = c;
    if (ct) o.content = ct;
    if (tm) o.term = tm;
    if (!o.source) { var r = fromReferrer(); if (r) { o.source = r; if (!o.medium) o.medium = "referral"; } }
    if (!Object.keys(o).length) return;
    // أول لمسة بالجلسة تبقى، إلا إذا وصلت حملة UTM صريحة جديدة
    try {
      var old = JSON.parse(sessionStorage.getItem(KEY) || "null");
      if (old && !(s || c)) return;
      o.landing = location.pathname.slice(0, 80);
      o.at = Date.now();
      sessionStorage.setItem(KEY, JSON.stringify(o));
    } catch (e) {}
  }
  capture();
  window.VexoraUTM = { get: function () { try { return JSON.parse(sessionStorage.getItem(KEY) || "null"); } catch (e) { return null; } } };
})();
