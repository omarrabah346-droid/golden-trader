/* VEXORA VIRAL ENGINE: مركز الانتشار (للمدير). يجمع الأدوات الموجودة ولا يكرر وظائفها.
   - لا يكتب بقاعدة البيانات ولا يرسل رسائل ولا ينشر شي. ما فيه أرقام وهمية: الأرقام تجي من admin_growth/admin_campaigns فقط.
   - القوائم اليدوية (صناع المحتوى، المواضيع الرائجة) تنحفظ بمتصفح المدير فقط (localStorage). */
(function () {
  "use strict";
  var SITE = "https://albashafx.com";
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var $ = function (r, s) { return r.querySelector(s); };

  var TOOLS = [
    ["حاسبة حجم اللوت", "/tools/lot-size-calculator.html", "tool-lot"],
    ["حاسبة المخاطرة إلى العائد", "/tools/risk-reward-calculator.html", "tool-rr"],
    ["جلسات التداول بتوقيت بغداد", "/tools/trading-sessions.html", "tool-sessions"],
    ["حاسبة نقطة التعادل", "/free-tools.html", "tool-breakeven"],
    ["كل الأدوات المجانية", "/tools/", "tools-hub"],
    ["مقال: إدارة المخاطر", "/learn/risk-management.html", "learn-risk"],
    ["مقال: حجم اللوت", "/learn/lot-size.html", "learn-lot"],
    ["الصفحة الرئيسية", "/", "home"]
  ];
  var COUNTRIES = {
    iq: ["العراق", "بغداد"], sa: ["السعودية", "الرياض"], ae: ["الإمارات", "دبي"], kw: ["الكويت", "الكويت"],
    eg: ["مصر", "القاهرة"], jo: ["الأردن", "عمّان"], ma: ["المغرب", "الدار البيضاء"], dz: ["الجزائر", "الجزائر"]
  };

  function link(path, camp, partner) {
    var u = new URL(SITE + path);
    if (camp && /^[a-z0-9-]{2,40}$/i.test(camp)) u.searchParams.set("c", camp.toLowerCase());
    if (partner && /^[a-z0-9]{4,12}$/i.test(partner)) u.searchParams.set("p", partner.toUpperCase());
    return u.href;
  }

  /* أفكار محتوى: قوالب تعليمية مرتبطة بأدوات الموقع. ليست "ترندات" حية. */
  function ideas(cc, topic) {
    var c = COUNTRIES[cc] || COUNTRIES.iq, city = c[1], name = c[0];
    var L = [
      { t: "ريلز 20 ثانية", h: "أغلب الخسائر ما سببها التحليل، سببها حجم اللوت", b: "اعرض مثال رصيد 1000$ ومخاطرة 1% وكيف يطلع الحجم، وانتهي بالحاسبة المجانية.", tool: 0, camp: "reel-lot-" + cc },
      { t: "منشور تعليمي", h: "ليش تقدر تخسر أغلب صفقاتك وتبقى رابح؟", b: "جدول نسبة المخاطرة إلى العائد ونسبة التعادل (1:1 = 50%، 1:2 = 33%)، مع رابط الحاسبة.", tool: 1, camp: "post-rr-" + cc },
      { t: "ستوري/تغريدة يومية", h: "أي جلسة مفتوحة الآن بتوقيت " + city + "؟", b: "لقطة من أداة الجلسات وقت فتح لندن أو نيويورك، مع رابط الأداة. لا توصية، معلومة فقط.", tool: 2, camp: "story-sessions-" + cc },
      { t: "فيديو 60 ثانية", h: "3 أخطاء في وقف الخسارة يعملها المبتدئ بـ" + name, b: "اشرح الأخطاء بدون وعود ربح، وأحِل لمقال وقف الخسارة بالأكاديمية.", tool: 5, camp: "video-sl-" + cc },
      { t: "منشور نقاش", h: "كم نسبة المخاطرة التي تستخدمها بالصفقة؟", b: "سؤال تفاعلي بالتعليقات، وفي أول تعليق رابط الحاسبة والتحذير من المخاطر.", tool: 0, camp: "poll-risk-" + cc }
    ];
    if (topic) {
      L.unshift({ t: "محتوى على موضوع رائج (أدخلته يدوياً)", h: "«" + topic + "»: شنو علاقته بإدارة المخاطر؟", b: "اربط الموضوع بدرس تعليمي واحد فقط، بدون توقع اتجاه السوق أو وعد بالربح، وانتهي برابط أداة مفيدة.", tool: 1, camp: "trend-" + cc });
    }
    return L.map(function (i) {
      var tl = TOOLS[i.tool];
      return { t: i.t, h: i.h, b: i.b, toolName: tl[0], url: link(tl[1], i.camp), camp: i.camp };
    });
  }
  function caption(i) {
    return i.h + "\n\n" + i.b + "\n\nأداة مجانية بدون تسجيل: " + i.url + "\n\nمحتوى تعليمي وليس نصيحة استثمارية. التداول ينطوي على مخاطر عالية وقد تخسر رأس مالك.";
  }

  function cssOnce() {
    if (document.getElementById("vxv-css")) return;
    var s = document.createElement("style"); s.id = "vxv-css";
    s.textContent = ".vxv{display:grid;gap:14px}.vxv h3{margin:0 0 10px;font-size:16px}.vxv .g{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(150px,1fr))}" +
      ".vxv .k{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);border-radius:12px;padding:10px 12px}.vxv .k b{display:block;font-size:22px;color:var(--accent)}.vxv .k span{font-size:12.5px;color:#b9b9c1}" +
      ".vxv .row{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}.vxv input,.vxv select,.vxv textarea{background:#0d0d10;border:1px solid #3a3320;color:#f2f2f3;border-radius:10px;padding:9px 10px;font:inherit;max-width:100%}" +
      ".vxv .idea{border:1px solid #2c2717;border-radius:12px;padding:12px;background:#0f0f11;margin:8px 0}.vxv .idea b{color:#e7c784}.vxv .idea p{margin:6px 0;font-size:14px;line-height:1.8}" +
      ".vxv .need{border:1px dashed #6b5517;border-radius:12px;padding:12px;background:rgba(212,175,55,.06)}.vxv .need li{margin:4px 0;font-size:14px}" +
      ".vxv .ok{color:#34c98e}.vxv .no{color:#f0606f}.vxv table{width:100%;border-collapse:collapse;font-size:13.5px}.vxv th,.vxv td{padding:7px 8px;border-bottom:1px solid #222226;text-align:right}.vxv .tw{overflow:auto}" +
      ".vxv .top{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));align-items:stretch}.vxv .top .k b{font-size:26px}.vxv .top .cta{display:flex;align-items:center;justify-content:center;font-size:15px;font-weight:700;border-radius:12px;text-decoration:none}" +
      ".vxv details.idea summary{cursor:pointer;list-style:none;display:flex;justify-content:space-between;gap:8px;align-items:center}.vxv details.idea summary::-webkit-details-marker{display:none}.vxv details.idea summary span{font-size:13.5px;color:#f2f2f3}.vxv .more summary{cursor:pointer;font-weight:700;padding:4px 0}.vxv .sm1{font-size:13px;color:#b9b9c1;margin:6px 0}" +
      ".vxv code{direction:ltr;unicode-bidi:isolate;word-break:break-all;font-size:12.5px;color:#cfcfd6}";
    document.head.appendChild(s);
  }

  function store(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || "null"); return v == null ? d : v; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function copy(t, b) {
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { var o = b.textContent; b.textContent = "تم النسخ ✓"; setTimeout(function () { b.textContent = o; }, 1500); }, function () { window.prompt("انسخ", t); });
  }

  async function render(el, ctx) {
    cssOnce();
    ctx = ctx || {};
    var A = ctx.api || {};
    el.innerHTML = '<div class="vxv panel" id="vxv"><p class="label" style="margin:0">جاري التحميل…</p></div>';
    var root = el.querySelector("#vxv");

    var G = null, C = null, gErr = "", cErr = "";
    try { G = await A.aGrowth(); } catch (e) { gErr = e && e.message || "تعذر"; }
    try { C = await A.aCamps(); } catch (e) { cErr = e && e.message || "تعذر"; }
    var demo = !!ctx.demo;

    var h = '';
    h += '<section><h3>🚀 مركز الانتشار</h3><p class="label" style="margin:0">يجمع الأدوات الموجودة بمكان واحد. ما ينشر ولا يرسل شي تلقائياً، كل شي بموافقتك.</p>';
    h += '<div class="row">' + [
      ["📣 الحملات", "#growth/mkt"], ["🤖 وكيل التسويق ومصنع المحتوى", "#growth/marketing-ai"], ["🔗 مراقبة الإحالات", "#growth/refs"],
      ["📊 التقارير", "#growth/reports"], ["🤝 الشركاء", "#admin/partners"], ["🏆 المسابقات", "#growth/comps"]
    ].map(function (b) { return '<a class="btn sm" href="' + b[1] + '">' + b[0] + '</a>'; }).join("") + '</div></section>';

    /* 1) الشريط العلوي + القياس (بدون تكرار) */
    var conv = G && G.visits_30 > 0 ? (G.signups_30 / G.visits_30 * 100).toFixed(1) + "%" : "—";
    var dlt = G && G.signups_prev > 0 ? Math.round((G.signups_30 - G.signups_prev) / G.signups_prev * 100) + "%" : "—";
    var kv = function (v, l) { return '<div class="k"><b>' + esc(v != null ? v : "—") + '</b><span>' + l + '</span></div>'; };
    h = h.replace('</section>', '</section>');
    h += '<div class="top">' + kv(G && G.visits_30, "زيارات الحملات (30 يوم)") + kv(G && G.signups_30, "تسجيلات (30 يوم)") + kv(conv, "تحويل زيارة ← تسجيل") + kv(G && G.active_week, "نشطون هذا الأسبوع") +
      '<a class="btn gold cta" href="#vxLinkSec" id="vxGo">🔗 أنشئ رابط حملة</a></div>';
    h += '<section class="panel"><h3>📈 الحملات' + (demo ? ' <span class="no">(وضع تجريبي: أرقام عرض فقط)</span>' : '') + '</h3>';
    if (!G) h += '<p class="no">تعذر تحميل admin_growth: ' + esc(gErr) + '</p>';
    else if (G.sources && G.sources.length) h += '<p class="label">المصادر: ' + G.sources.map(function (s) { return esc(s.src) + " (" + esc(s.n) + ")"; }).join(" · ") + (dlt !== "—" ? ' · تغيّر التسجيلات: ' + esc(dlt) : '') + '</p>';
    if (C && C.length) {
      h += '<div class="tw"><table><thead><tr><th>الحملة</th><th>زيارات</th><th>تسجيلات</th><th>تفعيلات</th><th>انضمام قناة</th><th>تحويل</th></tr></thead><tbody>' +
        C.map(function (r) {
          var cv = r.visits > 0 ? (r.signups / r.visits * 100).toFixed(1) + "%" : "—";
          return '<tr><td>' + esc(r.name || r.code || r.slug || "") + '</td><td>' + esc(r.visits || 0) + '</td><td>' + esc(r.signups || 0) + '</td><td>' + esc(r.activated || 0) + '</td><td>' + esc(r.joins || 0) + '</td><td>' + cv + '</td></tr>';
        }).join("") + '</tbody></table></div>';
    } else if (!cErr) h += '<p class="label">ما في حملات مسجّلة بعد. أنشئ رابط حملة من الأسفل وسجّله بتبويب «التسويق».</p>';
    h += '<details class="more"><summary>ما الذي يحتاج ربط خارجي؟ (ما أعرض أرقامه حتى ما أخترعها)</summary><ul class="sm1">' +
      '<li>الزيارات الحقيقية والدول: Google Search Console أو Cloudflare Web Analytics (مجاني، يحتاج سطر واحد بعد موافقتك).</li>' +
      '<li>عدد مشاركات المحتوى: تيليجرام وإنستغرام ما يعطون رقماً موحداً بدون ربط API. الموجود حالياً زيارات الحملات.</li>' +
      '<li>نجاح الإحالات: بتبويب «مراقبة الإحالات».</li></ul></details></section>';

    /* 2) رابط حملة */
    h += '<section class="panel" id="vxLinkSec"><h3>🔗 رابط حملة بكود شريك</h3><div class="row">' +
      '<select id="vxTool">' + TOOLS.map(function (t, i) { return '<option value="' + i + '">' + esc(t[0]) + '</option>'; }).join("") + '</select>' +
      '<input id="vxCamp" placeholder="اسم الحملة (إنجليزي) مثل reel-gold-1" maxlength="40" dir="ltr">' +
      '<input id="vxPart" placeholder="كود الشريك (اختياري)" maxlength="12" dir="ltr"></div>' +
      '<div class="row"><code id="vxOut"></code></div><div class="row"><button class="btn sm gold" type="button" id="vxCopy">نسخ الرابط</button>' +
      '<a class="btn sm" id="vxTg" target="_blank" rel="noopener">تيليجرام</a><a class="btn sm" id="vxWa" target="_blank" rel="noopener">واتساب</a></div></section>';

    /* 3) الأفكار */
    h += '<section class="panel"><h3>💡 محرك الأفكار</h3><p class="label" style="margin:0 0 8px">قوالب تعليمية لكل دولة (مو ترندات حية). لموضوع رائج اكتبه يدوياً.</p>' +
      '<div class="row"><select id="vxCty">' + Object.keys(COUNTRIES).map(function (k) { return '<option value="' + k + '">' + COUNTRIES[k][0] + '</option>'; }).join("") + '</select>' +
      '<input id="vxTopic" placeholder="موضوع رائج (اختياري)" maxlength="80"></div><div id="vxIdeas"></div>' +
      '<details class="more"><summary>قواعد الترويج المالي</summary><ul class="sm1"><li>لا وعود بالربح ولا لقطات أرباح كدليل.</li><li>كل منشور فيه تحذير المخاطر.</li><li>الإعلانات المدفوعة للفوركس ممنوعة أو مقيّدة: ننشر عضوياً.</li><li>لا نستهدف من هم دون 18 سنة.</li></ul></details></section>';

    /* 4) صناع المحتوى */
    h += '<section class="panel"><h3>🤝 فرص التعاون مع صناع المحتوى</h3><p class="label" style="margin:0 0 8px">قائمة يدوية تنحفظ بمتصفحك فقط. البحث التلقائي عن صناع المحتوى يحتاج ربط خارجي.</p>' +
      '<div class="row"><input id="vxCn" placeholder="الاسم"><input id="vxCp" placeholder="المنصة"><input id="vxCu" placeholder="الرابط" dir="ltr"><button class="btn sm" type="button" id="vxCa">أضف</button><button class="btn sm" type="button" id="vxCx">تصدير CSV</button></div>' +
      '<div class="tw"><table><thead><tr><th>الاسم</th><th>المنصة</th><th>الرابط</th><th>الحالة</th><th></th></tr></thead><tbody id="vxCl"></tbody></table></div>' +
      '<details style="margin-top:8px"><summary>قالب رسالة تعاون (للنسخ، تراجعها وترسلها بنفسك)</summary><p style="line-height:1.9">هلا {الاسم}، أنا عمر من أكاديمية فيكسورا. نشتغل على أدوات تعليمية مجانية لإدارة المخاطر (حاسبة لوت وجلسات التداول بتوقيت بغداد). أحب أعرض عليك رابط خاص بك تشاركه إذا تراه يفيد متابعينك، وتحصل على عمولة حسب برنامج الشركاء. المحتوى تعليمي بدون وعود ربح. يناسبك نحچي؟</p><button class="btn sm" type="button" id="vxMsg">نسخ القالب</button></details></section>';

    /* 5) فحص SEO */
    h += '<section class="panel"><h3>🔎 فحص SEO الحي</h3><div id="vxSeo" class="label">جاري الفحص…</div></section>';

    root.innerHTML = h;

    /* رابط حملة */
    function upd() {
      var t = TOOLS[+$(root, "#vxTool").value], camp = $(root, "#vxCamp").value.trim() || t[2], p = $(root, "#vxPart").value.trim();
      var u = link(t[1], camp, p);
      $(root, "#vxOut").textContent = u;
      $(root, "#vxTg").href = "https://t.me/share/url?url=" + encodeURIComponent(u) + "&text=" + encodeURIComponent(t[0] + " (مجاني):");
      $(root, "#vxWa").href = "https://wa.me/?text=" + encodeURIComponent(t[0] + " (مجاني): " + u);
    }
    ["#vxTool", "#vxCamp", "#vxPart"].forEach(function (s) { $(root, s).addEventListener("input", upd); });
    $(root, "#vxCopy").onclick = function () { copy($(root, "#vxOut").textContent, this); };
    upd();
    $(root, "#vxGo").onclick = function (e) { e.preventDefault(); $(root, "#vxLinkSec").scrollIntoView({ behavior: "smooth" }); $(root, "#vxCamp").focus(); };

    /* أفكار */
    function drawIdeas() {
      var L = ideas($(root, "#vxCty").value, $(root, "#vxTopic").value.trim());
      $(root, "#vxIdeas").innerHTML = L.map(function (i, n) {
        return '<details class="idea"><summary><span><b>' + esc(i.t) + '</b> · ' + esc(i.h) + '</span><button class="btn sm" type="button" data-cp="' + n + '">نسخ</button></summary><p>' + esc(i.b) + '</p><p class="sm1">' + esc(i.toolName) + ' · <code>' + esc(i.camp) + '</code></p></details>';
      }).join("");
      $(root, "#vxIdeas").onclick = function (e) { var b = e.target.closest("[data-cp]"); if (b) e.preventDefault(); if (b) copy(caption(L[+b.dataset.cp]), b); };
    }
    $(root, "#vxCty").addEventListener("change", drawIdeas); $(root, "#vxTopic").addEventListener("input", drawIdeas);
    drawIdeas();

    /* صناع المحتوى */
    var KEY = "vxv_creators";
    function drawC() {
      var L = store(KEY, []);
      $(root, "#vxCl").innerHTML = L.length ? L.map(function (r, i) {
        return '<tr><td>' + esc(r.n) + '</td><td>' + esc(r.p) + '</td><td dir="ltr">' + esc(r.u) + '</td><td><select data-st="' + i + '">' + ["جديد", "تم التواصل", "وافق", "رفض"].map(function (s) { return '<option' + (s === r.s ? " selected" : "") + '>' + s + '</option>'; }).join("") + '</select></td><td><button class="btn sm" data-rm="' + i + '" type="button">حذف</button></td></tr>';
      }).join("") : '<tr><td colspan="5" class="label">القائمة فاضية.</td></tr>';
    }
    $(root, "#vxCa").onclick = function () {
      var n = $(root, "#vxCn").value.trim(); if (!n) return;
      var L = store(KEY, []); L.push({ n: n.slice(0, 60), p: $(root, "#vxCp").value.trim().slice(0, 30), u: $(root, "#vxCu").value.trim().slice(0, 200), s: "جديد" });
      save(KEY, L); ["#vxCn", "#vxCp", "#vxCu"].forEach(function (s) { $(root, s).value = ""; }); drawC();
    };
    $(root, "#vxCl").addEventListener("click", function (e) { var b = e.target.closest("[data-rm]"); if (!b) return; var L = store(KEY, []); L.splice(+b.dataset.rm, 1); save(KEY, L); drawC(); });
    $(root, "#vxCl").addEventListener("change", function (e) { var s = e.target.closest("[data-st]"); if (!s) return; var L = store(KEY, []); if (L[+s.dataset.st]) { L[+s.dataset.st].s = s.value; save(KEY, L); } });
    $(root, "#vxCx").onclick = function () {
      var L = store(KEY, []), q = function (v) { v = String(v == null ? "" : v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
      var csv = "﻿" + "name,platform,url,status\n" + L.map(function (r) { return [r.n, r.p, r.u, r.s].map(q).join(","); }).join("\n");
      var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })); a.download = "creators.csv"; document.body.appendChild(a); a.click(); a.remove();
    };
    $(root, "#vxMsg").onclick = function () { copy($(root, "details p").textContent, this); };
    drawC();

    /* فحص SEO حي: يقرأ ملفات الموقع الفعلية */
    (async function () {
      var out = [], f = async function (p) { try { var r = await fetch(p, { cache: "no-store" }); return r.ok ? await r.text() : null; } catch (e) { return null; } };
      var row = function (ok, t) { out.push('<div class="' + (ok ? "ok" : "no") + '">' + (ok ? "✓" : "✗") + " " + esc(t) + "</div>"); };
      var sm = await f("sitemap.xml"), rb = await f("robots.txt"), ix = await f("./");
      row(!!sm, "sitemap.xml" + (sm ? " (" + (sm.match(/<loc>/g) || []).length + " رابط)" : " غير موجود"));
      row(!!rb && /Sitemap:/i.test(rb), "robots.txt يذكر الـ Sitemap");
      row(!!rb && !/Disallow:\s*\/\s*$/m.test(rb), "robots.txt لا يمنع الموقع كله");
      row(!!ix && /rel="canonical"/.test(ix), "الرئيسية فيها canonical");
      row(!!ix && /<h1[ >]/.test(ix), "الرئيسية فيها H1 بالـ HTML الأصلي (يقرأه جوجل بدون JavaScript)");
      row(!!ix && /application\/ld\+json/.test(ix), "الرئيسية فيها بيانات منظمة (JSON-LD)");
      row(!!ix && /property="og:image"/.test(ix), "Open Graph موجود");
      row(!!sm && /app\.html/.test(sm), "app.html مفهرسة وموجودة بالـ sitemap (قرار مؤقت حتى تتوفر بيانات Search Console)");
      var bad = out.filter(function (x) { return x.indexOf('class="no"') > -1; });
      $(root, "#vxSeo").innerHTML = bad.length ? '<div class="no">⚠ ' + bad.length + ' من ' + out.length + ' بنود تحتاج انتباه</div>' + bad.join("") + '<details class="more"><summary>كل البنود</summary>' + out.join("") + '</details>' : '<div class="ok">✓ كل ' + out.length + ' بنود SEO سليمة</div><details class="more"><summary>عرض التفاصيل</summary>' + out.join("") + '</details>';
    })();
  }

  window.VexoraViral = { render: render, ideas: ideas, link: link };
})();
