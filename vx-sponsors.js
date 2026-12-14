/* صفحة الرعاية العامة: كل الأرقام والباقات من قاعدة البيانات. لا أرقام ثابتة ولا أسعار افتراضية. */
(function () {
  "use strict";
  var CFG = { URL: "https://rczvkpzxkwxzoivyiblo.supabase.co", KEY: "sb_publishable_S4Huon2QXOIltvxoFIDdXQ_h79LR245" };
  if (window.VX_BIZ_CFG) CFG = Object.assign(CFG, window.VX_BIZ_CFG);
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  /* اللغة: ?lang= ثم لغة المنصة المحفوظة (albasha_lang) ثم اختيار هذه الصفحة القديم، والافتراضي العربية.
     ما نعتمد لغة المتصفح، حتى ما تظهر الصفحة بالإنجليزي لمستخدم اختار العربية بالمنصة. */
  function pickLang(own) {
    var map = function (l) { return !l ? "" : (l === "ar" || l === "ckb") ? "ar" : /^(en|fr|de|tr|uz|kmr)$/.test(l) ? "en" : ""; };
    try {
      var q = (location.search.match(/[?&]lang=([a-z]{2,3})\b/) || [])[1];
      return map(q) || map(localStorage.getItem("albasha_lang")) || map(localStorage.getItem(own)) || "ar";
    } catch (e) { return "ar"; }
  }
  function saveLang(own, l) { try { localStorage.setItem(own, l); localStorage.setItem("albasha_lang", l); } catch (e) { } }
  var lang = pickLang("vxb_lang"), sb, stats = {}, pk = [], sp = [];
  var T = {
    ar: { h1: "كن شريكاً في <em>نجاح</em> فيكسورا", lead: "فيكسورا منصة عربية لتعليم التداول: أكاديمية، بث مباشر، وبطولات تداول تجريبية. نقدم لعلامتك حضوراً أمام جمهور متخصص بأرقام حقيقية يمكن التحقق منها.",
      members: "عضو معتمد", courses: "دورة", lessons: "درس", certificates: "شهادة", tournaments: "بطولة", arena_players: "لاعب بطولات", asof: "أرقام من قاعدة المنصة بتاريخ ",
      why: "لماذا الرعاية؟", whyList: ["جمهور مهتم فعلاً بالتداول والتعليم المالي", "ظهور داخل الأكاديمية والبث المباشر والبطولات", "تقارير شهرية حقيقية: مشاهدات ونقرات بلا تضخيم", "رعاية بطولة أو بث كامل بحسب الباقة"], pkgs: "الباقات", noPk: "تُعلن الباقات قريباً. أرسل طلبك وسنوافيك بالتفاصيل.", month: "شهرياً", year: "سنوياً", ask: "اطلب هذه الباقة", priceOn: "السعر عند الطلب",
      spons: "رعاتنا", apply: "طلب رعاية", company: "اسم الشركة", contact: "اسم المسؤول", email: "البريد الإلكتروني", phone: "الهاتف (اختياري)", site: "الموقع (https://…)", country: "الدولة", pkg: "الباقة المطلوبة", any: "غير محددة بعد", interest: "ما الذي تريد رعايته؟ (بطولة، بث، أكاديمية…)", msg: "رسالتك", meet: "أرغب بموعد اجتماع", pref: "الأوقات المناسبة لك", send: "إرسال الطلب", okMsg: "وصل طلبك. سنراجعه ونتواصل معك.", kit: "حمّل ملف التعريف (PDF)", kitH: "ملف تعريف الرعاية", legal: "لا نعد بعوائد مالية ولا نقبل إعلانات توصيات مضمونة الربح. تخضع كل المواد الإعلانية لمراجعتنا قبل الظهور. بياناتك تُستخدم للرد على طلبك فقط.", portal: "لوحة الراعي", err: "تعذّر الإرسال: " },
    en: { h1: "Partner in the <em>success</em> of VEXORA", lead: "VEXORA is an Arabic trading-education platform: academy, live sessions and simulated trading tournaments. We give your brand a focused audience, with verifiable real numbers.",
      members: "approved members", courses: "courses", lessons: "lessons", certificates: "certificates", tournaments: "tournaments", arena_players: "tournament players", asof: "Figures from the platform database as of ", 
      why: "Why sponsor?", whyList: ["An audience genuinely interested in trading and financial education", "Placement across the academy, live sessions and tournaments", "Real monthly reports: views and clicks, never inflated", "Sponsor a whole tournament or live session depending on the package"], pkgs: "Packages", noPk: "Packages will be announced soon. Send a request and we will share details.", month: "per month", year: "per year", ask: "Request this package", priceOn: "Price on request",
      spons: "Our sponsors", apply: "Sponsorship request", company: "Company name", contact: "Contact person", email: "Email", phone: "Phone (optional)", site: "Website (https://…)", country: "Country", pkg: "Package of interest", any: "Not decided yet", interest: "What would you like to sponsor? (tournament, live, academy…)", msg: "Your message", meet: "I would like a meeting", pref: "Preferred times", send: "Send request", okMsg: "Your request was received. We will review it and get back to you.", kit: "Download media kit (PDF)", kitH: "Sponsorship media kit", legal: "We make no promises of financial returns and do not accept ads that guarantee profits. All ad material is reviewed before it appears. Your data is used only to answer your request.", portal: "Sponsor portal", err: "Could not send: " }
  };
  var t = function (k) { return T[lang][k]; };
  function fmt(n) { return Number(n).toLocaleString(lang === "ar" ? "ar-IQ" : "en-US"); }
  function money(p) { return p.price == null ? t("priceOn") : fmt(p.price) + " " + esc(p.currency) + " / " + (p.period === "yearly" ? t("year") : t("month")); }
  function pname(p) { return lang === "en" && p.name_en ? p.name_en : p.name_ar; }
  function pinc(p) { var s = lang === "en" && p.includes_en ? p.includes_en : p.includes_ar; return s ? s.split(/\n+/).filter(Boolean) : []; }

  function statsHtml() {
    var order = ["members", "courses", "lessons", "certificates", "tournaments", "arena_players"], out = "";
    order.forEach(function (k) { if (stats[k] != null && Number(stats[k]) > 0) out += '<div class="stat"><b>' + fmt(stats[k]) + "</b><span>" + t(k) + "</span></div>"; });
    return out ? '<div class="stats">' + out + '</div><p class="meta" style="text-align:center">' + t("asof") + new Date(stats.asof || Date.now()).toLocaleDateString(lang === "ar" ? "ar-IQ" : "en-GB") + "</p>" : "";
  }
  function pkHtml() {
    if (!pk.length) return '<div class="empty">' + t("noPk") + "</div>";
    return '<div class="grid">' + pk.map(function (p) { return '<div class="card gold pk"><h3>' + esc(pname(p)) + '</h3><div class="price">' + money(p) + "</div><ul>" + pinc(p).map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + '</ul><a class="btn" href="#apply" data-pk="' + p.id + '">' + t("ask") + "</a></div>"; }).join("") + "</div>";
  }
  function render() {
    document.documentElement.lang = lang; document.documentElement.dir = lang === "ar" ? "rtl" : "ltr"; $("#lang").textContent = lang === "ar" ? "English" : "العربية"; $("#portal").textContent = t("portal");
    var logos = sp.filter(function (s) { return /^https:\/\//.test(s.logo_url || ""); });
    $("#view").innerHTML = '<section class="hero"><h1>' + t("h1") + '</h1><p class="lead">' + t("lead") + "</p></section>" + statsHtml() +
      "<h2>" + t("why") + '</h2><div class="card"><ul>' + t("whyList").map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul></div>" +
      "<h2>" + t("pkgs") + "</h2>" + pkHtml() +
      (logos.length ? "<h2>" + t("spons") + '</h2><div class="logos">' + logos.map(function (s) { var im = '<img src="' + esc(s.logo_url) + '" alt="' + esc(s.name) + '" loading="lazy">'; return /^https:\/\//.test(s.website || "") ? '<a href="' + esc(s.website) + '" target="_blank" rel="noopener sponsored">' + im + "</a>" : "<span>" + im + "</span>"; }).join("") + "</div>" : "") +
      '<h2 id="apply">' + t("apply") + '</h2><form class="card form c2" id="f" autocomplete="on">' +
      '<label>' + t("company") + '<input name="company" required maxlength="120"></label><label>' + t("contact") + '<input name="contact" required maxlength="80"></label>' +
      '<label>' + t("email") + '<input name="email" type="email" required maxlength="120"></label><label>' + t("phone") + '<input name="phone" maxlength="40"></label>' +
      '<label>' + t("site") + '<input name="site" type="url" maxlength="200" placeholder="https://"></label><label>' + t("country") + '<input name="country" maxlength="60"></label>' +
      '<label>' + t("pkg") + '<select name="pkg"><option value="">' + t("any") + "</option>" + pk.map(function (p) { return '<option value="' + p.id + '">' + esc(pname(p)) + "</option>"; }).join("") + "</select></label>" +
      '<label>' + t("interest") + '<input name="interest" maxlength="200"></label>' +
      '<label style="grid-column:1/-1">' + t("msg") + '<textarea name="message" maxlength="2000"></textarea></label>' +
      '<label class="row" style="grid-column:1/-1"><input type="checkbox" name="meet" style="width:auto"> ' + t("meet") + '</label><label style="grid-column:1/-1">' + t("pref") + '<input name="pref" maxlength="200"></label>' +
      '<input class="hp" name="hp" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      '<div style="grid-column:1/-1" class="row"><button class="btn" id="go">' + t("send") + '</button><button class="btn g" type="button" id="kit">' + t("kit") + '</button></div><div id="msg" style="grid-column:1/-1"></div></form>' +
      '<p class="foot noprint">' + t("legal") + "</p>" + kitHtml();
    $("#f").onsubmit = submit; $("#kit").onclick = function () { window.print(); };
    document.querySelectorAll("[data-pk]").forEach(function (a) { a.onclick = function () { $("#f").pkg.value = a.getAttribute("data-pk"); }; });
  }
  function kitHtml() { // يظهر عند الطباعة فقط، من نفس بيانات الصفحة الحية
    return '<section class="only-print"><h1>VEXORA: ' + t("kitH") + "</h1>" + statsHtml() + "<h2>" + t("pkgs") + "</h2>" + pk.map(function (p) { return "<p><b>" + esc(pname(p)) + "</b>: " + money(p) + "<br>" + pinc(p).map(esc).join(" · ") + "</p>"; }).join("") + "<p>albashafx.com/sponsors.html</p></section>";
  }
  async function submit(e) {
    e.preventDefault(); var f = e.target, m = $("#msg"), b = $("#go"); b.disabled = true; m.innerHTML = "";
    var r = await sb.rpc("biz_apply", { p_company: f.company.value, p_contact: f.contact.value, p_email: f.email.value, p_phone: f.phone.value, p_website: f.site.value, p_country: f.country.value, p_package: f.pkg.value || null, p_interest: f.interest.value, p_message: f.message.value, p_lang: lang, p_meeting: f.meet.checked, p_meeting_pref: f.pref.value, p_hp: f.hp.value });
    b.disabled = false;
    if (r.error) { m.innerHTML = '<div class="note warn">' + t("err") + esc(r.error.message) + "</div>"; return; }
    f.reset(); m.innerHTML = '<div class="note">' + t("okMsg") + "</div>";
  }
  async function boot() {
    if (!window.supabase) { $("#view").innerHTML = '<div class="empty">Error</div>'; return; }
    sb = window.supabase.createClient(CFG.URL, CFG.KEY);
    $("#lang").onclick = function () { lang = lang === "ar" ? "en" : "ar"; saveLang("vxb_lang", lang); render(); };
    /* الاتجاه وزر اللغة يتظبطون فوراً، والمحتوى يُرسم بعد وصول الأرقام (حتى ما تظهر «تُعلن الباقات قريباً» لحظياً) */
    document.documentElement.lang = lang; document.documentElement.dir = lang === "ar" ? "rtl" : "ltr"; $("#lang").textContent = lang === "ar" ? "English" : "العربية"; $("#portal").textContent = t("portal");
    var a = await Promise.all([sb.rpc("biz_public_stats"), sb.from("biz_packages").select("*").eq("active", true).order("sort"), sb.rpc("biz_public_sponsors")]);
    stats = a[0].data || {}; pk = a[1].data || []; sp = a[2].data || [];
    render();
  }
  boot();
})();
