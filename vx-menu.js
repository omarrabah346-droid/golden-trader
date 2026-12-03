/* VEXORA: تجميع القائمة الجانبية في مجموعات (التداول/التحليل/التعليم/حسابي/الدعم) + شريط سفلي للهاتف.
   لا يحذف أي عنصر ولا يغيّر الروابط: ينقل عناصر #gside الموجودة فقط. */
(function () {
  "use strict";
  var side = document.getElementById("gside"), list = side && side.querySelector(".glist");
  if (!side || !list || side.dataset.vxm) return; side.dataset.vxm = "1";
  var G = [
    { id: "trade", t: "التداول", icon: "a:trades", keys: ["a:", "a:trades", "a:deep", "a:strategy", "a:risk", "a:journal", "a:record", "a:copier", "a:winrate"] },
    { id: "analysis", t: "التحليل", icon: "a:chart", keys: ["a:chart", "a:ai", "a:scanner", "a:radar", "a:analysis", "a:zones", "a:forecast", "a:brief", "a:news", "h:indicators", "h:tools", "h:lab"] },
    { id: "edu", t: "التعليم", icon: "h:courses", keys: ["h:courses", "h:live", "h:mentor", "h:coach", "h:certs", "a:path", "a:arena", "a:arenaadm"] },
    { id: "me", t: "حسابي", icon: "a:inbox", keys: ["a:inbox", "h:plans", "a:rewards"] },
    { id: "help", t: "الدعم", icon: "support", keys: ["support", "a:broker-help", "h:admin", "h:join", "a:help"] },
    { id: "ops", t: "الإدارة والتشغيل", icon: "a:ops", keys: ["a:crm", "a:ops", "a:bi", "a:compliance", "a:biz"] }
  ];
  function off(a) { return a.hidden || a.style.display === "none" || a.classList.contains("vx-inprofile"); }
  var AI = { "a:chart": 1, "a:ai": 1, "a:scanner": 1 };
  // البطولات: رابطان يُحقنان هنا (البطولات للجميع، ولوحة المالك تظهر للمالك فقط عبر .v11-adm الذي تتحكم به المنصة)
  (function () {
    var lst = side.querySelector(".glist"); if (!lst) return;
    [["a:arena", "arena.html", "🏟 البطولات", false]].forEach(function (x) {
      if (side.querySelector('[data-g="' + x[0] + '"]')) return;
      var a = document.createElement("a"); a.className = "gi" + (x[3] ? " v11-adm" : ""); a.href = x[1]; a.dataset.g = x[0]; if (x[3]) a.hidden = true;
      var i = document.createElement("span"); i.className = "gic"; var l = document.createElement("span"); l.className = "gl"; l.textContent = x[2]; a.append(i, l); lst.appendChild(a);
    });
  })();
  var all = {}; side.querySelectorAll(".gi[data-g]").forEach(function (a) { all[a.dataset.g] = a; });
  /* الإدارة والحساب تنتقل إلى قائمة صورتي (لا حذف: العناصر تبقى في الصفحة لكن مخفية من الجانب) */
  (function () {
    var st = document.createElement("style"); st.textContent = ".vx-inprofile{display:none!important}.vxown{border-top:1px solid rgba(212,175,55,.25);margin:6px 0 2px;padding:6px 10px 2px;font-size:11px;color:#a9a9b3}"; document.head.appendChild(st);
    ["a:crm", "a:ops", "a:bi", "a:compliance", "h:admin"].forEach(function (k) { var a = side.querySelector('[data-g="' + k + '"]'); if (a) a.classList.add("vx-inprofile"); });
    var um = document.getElementById("userMenu"); if (!um) return;
    ["chart", "ai", "risk", "record", "news", "news/calendar"].forEach(function (g) { um.querySelectorAll('[data-go="' + g + '"]').forEach(function (b) { b.classList.add("vx-inprofile"); }); });
    um.querySelectorAll('a[href="live.html"]').forEach(function (b) { b.classList.add("vx-inprofile"); });
    var out = um.querySelector("[data-out]"); if (!out) return;
    var lab = document.createElement("div"); lab.className = "vxown v11-adm"; lab.hidden = true; lab.textContent = "للمالك والإدارة"; um.insertBefore(lab, out);
    [["btn", "ops", "🛡 مركز التشغيل", "v11-adm"], ["btn", "bi", "📈 التقارير", "v11-adm"], ["btn", "compliance", "⚖️ الامتثال", "v11-adm"], ["btn", "crm", "🗂 الدعم والعملاء", "v11-stf"],
      ["a", "business.html", "🤝 الرعاة والإعلانات", "v11-adm"], ["a", "growth.html", "🚀 مركز النمو", "v11-all"], ["a", "arena.html#/admin", "🏟 لوحة البطولات", "v11-adm"], ["a", "index.html#admin", "🎓 إدارة الأكاديمية", "v11-adm"]].forEach(function (x) {
      var el;
      if (x[0] === "btn") { el = document.createElement("button"); el.type = "button"; el.dataset.go = x[1]; }
      else { el = document.createElement("a"); el.href = x[1]; el.style.cssText = "display:block;padding:8px 10px;font-size:13.5px;border-radius:6px;color:var(--fg);text-decoration:none"; }
      el.textContent = x[2]; el.className = x[3]; el.hidden = x[3] !== "v11-all"; um.insertBefore(el, out);
    });
  })();
  var NS = "http://www.w3.org/2000/svg";
  var GL = {
    home: '<path d="M11 24 24 12l13 12"/><path d="M15 21.5V36h18V21.5"/><path d="M21 36v-8h6v8"/>',
    trade: '<path d="M14 13v6M14 30v5M24 11v5M24 27v9M34 15v5M34 31v4"/><rect x="11" y="19" width="6" height="11" rx="1.5"/><rect x="21" y="16" width="6" height="11" rx="1.5"/><rect x="31" y="20" width="6" height="11" rx="1.5"/>',
    analysis: '<circle cx="21" cy="21" r="9"/><path d="m28 28 9 9"/><path d="M17 23l3-3 3 2 3-4"/>',
    edu: '<path d="M7 20 24 12l17 8-17 8z"/><path d="M15 25v7c5 4 13 4 18 0v-7"/><path d="M41 20v10"/>',
    me: '<circle cx="24" cy="18" r="6"/><path d="M12 37c1-8 6-11 12-11s11 3 12 11"/>',
    help: '<path d="M12 26v-3a12 12 0 0 1 24 0v3"/><rect x="9" y="25" width="6" height="10" rx="2.5"/><rect x="33" y="25" width="6" height="10" rx="2.5"/><path d="M36 35c0 3-3 4-8 4"/>',
    more: '<rect x="12" y="12" width="9" height="9" rx="2.5"/><rect x="27" y="12" width="9" height="9" rx="2.5"/><rect x="12" y="27" width="9" height="9" rx="2.5"/><rect x="27" y="27" width="9" height="9" rx="2.5"/>',
    ops: '<circle cx="24" cy="24" r="5"/><path d="M24 10v5M24 33v5M10 24h5M33 24h5M14 14l3.5 3.5M30.5 30.5 34 34M34 14l-3.5 3.5M17.5 30.5 14 34"/>'
  };
  var defs = document.getElementById("vxgDefs");
  if (!defs) {
    defs = document.createElementNS(NS, "svg"); defs.id = "vxgDefs"; defs.setAttribute("width", "0"); defs.setAttribute("height", "0"); defs.setAttribute("aria-hidden", "true"); defs.style.position = "absolute";
    defs.innerHTML = '<defs><linearGradient id="vxgT" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe28c" stop-opacity=".62"/><stop offset=".55" stop-color="#d4af37" stop-opacity=".2"/><stop offset="1" stop-color="#785a0a" stop-opacity=".45"/></linearGradient><linearGradient id="vxgB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0b0"/><stop offset="1" stop-color="#9a7a1c"/></linearGradient><linearGradient id="vxgH" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>';
    document.body.appendChild(defs);
  }
  function glass(name) {
    var w = document.createElement("span"); w.className = "gic vxgl"; w.dataset.vxs = "1";
    w.innerHTML = '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="2" y="2" width="44" height="44" rx="13" fill="#17120a"/><rect x="2" y="2" width="44" height="44" rx="13" fill="url(#vxgT)" stroke="url(#vxgB)" stroke-width="1.4"/><path d="M9 3h30a8 8 0 0 1 7 7v7C31 13.5 17 13.5 2 18v-8a8 8 0 0 1 7-7z" fill="url(#vxgH)"/><g fill="none" stroke="#fff3c4" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">' + (GL[name] || GL.more) + '</g></svg>';
    return w;
  }
  function icon(k) { return glass(ICN[k] || "more"); }
  var ICN = { "a:trades": "trade", "a:chart": "analysis", "h:courses": "edu", "a:inbox": "me", "support": "help", "a:ops": "ops", "h:": "home" };
  Object.keys(AI).forEach(function (k) { var a = all[k]; if (!a) return; a.classList.add("vx-ai"); var t = document.createElement("span"); t.className = "vxai"; t.textContent = "AI"; t.setAttribute("aria-hidden", "true"); a.appendChild(t); });

  var groups = [];
  G.forEach(function (g) {
    var items = g.keys.map(function (k) { return all[k]; }).filter(Boolean); if (!items.length) return;
    var box = document.createElement("div"); box.className = "vxg"; box.dataset.vx = g.id;
    var h = document.createElement("button"); h.type = "button"; h.className = "vxg-h"; h.setAttribute("aria-expanded", "false");
    h.appendChild(icon(g.icon));
    var t = document.createElement("span"); t.className = "vxt"; t.textContent = g.t; h.appendChild(t);
    var c = document.createElement("span"); c.className = "vxc"; c.setAttribute("aria-hidden", "true"); h.appendChild(c);
    var body = document.createElement("div"); body.className = "vxg-b";
    box.appendChild(h); box.appendChild(body);
    items.forEach(function (a) { body.appendChild(a); });
    h.addEventListener("click", function () { var o = box.classList.contains("open"); groups.forEach(function (x) { setOpen(x, false); }); setOpen(g, !o); });
    g.box = box; g.items = items; groups.push(g);
  });
  function setOpen(g, v) { g.box.classList.toggle("open", v); g.box.querySelector(".vxg-h").setAttribute("aria-expanded", v ? "true" : "false"); }
  // الترتيب: الرئيسية أولاً ثم المجموعات؛ كل ما تبقّى خارج المجموعات يبقى كما هو بعدها (لا شيء يُحذف)
  var home = all["h:"], first = list.querySelector(".gsec");
  var anchor = home ? home.nextSibling : list.firstChild;
  groups.forEach(function (g) { list.insertBefore(g.box, anchor); });
  list.querySelectorAll(".gsec").forEach(function (s) { s.style.display = "none"; });
  if (home) { var hi = home.querySelector(".gic"); if (hi) { var gh = glass("home"); gh.classList.remove("vxgl"); gh.classList.add("vxgl", "vxs"); hi.replaceWith(gh); } }
  var more = document.getElementById("gMore"); if (more) more.style.display = "none";

  function refresh() {
    groups.forEach(function (g) { g.box.hidden = g.items.every(off); });
    var on = groups.filter(function (g) { return g.items.some(function (a) { return a.classList.contains("on"); }); })[0];
    if (on && !on.box.dataset.user) { groups.forEach(function (x) { setOpen(x, x === on); }); }
    bar();
  }
  groups.forEach(function (g) { g.box.querySelector(".vxg-h").addEventListener("click", function () { groups.forEach(function (x) { x.box.dataset.user = "1"; }); }); });
  var mo = new MutationObserver(function () { refresh(); });
  groups.forEach(function (g) { g.items.forEach(function (a) { mo.observe(a, { attributes: true, attributeFilter: ["class", "hidden", "style"] }); }); });
  window.addEventListener("hashchange", function () { groups.forEach(function (x) { delete x.box.dataset.user; }); setTimeout(refresh, 30); });

  /* ---- الهاتف: شريط سفلي + ورقة خيارات ---- */
  var bar$ = document.createElement("nav"); bar$.id = "vxbar"; bar$.setAttribute("aria-label", "التنقل");
  var sheet = document.createElement("div"); sheet.id = "vxsheet"; sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-modal", "true");
  sheet.innerHTML = '<div class="bg"></div><div class="p"></div>';
  var P = sheet.querySelector(".p");
  document.body.appendChild(bar$); document.body.appendChild(sheet);
  function closeSheet() { sheet.classList.remove("open"); bar$.querySelectorAll("button").forEach(function (b) { b.classList.remove("on"); }); }
  sheet.querySelector(".bg").addEventListener("click", closeSheet);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeSheet(); });
  function rows(gs, title) {
    P.innerHTML = ""; var many = gs.length > 1;
    if (!many) { var h4 = document.createElement("h4"); h4.textContent = title; P.appendChild(h4); }
    gs = gs.filter(function (g) { return !g.items.every(off); });
    gs.forEach(function (g) {
      if (many) { var s = document.createElement("div"); s.className = "sec"; s.textContent = g.t; P.appendChild(s); }
      g.items.forEach(function (a) {
        if (off(a)) return;
        var r = document.createElement("a"); r.href = a.getAttribute("href") || "#"; if (a.classList.contains("on")) r.className = "on";
                var l = a.querySelector(".gl"); var sp = document.createElement("span"); sp.textContent = l ? l.textContent : a.textContent.trim(); r.appendChild(sp); if (a.classList.contains("vx-ai")) { var t = document.createElement("span"); t.className = "vxai"; t.textContent = "AI"; r.appendChild(t); }
        r.addEventListener("click", function (e) { e.preventDefault(); closeSheet(); a.click(); });
        P.appendChild(r);
      });
    });
    sheet.classList.add("open");
  }
  var BAR = [{ k: "home", t: "الرئيسية" }, { k: "trade", t: "التداول" }, { k: "analysis", t: "التحليل" }, { k: "edu", t: "التعليم" }, { k: "more", t: "المزيد" }];
  function byId(i) { return groups.filter(function (g) { return g.id === i; })[0]; }
  function bar() {
    if (bar$.dataset.done) return; bar$.dataset.done = "1";
    BAR.forEach(function (x) {
      var b = document.createElement("button"); b.type = "button"; b.dataset.k = x.k;
      var src = x.k === "home" ? "h:" : x.k === "more" ? "a:inbox" : (byId(x.k) || {}).icon;
      b.appendChild(icon(src));
      var s = document.createElement("span"); s.textContent = x.t; b.appendChild(s);
      b.addEventListener("click", function () {
        if (x.k === "home") { closeSheet(); if (home) home.click(); return; }
        if (b.classList.contains("on") && sheet.classList.contains("open")) { closeSheet(); return; }
        closeSheet(); b.classList.add("on");
        if (x.k === "more") rows([byId("me"), byId("help"), byId("ops")].filter(Boolean), "المزيد"); else { var g = byId(x.k); if (g) rows([g], g.t); }
      });
      bar$.appendChild(b);
    });
  }
  refresh();
})();
