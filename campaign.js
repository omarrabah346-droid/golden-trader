/* VEXORA — THE NEW ERA: نافذة إعلانية + بنر + لوحة المالك. لا يظهر شيء للطلاب إلا إذا فعّل المالك الحملة. */
(function () {
  "use strict";
  var URL_ = "https://rczvkpzxkwxzoivyiblo.supabase.co", KEY = "sb_publishable_S4Huon2QXOIltvxoFIDdXQ_h79LR245", SLUG = "arena_new_era";
  var sb = null, uid = null, ann = null, isOwner = false;
  var PREVIEW = {
    slug: SLUG, title: "VEXORA — THE NEW ERA",
    body: "بطولة المتداولين الكبرى VEXORA ARENA تبدأ قريباً. الجائزة المستهدفة: 5,000 دولار أمريكي. سيتم الإعلان عن الموعد وشروط المشاركة والجائزة النهائية بعد اعتمادها.",
    img_url: "https://rczvkpzxkwxzoivyiblo.supabase.co/storage/v1/object/public/campaign/VEXORA_ARENA_5000_1200.jpg",
    cta_text: "عرض التفاصيل", cta_link: "#news"
  };
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function css() {
    if (document.getElementById("vxcCss")) return;
    var s = document.createElement("style"); s.id = "vxcCss";
    s.textContent = ".vxc-ov{position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.78);display:flex;align-items:center;justify-content:center;padding:14px;direction:rtl}" +
      ".vxc-bx{width:100%;max-width:560px;max-height:92vh;overflow:auto;background:#0b0b0b;border:1px solid #8a6a12;border-radius:16px;box-shadow:0 12px 40px rgba(0,0,0,.7)}" +
      ".vxc-bx img{display:block;width:100%;height:auto}.vxc-tx{padding:14px 16px;color:#e6e6e6;font-size:15px;line-height:1.8}" +
      ".vxc-tx b{display:block;color:#f5d76e;font-size:18px;margin-bottom:4px}.vxc-bt{display:flex;gap:10px;padding:0 16px 16px}" +
      ".vxc-bt button{flex:1;padding:12px;border-radius:10px;font:600 14px/1 inherit;cursor:pointer;border:1px solid #8a6a12}" +
      ".vxc-go{background:#d4af37;color:#1a1405}.vxc-x{background:transparent;color:#d4af37}" +
      ".vxc-bn{grid-column:1/-1;align-self:start;width:100%;box-sizing:border-box;position:relative;margin:0 0 14px;border:1px solid #8a6a12;border-radius:14px;overflow:hidden;background:#0b0b0b;direction:rtl}" +
      ".vxc-bn img{display:block;width:100%;height:auto;max-height:340px;object-fit:contain;background:#000}.vxc-bn p{margin:0;padding:10px 14px;color:#f5d76e;font-weight:600;font-size:14px;text-align:center}" +
      ".vxc-bn button.vxc-cl{position:absolute;top:8px;left:8px;width:30px;height:30px;border-radius:50%;border:1px solid #8a6a12;background:rgba(0,0,0,.7);color:#f5d76e;cursor:pointer}" +
      ".vxc-pn{border:1px solid #8a6a12;border-radius:14px;padding:14px;background:#0b0b0b;color:#e6e6e6;direction:rtl}" +
      ".vxc-pn h3{margin:0 0 8px;color:#f5d76e}.vxc-pn .vxc-g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:8px 0}" +
      ".vxc-pn .vxc-g div{background:#15120a;border:1px solid #2a2415;border-radius:10px;padding:8px;font-size:13px}.vxc-pn .vxc-g b{display:block;font-size:18px;color:#f5d76e}" +
      ".vxc-pn .vxc-r{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.vxc-pn .vxc-r button{padding:9px 12px;border-radius:10px;border:1px solid #8a6a12;background:#15120a;color:#f5d76e;cursor:pointer;font:600 13px/1 inherit}";
    document.head.appendChild(s);
  }
  function say(t) {
    var d = el("div", "", t); d.style.cssText = "position:fixed;bottom:18px;left:50%;transform:translateX(-50%);z-index:100001;background:#15120a;color:#f5d76e;border:1px solid #8a6a12;border-radius:10px;padding:12px 18px;font:600 14px/1.5 inherit;direction:rtl";
    document.body.appendChild(d); setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 4000);
  }
  function ask(msg, yes, fn) {
    css(); var ov = el("div", "vxc-ov"), bx = el("div", "vxc-bx"), tx = el("div", "vxc-tx", msg), bt = el("div", "vxc-bt");
    var y = el("button", "vxc-go", yes), n = el("button", "vxc-x", "إلغاء"); y.type = n.type = "button";
    function close() { if (ov.parentNode) ov.parentNode.removeChild(ov); }
    y.onclick = function () { close(); fn(); }; n.onclick = close;
    bt.appendChild(y); bt.appendChild(n); bx.appendChild(tx); bx.appendChild(bt); ov.appendChild(bx); document.body.appendChild(ov);
  }
  function popup(a, preview) {
    css();
    if (document.getElementById("vxcOv")) return;
    var ov = el("div", "vxc-ov"); ov.id = "vxcOv"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true");
    var bx = el("div", "vxc-bx"), im = el("img"); im.src = a.img_url; im.alt = a.title; bx.appendChild(im);
    var tx = el("div", "vxc-tx"), tt = el("b", "", a.title); tx.appendChild(tt); tx.appendChild(document.createTextNode(a.body)); bx.appendChild(tx);
    var bt = el("div", "vxc-bt"), go = el("button", "vxc-go", a.cta_text || "عرض التفاصيل"), x = el("button", "vxc-x", "إغلاق");
    go.type = x.type = "button";
    function close(rec) {
      if (ov.parentNode) ov.parentNode.removeChild(ov);
      if (!preview && rec) { try { localStorage.setItem("vx_ann_" + a.slug + "_" + uid, "1"); } catch (e) {} try { sb.rpc("announce_seen", { p_slug: a.slug, p_closed: true }); } catch (e) {} }
    }
    x.onclick = function () { close(true); };
    go.onclick = function () { close(true); if (a.cta_link) location.hash = String(a.cta_link).replace(/^#?/, "#"); };
    ov.addEventListener("click", function (e) { if (e.target === ov) close(true); });
    bt.appendChild(go); bt.appendChild(x); bx.appendChild(bt); ov.appendChild(bx); document.body.appendChild(ov);
    if (!preview) { try { sb.rpc("announce_seen", { p_slug: a.slug, p_closed: false }); } catch (e) {} }
  }
  function banner(a, preview) {
    css();
    if (document.getElementById("vxcBn")) return;
    try { if (!preview && sessionStorage.getItem("vx_bn_" + a.slug)) return; } catch (e) {}
    var host = document.getElementById("vxsHome") || document.getElementById("v2Dash");
    if (!host) return;
    var b = el("div", "vxc-bn"); b.id = "vxcBn";
    var im = el("img"); im.src = a.img_url; im.alt = a.title; b.appendChild(im);
    b.appendChild(el("p", "", "البطولة تبدأ قريباً"));
    var c = el("button", "vxc-cl", "✕"); c.type = "button"; c.setAttribute("aria-label", "إغلاق");
    c.onclick = function () { if (b.parentNode) b.parentNode.removeChild(b); try { sessionStorage.setItem("vx_bn_" + a.slug, "1"); } catch (e) {} };
    b.appendChild(c);
    host.insertBefore(b, host.firstChild);
  }
  function run() {
    sb.from("announcements").select("*").eq("active", true).limit(1).then(function (r) {
      var a = r && r.data && r.data[0]; ann = a || null;
      var old = document.getElementById("vxcBn"); if (!a) { if (old) old.parentNode.removeChild(old); return; }
      if (a.home_banner) { banner(a, false); setTimeout(function () { banner(a, false); }, 2500); }
      var seen = false; try { seen = localStorage.getItem("vx_ann_" + a.slug + "_" + uid) === "1"; } catch (e) {}
      if (!seen) popup(a, false);
    });
  }
  function panel(st) {
    var host = document.getElementById("adminView"); if (!host) return;
    css();
    var p = document.getElementById("vxcPn");
    if (!p) { p = el("section", "vxc-pn"); p.id = "vxcPn"; host.insertBefore(p, host.firstChild); }
    p.textContent = "";
    p.appendChild(el("h3", "", "حملة VEXORA — THE NEW ERA"));
    p.appendChild(el("div", "", "حالة الإعلان داخل المنصة: " + (st.active ? "منشور" : "غير منشور") + " · تيليجرام: " + (st.telegram === "posted" ? "تم النشر" : "بانتظار نشرك")));
    var g = el("div", "vxc-g");
    [["الطلاب المستهدفون بالبريد", st.targets], ["ألغوا الاشتراك", st.optout], ["بريد مرسل (ناجح)", st.mail_sent], ["بريد فاشل", st.mail_failed], ["شاهدوا النافذة", st.popup_viewed], ["أغلقوا النافذة", st.popup_closed]].forEach(function (z) {
      var d = el("div", "", z[0]); d.insertBefore(el("b", "", String(z[1])), d.firstChild); g.appendChild(d);
    });
    p.appendChild(g);
    var r = el("div", "vxc-r");
    function btn(t, f) { var b = el("button", "", t); b.type = "button"; b.onclick = f; r.appendChild(b); }
    btn("معاينة النافذة", function () { popup(PREVIEW, true); });
    btn("معاينة البنر", function () { var o = document.getElementById("vxcBn"); if (o) o.parentNode.removeChild(o); banner(PREVIEW, true); say("ظهر البنر أعلى الصفحة الرئيسية"); });
    btn(st.active ? "إيقاف الحملة" : "نشر داخل المنصة", function () {
      var act = function () {
        sb.rpc(st.active ? "admin_announce_stop" : "admin_announce_publish", { p_slug: SLUG }).then(function (x) {
          if (x.error) { say(x.error.message); return; }
          say(st.active ? "تم إيقاف الحملة" : "تم النشر للطلاب"); load();
        });
      };
      ask(st.active ? "إيقاف الحملة وإخفاء النافذة والبنر عن الطلاب؟" : "سيظهر الإعلان لكل الطلاب (نافذة وبنر وإشعار في الجرس). متأكد؟", st.active ? "نعم، أوقف" : "نعم، انشر للجميع", act);
    });
    btn(st.telegram === "posted" ? "إلغاء علامة تيليجرام" : "تم نشره على تيليجرام", function () {
      sb.rpc("admin_announce_telegram", { p_slug: SLUG, p_status: st.telegram === "posted" ? "pending" : "posted" }).then(function () { load(); });
    });
    btn("تحديث الأرقام", load);
    p.appendChild(r);
  }
  function load() { sb.rpc("admin_campaign_stats", { p_slug: SLUG }).then(function (x) { if (x && !x.error && x.data) { isOwner = true; panel(x.data); } }); }
  function start() {
    if (!window.supabase) return;
    sb = window.supabase.createClient(URL_, KEY, { auth: { autoRefreshToken: false, persistSession: true, detectSessionInUrl: false } });
    sb.auth.getSession().then(function (r) {
      var s = r && r.data && r.data.session; if (!s) return; uid = s.user.id; run(); load();
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(start, 800); });
  else setTimeout(start, 800);
})();
