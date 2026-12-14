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
    PAGES: [/^\/(index\.html)?$/, /^\/learn-trading\.html$/, /^\/learn\/([a-z0-9-]+\.html)?$/, /^\/free-tools\.html$/, /^\/quiz\.html$/, /^\/challenge\.html$/, /^\/clips\.html$/, /^\/go\/(index\.html)?$/],
    // معاملات الأحداث المسموحة (غير هذي تنحذف قبل الإرسال)
    PARAMS: ["content_name", "content_category"]
  };
  var KEY = "vx_consent";

  /* ---------- لغات ---------- */
  var T = {
    ar: { t: "خصوصيتك أولويتنا", nh: "ضرورية", nd: "تشغيل الموقع واللغة وتسجيل الدخول. مفعّلة دائماً.", mh: "تسويقية (Meta)", md: "قياس نتائج إعلاناتنا على فيسبوك وإنستغرام.", d: "نستخدم ملفات ضرورية لتشغيل الموقع. وبموافقتك نستخدم أيضاً ملفات تسويقية (Meta) لقياس فعالية إعلاناتنا. رفضك ما يمنعك من استخدام المنصة.", a: "قبول الكل", r: "رفض غير الضروري", c: "تخصيص", s: "حفظ اختياري", n: "ضرورية (تشغيل الموقع، اللغة، تسجيل الدخول) — دائماً مفعّلة", m: "تسويقية (Meta Pixel): قياس نتائج الإعلانات على فيسبوك وإنستغرام", p: "سياسة الخصوصية", f: "إعدادات الكوكيز" },
    en: { t: "Your privacy is our priority", nh: "Essential", nd: "Site operation, language and sign-in. Always on.", mh: "Marketing (Meta)", md: "Measure our Facebook and Instagram ad results.", d: "We use essential files to run the site. With your consent we also use marketing files (Meta) to measure our ads. Declining never blocks you from using the platform.", a: "Accept all", r: "Reject non-essential", c: "Customize", s: "Save choices", n: "Essential (site operation, language, sign-in) — always on", m: "Marketing (Meta Pixel): measure ad results on Facebook and Instagram", p: "Privacy policy", f: "Cookie settings" },
    fr: { t: "Votre vie privée est notre priorité", nh: "Essentiels", nd: "Fonctionnement du site, langue et connexion. Toujours actifs.", mh: "Marketing (Meta)", md: "Mesurer les résultats de nos publicités Facebook et Instagram.", d: "Nous utilisons des fichiers essentiels au fonctionnement du site. Avec votre accord, nous utilisons aussi des traceurs marketing (Meta) pour mesurer nos publicités. Refuser ne vous empêche jamais d'utiliser la plateforme.", a: "Tout accepter", r: "Refuser le non essentiel", c: "Personnaliser", s: "Enregistrer", n: "Essentiels (fonctionnement, langue, connexion) — toujours actifs", m: "Marketing (Meta Pixel) : mesurer les résultats des publicités Facebook et Instagram", p: "Politique de confidentialité", f: "Paramètres des cookies" },
    de: { t: "Ihre Privatsphäre ist unsere Priorität", nh: "Notwendig", nd: "Betrieb der Seite, Sprache und Anmeldung. Immer aktiv.", mh: "Marketing (Meta)", md: "Ergebnisse unserer Facebook- und Instagram-Werbung messen.", d: "Wir nutzen notwendige Dateien für den Betrieb der Seite. Mit Ihrer Einwilligung nutzen wir auch Marketing-Dateien (Meta), um unsere Werbung zu messen. Eine Ablehnung hindert Sie nie an der Nutzung der Plattform.", a: "Alle akzeptieren", r: "Nicht notwendige ablehnen", c: "Anpassen", s: "Auswahl speichern", n: "Notwendig (Betrieb, Sprache, Anmeldung) — immer aktiv", m: "Marketing (Meta Pixel): Werbeergebnisse auf Facebook und Instagram messen", p: "Datenschutzerklärung", f: "Cookie-Einstellungen" },
    uz: { t: "Maxfiyligingiz — bizning ustuvorligimiz", nh: "Zarur", nd: "Sayt ishlashi, til va kirish. Doim yoqilgan.", mh: "Marketing (Meta)", md: "Facebook va Instagram reklamalari natijalarini o'lchash.", d: "Sayt ishlashi uchun zarur fayllardan foydalanamiz. Roziligingiz bilan reklamamiz samaradorligini o'lchash uchun marketing fayllaridan (Meta) ham foydalanamiz. Rad etsangiz ham platformadan foydalanishingiz mumkin.", a: "Hammasini qabul qilish", r: "Zarur bo'lmaganlarni rad etish", c: "Sozlash", s: "Tanlovni saqlash", n: "Zarur (sayt ishlashi, til, kirish) — doim yoqilgan", m: "Marketing (Meta Pixel): Facebook va Instagram reklamalari natijalarini o'lchash", p: "Maxfiylik siyosati", f: "Cookie sozlamalari" },
    tr: { t: "Gizliliğiniz önceliğimiz", nh: "Gerekli", nd: "Site işleyişi, dil ve giriş. Her zaman açık.", mh: "Pazarlama (Meta)", md: "Facebook ve Instagram reklam sonuçlarını ölçme.", d: "Sitenin çalışması için gerekli dosyaları kullanırız. Onayınızla reklamlarımızın etkisini ölçmek için pazarlama dosyaları (Meta) da kullanırız. Reddetmeniz platformu kullanmanıza engel olmaz.", a: "Tümünü kabul et", r: "Gerekli olmayanları reddet", c: "Özelleştir", s: "Seçimi kaydet", n: "Gerekli (site işleyişi, dil, giriş) — her zaman açık", m: "Pazarlama (Meta Pixel): Facebook ve Instagram reklam sonuçlarını ölçme", p: "Gizlilik politikası", f: "Çerez ayarları" },
    kmr: { t: "Nehêniya te pêşengiya me ye", nh: "Pêwîst", nd: "Xebata malperê, ziman û têketin. Her tim çalak.", mh: "Bazarkirin (Meta)", md: "Pîvandina encamên reklamên Facebook û Instagramê.", d: "Em pelên pêwîst bikar tînin da ku malper bixebite. Bi razîbûna te, em pelên bazarkirinê (Meta) jî bikar tînin da ku bandora reklamên xwe bipîvin. Redkirina te nahêle ku tu platformê bikar neynî.", a: "Hemûyan qebûl bike", r: "Yên ne pêwîst red bike", c: "Taybet bike", s: "Hilbijartinê tomar bike", n: "Pêwîst (xebata malperê, ziman, têketin) — her tim çalak", m: "Bazarkirin (Meta Pixel): pîvandina encamên reklamên Facebook û Instagramê", p: "Siyaseta nehêniyê", f: "Mîhengên cookie" },
    ckb: { t: "تایبەتمەندیت ئەولەویەتی ئێمەیە", nh: "پێویست", nd: "کارکردنی ماڵپەڕ، زمان و چوونەژوورەوە. هەمیشە چالاکە.", mh: "بازاڕگەری (Meta)", md: "پێوانی ئەنجامی ڕیکلامەکانی فەیسبووک و ئینستاگرام.", d: "فایلە پێویستەکان بەکاردەهێنین بۆ کارکردنی ماڵپەڕەکە. بە ڕەزامەندیت، فایلەکانی بازاڕگەری (Meta)یش بەکاردەهێنین بۆ پێوانی کاریگەری ڕیکلامەکانمان. ڕەتکردنەوەت ڕێگر نییە لە بەکارهێنانی پلاتفۆرمەکە.", a: "هەموو قبوڵ بکە", r: "ڕەتکردنەوەی ناپێویستەکان", c: "دەستکاریکردن", s: "پاشەکەوتکردنی هەڵبژاردن", n: "پێویست (کارکردنی ماڵپەڕ، زمان، چوونەژوورەوە) — هەمیشە چالاکە", m: "بازاڕگەری (Meta Pixel): پێوانی ئەنجامی ڕیکلامەکانی فەیسبووک و ئینستاگرام", p: "سیاسەتی تایبەتمەندی", f: "ڕێکخستنی کوکی" }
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
  function pageOK() { return CFG.PAGES.some(function (r) { return r.test(location.pathname); }) && urlSafe() && urlClean(); }
  // روابط الدخول/استرجاع كلمة السر تحمل رموز بالعنوان: ما نحمّل البيكسل ولا نرسل شي من هيج صفحة
  function urlSafe() {
    var bad = /(access_token|refresh_token|id_token|provider_token|token_type|[?&#]code=|type=(recovery|signup|invite|magiclink|email_change)|error_description)/i, ref = "";
    try { ref = document.referrer || ""; } catch (e) {}
    return !bad.test(location.search + location.hash) && !bad.test(ref);
  }
  /* حماية الروابط: Meta تقرأ عنوان الصفحة (dl) والـreferrer (rl) تلقائياً. لا نعدّل العنوان أبداً (يطلق PageView إضافي).
     بدلاً عن ذلك: ما نحمّل البيكسل أصلاً إلا إذا كان العنوان نظيفاً (بلا hash، وباراميتراته من القائمة البيضاء فقط)،
     ونوقف تتبّع تغيّر العنوان (disablePushState)، ونخفي query الـreferrer لحظة الإرسال فقط. */
  var SAFE_Q = /^(fbclid|utm_source|utm_medium|utm_campaign|utm_content|utm_term|lang)$/i;
  /* القيم نفسها تنفحص (مو بس أسماء المعاملات): ما نسمح ببريد/هاتف/نص حر داخل utm وfbclid وlang */
  function valOK(k, v) {
    try { v = decodeURIComponent(String(v).replace(/\+/g, " ")); } catch (e) { return false; }
    k = k.toLowerCase();
    if (k === "fbclid") return /^[A-Za-z0-9_\-]{8,300}$/.test(v);
    if (k === "lang") return /^[a-z]{2,3}(-[A-Za-z]{2,4})?$/i.test(v);
    return v.length <= 60 && /^[\p{L}\p{N} _.\-+:|\/]*$/u.test(v) && !/\d{6,}/.test(v) && !/\d{9,}/.test(v.replace(/(\d)[ .\-+](?=\d)/g, "$1")) &&
      !/(gmail|yahoo|hotmail|outlook|icloud|proton|\bat\b.*\bdot\b|https?)/i.test(v);
  }
  function urlClean() {
    try {
      if (location.hash && location.hash !== "#") return false;
      var sp = new URLSearchParams(location.search), ents = sp.entries(), e;
      while (!(e = ents.next()).done) if (!SAFE_Q.test(e.value[0]) || !valOK(e.value[0], e.value[1])) return false;
      return /^\/[a-z0-9\-\/.]*$/i.test(location.pathname);
    } catch (e) { return false; }
  }
  /* الـreferrer: خارجي = النطاق فقط، داخلي = المسار فقط إذا كان صفحة عامة معروفة */
  function refSafe() {
    try {
      var ru = new URL(document.referrer);
      if (ru.origin !== location.origin) return ru.origin + "/";
      return CFG.PAGES.some(function (r) { return r.test(ru.pathname); }) ? ru.origin + ru.pathname : ru.origin + "/";
    } catch (e) { return ""; }
  }
  var rs = { n: 0, on: 0 };
  function refOn() {
    if (rs.n++) return;
    try { var cr = refSafe(); Object.defineProperty(document, "referrer", { configurable: true, get: function () { return cr; } }); rs.on = 1; } catch (e) {}
  }
  function refOff() { if (!rs.n || --rs.n) return; try { if (rs.on) { delete document.referrer; rs.on = 0; } } catch (e) {} }
  function refUntilSent() {
    refOn(); var done = false, po = null;
    function fin() { if (done) return; done = true; try { po && po.disconnect(); } catch (e) {} refOff(); }
    try { po = new PerformanceObserver(function (l) { l.getEntries().forEach(function (en) { if (/facebook\.com\/tr/.test(en.name)) setTimeout(fin, 50); }); }); po.observe({ type: "resource" }); } catch (e) {}
    setTimeout(fin, 6000);
  }
  var loaded = false, fired = {};
  function loadPixel() {
    if (loaded || !CFG.pixelId || !/^\d{8,20}$/.test(CFG.pixelId) || !pageOK() || !granted()) return;
    // fail-closed: إذا ما قدرنا نضمن سلامة الـreferrer (نخفيه لحظة الإرسال)، ما نحمّل البيكسل أصلاً
    refOn();
    try { if (!rs.on && refSafe() !== (document.referrer || "")) { refOff(); return; } } catch (e) { refOff(); return; }
    refOff();
    loaded = true;
    (function (f, b, e, v, n, t, s) {
      if (f.fbq) return;
      n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = true; n.version = "2.0"; n.queue = [];
      t = b.createElement(e); t.async = true; t.src = v;
      s = b.getElementsByTagName(e)[0]; if (s && s.parentNode) s.parentNode.insertBefore(t, s); else (b.head || b.documentElement).appendChild(t);
    })(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
    refUntilSent();
    try { window.fbq.disablePushState = true; if (window._fbq) window._fbq.disablePushState = true; } catch (e) {}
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
    if (!loaded || !granted() || CFG.EVENTS[name] !== true || typeof window.fbq !== "function" || !urlSafe() || !urlClean()) return false;
    var id = eventId || uuid(), dk = name + ":" + id + ":" + location.pathname;
    if (fired[dk]) return false; fired[dk] = 1;
    refOn(); try { window.fbq("track", name, clean(params), { eventID: id }); } finally { setTimeout(refOff, 300); }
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
  var SHIELD = '<svg viewBox="0 0 48 52" width="42" height="46" aria-hidden="true" focusable="false"><defs><linearGradient id="vxs1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF3C4"/><stop offset=".42" stop-color="#E2BC47"/><stop offset="1" stop-color="#8A6512"/></linearGradient><linearGradient id="vxs2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2E2712"/><stop offset="1" stop-color="#0C0A05"/></linearGradient><linearGradient id="vxs3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".6"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><path d="M24 4.6 41 11.1v13.5c0 11.2-7.2 19.4-17 22.6C14.2 44 7 35.800 7 24.600V11.100z" fill="#5C4208"/><path d="M24 2 41 8.5v13.5c0 11.2-7.2 19.4-17 22.6C14.2 41.400 7 33.200 7 22V8.500z" fill="url(#vxs1)"/><path d="M24 6.300 37.400 11.300v10.700c0 8.600-5.600 15.100-13.400 18-7.800-2.900-13.400-9.400-13.400-18V11.300z" fill="url(#vxs2)"/><path d="M24 2 41 8.500v5.900C33.200 11.800 27.600 9.500 24 5.500 20.400 9.500 14.800 11.800 7 14.400V8.500z" fill="url(#vxs3)" opacity=".75"/><path d="m16.800 22.200 5 5 9.600-10.400" fill="none" stroke="url(#vxs1)" stroke-width="3.200" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var SLIDERS = '<svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true" focusable="false"><path d="M3 6h8M15 6h2M3 14h2M9 14h8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" fill="none"/><circle cx="13" cy="6" r="2" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="7" cy="14" r="2" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>';
  function css() {
    if (document.getElementById("vxc-css")) return;
    var s = document.createElement("style"); s.id = "vxc-css";
    s.textContent = [
      '#vxc,#vxc *{box-sizing:border-box}',
      '#vxc{position:fixed;z-index:2147483000;left:0;right:0;inset-inline:0;bottom:max(12px,env(safe-area-inset-bottom));margin-inline:auto;width:min(560px,calc(100vw - 24px));color:#f5f5f5;font:14px/1.65 Tajawal,Cairo,"IBM Plex Sans Arabic","Noto Sans Arabic",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;border-radius:22px;background:linear-gradient(150deg,rgba(32,33,40,.82),rgba(9,10,13,.92));-webkit-backdrop-filter:blur(16px) saturate(130%);backdrop-filter:blur(16px) saturate(130%);border:1px solid rgba(255,255,255,.07);box-shadow:0 24px 64px rgba(0,0,0,.6),0 4px 14px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.08);animation:vxcIn .28s cubic-bezier(.2,.8,.2,1) both}',
      '@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){#vxc{background:linear-gradient(150deg,#1d1e25,#0b0c0f)}}',
      '@keyframes vxcIn{from{opacity:0;transform:translateY(16px) scale(.985)}to{opacity:1;transform:none}}',
      '#vxc .vxc-in{position:relative;display:grid;grid-template-areas:"hd" "d" "pn" "b" "lk";gap:0;padding:18px 20px 14px}',
      '#vxc .vxc-hd{grid-area:hd;display:flex;align-items:center;gap:12px}',
      '#vxc .vxc-sh{flex:none;display:grid;place-items:center;filter:drop-shadow(0 5px 10px rgba(212,175,55,.38))}',
      '#vxc .vxc-tt{flex:1;min-width:0}',
      '#vxc h2{margin:0;font-size:17px;line-height:1.35;font-weight:800;color:#fff}',
      '#vxc .vxc-ey{display:block;margin-top:1px;font-size:11px;letter-spacing:.08em;color:#bfa458;text-align:start;unicode-bidi:isolate}',
      '#vxc .vxc-lg{flex:none;width:30px;height:30px;border-radius:9px;opacity:.95}',
      '#vxc .vxc-d{grid-area:d;margin:10px 0 12px;font-size:13.5px;line-height:1.7;color:#c6c8d0}',
      '#vxc .b{grid-area:b;display:grid;grid-template-columns:1fr 1fr;gap:10px}',
      '#vxc .b button,#vxc .vxc-save{min-height:46px;padding:8px 14px;border-radius:14px;border:1px solid rgba(255,255,255,.15);background:linear-gradient(180deg,rgba(255,255,255,.10),rgba(255,255,255,.04));color:#f5f5f5;font:700 14px/1.3 inherit;font-family:inherit;cursor:pointer;transition:border-color .16s,box-shadow .16s,background .16s}',
      '#vxc .b button:hover,#vxc .vxc-save:hover{border-color:rgba(226,188,71,.7);box-shadow:0 0 0 3px rgba(226,188,71,.12)}',
      '#vxc button:focus-visible,#vxc a:focus-visible,#vxc input:focus-visible{outline:2px solid #E7C65A;outline-offset:2px}',
      '#vxc .lk{grid-area:lk;display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:8px}',
      '#vxc .lk .link,#vxc .lk a{display:inline-flex;align-items:center;gap:6px;padding:6px 2px;background:none;border:0;color:#D9BD5E;font:600 12.5px/1.3 inherit;font-family:inherit;cursor:pointer;text-decoration:none}',
      '#vxc .lk a{text-decoration:underline;text-underline-offset:3px;color:#b9bcc6;font-weight:500}',
      '#vxc .lk .link:hover,#vxc .lk a:hover{color:#F2D974}',
      '#vxc .vxc-pn{grid-area:pn;display:grid;grid-template-rows:0fr;opacity:0;transition:grid-template-rows .26s ease,opacity .2s ease}',
      '#vxc .vxc-pn.o{grid-template-rows:1fr;opacity:1}',
      '#vxc .vxc-pi{overflow:hidden;min-height:0}',
      '#vxc .vxc-pn.o .vxc-pi{padding-bottom:12px}',
      '#vxc .vxc-r{display:flex;align-items:center;gap:14px;padding:11px 14px;margin-bottom:8px;border-radius:14px;background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.06)}',
      '#vxc .vxc-r>div{flex:1;min-width:0}',
      '#vxc .vxc-r strong{display:block;font-size:14px;color:#fff}',
      '#vxc .vxc-r small{display:block;font-size:12.5px;line-height:1.5;color:#a9acb7}',
      '#vxc .vxc-sw{position:relative;flex:none;width:46px;height:28px}',
      '#vxc .vxc-sw input{-webkit-appearance:none;appearance:none;position:absolute;inset:0;width:100%;height:100%;margin:0;border-radius:999px;background:#2a2c35!important;border:1px solid rgba(255,255,255,.16);border-color:rgba(255,255,255,.18)!important;cursor:pointer;transition:background .2s,border-color .2s}',
      '#vxc .vxc-sw input::before{content:"";position:absolute;top:3px;inset-inline-start:3px;width:20px;height:20px;border-radius:50%;background:#e9e9ee;box-shadow:0 2px 6px rgba(0,0,0,.5);transition:inset-inline-start .2s ease,background .2s}',
      '#vxc .vxc-sw input:checked{background:linear-gradient(180deg,#EBCB62,#B88A1E)!important;border-color:#E7C65A!important}',
      '#vxc .vxc-sw input:checked::before{inset-inline-start:21px;background:#fff}',
      '#vxc .vxc-sw input:disabled{opacity:.7;cursor:not-allowed}',
      '#vxc .vxc-save{width:100%;margin-top:2px}',
      '@media(min-width:700px){#vxc .vxc-pn.o .vxc-pi{display:grid;grid-template-columns:1fr 1fr;gap:8px;align-items:stretch}#vxc .vxc-pi .vxc-r{margin:0}#vxc .vxc-pi .vxc-save{grid-column:1/-1;margin-top:0}}',
      '@media(max-width:600px){#vxc.vxc-x .vxc-d{display:none}#vxc.vxc-x .vxc-hd{margin-bottom:8px}}',
      /* موبايل */
      '@media(max-width:600px){#vxc{width:calc(100vw - 16px);bottom:max(8px,env(safe-area-inset-bottom));border-radius:20px}#vxc .vxc-in{padding:13px 14px 10px}#vxc h2{font-size:15.5px}#vxc .vxc-sh svg{width:34px;height:37px}#vxc .vxc-lg{width:26px;height:26px}#vxc .vxc-d{margin:7px 0 10px;font-size:12.5px;line-height:1.6}#vxc .b{gap:8px}#vxc .b button,#vxc .vxc-save{min-height:42px;padding:6px 8px;font-size:13px}#vxc .lk{margin-top:4px}#vxc .vxc-r{padding:9px 12px;margin-bottom:6px}}',
      /* التصميم المعتمد: Champagne */
      '#vxc.vxc-v3{background:radial-gradient(120% 95% at 0% 0%,rgba(212,175,55,.17),transparent 58%),linear-gradient(155deg,rgba(34,35,42,.84),rgba(8,9,12,.93));border-color:rgba(255,255,255,.06)}',
      '#vxc.vxc-v3::before{content:"";position:absolute;top:16px;bottom:16px;inset-inline-start:0;width:3px;border-radius:3px;background:linear-gradient(180deg,#FFF1B8,#D4AF37 46%,#8A6512);box-shadow:0 0 16px rgba(212,175,55,.5)}',
      '#vxc.vxc-v3 h2{background:linear-gradient(90deg,#fff 20%,#F2DB8A);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent}',
      /* زر الإعدادات */
      '#vxcf{position:fixed;z-index:2147482999;inset-block-end:12px;inset-inline-start:12px;display:inline-flex;align-items:center;gap:7px;min-height:38px;padding:6px 14px 6px 10px;border-radius:999px;border:1px solid rgba(255,255,255,.12);background:rgba(16,17,22,.78);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);color:#D9BD5E;font:600 12px/1 Tajawal,Cairo,system-ui,sans-serif;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.45)}#vxcf:hover{border-color:rgba(226,188,71,.6)}#vxcf:focus-visible{outline:2px solid #E7C65A;outline-offset:2px}#vxcf svg{width:16px;height:17px}',
      /* إصلاح الموبايل: لا تتجاوز النافذة ارتفاع الشاشة (لوحة التخصيص على الشاشات القصيرة)، وأصغر على الهواتف حتى ما تغطي أزرار الصفحة.
         القبول والرفض والتخصيص تبقى بنفس الوضوح والحجم القابل للمس. */
      '#vxc{max-height:calc(100vh - 24px);max-height:calc(100dvh - 24px - env(safe-area-inset-top,0px));overflow-y:auto;overscroll-behavior:contain}',
      '@media(max-width:600px){#vxc .vxc-hd{gap:10px}#vxc .vxc-sh svg{width:28px;height:31px}#vxc h2{font-size:15px}#vxc .vxc-ey{font-size:10px}#vxc .vxc-d{margin:5px 0 8px;font-size:12px;line-height:1.55}#vxc .b button{min-height:42px}#vxc .lk{margin-top:2px}}',
      '@media(prefers-reduced-motion:reduce){#vxc,#vxc *{animation:none!important;transition:none!important}}'
    ].join("\n");
    document.head.appendChild(s);
  }
  function close() { if (box) { box.remove(); box = null; } showFab(); }
  function showFab() {
    if (fab || !document.body) return;
    css();
    var L = T[lang()];
    fab = document.createElement("button"); fab.id = "vxcf"; fab.type = "button";
    fab.innerHTML = SHIELD.replace(/id="vxs(\d)"/g, 'id="vxf$1"').replace(/url\(#vxs(\d)\)/g, "url(#vxf$1)").replace('width="42" height="46"', 'width="16" height="17"');
    var sp = document.createElement("span"); sp.textContent = L.f; fab.appendChild(sp);
    fab.setAttribute("aria-label", L.f);
    fab.onclick = function () { open(true); };
    document.body.appendChild(fab);
    placeFab(); setTimeout(placeFab, 1200);
    if (!placeFab.w) { placeFab.w = 1; window.addEventListener("resize", function () { clearTimeout(placeFab.t); placeFab.t = setTimeout(placeFab, 150); }); }
  }
  /* يتجنب تداخل الزر مع القائمة الجانبية (كمبيوتر) والشريط السفلي (موبايل) وزر مساعد Gabster (يمين) */
  function placeFab() {
    if (!fab) return;
    try {
      var st = fab.style, vis = function (e) { if (!e) return null; var c = getComputedStyle(e); if (c.display === "none" || c.visibility === "hidden") return null; var r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 ? r : null; };
      st.insetInlineStart = "auto"; st.right = "auto"; st.left = "12px"; st.bottom = "12px";
      var as = vis(document.querySelector("aside.gside"));
      if (as && as.left < 100 && as.bottom > window.innerHeight - 60) st.left = Math.round(as.right + 12) + "px";
      var navs = document.querySelectorAll("nav"), i, r2;
      for (i = 0; i < navs.length; i++) {
        r2 = vis(navs[i]);
        if (r2 && getComputedStyle(navs[i]).position === "fixed" && r2.bottom > window.innerHeight - 20 && r2.top > window.innerHeight / 2) { st.bottom = Math.round(window.innerHeight - r2.top + 8) + "px"; break; }
      }
    } catch (e) {}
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
    box = document.createElement("div"); box.id = "vxc"; box.className = "vxc-v3"; // التصميم المعتمد: Champagne
    box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "false"); box.setAttribute("aria-labelledby", "vxc-t"); box.setAttribute("aria-describedby", "vxc-d"); box.dir = rtl ? "rtl" : "ltr";
    var cur = state(), mk = cur ? cur.marketing : false;
    box.innerHTML = '<div class="vxc-in">' +
      '<div class="vxc-hd"><span class="vxc-sh">' + SHIELD + '</span><div class="vxc-tt"><h2 id="vxc-t"></h2><span class="vxc-ey">VEXORA · Privacy Center</span></div><img class="vxc-lg" src="/logo-mark.png" alt="VEXORA" width="30" height="30" decoding="async"></div>' +
      '<p class="vxc-d" id="vxc-d"></p>' +
      '<div class="vxc-pn" id="vxcpn"><div class="vxc-pi">' +
        '<div class="vxc-r"><div><strong class="nh"></strong><small class="nd"></small></div><span class="vxc-sw"><input type="checkbox" role="switch" checked disabled id="vxcn"></span></div>' +
        '<div class="vxc-r"><div><strong class="mh"></strong><small class="md"></small></div><span class="vxc-sw"><input type="checkbox" role="switch" id="vxcm"></span></div>' +
        '<button type="button" class="vxc-save" id="vxcs"></button>' +
      '</div></div>' +
      '<div class="b"></div>' +
      '<div class="lk"><button type="button" class="link" id="vxcc" aria-expanded="false" aria-controls="vxcpn">' + SLIDERS + '<span></span></button><a href="/privacy.html"></a></div></div>';
    function q(sel) { return box.querySelector(sel); }
    q("h2").textContent = L.t; q(".vxc-d").textContent = L.d;
    q(".nh").textContent = L.nh; q(".nd").textContent = L.nd; q(".mh").textContent = L.mh; q(".md").textContent = L.md;
    q("#vxcn").setAttribute("aria-label", L.n); q("#vxcm").setAttribute("aria-label", L.m); q("#vxcm").checked = mk;
    q("#vxcc span").textContent = L.c; q(".lk a").textContent = L.p; q("#vxcs").textContent = L.s;
    var b = q(".b");
    function btn(txt, fn) { var x = document.createElement("button"); x.type = "button"; x.textContent = txt; x.onclick = fn; b.appendChild(x); return x; }
    // القبول والرفض: نفس الحجم والشكل والأهمية (متطلب الخصوصية الأوروبية)
    btn(L.a, function () { apply(true); });
    btn(L.r, function () { apply(false); });
    var pn = q("#vxcpn"), cb = q("#vxcc");
    function toggle(force) { var o = typeof force === "boolean" ? force : !pn.classList.contains("o"); pn.classList.toggle("o", o); box.classList.toggle("vxc-x", o); cb.setAttribute("aria-expanded", o ? "true" : "false"); }
    cb.onclick = function () { toggle(); };
    q("#vxcs").onclick = function () { apply(q("#vxcm").checked); };
    if (custom) toggle(true);
    document.body.appendChild(box);
  }

  function init() {
    // بدون رقم بيكسل ماكو شي نطلب الموافقة عليه: لا بنر ولا زر (الصفحة تبقى مثل ما هي)
    if (!CFG.pixelId) return;
    if (state()) { showFab(); if (document.readyState === "complete") loadPixel(); else window.addEventListener("load", function () { loadPixel(); }); } else { open(false); }
  }

  window.VexoraConsent = { get: state, open: function () { open(true); }, onChange: function (fn) { listeners.push(fn); }, _cfg: CFG };
  window.VexoraTrack = track;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
