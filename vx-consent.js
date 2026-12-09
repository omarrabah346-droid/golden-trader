/* VEXORA — موافقة الكوكيز + بنية Meta Pixel (مغلقة افتراضياً)
 * القواعد:
 *  1) ولا ملف خارجي من Meta يتحمّل قبل موافقة صريحة على "التسويق".
 *  2) البيكسل لا يشتغل أبداً بالمنصة (app.html) ولا لوحات الإدارة ولا صفحات الأعضاء: بس الصفحات العامة.
 *  3) pixelId فاضي = ما يتحمّل شي حتى لو الزائر وافق. يتعبّى بعد إنشاء البيكسل وموافقة المالك.
 *  4) الأحداث المسموحة محددة بقائمة (EVENTS). الأحداث المالية الحساسة مقفولة لحد التأكد من سياسات Meta.
 *  5) لا Advanced Matching، لا جمع نماذج تلقائي، لا إيميل/هاتف/أرقام حسابات/مبالغ.
 */
(function () {
  "use strict";
  if (window.VexoraConsent) return;

  var CFG = {
    pixelId: "170923909761104", // رقم البيكسل (عام، مو سر): VEXORA | Omar Rabah Pixel
    version: 1,
    maxAgeDays: 365,
    // قائمة الأحداث المسموح إرسالها من المتصفح. true = مسموح.
    EVENTS: { PageView: true, ViewContent: true, Lead: false, CompleteRegistration: false, InitiateCheckout: false, Purchase: false },
    // الصفحات العامة الوحيدة المسموح للبيكسل يشتغل عليها
    PAGES: [/^\/(index\.html)?$/, /^\/learn-trading\.html$/, /^\/learn\//, /^\/free-tools\.html$/, /^\/quiz\.html$/, /^\/challenge\.html$/, /^\/clips\.html$/, /^\/go\//],
    // معاملات الأحداث المسموحة (غير هذي تنحذف قبل الإرسال)
    PARAMS: ["content_name", "content_category"]
  };
  var KEY = "vx_consent";

  /* ---------- لغات ---------- */
  var T = {
    ar: { t: "خصوصيتك تهمنا", d: "نستخدم ملفات ضرورية لتشغيل الموقع. وبموافقتك نستخدم أيضاً ملفات تسويقية (Meta) لقياس فعالية إعلاناتنا. رفضك ما يمنعك من استخدام المنصة.", a: "قبول الكل", r: "رفض غير الضروري", c: "تخصيص", s: "حفظ اختياري", n: "ضرورية (تشغيل الموقع، اللغة، تسجيل الدخول) — دائماً مفعّلة", m: "تسويقية (Meta Pixel): قياس نتائج الإعلانات على فيسبوك وإنستغرام", p: "سياسة الخصوصية", f: "إعدادات الكوكيز" },
    en: { t: "Your privacy matters", d: "We use essential files to run the site. With your consent we also use marketing files (Meta) to measure our ads. Declining never blocks you from using the platform.", a: "Accept all", r: "Reject non-essential", c: "Customize", s: "Save choices", n: "Essential (site operation, language, sign-in) — always on", m: "Marketing (Meta Pixel): measure ad results on Facebook and Instagram", p: "Privacy policy", f: "Cookie settings" },
    fr: { t: "Votre vie privée compte", d: "Nous utilisons des fichiers essentiels au fonctionnement du site. Avec votre accord, nous utilisons aussi des traceurs marketing (Meta) pour mesurer nos publicités. Refuser ne vous empêche jamais d'utiliser la plateforme.", a: "Tout accepter", r: "Refuser le non essentiel", c: "Personnaliser", s: "Enregistrer", n: "Essentiels (fonctionnement, langue, connexion) — toujours actifs", m: "Marketing (Meta Pixel) : mesurer les résultats des publicités Facebook et Instagram", p: "Politique de confidentialité", f: "Paramètres des cookies" },
    de: { t: "Ihre Privatsphäre zählt", d: "Wir nutzen notwendige Dateien für den Betrieb der Seite. Mit Ihrer Einwilligung nutzen wir auch Marketing-Dateien (Meta), um unsere Werbung zu messen. Eine Ablehnung hindert Sie nie an der Nutzung der Plattform.", a: "Alle akzeptieren", r: "Nicht notwendige ablehnen", c: "Anpassen", s: "Auswahl speichern", n: "Notwendig (Betrieb, Sprache, Anmeldung) — immer aktiv", m: "Marketing (Meta Pixel): Werbeergebnisse auf Facebook und Instagram messen", p: "Datenschutzerklärung", f: "Cookie-Einstellungen" },
    uz: { t: "Maxfiyligingiz biz uchun muhim", d: "Sayt ishlashi uchun zarur fayllardan foydalanamiz. Roziligingiz bilan reklamamiz samaradorligini o'lchash uchun marketing fayllaridan (Meta) ham foydalanamiz. Rad etsangiz ham platformadan foydalanishingiz mumkin.", a: "Hammasini qabul qilish", r: "Zarur bo'lmaganlarni rad etish", c: "Sozlash", s: "Tanlovni saqlash", n: "Zarur (sayt ishlashi, til, kirish) — doim yoqilgan", m: "Marketing (Meta Pixel): Facebook va Instagram reklamalari natijalarini o'lchash", p: "Maxfiylik siyosati", f: "Cookie sozlamalari" },
    tr: { t: "Gizliliğiniz bizim için önemli", d: "Sitenin çalışması için gerekli dosyaları kullanırız. Onayınızla reklamlarımızın etkisini ölçmek için pazarlama dosyaları (Meta) da kullanırız. Reddetmeniz platformu kullanmanıza engel olmaz.", a: "Tümünü kabul et", r: "Gerekli olmayanları reddet", c: "Özelleştir", s: "Seçimi kaydet", n: "Gerekli (site işleyişi, dil, giriş) — her zaman açık", m: "Pazarlama (Meta Pixel): Facebook ve Instagram reklam sonuçlarını ölçme", p: "Gizlilik politikası", f: "Çerez ayarları" },
    kmr: { t: "Nehêniya te girîng e", d: "Em pelên pêwîst bikar tînin da ku malper bixebite. Bi razîbûna te, em pelên bazarkirinê (Meta) jî bikar tînin da ku bandora reklamên xwe bipîvin. Redkirina te nahêle ku tu platformê bikar neynî.", a: "Hemûyan qebûl bike", r: "Yên ne pêwîst red bike", c: "Taybet bike", s: "Hilbijartinê tomar bike", n: "Pêwîst (xebata malperê, ziman, têketin) — her tim çalak", m: "Bazarkirin (Meta Pixel): pîvandina encamên reklamên Facebook û Instagramê", p: "Siyaseta nehêniyê", f: "Mîhengên cookie" },
    ckb: { t: "تایبەتمەندیت گرنگە", d: "فایلە پێویستەکان بەکاردەهێنین بۆ کارکردنی ماڵپەڕەکە. بە ڕەزامەندیت، فایلەکانی بازاڕگەری (Meta)یش بەکاردەهێنین بۆ پێوانی کاریگەری ڕیکلامەکانمان. ڕەتکردنەوەت ڕێگر نییە لە بەکارهێنانی پلاتفۆرمەکە.", a: "هەموو قبوڵ بکە", r: "ڕەتکردنەوەی ناپێویستەکان", c: "دەستکاریکردن", s: "پاشەکەوتکردنی هەڵبژاردن", n: "پێویست (کارکردنی ماڵپەڕ، زمان، چوونەژوورەوە) — هەمیشە چالاکە", m: "بازاڕگەری (Meta Pixel): پێوانی ئەنجامی ڕیکلامەکانی فەیسبووک و ئینستاگرام", p: "سیاسەتی تایبەتمەندی", f: "ڕێکخستنی کوکی" }
  };
  function lang() {
    var l = "";
    try { l = window.LANG || localStorage.getItem("albasha_lang") || document.documentElement.lang || "ar"; } catch (e) { l = "ar"; }
    l = String(l).toLowerCase();
    if (T[l]) return l;
    l = l.slice(0, 2);
    return T[l] ? l : "en";
  }
  function isRTL(l) { return l === "ar" || l === "ckb"; }

  /* ---------- حفظ الاختيار ---------- */
  function read() {
    try {
      var o = JSON.parse(localStorage.getItem(KEY) || "null");
      if (!o || o.v !== CFG.version || typeof o.marketing !== "boolean" || !o.t) return null;
      if (Date.now() - o.t > CFG.maxAgeDays * 864e5) return null;
      return o;
    } catch (e) { return null; }
  }
  function write(marketing) {
    var o = { v: CFG.version, t: Date.now(), marketing: !!marketing };
    try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* التخزين ممنوع: الاختيار يبقى بالذاكرة */ mem = o; }
    return o;
  }
  var mem = null;
  function state() { return read() || (mem && mem.v === CFG.version ? mem : null); }
  function granted() { var s = state(); return !!(s && s.marketing); }

  /* ---------- Meta Pixel (بعد الموافقة فقط) ---------- */
  function pageOK() { return CFG.PAGES.some(function (r) { return r.test(location.pathname); }) && urlSafe(); }
  // روابط الدخول/استرجاع كلمة السر تحمل رموز بالعنوان: ما نحمّل البيكسل ولا نرسل شي من هيج صفحة
  function urlSafe() {
    var bad = /(access_token|refresh_token|id_token|provider_token|token_type|[?&#]code=|type=(recovery|signup|invite|magiclink|email_change)|error_description)/i, ref = "";
    try { ref = document.referrer || ""; } catch (e) {}
    return !bad.test(location.search + location.hash) && !bad.test(ref);
  }
  var loaded = false, fired = {};
  function loadPixel() {
    if (loaded || !CFG.pixelId || !/^\d{8,20}$/.test(CFG.pixelId) || !pageOK() || !granted()) return;
    loaded = true;
    (function (f, b, e, v, n, t, s) {
      if (f.fbq) return;
      n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = true; n.version = "2.0"; n.queue = [];
      t = b.createElement(e); t.async = true; t.src = v;
      s = b.getElementsByTagName(e)[0]; if (s && s.parentNode) s.parentNode.insertBefore(t, s); else (b.head || b.documentElement).appendChild(t);
    })(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
    window.fbq("consent", "grant");
    window.fbq("set", "autoConfig", false, CFG.pixelId); // يقفل Automatic Advanced Matching + الأحداث التلقائية (نماذج/أزرار)
    window.fbq("init", CFG.pixelId);
    track("PageView");
  }
  function uuid() { return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : "e" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }
  function clean(p) {
    var o = {}; if (!p) return o;
    CFG.PARAMS.forEach(function (k) { if (typeof p[k] === "string") o[k] = p[k].slice(0, 80); });
    return o;
  }
  function track(name, params, eventId) {
    if (!loaded || !granted() || CFG.EVENTS[name] !== true || typeof window.fbq !== "function" || !urlSafe()) return false;
    var id = eventId || uuid(), dk = name + ":" + id + ":" + location.pathname;
    if (fired[dk]) return false; fired[dk] = 1;
    window.fbq("track", name, clean(params), { eventID: id });
    return id;
  }
  function revoke() {
    try { if (typeof window.fbq === "function") window.fbq("consent", "revoke"); } catch (e) {}
    ["_fbp", "_fbc"].forEach(function (c) {
      var h = location.hostname, parts = h.split("."), roots = [h, "." + h];
      if (parts.length > 2) roots.push("." + parts.slice(-2).join("."));
      roots.forEach(function (d) { document.cookie = c + "=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=" + d; });
      document.cookie = c + "=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
    });
  }

  /* ---------- الواجهة ---------- */
  var box = null, fab = null, listeners = [];
  function css() {
    if (document.getElementById("vxc-css")) return;
    var s = document.createElement("style"); s.id = "vxc-css";
    s.textContent = "#vxc{position:fixed;inset:auto 12px 12px 12px;z-index:2147483000;max-width:560px;margin-inline:auto;background:#0e0f14;color:#f5f5f5;border:1px solid rgba(212,175,55,.55);border-radius:16px;padding:16px 18px;font:14px/1.7 Tajawal,Cairo,system-ui,sans-serif;box-shadow:0 10px 40px rgba(0,0,0,.6)}" +
      "#vxc h2{margin:0 0 6px;font-size:16px;color:#D4AF37}#vxc p{margin:0 0 12px;color:#e6e6e6}#vxc a{color:#D4AF37}" +
      "#vxc .b{display:flex;gap:8px;flex-wrap:wrap}#vxc button{flex:1 1 140px;min-height:44px;padding:10px 14px;border-radius:12px;border:1px solid #D4AF37;background:#17181f;color:#f5f5f5;font:700 14px inherit;font-family:inherit;cursor:pointer}" +
      "#vxc button:hover{background:#D4AF37;color:#08090D}#vxc button:focus-visible{outline:2px solid #D4AF37;outline-offset:2px}" +
      "#vxc label{display:flex;gap:10px;align-items:flex-start;margin:8px 0;color:#e6e6e6}#vxc input{margin-top:5px;width:18px;height:18px;accent-color:#D4AF37}" +
      "@media(max-width:600px){#vxc{inset:auto 8px 8px 8px;padding:11px 13px;font-size:13px;line-height:1.5}#vxc h2{font-size:14.5px;margin-bottom:3px}#vxc p{margin-bottom:7px}#vxc .b{gap:6px}#vxc button{min-height:40px;padding:5px 10px;font-size:13px;flex:1 1 118px}#vxc label{margin:5px 0}#vxc p:last-child{margin-top:6px!important;margin-bottom:0;font-size:12px!important}}" +
      "#vxcf{position:fixed;inset-block-end:12px;inset-inline-start:12px;z-index:2147482999;min-height:36px;padding:6px 12px;border-radius:999px;border:1px solid rgba(212,175,55,.5);background:#0e0f14;color:#D4AF37;font:12px Tajawal,Cairo,system-ui,sans-serif;cursor:pointer;opacity:.85}#vxcf:hover{opacity:1}";
    document.head.appendChild(s);
  }
  function close() { if (box) { box.remove(); box = null; } showFab(); }
  function showFab() {
    if (fab || !document.body) return;
    var L = T[lang()];
    fab = document.createElement("button"); fab.id = "vxcf"; fab.type = "button"; fab.textContent = "🍪 " + L.f;
    fab.onclick = function () { open(true); };
    document.body.appendChild(fab);
  }
  function apply(marketing) {
    var was = granted(); write(marketing);
    if (marketing) loadPixel(); else if (was || loaded) revoke();
    listeners.forEach(function (fn) { try { fn(state()); } catch (e) {} });
    try { document.dispatchEvent(new CustomEvent("vx:consent", { detail: state() })); } catch (e) {}
    close();
  }
  function open(custom) {
    if (!document.body) return;
    css(); if (box) box.remove(); if (fab) { fab.remove(); fab = null; }
    var l = lang(), L = T[l], rtl = isRTL(l);
    box = document.createElement("div"); box.id = "vxc"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "false"); box.setAttribute("aria-label", L.t); box.dir = rtl ? "rtl" : "ltr";
    var cur = state(), mk = cur ? cur.marketing : false;
    box.innerHTML = '<h2></h2><p></p><div class="opts" hidden><label><input type="checkbox" checked disabled><span class="n"></span></label><label><input type="checkbox" id="vxcm"><span class="m"></span></label></div><div class="b"></div><p style="margin:10px 0 0;font-size:12.5px"><a href="/privacy.html"></a></p>';
    box.querySelector("h2").textContent = L.t; box.querySelector("p").textContent = L.d;
    box.querySelector(".n").textContent = L.n; box.querySelector(".m").textContent = L.m;
    box.querySelector("a").textContent = L.p; box.querySelector("#vxcm").checked = mk;
    var b = box.querySelector(".b"), opts = box.querySelector(".opts");
    function btn(txt, fn) { var x = document.createElement("button"); x.type = "button"; x.textContent = txt; x.onclick = fn; b.appendChild(x); return x; }
    // زر الرفض بنفس وزن زر القبول (متطلب الخصوصية الأوروبية)
    btn(L.a, function () { apply(true); });
    btn(L.r, function () { apply(false); });
    var cb = btn(L.c, function () { opts.hidden = false; cb.remove(); btn(L.s, function () { apply(box.querySelector("#vxcm").checked); }); });
    if (custom) cb.click();
    document.body.appendChild(box);
  }

  function init() {
    // بدون رقم بيكسل ماكو شي نطلب الموافقة عليه: لا بنر ولا زر (الصفحة تبقى مثل ما هي)
    if (!CFG.pixelId) return;
    if (state()) { showFab(); loadPixel(); } else { open(false); }
  }

  window.VexoraConsent = { get: state, open: function () { open(true); }, onChange: function (fn) { listeners.push(fn); }, _cfg: CFG };
  window.VexoraTrack = track;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
