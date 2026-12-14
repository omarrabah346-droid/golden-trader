/* VEXORA Multi-Broker — كرت «حساباتي لدى البروكرات» بصفحة الملف الشخصي.
   لا يظهر شي إلا إذا: multi_broker_enabled=on وفيه أكثر من بروكر ظاهر ومتحقَّق منه.
   لا يعدّل app.js. يستخدم نفس جلسة المنصة (window.__vxIbClient). */
(function () {
  "use strict";
  var STATUS = { pending: "قيد المراجعة", auto: "مفعّل", verified: "مؤكَّد", rejected: "مرفوض" };
  var busy = false, timer = null;

  function sb() { return window.__vxIbClient || null; }

  /* إصلاح 401: هذه الدوال تحتاج مستخدماً مسجلاً (صلاحية authenticated). الزائر لا يملك جلسة،
     فكان كل فتح للصفحة يرسل my_broker_accounts و broker_list_public ويرجع 401.
     الآن: لا طلب بدون جلسة، وقائمة البروكرات تُجلب مرة واحدة لكل جلسة وتُشارك بين الأقسام. */
  function authed() {
    var c = sb(); if (!c) return Promise.resolve(false);
    try { return c.auth.getSession().then(function (r) { return !!(r && r.data && r.data.session); }, function () { return false; }); }
    catch (e) { return Promise.resolve(false); }
  }
  var listP = null, listAt = 0, LIST_TTL = 5 * 60 * 1000;
  function brokerList() {
    if (listP && Date.now() - listAt < LIST_TTL) return listP;
    listAt = Date.now();
    listP = authed().then(function (ok) {
      if (!ok) { listP = null; return null; }
      return sb().rpc("broker_list_public").then(function (r) {
        if (!r || r.error || !Array.isArray(r.data)) { listP = null; return null; }
        return r.data;
      }, function () { listP = null; return null; });
    });
    return listP;
  }
  function onAuth(fn) {
    try { sb().auth.onAuthStateChange(function (ev) {
      if (ev === "TOKEN_REFRESHED" || ev === "USER_UPDATED") return;   // لا داعي لإعادة الجلب
      if (ev === "SIGNED_OUT") { listP = null; }
      fn(ev);
    }); } catch (e) {}
  }
  function el(tag, attrs, text) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (text != null) e.textContent = text;
    return e;
  }
  function cleanErr(m) {
    m = String(m || "");
    var i = m.indexOf(":");
    if (/TAKEN|BAD_ACCOUNT|BAD_TELEGRAM|REQUIRED|ALREADY/.test(m) && i > -1) return m.slice(i + 1).trim();
    if (/BROKER_UNAVAILABLE/.test(m)) return "هذا البروكر غير متاح حالياً";
    if (/DISABLED/.test(m)) return "الميزة غير مفعّلة";
    if (/AUTH/.test(m)) return "سجّل دخولك أولاً";
    return "تعذّرت العملية. حاول لاحقاً.";
  }
  function safeUrl(u) { return /^https:\/\/[^\s]+$/i.test(u || "") ? u : ""; }

  function host() {
    var info = document.getElementById("pInfo");
    if (!info) return null;
    var h = document.getElementById("pBrokers");
    if (!h) {
      h = el("div", { id: "pBrokers", class: "offer", style: "display:flex;flex-direction:column;gap:10px;text-align:right" });
      info.parentNode.insertBefore(h, info.nextSibling);
    }
    return h;
  }

  function renderBroker(b, accs) {
    var box = el("div", { style: "border:1px solid rgba(212,175,55,.35);border-radius:12px;padding:10px;display:flex;flex-direction:column;gap:8px" });
    box.appendChild(el("div", { class: "of-h" }, "🏦 " + b.name));
    var mine = accs.filter(function (a) { return a.broker === b.code; });
    mine.forEach(function (a) {
      var row = el("div", { style: "display:flex;justify-content:space-between;gap:8px;font-size:13px" });
      row.appendChild(el("span", { class: "ltr" }, a.account + (a.server ? " · " + a.server : "")));
      row.appendChild(el("b", null, STATUS[a.status] || a.status));
      box.appendChild(row);
    });
    if (b.code === "infinox") {
      box.appendChild(el("span", { style: "font-size:12.5px;color:#bbb" }, "حساب INFINOX يُحدَّث من خانة رقم الحساب بنموذج التعديل."));
      return box;
    }
    var url = safeUrl(b.referral_url);
    if (url) {
      var a = el("a", { class: "btn", href: url, target: "_blank", rel: "noopener", style: "text-decoration:none;text-align:center" }, "افتح حساب مع " + b.name);
      box.appendChild(a);
    }
    var form = el("form", { style: "display:flex;flex-direction:column;gap:6px" });
    var inp = el("input", { class: "ltr", placeholder: "رقم الحساب", maxlength: "32", required: "required", inputmode: "numeric" });
    form.appendChild(inp);
    var sel = null;
    if (b.servers && b.servers.length) {
      sel = el("select");
      b.servers.forEach(function (s) { var o = el("option", { value: s.name }, s.name); sel.appendChild(o); });
      form.appendChild(sel);
    }
    var kind = el("select");
    kind.appendChild(el("option", { value: "" }, "نوع الحساب (اختياري)"));
    kind.appendChild(el("option", { value: "real" }, "حقيقي"));
    kind.appendChild(el("option", { value: "demo" }, "تجريبي"));
    form.appendChild(kind);
    var msg = el("span", { style: "font-size:12.5px;min-height:16px" });
    var btn = el("button", { class: "btn primary", type: "submit" }, "إضافة الحساب");
    form.appendChild(btn); form.appendChild(msg);
    form.appendChild(el("span", { style: "font-size:12px;color:#bbb" }, "بعد الإضافة تراجع الإدارة الحساب. لا نطلب ولا نخزّن كلمة سر حسابك."));
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var c = sb(); if (!c) return;
      btn.disabled = true; msg.textContent = "جاري الإرسال…";
      c.rpc("member_add_broker_account", {
        p_broker: b.code, p_account: inp.value.trim(),
        p_server: sel ? sel.value : "", p_demo: kind.value === "" ? null : kind.value === "demo"
      }).then(function (r) {
        btn.disabled = false;
        if (r.error) { msg.textContent = cleanErr(r.error.message); return; }
        msg.textContent = "وصل الطلب وراح تراجعه الإدارة ✓";
        inp.value = ""; refresh(true);
      }, function () { btn.disabled = false; msg.textContent = "تعذّر الاتصال"; });
    });
    box.appendChild(form);
    return box;
  }

  function refresh(force) {
    var c = sb(); if (!c || busy) return;
    var h = document.getElementById("pInfo"); if (!h) return;
    busy = true;
    authed().then(function (ok) {
      if (!ok) { busy = false; return null; }
      return Promise.all([brokerList(), c.rpc("my_broker_accounts")]);
    }).then(function (res) {
      busy = false;
      if (!res) return;
      var list = Array.isArray(res[0]) ? res[0] : [];
      var accs = res[1] && !res[1].error && Array.isArray(res[1].data) ? res[1].data : [];
      var hostEl = document.getElementById("pBrokers");
      if (list.length < 2) { if (hostEl) hostEl.remove(); return; }   // بروكر واحد = لا يتغيّر شي
      hostEl = host(); if (!hostEl) return;
      hostEl.replaceChildren();
      hostEl.appendChild(el("div", { class: "of-h" }, "حساباتي لدى البروكرات"));
      list.forEach(function (b) { hostEl.appendChild(renderBroker(b, accs)); });
    }, function () { busy = false; });
  }


  /* ===== التسجيل الأول: اختيار البروكر ===== */
  var obDone = false, obList = [];
  function obBroker() { var s = document.getElementById("obBroker"); return s ? s.value : "infinox"; }
  function obCurrent() { var c = obBroker(); for (var i = 0; i < obList.length; i++) if (obList[i].code === c) return obList[i]; return null; }
  function obSay(t, good) { var m = document.getElementById("obMsg"); if (m) { m.textContent = t; m.style.color = good ? "" : "var(--danger,#e5645b)"; } }
  function obApply() {
    var b = obCurrent(); if (!b) return;
    var lab = document.querySelector('label[for="obAcc"]');
    if (lab && lab.firstElementChild) lab.firstElementChild.textContent = "رقم حسابك في " + b.name;
    var box = document.getElementById("obBrokerExtra"); if (!box) return;
    box.replaceChildren();
    if (b.code === "infinox") return;
    var url = safeUrl(b.referral_url);
    if (url) box.appendChild(el("a", { class: "btn", href: url, target: "_blank", rel: "noopener", style: "text-decoration:none;text-align:center" }, "افتح حساب مع " + b.name + " أولاً من هنا"));
    if (b.servers && b.servers.length) {
      var l = el("label", { for: "obServer" }); l.appendChild(el("span", null, "سيرفر MT5"));
      var sv = el("select", { id: "obServer" });
      b.servers.forEach(function (x) { sv.appendChild(el("option", { value: x.name }, x.name)); });
      l.appendChild(sv); box.appendChild(l);
    }
  }
  function obSubmit(ev) {
    var b = obCurrent();
    if (!b || b.code === "infinox") return;           // INFINOX: المسار القديم كما هو
    ev.preventDefault(); ev.stopImmediatePropagation();
    var g = function (id) { var e = document.getElementById(id); return e ? e.value.trim() : ""; };
    var acc = g("obAcc");
    if (!g("obName") || !g("obTg") || !acc) return obSay("أكمل الاسم ويوزر تيليجرام ورقم الحساب");
    if (!g("obCountry")) return obSay("اختر دولتك");
    var ag = document.getElementById("obAgree"); if (ag && !ag.checked) return obSay("أكّد إنك فتحت حسابك من رابطنا");
    var btn = document.getElementById("obSubmit"); if (btn) btn.disabled = true;
    obSay("جاري الإرسال…", true);
    var tg = g("obTg"); 
    sb().rpc("member_join_via_broker", { d: {
      broker: b.code, account: acc, server: g("obServer"), full_name: g("obName"), telegram: tg,
      phone: g("obPhone"), country: g("obCountry"), referred_by: g("obRef") } }).then(function (r) {
      if (btn) btn.disabled = false;
      if (r.error) return obSay(cleanErr(r.error.message));
      obSay("وصل طلبك ✓", true);
      setTimeout(function () { location.reload(); }, 900);
    }, function () { if (btn) btn.disabled = false; obSay("تعذّر الاتصال"); });
  }
  function obSetup() {
    var c = sb(), form = document.getElementById("obForm");
    if (obDone || !c || !form) return;
    if (obBusy) return; obBusy = true;
    brokerList().then(function (list) {
      obBusy = false;
      list = list || [];
      if (obDone || list.length < 2) return;
      obDone = true; obList = list;
      var lab = document.querySelector('label[for="obAcc"]'); if (!lab) return;
      var wrap = el("label", { for: "obBroker" }); wrap.appendChild(el("span", null, "اختر البروكر اللي فتحت حسابك معه"));
      var sel = el("select", { id: "obBroker" });
      list.forEach(function (b) { sel.appendChild(el("option", { value: b.code }, b.name)); });
      wrap.appendChild(sel);
      lab.parentNode.insertBefore(wrap, lab);
      lab.parentNode.insertBefore(el("div", { id: "obBrokerExtra", style: "display:flex;flex-direction:column;gap:8px" }), lab);
      sel.addEventListener("change", obApply);
      form.addEventListener("submit", obSubmit, true);
      obApply();
    }, function () { obBusy = false; });
  }
  var obBusy = false;
  function obStart() {
    var tries = 0, iv = setInterval(function () {
      tries++;
      if (sb()) {
        clearInterval(iv);
        onAuth(function () { setTimeout(obSetup, 300); });
        obSetup();
      } else if (tries > 60) clearInterval(iv);
    }, 500);
  }


  /* ===== شاشة «المنصة مقفلة» وشاشة «قيد المراجعة» ===== */
  var lockList = null, lockBusy = false;
  function names(list) { return list.map(function (b) { return b.name; }).join(" أو "); }
  function lockAdapt() {
    var card = document.getElementById("lockCard");
    if (!card || card.hidden || !lockList || lockList.length < 2) return;
    var ic = card.querySelector(".lk-ic");
    if (!ic || ic.dataset.mbDone) return;
    ic.dataset.mbDone = "1";
    var nm = names(lockList), pending = !!card.querySelector("#lkRefresh");
    var p1 = card.querySelector("p");
    if (!pending) {
      if (p1) p1.textContent = "التوصيات والصفقات والتحليل وقناة تيليجرام حصرية لعملاء وكالة فيكسورا على " + nm.replace(" أو ", " و") + ". افتح حسابك من رابطنا وتنفتح لك كلها.";
      var li = card.querySelector("ol li span");
      if (li) { li.replaceChildren(); li.appendChild(el("b", null, "افتح حساباً مع " + nm)); li.appendChild(document.createTextNode(" من رابطنا")); }
      var offer = card.querySelector(".offer");
      if (offer && !card.querySelector("#mbOfferNote")) offer.insertAdjacentElement("afterend", el("p", { id: "mbOfferNote", class: "label", style: "font-size:12.5px;margin:6px 0" }, "المميزات أعلاه خاصة بـ INFINOX."));
      var cta = card.querySelector(".lk-cta");
      if (cta) lockList.forEach(function (b) {
        if (b.code === "infinox") return;
        var u = safeUrl(b.referral_url); if (!u) return;
        var first = cta.querySelector("a.btn.primary");
        var a = el("a", { class: "btn", href: u, target: "_blank", rel: "noopener" }, "افتح حسابك مع " + b.name);
        if (first) first.insertAdjacentElement("afterend", a); else cta.insertBefore(a, cta.firstChild);
      });
    } else {
      var c = sb(); if (!c) return;
      authed().then(function (ok) { return ok ? c.rpc("my_broker_accounts") : null; }).then(function (r) {
        if (!r) return;
        var accs = r && !r.error && Array.isArray(r.data) ? r.data.filter(function (a) { return a.broker !== "infinox"; }) : [];
        if (!accs.length) return;
        var a = accs[accs.length - 1];
        if (p1) p1.textContent = "وصلنا رقم حسابك، ونتأكد إنه مسجّل تحت وكالتنا بـ " + a.broker_name + ". أول ما يتفعّل تنفتح لك المنصة كاملة وقناة التوصيات.";
        var vs = card.querySelectorAll(".kvs .v");
        if (vs.length > 1) vs[1].textContent = a.account;
      });
    }
  }
  function lockStart() {
    var tries = 0, iv = setInterval(function () {
      tries++;
      var card = document.getElementById("lockCard");
      if (sb() && card) {
        clearInterval(iv);
        var load = function () {
          if (lockBusy || card.hidden) return; lockBusy = true;   // البطاقة مخفية للزائر: لا طلب
          brokerList().then(function (list) {
            lockBusy = false;
            if (!list) return;          // بدون جلسة أو فشل: نعيد المحاولة عند تغيّر البطاقة/الجلسة
            lockList = list;
            lockAdapt();
          }, function () { lockBusy = false; });
        };
        new MutationObserver(function () { if (lockList) lockAdapt(); else load(); }).observe(card, { childList: true, attributes: true, attributeFilter: ["hidden"] });
        onAuth(function (ev) { if (ev === "SIGNED_OUT") lockList = null; setTimeout(load, 300); });
        load();
      } else if (tries > 60) clearInterval(iv);
    }, 500);
  }


  /* صفحة طلب IB: لعضو بريما نبدّل اسم INFINOX باسم بريما داخل الصفحة فقط.
     يعتمد على my_ib().broker. عضو INFINOX وكل الإداريين ما يتغيّر عندهم شي. */
  var ibInfo = null, ibBusy = false, ibTimer = null;
  function ibSwap() {
    var root = document.getElementById("v5PartBody");
    if (!root || !ibInfo || !ibInfo.broker_name) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n, list = [];
    while ((n = w.nextNode())) {
      var p = n.parentNode && n.parentNode.nodeName;
      if (p === "SCRIPT" || p === "STYLE" || p === "TEXTAREA" || p === "INPUT" || p === "OPTION") continue;
      if (/INFINOX|Infinox/.test(n.nodeValue)) list.push(n);
    }
    list.forEach(function (t) { t.nodeValue = t.nodeValue.replace(/INFINOX|Infinox/g, ibInfo.broker_name); });
  }
  function ibCheck() {
    var root = document.getElementById("v5PartBody");
    if (!root || !sb()) return;
    if (ibInfo) { ibSwap(); return; }
    if (ibBusy) return; ibBusy = true;
    authed().then(function (ok) { return ok ? sb().rpc("my_ib") : null; }).then(function (r) {
      ibBusy = false;
      if (!r) return;
      var d = r && !r.error ? r.data : null;
      if (d && d.broker && String(d.broker).toUpperCase() !== "INFINOX" && d.broker_name) { ibInfo = { broker_name: String(d.broker_name) }; ibSwap(); }
      else ibInfo = { broker_name: "" };
    }, function () { ibBusy = false; });
  }
  function ibStart() {
    var tries = 0, iv = setInterval(function () {
      tries++;
      if (sb() && document.body) {
        clearInterval(iv);
        new MutationObserver(function () { clearTimeout(ibTimer); ibTimer = setTimeout(ibCheck, 250); })
          .observe(document.body, { childList: true, subtree: true });
        try { sb().auth.onAuthStateChange(function () { ibInfo = null; }); } catch (e) {}
      } else if (tries > 60) clearInterval(iv);
    }, 500);
  }

  function schedule() { clearTimeout(timer); timer = setTimeout(function () { refresh(); }, 400); }

  function start() {
    var tries = 0;
    var iv = setInterval(function () {
      tries++;
      if (sb() && document.getElementById("pInfo")) {
        clearInterval(iv);
        new MutationObserver(schedule).observe(document.getElementById("pInfo"), { childList: true });
        refresh();
      } else if (tries > 60) { clearInterval(iv); }
    }, 500);
  }
  function boot() { start(); obStart(); lockStart(); ibStart(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
