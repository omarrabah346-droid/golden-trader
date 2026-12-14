/* VEXORA GROWTH: دعوات، تحديات، اختبار الشخصية، ملفات عامة، أوسمة. كل الكتابة عبر دوال Supabase المحمية (vg_*).
   لا مكافآت مرتبطة بإيداع أو حجم تداول. الأرقام كلها حقيقية من القاعدة. */
(function () {
  "use strict";
  var CFG = { URL: "https://rczvkpzxkwxzoivyiblo.supabase.co", KEY: "sb_publishable_S4Huon2QXOIltvxoFIDdXQ_h79LR245", TOKEN_KEY: "sb-rczvkpzxkwxzoivyiblo-auth-token" };
  if (window.VX_BIZ_CFG) CFG = Object.assign(CFG, window.VX_BIZ_CFG);
  var SITE = (window.VX_SITE || "https://albashafx.com/");
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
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
  var LANG = pickLang("vg_lang");
  var T = {
    ar: { login: "سجّل الدخول بحسابك في المنصة أولاً.", signin: "تسجيل الدخول", copy: "نسخ الرابط", copied: "تم النسخ ✓", dl: "حمّل البطاقة", shareCard: "شارك البطاقة", tg: "تيليجرام", wa: "واتساب", x: "X", fb: "فيسبوك",
      risk: "محتوى تعليمي وليس نصيحة استثمارية. التداول ينطوي على مخاطر عالية.", err: "حدث خطأ", loading: "…", start: "ابدأ", next: "التالي", seeRes: "اعرض النتيجة", of: "من", sec: "ثانية" },
    en: { login: "Please sign in to the platform first.", signin: "Sign in", copy: "Copy link", copied: "Copied ✓", dl: "Download card", shareCard: "Share card", tg: "Telegram", wa: "WhatsApp", x: "X", fb: "Facebook",
      risk: "Educational content, not investment advice. Trading involves high risk.", err: "Something went wrong", loading: "…", start: "Start", next: "Next", seeRes: "See result", of: "of", sec: "s" }
  };
  var t = function (k) { return (T[LANG] || T.ar)[k] || T.ar[k] || k; };
  var L = function (ar, en) { return LANG === "en" ? en : ar; };
  var S = { sb: null, user: null, admin: false };

  function toast(m, err) { var e = document.createElement("div"); e.className = "toast" + (err ? " err" : ""); e.textContent = m; document.body.appendChild(e); setTimeout(function () { e.remove(); }, 3600); }
  function ok(r) { if (r.error) throw new Error(r.error.message || t("err")); return r.data; }
  var rpc = async function (fn, a) { return ok(await S.sb.rpc(fn, a || {})); };
  function anon() { var k = "vg_anon"; try { var v = localStorage.getItem(k); if (!v) { v = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()); localStorage.setItem(k, v); } return v; } catch (e) { return "na"; } }
  function device() { var k = "vg_dev"; try { var v = localStorage.getItem(k); if (!v) { v = Array.from(crypto.getRandomValues(new Uint8Array(16))).map(function (b) { return b.toString(16).padStart(2, "0"); }).join(""); localStorage.setItem(k, v); } return v; } catch (e) { return ""; } }
  var q = new URLSearchParams(location.search);

  /* دعوات i معطّلة (قرار المالك): لا التقاط ولا مطالبة. التقاط الحملة (c): لا يُحفظ إلا بصيغة سليمة */
  (function capture() {
    try {
      var c = q.get("c");
      if (c && /^[a-z0-9-]{2,40}$/i.test(c)) localStorage.setItem("vx_c", c.toLowerCase());
    } catch (e) { }
  })();
  var inv = function () { return ""; };
  var camp = function () { try { return localStorage.getItem("vx_c") || ""; } catch (e) { return ""; } };

  async function boot(needLogin) {
    if (!window.supabase) throw new Error("lib");
    S.sb = window.supabase.createClient(CFG.URL, CFG.KEY);
    var ses = (await S.sb.auth.getSession()).data.session; S.user = ses && ses.user;
    if (S.user) {
      try { var p = await S.sb.from("profiles").select("role,full_name,email").eq("id", S.user.id).limit(1); S.admin = !!(p.data && p.data[0] && p.data[0].role === "admin"); } catch (e) { }
      try { await S.sb.rpc("vg_touch_device", { p_device: device() }); } catch (e) { }
    }
    track("visit", "", "");
    if (needLogin && !S.user) { $("#view").innerHTML = '<div class="empty">' + t("login") + '<br><br><a class="btn gold" href="app.html#signup">' + t("signin") + "</a></div>"; return false; }
    return true;
  }
  function track(kind, target, ch) { try { S.sb.rpc("vg_track", { p_kind: kind, p_ref: "", p_camp: camp(), p_anon: anon(), p_target: target || document.body.dataset.page || "", p_channel: ch || "" }).then(function () { }, function () { }); } catch (e) { } }

  /* ---------- مشاركة ---------- */
  function shareUrl(path, ch) {
    var u = new URL(path, SITE);
    u.searchParams.set("c", "vg-" + (ch || "share")); return u.href;
  }
  function shareBar(host, o) {
    var url = function (ch) { return shareUrl(o.path, ch); }, msg = function () { return o.text; };
    var links = [["tg", "telegram", function () { return "https://t.me/share/url?url=" + encodeURIComponent(url("telegram")) + "&text=" + encodeURIComponent(msg()); }],
      ["wa", "whatsapp", function () { return "https://wa.me/?text=" + encodeURIComponent(msg() + "\n" + url("whatsapp")); }],
      ["x", "x", function () { return "https://twitter.com/intent/tweet?text=" + encodeURIComponent(msg()) + "&url=" + encodeURIComponent(url("x")); }],
      ["fb", "facebook", function () { return "https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(url("facebook")); }]];
    var h = '<div class="row vgbar">' + links.map(function (l) { return '<a class="btn sm" target="_blank" rel="noopener noreferrer" data-ch="' + l[1] + '" href="' + esc(l[2]()) + '">' + t(l[0]) + "</a>"; }).join("") + '<button class="btn sm" data-copy>' + t("copy") + "</button></div>";
    if (o.card) h += '<div class="vgcard"><canvas hidden></canvas><div class="row"><button class="btn gold sm" data-dl>' + t("dl") + '</button><button class="btn sm" data-sh>' + t("shareCard") + '</button></div><div class="vgprev"></div></div>';
    host.innerHTML = h;
    $$("[data-ch]", host).forEach(function (a) { a.onclick = function () { a.href = links.filter(function (l) { return l[1] === a.dataset.ch; })[0][2](); track("share", o.path, a.dataset.ch); }; });
    $("[data-copy]", host).onclick = function () { var b = this; track("share", o.path, "copy"); (navigator.clipboard ? navigator.clipboard.writeText(url("copy")) : Promise.reject()).then(function () { var x = b.textContent; b.textContent = t("copied"); setTimeout(function () { b.textContent = x; }, 1800); }, function () { window.prompt(t("copy"), url("copy")); }); };
    if (o.card) {
      var build = function () { var c = window.VxCard.drawCard(Object.assign({ note: t("risk") }, o.card()), url("card")); var p = $(".vgprev", host); p.innerHTML = ""; p.appendChild(c); return c; };
      build();
      $("[data-dl]", host).onclick = function () { track("card_dl", o.path, "card"); build().toBlob(function (b) { var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "vexora-" + (o.name || "card") + ".png"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); }, "image/png"); };
      $("[data-sh]", host).onclick = function () { track("share", o.path, "card"); build().toBlob(function (b) { var f = new File([b], "vexora.png", { type: "image/png" }); if (navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f], text: msg() + "\n" + url("card") }).catch(function () { }); else toast(L("حمّل البطاقة وشاركها يدوياً", "Download the card and share it manually")); }, "image/png"); };
    }
  }
  async function myCode() { return ""; }

  /* ---------- أسئلة (نصوص عامة؛ مفاتيح الإجابة على الخادم فقط) ---------- */
  var QB = {
    1: ["ما أفضل نسبة مخاطرة للصفقة الواحدة لحساب صغير؟", "What is a sensible per-trade risk for a small account?", ["10% أو أكثر", "1% إلى 2% من الحساب", "50% عندما تكون واثقاً", "لا حد ثابتاً"], ["10% or more", "1% to 2% of the account", "50% when confident", "No fixed limit"]],
    2: ["ماذا يفعل أمر وقف الخسارة؟", "What does a stop-loss do?", ["يضمن الربح", "يمنع الخسارة نهائياً", "يغلق الصفقة عند مستوى خسارة محدد مسبقاً", "يضاعف الحجم"], ["Guarantees profit", "Prevents any loss", "Closes the trade at a predefined loss level", "Doubles the size"]],
    3: ["الرافعة المالية العالية…", "High leverage…", ["تضخّم الربح والخسارة معاً", "تضمن الربح", "تقلل المخاطر", "لا تؤثر على الخسارة"], ["Magnifies both profit and loss", "Guarantees profit", "Reduces risk", "Does not affect loss"]],
    4: ["بعد خسارتين متتاليتين، التصرف الأسلم:", "After two losses in a row, the safest move is:", ["مضاعفة الحجم للتعويض", "الالتزام بالخطة وربما التوقف وتقييم الصفقات", "إلغاء وقف الخسارة", "الدخول بلا تحليل"], ["Double size to recover", "Stick to the plan and review, maybe pause", "Remove the stop-loss", "Enter without analysis"]],
    5: ["نسبة المخاطرة إلى العائد 1:2 تعني:", "A 1:2 risk-to-reward ratio means:", ["تخسر 2 لتربح 1", "ربح مضمون", "الصفقة بلا خسارة", "تخاطر بوحدة لهدف ربح وحدتين"], ["Lose 2 to win 1", "Guaranteed profit", "A trade with no loss", "Risk one unit for a two-unit target"]],
    6: ["أفضل تعامل مع الأخبار الكبرى:", "Best way to handle major news events:", ["الدخول بأكبر حجم", "تقليل الحجم أو الانتظار لأن التذبذب والانزلاق يزدادان", "تجاهل وقف الخسارة", "الشراء دائماً"], ["Enter with max size", "Reduce size or wait, as volatility and slippage rise", "Ignore the stop-loss", "Always buy"]],
    7: ["سجل التداول (Journal) يفيد في:", "A trading journal helps to:", ["إخفاء الأخطاء", "ضمان الربح", "مراجعة القرارات وتحسين الانضباط", "زيادة الرافعة"], ["Hide mistakes", "Guarantee profit", "Review decisions and improve discipline", "Increase leverage"]],
    8: ["الحساب التجريبي يصلح لـ:", "A demo account is useful for:", ["اختبار الخطة دون مخاطرة مالية حقيقية", "ضمان نتائج الحساب الحقيقي", "جني أرباح حقيقية", "تجاوز الانضباط"], ["Testing a plan without real financial risk", "Guaranteeing live results", "Earning real profit", "Skipping discipline"]],
    9: ["أي مما يلي علامة تحذير من عرض احتيالي؟", "Which is a red flag of a scam offer?", ["ترخيص واضح ومعلن", "شفافية في المخاطر", "شرح الرسوم", "وعد بأرباح مضمونة ثابتة"], ["Clear public licence", "Risk transparency", "Fees explained", "Promise of guaranteed fixed profits"]],
    10: ["قبل الدخول في صفقة، أهم سؤال:", "Before entering a trade, the key question is:", ["كم سأربح بأقصى حالة؟", "ماذا يقول الآخرون؟", "كم أنا مستعد أن أخسر وأين الخروج؟", "هل السوق أخضر؟"], ["How much can I win at most?", "What are others saying?", "How much am I willing to lose and where do I exit?", "Is the market green?"]]
  };
  var ARCH = {
    strategist: ["المخطِّط الاستراتيجي", "The Strategist", "تفكّر بالصورة الكبيرة وتبني خطة قبل أي صفقة.", "You think big-picture and plan before any trade."],
    guardian: ["الحارس", "The Guardian", "حماية رأس المال أولاً، وتحب الانضباط وإدارة المخاطر.", "Capital protection first; you value discipline and risk control."],
    sniper: ["القنّاص", "The Sniper", "تنتظر الفرصة الواضحة وتدخل بدقة وبحجم محسوب.", "You wait for clear setups and enter with precision."],
    explorer: ["المستكشف", "The Explorer", "فضولي، تحب التجربة والتعلّم من كل سيناريو.", "Curious; you learn by exploring every scenario."],
    builder: ["البنّاء", "The Builder", "تبني ببطء ومثابرة، تركز على العادات طويلة المدى.", "You build slowly and consistently, focused on long-term habits."]
  };
  var QZ = [
    ["أول ما تفعله قبل الدخول في صفقة؟", "First thing you do before a trade?", [["أضع خطة وسيناريوهات", "strategist"], ["أحدد حجم الخسارة المقبولة", "guardian"], ["أنتظر إشارة دقيقة", "sniper"], ["أجرّب وأتعلم", "explorer"]]],
    ["كيف تتعامل مع خسارة؟", "How do you handle a loss?", [["أراجع الخطة", "strategist"], ["أقلل الحجم وأحمي الحساب", "guardian"], ["أنتظر الفرصة التالية بهدوء", "sniper"], ["أدوّنها وأبني عادة أفضل", "builder"]]],
    ["ما يغريك أكثر في السوق؟", "What attracts you most?", [["فهم الصورة الكبيرة", "strategist"], ["الاستقرار والبقاء بالسوق", "guardian"], ["اقتناص حركة واضحة", "sniper"], ["اكتشاف أفكار جديدة", "explorer"]]],
    ["كيف تتعلم؟", "How do you learn?", [["دراسة منهجية", "strategist"], ["قواعد وقوائم تحقق", "guardian"], ["الممارسة على حساب تجريبي", "explorer"], ["خطوة يومية صغيرة", "builder"]]],
    ["هدفك الأهم؟", "Your main goal?", [["نظام متكامل", "strategist"], ["عدم خسارة رأس المال", "guardian"], ["دقة الدخول", "sniper"], ["مسار طويل مستمر", "builder"]]],
    ["عند فرصة مغرية بلا خطة؟", "A tempting setup with no plan?", [["أكتب خطة أولاً", "strategist"], ["أتجاوزها", "guardian"], ["أنتظر تأكيداً", "sniper"], ["أجرّبها تجريبياً", "explorer"]]],
    ["كيف تقيس تقدمك؟", "How do you measure progress?", [["جودة القرارات", "strategist"], ["التزام قواعد المخاطرة", "guardian"], ["نسبة الدقة", "sniper"], ["الثبات عبر الأسابيع", "builder"]]]
  ];

  var PAGES = {};
  /* ---------- اختبار الشخصية ---------- */
  PAGES.quiz = async function () {
    await boot(false); await myCode(); var v = $("#view"), i = 0, sc = {};
    function ask() {
      var Q = QZ[i];
      v.innerHTML = '<div class="card gold"><div class="meta">' + (i + 1) + " " + t("of") + " " + QZ.length + "</div><h2>" + esc(L(Q[0], Q[1])) + '</h2><div class="vgopts">' + Q[2].map(function (o, k) { return '<button class="btn vgopt" data-k="' + k + '">' + esc(L(o[0], o[0] === o[0] ? en(o[0]) : o[0])) + "</button>"; }).join("") + "</div></div>";
      $$(".vgopt", v).forEach(function (b) { b.onclick = function () { var a = Q[2][+b.dataset.k][1]; sc[a] = (sc[a] || 0) + 1; i++; if (i < QZ.length) ask(); else done(); }; });
    }
    var EN = { "أضع خطة وسيناريوهات": "I make a plan with scenarios", "أحدد حجم الخسارة المقبولة": "I set my acceptable loss", "أنتظر إشارة دقيقة": "I wait for a precise signal", "أجرّب وأتعلم": "I try and learn", "أراجع الخطة": "I review the plan", "أقلل الحجم وأحمي الحساب": "I cut size and protect the account", "أنتظر الفرصة التالية بهدوء": "I calmly wait for the next setup", "أدوّنها وأبني عادة أفضل": "I journal it and build a better habit", "فهم الصورة الكبيرة": "Understanding the big picture", "الاستقرار والبقاء بالسوق": "Stability and staying in the market", "اقتناص حركة واضحة": "Catching a clear move", "اكتشاف أفكار جديدة": "Discovering new ideas", "دراسة منهجية": "Structured study", "قواعد وقوائم تحقق": "Rules and checklists", "الممارسة على حساب تجريبي": "Practising on a demo account", "خطوة يومية صغيرة": "A small daily step", "نظام متكامل": "A complete system", "عدم خسارة رأس المال": "Not losing my capital", "دقة الدخول": "Entry precision", "مسار طويل مستمر": "A long consistent path", "أكتب خطة أولاً": "I write a plan first", "أتجاوزها": "I skip it", "أنتظر تأكيداً": "I wait for confirmation", "أجرّبها تجريبياً": "I test it on demo", "جودة القرارات": "Decision quality", "التزام قواعد المخاطرة": "Following risk rules", "نسبة الدقة": "Hit rate", "الثبات عبر الأسابيع": "Consistency over weeks" };
    function en(s) { return LANG === "en" ? (EN[s] || s) : s; }
    async function done() {
      var top = Object.keys(sc).sort(function (a, b) { return sc[b] - sc[a]; })[0] || "explorer";
      try { await rpc("vg_quiz_save", { p_arch: top, p_scores: sc, p_anon: anon() }); } catch (e) { }
      var a = ARCH[top];
      v.innerHTML = '<div class="card gold"><div class="meta">' + L("شخصيتك في التداول", "Your trading personality") + "</div><h1><em>" + esc(L(a[0], a[1])) + "</em></h1><p>" + esc(L(a[2], a[3])) + '</p></div><div class="card"><h3>' + L("شارك نتيجتك", "Share your result") + '</h3><div id="sh"></div></div><div class="card"><h3>' + L("جرّب تحدياً بين الأصدقاء", "Try a friends challenge") + '</h3><a class="btn gold" href="challenge.html">' + L("ابدأ تحدياً", "Start a challenge") + "</a></div>" + '<p class="meta">' + esc(t("risk")) + "</p>";
      shareBar($("#sh"), { path: "quiz.html", name: "quiz", text: L("شخصيتي في التداول: " + a[0] + " — اكتشف شخصيتك مجاناً على فيكسورا", "My trading personality: " + a[1] + " — find yours free on VEXORA"), card: function () { return { title: L("شخصيتي في التداول: ", "My trading personality: ") + L(a[0], a[1]), big: "★", bigLabel: L(a[2], a[3]), lines: [L("اختبار مجاني من فيكسورا", "Free quiz by VEXORA")], tone: "gold" }; } });
    }
    v.innerHTML = '<div class="card gold"><h1>' + L("ما شخصيتك في التداول؟", "What is your trading personality?") + "</h1><p>" + L("٧ أسئلة سريعة، مجاني، ولا يطلب أي بيانات مالية.", "7 quick questions, free, no financial data asked.") + '</p><button class="btn gold" id="go">' + t("start") + "</button></div>";
    $("#go").onclick = ask;
  };

  /* ---------- التحديات ---------- */
  PAGES.challenge = async function () {
    var logged = await boot(false); await myCode(); var v = $("#view"), code = (q.get("code") || "").toUpperCase();
    if (!/^[A-Z0-9]{8}$/.test(code)) {
      if (!S.user) { v.innerHTML = '<div class="empty">' + t("login") + '<br><br><a class="btn gold" href="app.html#signup">' + t("signin") + "</a></div>"; return; }
      var mine = []; try { mine = await rpc("vg_my_challenges"); } catch (e) { }
      v.innerHTML = '<div class="card gold"><h1>' + L("تحدّي المخاطر", "Risk Challenge") + "</h1><p>" + L("٥ أسئلة في إدارة المخاطر. أنشئ تحدياً وادعُ أصدقاءك. الإجابات تُصحَّح على الخادم.", "5 risk-management questions. Create a challenge and invite friends. Answers are scored server-side.") + '</p><form id="f" class="row"><input name="t" maxlength="60" placeholder="' + L("اسم التحدي", "Challenge name") + '" required><button class="btn gold">' + L("أنشئ التحدي", "Create") + "</button></form></div>" +
        (mine.length ? '<div class="card"><h3>' + L("تحدياتي", "My challenges") + "</h3>" + mine.map(function (c) { return '<a class="btn sm" href="challenge.html?code=' + esc(c.code) + '">' + esc(c.title || c.code) + "</a> "; }).join("") + "</div>" : "");
      $("#f").onsubmit = async function (e) { e.preventDefault(); try { var r = await rpc("vg_challenge_create", { p_title: this.t.value }); location.href = "challenge.html?code=" + r.code; } catch (x) { toast(x.message, true); } };
      return;
    }
    var g = await rpc("vg_challenge_get", { p_code: code });
    if (!g) { v.innerHTML = '<div class="empty">' + L("التحدي غير موجود", "Challenge not found") + "</div>"; return; }
    function board() { return '<div class="card"><h3>' + L("لوحة التحدي", "Leaderboard") + "</h3>" + (g.board.length ? '<ol class="vgbd">' + g.board.map(function (b) { return "<li" + (b.me ? ' class="me"' : "") + "><span>" + esc(b.name) + "</span><b>" + b.score + "/" + b.total + '</b><small>' + (b.ms / 1000).toFixed(1) + t("sec") + "</small></li>"; }).join("") + "</ol>" : '<div class="meta">' + L("لا مشاركات بعد", "No entries yet") + "</div>") + "</div>"; }
    function shareBox(extra) { return '<div class="card"><h3>' + L("ادعُ أصدقاءك", "Invite friends") + '</h3><div id="sh"></div></div>'; }
    function mountShare(score) { shareBar($("#sh"), { path: "challenge.html?code=" + code, name: "challenge", text: L("تحدّيتك في تحدي المخاطر على فيكسورا", "I challenge you in the VEXORA Risk Challenge"), card: function () { return { title: g.title || L("تحدي المخاطر", "Risk Challenge"), big: score == null ? "5Q" : score + "/5", bigLabel: score == null ? L("هل تتغلب عليّ؟", "Can you beat me?") : L("نتيجتي", "My score"), lines: [L("تحدٍّ بين الأصدقاء", "A friends challenge"), L("بدون أي إيداع أو مبالغ", "No deposits, no money")], tone: "gold" }; } }); }
    if (!g.open) { v.innerHTML = '<div class="card"><h1>' + esc(g.title) + '</h1><div class="note warn">' + L("انتهى هذا التحدي", "This challenge has ended") + "</div></div>" + board(); return; }
    if (g.played) { v.innerHTML = '<div class="card gold"><h1>' + esc(g.title) + '</h1><div class="meta">' + L("من", "by") + " " + esc(g.creator) + "</div></div>" + board() + shareBox(); mountShare(null); return; }
    v.innerHTML = '<div class="card gold"><h1>' + esc(g.title || L("تحدي المخاطر", "Risk Challenge")) + '</h1><div class="meta">' + L("من", "by") + " " + esc(g.creator) + "</div><p>" + L("٥ أسئلة، الأسرع والأدق يتصدّر. لا مال ولا إيداعات.", "5 questions; fastest and most accurate tops the board. No money, no deposits.") + '</p><button class="btn gold" id="go">' + t("start") + "</button></div>" + board();
    if (!S.user) { $("#go").outerHTML = '<a class="btn gold" href="app.html#signup">' + t("signin") + "</a>"; return; }
    $("#go").onclick = function () {
      var i = 0, ans = [], t0 = Date.now();
      (function ask() {
        var Q = QB[g.ids[i]]; if (!Q) { v.innerHTML = '<div class="empty">' + t("err") + "</div>"; return; }
        v.innerHTML = '<div class="card gold"><div class="meta">' + (i + 1) + " " + t("of") + " 5</div><h2>" + esc(L(Q[0], Q[1])) + '</h2><div class="vgopts">' + (LANG === "en" ? Q[3] : Q[2]).map(function (o, k) { return '<button class="btn vgopt" data-k="' + k + '">' + esc(o) + "</button>"; }).join("") + "</div></div>";
        $$(".vgopt", v).forEach(function (b) { b.onclick = async function () { ans.push(+b.dataset.k); i++; if (i < 5) return ask();
          try { var r = await S.sb.rpc("vg_challenge_submit", { p_code: code, p_answers: ans, p_ms: Date.now() - t0 }); r = ok(r); g = await rpc("vg_challenge_get", { p_code: code });
            v.innerHTML = '<div class="card gold"><h1>' + r.score + "/5</h1><p>" + (r.counted ? L("تم احتساب نتيجتك", "Your score counted") : L("لم تُحتسب (الإجابة أسرع من المعقول)", "Not counted (answered too fast)")) + "</p></div>" + board() + shareBox(); mountShare(r.score);
          } catch (e) { toast(e.message, true); } }; });
      })();
    };
  };

  /* ---------- الملف العام ---------- */
  PAGES.profile = async function () {
    await boot(false); var v = $("#view"), h = (q.get("h") || "").toLowerCase();
    var p = null; try { p = await rpc("vg_public_profile", { p_handle: h }); } catch (e) { }
    if (!p) { v.innerHTML = '<div class="empty">' + L("الملف غير موجود أو غير عام", "Profile not found or not public") + "</div>"; return; }
    document.title = p.name + " | VEXORA";
    var a = p.arena;
    v.innerHTML = '<div class="card gold"><div class="meta">' + (p.kind === "analyst" ? L("محلل في فيكسورا", "VEXORA analyst") : L("عضو في فيكسورا", "VEXORA member")) + "</div><h1>" + esc(p.name) + "</h1><p>" + esc(p.bio || "") + "</p></div>" +
      (a ? '<div class="card"><h3>' + L("إنجازات الأرينا (من نتائج حقيقية)", "Arena record (from real results)") + '</h3><div class="kpis"><div class="kpi"><b>' + a.matches + "</b><small>" + L("مواجهات", "Matches") + '</small></div><div class="kpi"><b>' + a.won + "</b><small>" + L("فوز", "Wins") + '</small></div><div class="kpi"><b>' + a.titles + "</b><small>" + L("ألقاب", "Titles") + '</small></div><div class="kpi"><b>' + (a.risk_pct == null ? "—" : a.risk_pct + "%") + "</b><small>" + L("إدارة المخاطر", "Risk mgmt") + "</small></div></div></div>" : "") +
      (p.badges && p.badges.length ? '<div class="card"><h3>' + L("الأوسمة", "Badges") + "</h3>" + p.badges.map(function (b) { return '<a class="badge gold" href="verify.html?c=' + esc(b.code) + '">' + esc(L(b.title_ar, b.title_en)) + "</a> "; }).join("") + "</div>" : "") +
      '<div class="card"><h3>' + L("شارك الملف", "Share this profile") + '</h3><div id="sh"></div></div><p class="meta">' + esc(t("risk")) + "</p>";
    await myCode();
    shareBar($("#sh"), { path: "u.html?h=" + h, name: "profile", text: p.name + " — VEXORA", card: function () { return { title: p.name, big: a ? a.titles + "★" : "VEXORA", bigLabel: a ? L("ألقاب الأرينا", "Arena titles") : L("عضو في فيكسورا", "VEXORA member"), lines: a ? [L("فوز: ", "Wins: ") + a.won, L("مواجهات: ", "Matches: ") + a.matches] : [], tone: "gold" }; } });
  };

  /* ---------- التحقق من وسام ---------- */
  PAGES.verify = async function () {
    await boot(false); var v = $("#view"), c = (q.get("c") || q.get("code") || "").trim();
    /* تحقق موحد: الأوسمة (B-…) عبر vg_verify_badge، وشهادات الأكاديمية (AB-… و VX-…) عبر verify_certificate الموجودة. لا جداول جديدة.
       إصلاح: لا تظهر «غير صالح» قبل إدخال رمز، ويُفرَّق بين «غير موجود» و«تعذر الاتصال»، وتُعرض حالة الإلغاء/الانتهاء إن رجعتها القاعدة. */
    var norm = function (x) { return String(x || "").trim().replace(/[^A-Za-z0-9-]/g, "").slice(0, 32); };   /* الحالة الأصلية للأحرف تبقى للوسام */
    var FORMAT = /^(B|AB|VX)-[A-Z0-9][A-Z0-9-]{2,24}$/i;
    function past(d) { var t = d ? new Date(d).getTime() : NaN; return isFinite(t) && t < Date.now(); }
    function render(r) {
      var h, st = r && r.state;
      if (st === "empty") {
        h = '<div class="card"><h1>' + L("التحقق من الشهادات والأوسمة", "Verify a certificate or badge") + "</h1><p>" + L('اكتب رمز الوسام أو الشهادة كما هو مطبوع عليها، مثل \u2066B-…\u2069 أو \u2066AB-…\u2069 أو \u2066VX-…\u2069', "Enter the code exactly as printed, e.g. B-…, AB-… or VX-…") + "</p></div>";
      } else if (st === "format") {
        h = '<div class="card"><h1>' + L("صيغة الرمز غير صحيحة", "Invalid code format") + "</h1><p>" + L('الرمز يبدأ بـ \u2066B-\u2069 أو \u2066AB-\u2069 أو \u2066VX-\u2069 ويليه أحرف وأرقام.', "Codes start with B-, AB- or VX- followed by letters and digits.") + "</p></div>";
      } else if (st === "error") {
        h = '<div class="card"><h1>' + L("تعذر التحقق الآن", "Could not verify right now") + "</h1><p>" + L("مشكلة اتصال مؤقتة. حاول مرة ثانية بعد قليل.", "Temporary connection problem. Please try again shortly.") + "</p></div>";
      } else if (r && r.valid && (r.revoked || r.status === "revoked")) {
        h = '<div class="card"><h1>' + L("هذا الرمز ملغى", "This code was revoked") + "</h1><p>" + L("صدر هذا الرمز سابقاً ثم أُلغي من الإدارة.", "This code was issued and later revoked.") + "</p></div>";
      } else if (r && r.valid && (r.expired || past(r.expires_at))) {
        h = '<div class="card"><h1>' + L("هذا الرمز منتهي", "This code has expired") + "</h1><p>" + L("صدر هذا الرمز وانتهت صلاحيته.", "This code was issued and has expired.") + "</p></div>";
      } else if (r && r.valid && r.kind_src === "cert") {
        h = '<div class="card gold"><h1>✓ ' + L("شهادة صالحة", "Valid certificate") + "</h1><p><b>" + esc(r.course_title) + "</b></p><p>" + L("الحامل: ", "Holder: ") + '<span dir="ltr">' + esc(r.full_name) + "</span></p>" +
          (r.issued_at ? '<div class="meta">' + new Date(r.issued_at).toLocaleDateString(LANG === "en" ? "en-GB" : "ar-IQ") + "</div>" : "") + '<p><a class="btn gold" href="app.html#cert/' + encodeURIComponent(r.code) + '">' + L("عرض الشهادة", "View certificate") + "</a></p></div>";
      } else if (r && r.valid) {
        h = '<div class="card gold"><h1>✓ ' + L("وسام صالح", "Valid badge") + "</h1><p><b>" + esc(L(r.title_ar, r.title_en)) + "</b></p><p>" + L("الحامل: ", "Holder: ") + esc(r.holder) + "</p>" + (r.at ? '<div class="meta">' + new Date(r.at).toLocaleDateString(LANG === "en" ? "en-GB" : "ar-IQ") + "</div>" : "") + "</div>";
      } else h = '<div class="card"><h1>' + L("غير صالح", "Not valid") + "</h1><p>" + L("لم نجد وساماً أو شهادة بهذا الرمز.", "No badge or certificate found with this code.") + "</p></div>";
      v.innerHTML = h + '<form id="f" class="card row"><input name="c" dir="ltr" autocomplete="off" maxlength="32" aria-label="' + L("رمز التحقق", "Verification code") + '" placeholder="B-… · AB-… · VX-…" value="' + esc(c) + '"><button class="btn gold">' + L("تحقق", "Verify") + "</button></form>";
      $("#f").onsubmit = async function (e) {
        e.preventDefault(); var btn = this.querySelector("button"); if (btn.disabled) return; btn.disabled = true;
        c = norm(this.c.value);
        try { var u = new URL(location.href); if (c) u.searchParams.set("c", c); else u.searchParams.delete("c"); u.searchParams.delete("code"); history.replaceState(null, "", u.pathname + u.search + u.hash); } catch (x) { }
        try { render(await run()); } finally { btn.disabled = false; }
      };
    }
    var failed = false, netErr = function (e) { if (/fetch|network|timeout|load failed|abort/i.test(String(e && e.message || e))) failed = true; return null; };
    async function badge() { try { return await rpc("vg_verify_badge", { p_code: c }); } catch (e) { return netErr(e); } }
    async function cert() { try { var r = await rpc("verify_certificate", { cc: c.toUpperCase() }); return r && r.code ? Object.assign({ valid: true, kind_src: "cert" }, r) : null; } catch (e) { return netErr(e); } }
    async function run() {
      c = norm(c); failed = false;
      if (!c) return { state: "empty" };
      if (!FORMAT.test(c)) return { state: "format" };
      var isCert = /^(AB|VX)-/i.test(c), r = isCert ? await cert() : await badge();
      if (!(r && r.valid)) r = isCert ? await badge() : await cert();
      if (!(r && r.valid) && failed) return { state: "error" };
      return r;
    }
    render(await run());
  };

  /* ---------- المقاطع ---------- */
  PAGES.clips = async function () {
    await boot(false); var v = $("#view"), cl = []; try { cl = (await rpc("vg_clips_list", { p_all: false })) || []; } catch (e) { cl = []; }
    v.innerHTML = '<div class="card gold"><h1>' + L("مقاطع فيكسورا", "VEXORA clips") + "</h1><p>" + L("مقاطع قصيرة يختارها فريق فيكسورا من البثوث والمحاضرات.", "Short clips curated by the VEXORA team from lives and lectures.") + "</p></div>" +
      (cl.length ? '<div class="grid">' + cl.map(function (c) { return '<div class="card"><h3>' + esc(c.title) + '</h3><video controls preload="none" playsinline src="' + esc(c.url) + '"></video></div>'; }).join("") + "</div>" : '<div class="empty">' + L("لا مقاطع منشورة بعد", "No published clips yet") + "</div>");
  };

  /* ---------- مركز النمو ---------- */
  PAGES.growth = async function () {
    if (!(await boot(true))) return; await myCode(); var v = $("#view");
    var tabs = [["profile", L("ملفي العام", "My profile")], ["badges", L("أوسمتي", "Badges")], ["board", L("الصدارة", "Leaderboard")]]; if (S.admin) tabs.push(["owner", L("لوحة الانتشار (المالك)", "Spread (owner)")]);
    $("#nav").innerHTML = tabs.map(function (x) { return '<a href="#' + x[0] + '" data-t="' + x[0] + '">' + x[1] + "</a>"; }).join("");
    var TABS = {
      async profile() {
        var m = {}; try { m = await rpc("vg_my_profile") || {}; } catch (e) { }
        v.innerHTML = '<form id="f" class="card"><h2>' + L("ملفي العام", "My public profile") + '</h2><div class="note">' + L("لن يظهر ملفك للعامة إلا إذا فعّلت الموافقة بنفسك. يمكنك إخفاءه في أي وقت.", "Your profile stays private unless you opt in. You can hide it anytime.") + '</div><label>' + L("المعرّف (أحرف إنجليزية وأرقام)", "Handle (letters/numbers)") + '<input name="h" value="' + esc(m.handle || "") + '" pattern="[a-z0-9_]{3,20}" required></label><label>' + L("الاسم المعروض", "Display name") + '<input name="n" value="' + esc(m.display_name || "") + '" maxlength="40" required></label><label>' + L("نبذة", "Bio") + '<textarea name="b" maxlength="200">' + esc(m.bio || "") + '</textarea></label><label class="row"><input type="checkbox" name="pub"' + (m.public ? " checked" : "") + "> " + L("أوافق على نشر ملفي علناً", "I agree to publish my profile") + '</label><label class="row"><input type="checkbox" name="ar"' + (m.show_arena !== false ? " checked" : "") + "> " + L("إظهار إنجازات الأرينا", "Show arena record") + '</label><label class="row"><input type="checkbox" name="bd"' + (m.show_badges !== false ? " checked" : "") + "> " + L("إظهار الأوسمة", "Show badges") + '</label><button class="btn gold">' + L("حفظ", "Save") + "</button>" + (m.public && m.handle ? ' <a class="btn" href="u.html?h=' + esc(m.handle) + '">' + L("عرض ملفي", "View") + "</a>" : "") + "</form>";
        $("#f").onsubmit = async function (e) { e.preventDefault(); var f = this; try { await rpc("vg_profile_save", { p_handle: f.h.value.toLowerCase(), p_name: f.n.value, p_bio: f.b.value, p_public: f.pub.checked, p_show_arena: f.ar.checked, p_show_badges: f.bd.checked }); toast(L("تم الحفظ", "Saved")); TABS.profile(); } catch (x) { toast(x.message, true); } };
      },
      async badges() {
        try { await rpc("vg_sync_badges"); } catch (e) { } var b = (await rpc("vg_my_badges")) || [], mt = []; try { mt = (await rpc("vg_my_matches")) || []; } catch (e) { }
        v.innerHTML = '<div class="card gold"><h2>' + L("أوسمتي وشهاداتي", "My badges") + "</h2>" + (b.length ? '<div class="grid">' + b.map(function (x) { return '<div class="card"><b>' + esc(L(x.title_ar, x.title_en)) + '</b><div class="meta">' + esc(x.code) + '</div><a class="btn sm" href="verify.html?c=' + esc(x.code) + '">' + L("صفحة التحقق", "Verification page") + '</a> <button class="btn sm" data-c="' + esc(x.code) + '">' + L("نسخ رابط التحقق", "Copy link") + "</button></div>"; }).join("") + "</div>" : '<div class="meta">' + L("لا أوسمة بعد. تُمنح عند المشاركة في الأرينا.", "No badges yet. Earned via the arena.") + "</div>") + "</div>" + '<div class="card"><h3>' + L("بطاقات مواجهاتي", "My match cards") + "</h3>" + (mt.length ? mt.map(function (m) { return '<div class="row"><span>' + esc((m.tournament || "") + " · " + L("الدور ", "Round ") + m.round) + (m.won ? " 🏆" : "") + '</span><button class="btn sm" data-m="' + esc(m.id) + '">' + L("بطاقة المشاركة", "Share card") + "</button></div>"; }).join("") : '<div class="meta">' + L("لا مواجهات منتهية بعد", "No finished matches yet") + "</div>") + '</div><div id="mc"></div>';
        $$("[data-c]", v).forEach(function (x) { x.onclick = function () { navigator.clipboard && navigator.clipboard.writeText(SITE + "verify.html?c=" + x.dataset.c); toast(t("copied")); }; });
        $$("[data-m]", v).forEach(function (x) { x.onclick = async function () { var c = await rpc("vg_match_card", { p_match: x.dataset.m }); if (!c) return; $("#mc").innerHTML = '<div class="card"><div id="sh"></div></div>'; shareBar($("#sh"), { path: "growth.html", name: "match", text: c.winner + " — VEXORA ARENA", card: function () { return { title: c.title || "VEXORA ARENA", big: c.a.score + " : " + c.b.score, bigLabel: c.a.name + " vs " + c.b.name, lines: [L("الفائز: ", "Winner: ") + c.winner, c.account], note: c.note, tone: "gold" }; } }); }; });
      },
      async board() {
        var w = (await rpc("vg_leaderboard", { p_period: "week" })) || { rows: [] }, m = (await rpc("vg_leaderboard", { p_period: "month" })) || { rows: [] };
        function tb(r) { r.rows = r.rows || []; return r.rows.length ? '<ol class="vgbd">' + r.rows.map(function (x) { return "<li" + (x.me ? ' class="me"' : "") + "><span>" + esc(x.name) + "</span><b>" + x.score + "</b><small>" + (x.arena_risk_pct != null ? L("مخاطر الأرينا ", "arena risk ") + x.arena_risk_pct + "%" : "") + "</small></li>"; }).join("") + "</ol>" : '<div class="meta">' + L("لا بيانات بعد", "No data yet") + "</div>"; }
        v.innerHTML = '<div class="card gold"><h2>' + L("لوحة الصدارة الأسبوعية", "Weekly leaderboard") + '</h2><div class="meta">' + esc(w.criteria || "") + "</div>" + tb(w) + '</div><div class="card"><h2>' + L("الشهرية", "Monthly") + "</h2>" + tb(m) + "</div>";
      },
      async owner() {
        if (!S.admin) return; var s = await rpc("vg_owner_stats", { p_days: 30 });
        var kp = function (b, l) { return '<div class="kpi"><b>' + b + "</b><small>" + l + "</small></div>"; };
        function map(o) { var e = Object.keys(o || {}); return e.length ? e.map(function (k) { return esc(k) + ": <b>" + o[k] + "</b>"; }).join(" · ") : "—"; }
        var cl = []; try { cl = await rpc("vg_clips_list", { p_all: true }); } catch (e) { }
        v.innerHTML = '<div class="card gold"><h2>' + L("لوحة الانتشار (آخر ٣٠ يوماً)", "Spread dashboard (30 days)") + '</h2><div class="kpis">' + kp(s.visits, L("زيارات", "Visits")) + kp(s.claims, L("تسجيلات مُسنَدة", "Attributed signups")) + kp(s.qualified, L("مؤهَّلة", "Qualified")) + kp(s.flagged, L("مُعلَّمة", "Flagged")) + kp(s.sharers, L("مشاركون", "Sharers")) + kp(s.k_sharers, "K") + '</div><div class="note warn">' + esc(s.k_note) + '</div></div><div class="card"><h3>' + L("القنوات", "Channels") + "</h3><p>" + map(s.by_channel) + "</p><h3>" + L("الحملات", "Campaigns") + "</h3><p>" + map(s.by_camp) + "</p></div>" +
          '<div class="card"><h3>' + L("طابور المراجعة", "Review queue") + "</h3>" + (s.review_queue.length ? s.review_queue.map(function (r) { return '<div class="row sb"><span>' + esc(r.referee || r.id) + " ← " + esc(r.referrer || "") + ' <small class="meta">' + esc((r.flags || []).join(",")) + '</small></span><span><button class="btn sm" data-ok="' + r.id + '">' + L("قبول", "Accept") + '</button> <button class="btn sm bad" data-no="' + r.id + '">' + L("رفض", "Reject") + "</button></span></div>"; }).join("") : '<div class="meta">' + L("لا شيء للمراجعة", "Nothing to review") + "</div>") + "</div>" +
          '<div class="card"><h3>' + L("المقاطع (يختارها المالك ويضغط نشر بنفسه)", "Clips (curated and published by the owner)") + '</h3><form id="cf" class="row"><input name="t" placeholder="' + L("العنوان", "Title") + '" required><input name="u" placeholder="https://…mp4" required><select name="k"><option value="live">live</option><option value="lecture">lecture</option><option value="arena">arena</option></select><label class="row"><input type="checkbox" name="p"> ' + L("منشور", "Published") + '</label><button class="btn gold sm">' + L("إضافة", "Add") + "</button></form>" + cl.map(function (c) { return '<div class="row sb"><span>' + esc(c.title) + " " + (c.published ? '<span class="badge ok">' + L("منشور", "Live") + "</span>" : '<span class="badge">' + L("مسودة", "Draft") + '</span>') + '</span><button class="btn sm bad" data-del="' + c.id + '">' + L("حذف", "Delete") + "</button></div>"; }).join("") + "</div>";
        $$("[data-ok]", v).forEach(function (b) { b.onclick = async function () { try { await rpc("vg_owner_review_referral", { p_id: b.dataset.ok, p_ok: true }); TABS.owner(); } catch (e) { toast(e.message, true); } }; });
        $$("[data-no]", v).forEach(function (b) { b.onclick = async function () { try { await rpc("vg_owner_review_referral", { p_id: b.dataset.no, p_ok: false }); TABS.owner(); } catch (e) { toast(e.message, true); } }; });
        $$("[data-del]", v).forEach(function (b) { b.onclick = async function () { try { await rpc("vg_clip_delete", { p_id: b.dataset.del }); TABS.owner(); } catch (e) { toast(e.message, true); } }; });
        $("#cf").onsubmit = async function (e) { e.preventDefault(); var f = this; try { await rpc("vg_clip_save", { p: { title: f.t.value, url: f.u.value, kind: f.k.value, published: f.p.checked } }); toast(L("تمت الإضافة", "Added")); TABS.owner(); } catch (x) { toast(x.message, true); } };
      }
    };
    async function show() { var tb = location.hash.slice(1) || "profile"; if (!TABS[tb]) tb = "profile"; $$("#nav a").forEach(function (a) { a.classList.toggle("on", a.dataset.t === tb); }); v.innerHTML = '<div class="empty">…</div>'; try { await TABS[tb](); } catch (e) { v.innerHTML = '<div class="note warn">' + esc(e.message) + "</div>"; } }
    window.addEventListener("hashchange", show); show();
  };

  function start() {
    var pg = document.body.dataset.page; var l = $("#lang"); if (l) { l.textContent = LANG === "en" ? "العربية" : "English"; l.onclick = function () { saveLang("vg_lang", LANG === "en" ? "ar" : "en"); var u = location.href.replace(/([?&])lang=[a-z]{2,3}&?/, "$1").replace(/[?&]$/, ""); if (u !== location.href) location.href = u; else location.reload(); }; }
    document.documentElement.lang = LANG; document.documentElement.dir = LANG === "en" ? "ltr" : "rtl";
    (PAGES[pg] || function () { })().catch(function (e) { var v = $("#view"); if (v) v.innerHTML = '<div class="note warn">' + esc(e.message || t("err")) + "</div>"; });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
