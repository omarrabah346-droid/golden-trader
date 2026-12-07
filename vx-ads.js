/* VEXORA ADS: يعرض الإعلانات المعتمدة فقط (الخادم يتحقق من الاعتماد والعقد والتواريخ) ويتتبع المشاهدات والنقرات الحقيقية.
   لا شيء يظهر إن لم يوجد إعلان معتمد. لا تتبع لبيانات شخصية: معرّف عشوائي محلي فقط. */
(function () {
  "use strict";
  var CFG = { URL: "https://rczvkpzxkwxzoivyiblo.supabase.co", KEY: "sb_publishable_S4Huon2QXOIltvxoFIDdXQ_h79LR245" };
  if (window.VX_BIZ_CFG) CFG = Object.assign(CFG, window.VX_BIZ_CFG);
  var page = (location.pathname.split("/").pop() || "index.html").toLowerCase();
  function slotFor() {
    if (/arena/.test(page)) return /^#\/match\//.test(location.hash) ? "arena_match" : "arena_home";
    if (/^app/.test(page)) return "home_banner";
    if (/^(index|)(\.html)?$/.test(page)) return "academy_banner";
    return null;
  }
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  function vid() { try { var v = localStorage.getItem("vxad_v"); if (!v) { v = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()).replace(/-/g, ""); localStorage.setItem("vxad_v", v); } return v; } catch (e) { return "anon" + String(Math.random()).slice(2, 14); } }
  (function(){var s=document.createElement('style');s.textContent=".vxad{display:block;margin:12px auto;max-width:1180px;border:1px solid var(--line,rgba(212,175,55,.22));border-radius:14px;overflow:hidden;background:#0d0e13;position:relative} .vxad a,.vxad .in{display:block}.vxad img,.vxad video{display:block;width:100%;max-height:220px;object-fit:contain;background:#000} .vxad .tag{position:absolute;top:6px;inset-inline-start:8px;font-size:10px;background:rgba(0,0,0,.65);color:#d4af37;border-radius:999px;padding:1px 8px;letter-spacing:.04em;z-index:2} .vxad.logo img{max-height:90px;object-fit:contain;padding:8px;background:#fff}";document.head.appendChild(s);})();
  var sb, cur = null, box = null, io = null;
  function track(id, kind) { try { sb.rpc("biz_track", { p_ad: id, p_kind: kind, p_visitor: vid() }).then(function () { }, function () { }); } catch (e) { } }
  function host() {
    if (box && document.body.contains(box)) return box;
    box = document.createElement("div"); box.id = "vxad-host"; box.setAttribute("role", "complementary"); box.setAttribute("aria-label", "إعلان برعاية");
    var anchor = document.querySelector("#view") || document.querySelector("main") || document.querySelector("#gmain,.gmain,#app,.gwrap");
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(box, anchor); else document.body.insertBefore(box, document.body.firstChild);
    return box;
  }
  /* فيديو الإعلان لا يُحمَّل ولا يُشغَّل إلا عند ظهوره على الشاشة، ويتوقف عند الخروج منها (يوفّر نقل البيانات).
     وضع توفير البيانات أو تقليل الحركة: يبقى ساكناً بأزرار تحكم ولا يُحمَّل قبل ضغط المستخدم. */
  function lazyVideo(v) {
    if (!v) return;
    var calm = (navigator.connection && navigator.connection.saveData) || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
    if (calm || !("IntersectionObserver" in window)) { v.controls = true; v.src = v.getAttribute("data-src"); return; }
    var vo = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting && !document.hidden) { if (!v.src) v.src = v.getAttribute("data-src"); var p = v.play(); if (p && p.catch) p.catch(function () { }); }
        else if (v.src) v.pause();
      });
    }, { threshold: 0.4 });
    vo.observe(v);
  }
  async function load() {
    var slot = slotFor(); if (!slot || !window.supabase) return;
    if (!sb) sb = window.supabase.createClient(CFG.URL, CFG.KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
    var r = await sb.rpc("biz_ads_for", { p_slot: slot });
    var ad = r.data && r.data[0];
    if (!ad) { if (box) box.innerHTML = ""; cur = null; return; }
    if (cur === ad.id) return; cur = ad.id;
    var media = ad.media_type === "video" ? '<video data-src="' + esc(ad.media_url) + '" muted playsinline loop preload="none"></video>' : '<img src="' + esc(ad.media_url) + '" alt="' + esc(ad.alt_text || ad.title) + '" loading="lazy">';
    var inner = /^https:\/\//.test(ad.click_url || "") ? '<a href="' + esc(ad.click_url) + '" target="_blank" rel="noopener sponsored nofollow">' + media + "</a>" : '<div class="in">' + media + "</div>";
    var el = host(); el.innerHTML = '<div class="vxad ' + (ad.media_type === "logo" ? "logo" : "") + '"><span class="tag">إعلان · ' + esc(ad.sponsor) + "</span>" + inner + "</div>";
    var node = el.firstChild, a = node.querySelector("a"); if (a) a.addEventListener("click", function () { track(ad.id, "click"); });
    lazyVideo(node.querySelector("video"));
    if (io) io.disconnect(); var t = 0;
    if ("IntersectionObserver" in window) { io = new IntersectionObserver(function (es) { es.forEach(function (e) { clearTimeout(t); if (e.isIntersecting) t = setTimeout(function () { track(ad.id, "view"); io.disconnect(); }, 1000); }); }, { threshold: 0.5 }); io.observe(node); } else setTimeout(function () { track(ad.id, "view"); }, 1500);
  }
  function go() { load().catch(function () { }); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(go, 400); }); else setTimeout(go, 400);
  window.addEventListener("hashchange", function () { cur = null; go(); });
})();
