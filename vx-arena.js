/* VEXORA ARENA: بطولات التداول (إقصاء مباشر). كل الكتابة عبر دوال Supabase المحمية. الصفحة لا تقرر نتيجة أبداً. */
(function () {
  "use strict";
  var CFG = { URL: "https://rczvkpzxkwxzoivyiblo.supabase.co", KEY: "sb_publishable_S4Huon2QXOIltvxoFIDdXQ_h79LR245", TOKEN_KEY: "sb-rczvkpzxkwxzoivyiblo-auth-token" };
  if (window.VX_ARENA_CFG) CFG = Object.assign(CFG, window.VX_ARENA_CFG);
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var S = { sb: null, user: null, isAdmin: false, isJudge: false, skew: 0 }, timers = [], view = null;

  var T_STATUS = { draft: ["مسودة", ""], registration: ["التسجيل مفتوح", "ok"], closed: ["التسجيل مغلق", "warn"], drawn: ["تمت القرعة", "gold"], live: ["جارية الآن", "live"], finished: ["منتهية", ""], cancelled: ["ملغاة", ""] };
  var M_STATUS = { scheduled: ["مجدولة", ""], ready: ["الساحة مفتوحة", "gold"], live: ["مباشر", "live"], paused: ["موقوفة مؤقتاً", "warn"], postponed: ["مؤجلة", "warn"], judging: ["التحكيم", "gold"], finished: ["منتهية", "ok"] };
  var E_STATUS = { pending: "قيد المراجعة", approved: "معتمد", rejected: "غير معتمد", withdrawn: "منسحب" };
  var CRIT = [["strategy", "جودة الاستراتيجية", 30], ["risk", "إدارة المخاطر", 25], ["discipline", "الانضباط", 20], ["performance", "الأداء", 15], ["clarity", "الوضوح والشرح", 10]];

  function toast(t, err) { var e = document.createElement("div"); e.className = "toast" + (err ? " err" : ""); e.textContent = t; document.body.appendChild(e); setTimeout(function () { e.remove(); }, 3600); }
  function clearTimers() { timers.forEach(clearInterval); timers = []; }
  function every(ms, fn) { var id = setInterval(function () { fn().catch(function () { }); }, ms); timers.push(id); }
  function nowMs() { return Date.now() + S.skew; }
  function fmtDate(d) { if (!d) return "غير محدد"; return new Date(d).toLocaleString("ar-IQ", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }); }
  function badge(map, k) { var m = map[k] || [k, ""]; return '<span class="badge ' + m[1] + '">' + esc(m[0]) + "</span>"; }
  function toLocalInput(d) { if (!d) return ""; var x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); }
  function fromLocalInput(v) { return v ? new Date(v).toISOString() : null; }
  function mmss(sec) { sec = Math.max(0, Math.floor(sec)); var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60; return (h ? h + ":" : "") + String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0"); }

  /* ---------- Supabase ---------- */
  function ok(r) { if (r.error) throw new Error(r.error.message || "خطأ"); return r.data; }
  async function rpc(fn, args) { return ok(await S.sb.rpc(fn, args || {})); }
  async function sel(table, build) { var q = S.sb.from(table); return ok(await build(q)); }
  function accessToken() { try { var j = JSON.parse(localStorage.getItem(CFG.TOKEN_KEY) || "null"); if (j && j.access_token && (!j.expires_at || j.expires_at * 1000 > Date.now() + 15000)) return j.access_token; } catch (e) { } return ""; }

  async function boot() {
    if (!window.supabase) { $("#view").innerHTML = '<div class="empty">تعذّر تحميل المكتبة. حدّث الصفحة.</div>'; return; }
    S.sb = window.supabase.createClient(CFG.URL, CFG.KEY);
    var ses = (await S.sb.auth.getSession()).data.session; S.user = ses ? ses.user : null;
    if (S.user) {
      try { var p = await sel("profiles", function (q) { return q.select("id,role,full_name,email").eq("id", S.user.id).limit(1); }); S.profile = p && p[0]; S.isAdmin = !!(S.profile && S.profile.role === "admin"); } catch (e) { }
      try { var j = await sel("arena_judges", function (q) { return q.select("user_id").eq("user_id", S.user.id).limit(1); }); S.isJudge = !!(j && j.length); } catch (e) { }
    }
    try { var n = await rpc("arena_now"); S.skew = new Date(n).getTime() - Date.now(); } catch (e) { }
    S.sb.auth.onAuthStateChange(function (ev, session) { var id = session && session.user ? session.user.id : null; if ((ev === "SIGNED_OUT" || ev === "SIGNED_IN") && id !== (S.user && S.user.id)) location.reload(); });
    header(); window.addEventListener("hashchange", route); route();
    if (S.user) { bell(); setInterval(bell, 30000); }
  }

  function header() {
    var h = $("#axhead"); var u = S.user;
    h.innerHTML = '<a class="axlogo" href="#/"><img src="logo-mark.png" alt=""><span>فيكسورا<small>ARENA</small></span></a>' +
      '<nav class="axnav" id="axnav"></nav><div class="axuser">' +
      (u ? '<button class="bell" id="bell" title="الإشعارات">🔔<span id="bellN"></span></button><span>' + esc((S.profile && S.profile.full_name) || (u.email || "").split("@")[0]) + (S.isAdmin ? " · المالك" : S.isJudge ? " · حكم" : "") + "</span>" : '<a class="btn sm" href="app.html#signup">سجّل / ادخل</a>') +
      '<a class="btn g sm" href="app.html">المنصة</a></div>';
    var b = $("#bell"); if (b) b.onclick = function () { location.hash = "#/notifs"; };
    navMark();
  }
  function navMark() {
    var p = (location.hash.replace(/^#\/?/, "") || "").split("/")[0];
    var items = [["", "البطولات"], ["hall", "قاعة الأبطال"]]; if (S.isAdmin) items.push(["admin", "لوحة المالك"]);
    $("#axnav").innerHTML = items.map(function (x) { return '<a href="#/' + x[0] + '" class="' + (p === x[0] ? "on" : "") + '">' + x[1] + "</a>"; }).join("") + (S.isAdmin ? '<a href="business.html">🤝 الرعاة والإعلانات</a>' : "");
  }
  async function bell() {
    try {
      var seen = +(localStorage.getItem("vxar_seen") || 0);
      var r = await sel("arena_notifications", function (q) { return q.select("id").gt("id", seen).order("id", { ascending: false }).limit(50); });
      var n = $("#bellN"); if (n) n.innerHTML = r.length ? "<b>" + (r.length >= 50 ? "50+" : r.length) + "</b>" : "";
    } catch (e) { }
  }

  async function tg(text) { // إشعار تيليجرام عبر خادم LIVE (التوكن لا يخرج منه). يتجاهل بصمت إن لم يُضبط.
    if (!text || !S.isAdmin) return;
    try { var u = (window.VX_LIVE && window.VX_LIVE.url || "").trim(); if (!/^https:\/\//.test(u)) return;
      await fetch(u.replace(/\/$/, "") + "/api/arena/telegram", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + accessToken() }, body: JSON.stringify({ text: "🏟 VEXORA ARENA\n" + text }) }); } catch (e) { }
  }
  async function act(btn, fn, okMsg) { // تنفيذ إجراء مع تعطيل الزر ورسالة واضحة
    if (btn) btn.disabled = true;
    try { var r = await fn(); if (okMsg) toast(okMsg); if (r && r.tg) tg(r.tg); return r; }
    catch (e) { toast(e.message || "فشل", true); } finally { if (btn) btn.disabled = false; }
  }

  /* ---------- الراوتر ---------- */
  async function route() {
    clearTimers(); navMark(); var p = (location.hash.replace(/^#\/?/, "") || "").split("/"); var v = $("#view");
    window.scrollTo(0, 0);
    try {
      if (p[0] === "t" && p[1]) await pageTournament(p[1]);
      else if (p[0] === "m" && p[1]) await pageMatch(p[1]);
      else if (p[0] === "hall") await pageHall();
      else if (p[0] === "notifs") await pageNotifs();
      else if (p[0] === "admin") { if (!S.isAdmin) v.innerHTML = '<div class="empty">هذه الصفحة للمالك فقط.</div>'; else p[1] ? await pageAdminT(p[1]) : await pageAdmin(); }
      else await pageHome();
    } catch (e) { v.innerHTML = '<div class="note warn">' + esc(e.message || "حدث خطأ") + "</div>"; }
  }

  /* ---------- الرئيسية ---------- */
  var homeTab = "current";
  async function pageHome() {
    var ts = await sel("arena_tournaments", function (q) { return q.select("*").order("created_at", { ascending: false }).limit(200); });
    var groups = { current: ts.filter(function (t) { return t.status === "drawn" || t.status === "live"; }), upcoming: ts.filter(function (t) { return t.status === "registration" || t.status === "closed" || t.status === "draft"; }), past: ts.filter(function (t) { return t.status === "finished" || t.status === "cancelled"; }) };
    if (!groups.current.length && groups.upcoming.length && homeTab === "current") homeTab = "upcoming";
    function draw() {
      var list = groups[homeTab];
      $("#view").innerHTML = "<h1>VEXORA <em>ARENA</em></h1><p class='lead'>بطولات تداول تجريبية بنظام المواجهات الثنائية والإقصاء المباشر. التحكيم للجنة، والجمهور يشاهد ويدردش ويصوّت.</p>" +
        '<div class="tabs">' + [["current", "الحالية (" + groups.current.length + ")"], ["upcoming", "القادمة (" + groups.upcoming.length + ")"], ["past", "السابقة (" + groups.past.length + ")"]].map(function (x) { return '<button data-k="' + x[0] + '" class="' + (homeTab === x[0] ? "on" : "") + '">' + x[1] + "</button>"; }).join("") + "</div>" +
        (list.length ? '<div class="grid">' + list.map(card).join("") + "</div>" : '<div class="empty">لا توجد بطولات في هذا القسم الآن.</div>') +
        '<p class="foot">محتوى تعليمي وتنافسي على حسابات تجريبية، وليس توصية استثمارية. التداول ينطوي على مخاطر عالية.</p>';
      document.querySelectorAll(".tabs button").forEach(function (b) { b.onclick = function () { homeTab = b.dataset.k; draw(); }; });
    }
    function card(t) {
      return '<a class="card gold" href="#/t/' + t.id + '"><div class="row sb"><b style="font-size:18px">' + esc(t.title) + "</b>" + badge(T_STATUS, t.status) + "</div>" +
        '<div class="meta" style="margin-top:6px">' + t.size + " متسابق · مواجهة " + t.match_minutes + " دقيقة</div>" +
        '<div class="meta">' + (t.status === "registration" && t.reg_closes_at ? "آخر موعد للتسجيل: " + fmtDate(t.reg_closes_at) : "الانطلاق: " + fmtDate(t.starts_at)) + "</div>" +
        (t.champion_name ? '<div style="margin-top:8px">🏆 البطل: <b>' + esc(t.champion_name) + "</b></div>" : "") + "</a>";
    }
    draw();
  }

  /* ---------- قاعة الأبطال + الأرشيف ---------- */
  async function pageHall() {
    var ts = await sel("arena_tournaments", function (q) { return q.select("*").eq("status", "finished").order("finished_at", { ascending: false }).limit(100); });
    $("#view").innerHTML = "<h1>قاعة <em>الأبطال</em></h1><p class='lead'>أبطال البطولات المنتهية وأرشيف مواجهاتها.</p>" +
      (ts.length ? '<div class="hall">' + ts.map(function (t) { return '<a class="card gold" href="#/t/' + t.id + '"><div class="cup">🏆</div><h3>' + esc(t.champion_name || "—") + '</h3><div class="meta">' + esc(t.title) + "<br>" + fmtDate(t.finished_at) + "</div></a>"; }).join("") + "</div>" : '<div class="empty">لم تنتهِ أي بطولة بعد. سيظهر الأبطال هنا.</div>');
  }

  /* ---------- الإشعارات ---------- */
  async function pageNotifs() {
    if (!S.user) { $("#view").innerHTML = '<div class="empty">سجّل الدخول لرؤية الإشعارات.</div>'; return; }
    var r = await sel("arena_notifications", function (q) { return q.select("*").order("id", { ascending: false }).limit(60); });
    if (r.length) localStorage.setItem("vxar_seen", String(r[0].id)); var n = $("#bellN"); if (n) n.innerHTML = "";
    $("#view").innerHTML = "<h1>الإشعارات</h1>" + (r.length ? '<div class="grid">' + r.map(function (x) { return '<a class="card" href="' + (x.match_id ? "#/m/" + x.match_id : x.tournament_id ? "#/t/" + x.tournament_id : "#/") + '"><b>' + esc(x.title) + '</b><div class="meta">' + esc(x.body) + "<br>" + fmtDate(x.at) + "</div></a>"; }).join("") + "</div>" : '<div class="empty">لا توجد إشعارات.</div>');
  }

  /* ---------- صفحة البطولة ---------- */
  function roundName(r, total) { var left = total - r; return left === 0 ? "النهائي" : left === 1 ? "نصف النهائي" : left === 2 ? "ربع النهائي" : "الجولة " + r; }
  function bracketHtml(ms, nm, size) {
    var total = Math.round(Math.log(size) / Math.LN2), by = {};
    ms.forEach(function (m) { (by[m.round] = by[m.round] || []).push(m); });
    var cols = [];
    for (var r = 1; r <= total; r++) {
      var list = (by[r] || []).sort(function (a, b) { return a.slot - b.slot; });
      cols.push('<div class="bkr"><h4>' + roundName(r, total) + "</h4>" + list.map(function (m) {
        function line(uid) {
          if (!uid) return '<div class="p e"><span>' + (r === 1 ? (m.bye ? "راحة" : "—") : "بانتظار الفائز") + "</span></div>";
          var cls = m.winner_id ? (m.winner_id === uid ? "w" : "l") : "";
          return '<div class="p ' + cls + '"><span>' + esc(nm[uid] || "؟") + "</span>" + (m.winner_id === uid ? "<span>✔</span>" : "") + "</div>";
        }
        var s = M_STATUS[m.status] || ["", ""];
        return '<a class="mt ' + (m.status === "live" ? "live" : "") + '" href="#/m/' + m.id + '">' + line(m.a_id) + line(m.b_id) + '<div class="st"><span>' + (m.bye ? "تأهل بالراحة" : s[0]) + "</span><span>" + (m.scheduled_at && !m.winner_id ? new Date(m.scheduled_at).toLocaleString("ar-IQ", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }) : "") + "</span></div></a>";
      }).join("") + "</div>");
    }
    return '<div class="scroll"><div class="bk">' + cols.join("") + "</div></div>";
  }

  async function pageTournament(id) {
    var tt = await sel("arena_tournaments", function (q) { return q.select("*").eq("id", id).limit(1); }); var t = tt[0];
    if (!t) { $("#view").innerHTML = '<div class="empty">البطولة غير موجودة.</div>'; return; }
    var ents = await sel("arena_entries", function (q) { return q.select("id,user_id,display_name,status,created_at").eq("tournament_id", id).limit(500); });
    var ms = await sel("arena_matches", function (q) { return q.select("*").eq("tournament_id", id).order("round").order("slot").limit(200); });
    var nm = {}; ents.forEach(function (e) { nm[e.user_id] = e.display_name; });
    var mine = S.user ? ents.filter(function (e) { return e.user_id === S.user.id; })[0] : null, approved = ents.filter(function (e) { return e.status === "approved"; });
    var regOpen = t.status === "registration" && (!t.reg_closes_at || nowMs() < new Date(t.reg_closes_at).getTime());
    var reg = "";
    if (regOpen) {
      if (!S.user) reg = '<div class="card gold"><h3>سجّل في البطولة</h3><p class="meta">تسجيل الدخول بحساب المنصة مطلوب.</p><a class="btn" href="app.html#signup">سجّل / ادخل</a></div>';
      else if (mine && mine.status !== "withdrawn") reg = '<div class="card gold"><h3>طلبك: ' + esc(E_STATUS[mine.status] || mine.status) + '</h3><p class="meta">' + (mine.status === "pending" ? "ينتظر اعتماد المالك. ستصلك إشعارات." : mine.status === "approved" ? "أنت معتمد. انتظر القرعة." : "") + "</p>" + (mine.status !== "rejected" ? '<button class="btn bad sm" id="wd">انسحاب</button>' : "") + "</div>";
      else reg = '<div class="card gold"><h3>سجّل في البطولة</h3><form class="form" id="rf"><label>الاسم الظاهر للجمهور<input name="n" required minlength="2" maxlength="40" value="' + esc((S.profile && S.profile.full_name) || "") + '"></label><label>يوزر تيليجرام (للتواصل، لا يظهر للجمهور)<input name="tg" maxlength="60" placeholder="@username"></label><label>رقم الحساب لدى الوسيط (لا يظهر للجمهور)<input name="b" maxlength="60"></label><button class="btn">إرسال الطلب</button></form><p class="meta">يُعتمد الطلب من المالك حسب الشروط أدناه.</p></div>';
    } else if (mine) reg = '<div class="card"><h3>حالتك: ' + esc(E_STATUS[mine.status] || mine.status) + "</h3></div>";
    var prize = t.prize_text ? '<div class="card gold"><h3>🏆 الجوائز</h3><div style="white-space:pre-wrap">' + esc(t.prize_text) + '</div><div class="note warn">الجوائز المذكورة للعرض فقط. لا يتم صرف أي جوائز مالية قبل استكمال المراجعة القانونية وإعلان الإدارة الرسمي.</div></div>' : "";
    $("#view").innerHTML = '<div class="row sb"><div><h1>' + esc(t.title) + "</h1>" + badge(T_STATUS, t.status) + ' <span class="meta">' + t.size + " متسابق · مواجهة " + t.match_minutes + " دقيقة · الانطلاق: " + fmtDate(t.starts_at) + "</span></div>" + (S.isAdmin ? '<a class="btn g" href="#/admin/' + t.id + '">إدارة البطولة</a>' : "") + "</div>" +
      (t.champion_name ? '<div class="note" style="font-size:18px">🏆 بطل البطولة: <b>' + esc(t.champion_name) + "</b></div>" : "") +
      (t.description ? '<p class="lead" style="white-space:pre-wrap">' + esc(t.description) + "</p>" : "") +
      '<div class="two"><div class="side">' + prize + (t.rules_text ? '<div class="card"><h3>📜 القواعد</h3><div style="white-space:pre-wrap">' + esc(t.rules_text) + "</div></div>" : "") + (t.eligibility_text ? '<div class="card"><h3>✅ شروط المشاركة</h3><div style="white-space:pre-wrap">' + esc(t.eligibility_text) + "</div></div>" : "") + "</div>" +
      '<div class="side">' + reg + '<div class="card"><h3>المتسابقون المعتمدون (' + approved.length + "/" + t.size + ")</h3>" + (approved.length ? approved.map(function (e) { return '<span class="badge gold" style="margin:2px">' + esc(e.display_name) + "</span>"; }).join(" ") : '<span class="meta">لا يوجد معتمدون بعد.</span>') + "</div></div></div>" +
      "<h2>شجرة التصفيات</h2>" + (ms.length ? bracketHtml(ms, nm, t.size) : '<div class="empty">تظهر الشجرة بعد القرعة.</div>') +
      '<p class="foot">محتوى تعليمي وتنافسي على حسابات تجريبية، وليس توصية استثمارية.</p>';
    var f = $("#rf"); if (f) f.onsubmit = function (ev) { ev.preventDefault(); var b = f.querySelector("button"); act(b, async function () { var r = await rpc("arena_register", { p_t: id, p_name: f.n.value, p_telegram: f.tg.value, p_broker: f.b.value }); pageTournament(id); return r; }, "تم إرسال طلبك"); };
    var wd = $("#wd"); if (wd) wd.onclick = function () { act(wd, async function () { await rpc("arena_withdraw", { p_t: id }); pageTournament(id); }, "تم الانسحاب"); };
    if (t.status === "live" || t.status === "drawn") every(8000, async function () { var m2 = await sel("arena_matches", function (q) { return q.select("id,status").eq("tournament_id", id).limit(200); }); if (m2.some(function (x, i) { return ms.some(function (y) { return y.id === x.id && y.status !== x.status; }); })) pageTournament(id); });
  }

  /* ---------- غرفة المواجهة ---------- */
  function liveBase() { var u = (window.VX_LIVE && window.VX_LIVE.url || "").trim(); return /^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(u) ? u.replace(/\/$/, "") : (/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(u) ? u : ""); }
  async function liveAdmin(id, action, user) { var b = liveBase(); if (!b || !S.isAdmin) return; try { await fetch(b + "/api/arena/" + id + "/admin", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + accessToken() }, body: JSON.stringify({ action: action, user: user }) }); } catch (e) { } }

  async function pageMatch(id) {
    var mm = await sel("arena_matches", function (q) { return q.select("*").eq("id", id).limit(1); }); var m = mm[0];
    if (!m) { $("#view").innerHTML = '<div class="empty">المواجهة غير موجودة.</div>'; return; }
    var tt = await sel("arena_tournaments", function (q) { return q.select("*").eq("id", m.tournament_id).limit(1); }); var t = tt[0];
    var ents = await sel("arena_entries", function (q) { return q.select("user_id,display_name").eq("tournament_id", m.tournament_id).limit(500); });
    var nm = {}; ents.forEach(function (e) { nm[e.user_id] = e.display_name; });
    var role = await rpc("arena_match_role", { p_m: id }); var staff = role === "admin" || role === "judge", contestant = role === "a" || role === "b";
    var total = Math.round(Math.log(t.size) / Math.LN2), A = m.a_id, B = m.b_id, nA = nm[A] || "بانتظار الفائز", nB = nm[B] || "بانتظار الفائز";
    var st = { m: m, adminKey: "", lastChat: "", iframe: null, tie: false, joinedAttempt: 0 };
    var base = liveBase();

    $("#view").innerHTML =
      '<div class="row sb"><a class="meta" href="#/t/' + t.id + '">← ' + esc(t.title) + " · " + roundName(m.round, total) + '</a><span id="mbadge"></span></div>' +
      '<div class="vs card gold" style="margin:10px 0"><b>' + esc(nA) + "</b><i>⚔️ VS</i><b>" + esc(nB) + '</b></div><div class="timer" id="tm">--:--</div><div class="meta" style="text-align:center" id="tmsub"></div>' +
      '<div class="two" style="margin-top:12px"><div class="side"><div class="stagebox" id="stage"><div class="idle" id="idle"></div></div><div id="resbox"></div>' +
      '<div class="card" id="votebox"><h3>🗳 تصويت الجمهور</h3><div class="meta">استشاري فقط ولا يؤثر على نتيجة التحكيم.</div><div class="vote" id="votes"></div></div>' +
      '<div class="card"><h3>📈 الصفقات التجريبية</h3><div id="tform"></div><div class="scroll" id="tlist"></div></div>' +
      (staff ? '<div class="card gold" id="jbox"><h3>⚖️ لوحة التحكيم (من 100)</h3><div id="jform"></div><div id="jsum" class="meta"></div></div>' : "") + "</div>" +
      '<div class="side"><div class="card chat"><h3>💬 دردشة الجمهور</h3><div class="msgs" id="msgs"></div><form class="row" id="cf" style="flex-wrap:nowrap"><input id="ci" maxlength="300" placeholder="اكتب رسالتك…" autocomplete="off"><button class="btn sm">إرسال</button></form></div>' +
      (S.isAdmin ? '<div class="card gold" id="abox"><h3>🛠 التحكم بالمواجهة</h3><div id="abar" class="row"></div><div id="aextra" style="margin-top:10px"></div></div>' : "") + "</div></div>" +
      '<p class="foot">محتوى تعليمي وتنافسي على حسابات تجريبية، وليس توصية استثمارية.</p>';

    /* --- المؤقت والحالة --- */
    function remaining(x) {
      var dur = x.duration_min * 60;
      if (x.status === "live") return dur - ((nowMs() - new Date(x.started_at).getTime()) / 1000 - x.paused_total);
      if (x.status === "paused") return dur - ((new Date(x.paused_at).getTime() - new Date(x.started_at).getTime()) / 1000 - x.paused_total);
      return null;
    }
    function tick() {
      var x = st.m, r = remaining(x), tm = $("#tm"), sub = $("#tmsub"); if (!tm) return;
      if (r !== null) { tm.textContent = mmss(r); sub.textContent = r <= 0 ? "⏰ انتهى الوقت (بانتظار قرار الإدارة)" : x.status === "paused" ? "⏸ موقوفة مؤقتاً" : "الوقت المتبقي"; }
      else if (x.status === "ready" || x.status === "scheduled" || x.status === "postponed") {
        var left = x.scheduled_at ? (new Date(x.scheduled_at).getTime() - nowMs()) / 1000 : null;
        tm.textContent = left !== null && left > 0 ? mmss(left) : x.status === "ready" ? "جاهزة" : "--:--";
        sub.textContent = x.status === "postponed" ? "🕒 مؤجلة" + (x.scheduled_at ? " إلى " + fmtDate(x.scheduled_at) : "") : x.scheduled_at ? "العدّ التنازلي لبداية المواجهة · " + fmtDate(x.scheduled_at) : "لم يُحدَّد الموعد بعد · المدة " + x.duration_min + " دقيقة";
      } else { tm.textContent = x.status === "judging" ? "التحكيم" : "انتهت"; sub.textContent = ""; }
    }
    timers.push(setInterval(tick, 500));

    function ensureStage() {
      var x = st.m, stage = $("#stage"), idle = $("#idle"); if (!stage) return;
      var open = ["ready", "live", "paused", "judging"].indexOf(x.status) >= 0;
      if (open && base && A && B) {
        if (!st.iframe || st.joinedAttempt !== x.attempt) {
          if (st.iframe) st.iframe.remove();
          var f = document.createElement("iframe"); f.src = base + "/arena-room.html"; f.title = "ساحة المواجهة"; f.allow = "fullscreen; autoplay; picture-in-picture; camera; microphone; display-capture"; f.referrerPolicy = "strict-origin-when-cross-origin";
          stage.appendChild(f); st.iframe = f; st.joinedAttempt = x.attempt; idle.style.display = "none";
        }
      } else {
        if (st.iframe) { st.iframe.remove(); st.iframe = null; }
        idle.style.display = "grid";
        idle.innerHTML = !base ? "<div>البث غير مُفعّل على هذا الموقع بعد.</div>" : x.status === "finished" ? "<div>انتهت المواجهة.</div>" : x.status === "postponed" ? "<div>🕒 مؤجلة. سيتم إعلان الموعد الجديد.</div>" : (!A || !B) ? "<div>بانتظار تحديد المتسابقين من الجولة السابقة.</div>" : "<div>الساحة لم تُفتح بعد. سيبدأ البث عند فتحها من الإدارة.</div>";
      }
      if (st.iframe && st.iframe.contentWindow) sendState();
    }
    function sendJoin() { try { var o = new URL(base).origin, w = st.iframe.contentWindow; w.postMessage({ type: "vexora-session", token: accessToken() }, o); w.postMessage({ type: "arena-join", match: id, names: { a: nA, b: nB } }, o); sendState(); } catch (e) { } }
    function sendState() { try { st.iframe.contentWindow.postMessage({ type: "arena-state", status: st.m.status }, new URL(base).origin); } catch (e) { } }
    function onMsg(ev) { try { if (!base || !st.iframe || ev.source !== st.iframe.contentWindow || ev.origin !== new URL(base).origin) return; var d = ev.data || {}; if (d.type === "arena-room-ready" || d.type === "vexora-live-ready") sendJoin(); } catch (e) { } }
    window.addEventListener("message", onMsg); timers.push(setInterval(function () { if (st.iframe) sendJoin(); }, 45000));

    /* --- التصويت --- */
    var votedFor = null;
    async function refreshVotes() {
      var rows = await rpc("arena_vote_counts", { p_m: id }); var c = {}; rows.forEach(function (r) { c[r.for_user] = r.n; });
      var na = c[A] || 0, nb = c[B] || 0, sum = na + nb || 1;
      if (S.user) { try { var mv = await sel("arena_votes", function (q) { return q.select("for_user,attempt").eq("match_id", id).eq("voter_id", S.user.id).limit(5); }); var cur = mv.filter(function (v) { return v.attempt === st.m.attempt; })[0]; votedFor = cur ? cur.for_user : null; } catch (e) { } }
      var can = S.user && !contestant && ["live", "paused", "judging"].indexOf(st.m.status) >= 0;
      function line(uid, name, n) { return '<div><div class="row sb"><span>' + esc(name) + (votedFor === uid ? " ✓" : "") + "</span><b>" + n + '</b></div><div class="bar"><i style="width:' + Math.round(n / sum * 100) + '%"></i></div>' + (can ? '<button class="btn g sm" data-v="' + uid + '" style="margin-top:4px">صوّت</button>' : "") + "</div>"; }
      if (!A || !B) { $("#votes").innerHTML = '<div class="meta">لم يتحدد المتسابقان بعد.</div>'; return; }
      $("#votes").innerHTML = line(A, nA, na) + line(B, nB, nb) + (!S.user ? '<div class="meta">سجّل الدخول للتصويت.</div>' : contestant ? '<div class="meta">المتسابق لا يصوّت في مواجهته.</div>' : "");
      document.querySelectorAll("#votes [data-v]").forEach(function (b) { b.onclick = function () { act(b, async function () { await rpc("arena_vote", { p_m: id, p_for: b.dataset.v }); refreshVotes(); }, "تم تسجيل صوتك"); }; });
    }

    /* --- الدردشة --- */
    async function refreshChat() {
      var rows = await sel("arena_chat", function (q) { return q.select("id,user_id,name,body,hidden,at").eq("match_id", id).order("id", { ascending: false }).limit(80); });
      rows = rows.reverse(); var sig = rows.map(function (r) { return r.id + (r.hidden ? "h" : ""); }).join(",") + "|" + staff; if (sig === st.lastChat) return; st.lastChat = sig;
      var box = $("#msgs"), atEnd = box.scrollTop + box.clientHeight >= box.scrollHeight - 30;
      box.innerHTML = rows.length ? rows.map(function (r) { return '<div class="msg ' + (r.hidden ? "hid" : "") + '"><b>' + esc(r.name) + "</b>" + esc(r.body) + (staff ? ' <button class="btn g sm" data-h="' + r.id + '" data-s="' + (r.hidden ? 0 : 1) + '">' + (r.hidden ? "إظهار" : "إخفاء") + '</button> <button class="btn bad sm" data-b="' + r.user_id + '">حظر 30د</button>' : "") + "</div>"; }).join("") : '<div class="meta">لا رسائل بعد. كن أول من يشجّع!</div>';
      if (atEnd) box.scrollTop = box.scrollHeight;
      box.querySelectorAll("[data-h]").forEach(function (b) { b.onclick = function () { act(b, async function () { await rpc("arena_chat_hide", { p_id: +b.dataset.h, p_hide: b.dataset.s === "1" }); st.lastChat = ""; refreshChat(); }); }; });
      box.querySelectorAll("[data-b]").forEach(function (b) { b.onclick = function () { act(b, async function () { await rpc("arena_chat_ban", { p_t: t.id, p_user: b.dataset.b, p_minutes: 30, p_reason: "إشراف" }); }, "تم الحظر 30 دقيقة"); }; });
    }
    $("#cf").onsubmit = function (ev) { ev.preventDefault(); var i = $("#ci"), v = i.value.trim(); if (!v) return; if (!S.user) { toast("سجّل الدخول للمشاركة بالدردشة", true); return; } act($("#cf button"), async function () { await rpc("arena_chat_send", { p_m: id, p_body: v }); i.value = ""; st.lastChat = ""; await refreshChat(); }); };

    /* --- الصفقات --- */
    function tradeForm() {
      var box = $("#tform"); if (!contestant) { box.innerHTML = ""; return; }
      var live = st.m.status === "live";
      box.innerHTML = '<form class="form c2" id="tf"><label>الرمز<input name="s" required maxlength="20" placeholder="XAUUSD" ' + (live ? "" : "disabled") + '></label><label>الاتجاه<select name="d" ' + (live ? "" : "disabled") + '><option value="buy">شراء</option><option value="sell">بيع</option></select></label><label>الحجم (Lots)<input name="l" type="number" step="any" min="0.01" required ' + (live ? "" : "disabled") + '></label><label>سعر الدخول<input name="e" type="number" step="any" min="0" required ' + (live ? "" : "disabled") + '></label><label>سعر الخروج (اتركه فارغاً إن كانت مفتوحة)<input name="x" type="number" step="any" min="0" ' + (live ? "" : "disabled") + '></label><label>الربح/الخسارة من حسابك التجريبي (اختياري)<input name="a" type="number" step="any" ' + (live ? "" : "disabled") + '></label><label style="grid-column:1/-1">ملاحظة<input name="n" maxlength="200" ' + (live ? "" : "disabled") + '></label><button class="btn" ' + (live ? "" : "disabled") + ' style="grid-column:1/-1">تسجيل الصفقة</button></form>' + (live ? "" : '<div class="meta">التسجيل أثناء المواجهة المباشرة فقط.</div>');
      var f = $("#tf"); f.onsubmit = function (ev) { ev.preventDefault(); act(f.querySelector("button"), async function () { await rpc("arena_log_trade", { p_m: id, p_symbol: f.s.value, p_side: f.d.value, p_lots: +f.l.value, p_entry: +f.e.value, p_exit: f.x.value === "" ? null : +f.x.value, p_amount: f.a.value === "" ? null : +f.a.value, p_note: f.n.value }); f.reset(); refreshTrades(); }, "سُجّلت الصفقة"); };
    }
    async function refreshTrades() {
      var rows = await sel("arena_trades", function (q) { return q.select("*").eq("match_id", id).order("opened_at", { ascending: false }).limit(300); });
      rows = rows.filter(function (r) { return r.attempt === st.m.attempt; });
      function sum(uid) { var s = 0; rows.forEach(function (r) { if (r.user_id === uid && !r.voided && r.pnl_points != null) s += +r.pnl_points; }); return Math.round(s * 100) / 100; }
      var head = (A && B) ? '<div class="row sb meta" style="margin:6px 0"><span>' + esc(nA) + ": <b class='pnl " + (sum(A) >= 0 ? "pos" : "neg") + "'>" + sum(A) + " نقطة</b></span><span>" + esc(nB) + ": <b class='pnl " + (sum(B) >= 0 ? "pos" : "neg") + "'>" + sum(B) + " نقطة</b></span></div>" : "";
      $("#tlist").innerHTML = head + (rows.length ? "<table><tr><th>المتسابق</th><th>الرمز</th><th>الاتجاه</th><th>حجم</th><th>دخول</th><th>خروج</th><th>نقاط</th><th>مبلغ</th><th></th></tr>" + rows.map(function (r) {
        var acts = ""; if (r.user_id === (S.user && S.user.id) && !r.closed_at && st.m.status === "live") acts += '<button class="btn g sm" data-c="' + r.id + '">إغلاق</button>';
        if (staff) acts += ' <button class="btn g sm" data-vf="' + r.id + '" data-v="' + (r.verified ? 0 : 1) + '">' + (r.verified ? "إلغاء التوثيق" : "توثيق") + '</button> <button class="btn bad sm" data-vd="' + r.id + '">' + (r.voided ? "استرجاع" : "إلغاء") + "</button>";
        return '<tr style="' + (r.voided ? "opacity:.4;text-decoration:line-through" : "") + '"><td>' + esc(nm[r.user_id] || "؟") + "</td><td>" + esc(r.symbol) + "</td><td>" + (r.side === "buy" ? "شراء" : "بيع") + "</td><td>" + r.lots + "</td><td>" + r.entry + "</td><td>" + (r.exit_price == null ? "مفتوحة" : r.exit_price) + '</td><td class="pnl ' + (r.pnl_points > 0 ? "pos" : r.pnl_points < 0 ? "neg" : "") + '">' + (r.pnl_points == null ? "—" : r.pnl_points) + "</td><td>" + (r.pnl_amount == null ? "—" : r.pnl_amount) + (r.verified ? " ✔" : "") + "</td><td>" + acts + "</td></tr>";
      }).join("") + "</table>" : '<div class="meta">لا صفقات مسجلة بعد' + (st.m.status === "finished" ? "" : " (تظهر للجمهور بعد اعتماد النتيجة)") + ".</div>");
      document.querySelectorAll("#tlist [data-c]").forEach(function (b) { b.onclick = function () { var x = prompt("سعر الإغلاق؟"); if (!x) return; var a = prompt("الربح/الخسارة من الحساب (اختياري)", ""); act(b, async function () { await rpc("arena_close_trade", { p_trade: b.dataset.c, p_exit: +x, p_amount: a ? +a : null }); refreshTrades(); }, "أُغلقت الصفقة"); }; });
      document.querySelectorAll("#tlist [data-vf]").forEach(function (b) { b.onclick = function () { act(b, async function () { await rpc("arena_verify_trade", { p_trade: b.dataset.vf, p_verified: b.dataset.v === "1", p_void: false }); refreshTrades(); }); }; });
      document.querySelectorAll("#tlist [data-vd]").forEach(function (b) { var r = rows.filter(function (x) { return x.id === b.dataset.vd; })[0]; b.onclick = function () { act(b, async function () { await rpc("arena_verify_trade", { p_trade: r.id, p_verified: r.verified, p_void: !r.voided }); refreshTrades(); }); }; });
    }

    /* --- التحكيم (حكّام + مالك) --- */
    var jBuilt = 0;
    async function buildJudge() {
      if (!staff || contestant || !A || !B) { if (staff && $("#jform")) $("#jform").innerHTML = '<div class="meta">لم يتحدد المتسابقان بعد.</div>'; return; }
      var mine = await sel("arena_scores", function (q) { return q.select("*").eq("match_id", id).eq("judge_id", S.user.id).limit(10); }); mine = mine.filter(function (r) { return r.attempt === st.m.attempt; });
      function blk(uid, name) {
        var r = mine.filter(function (x) { return x.user_id === uid; })[0] || {};
        return '<div class="card" style="margin:8px 0"><b>' + esc(name) + "</b>" + CRIT.map(function (c) { return '<div class="score"><span>' + c[1] + " (حتى " + c[2] + ')</span><input type="number" min="0" max="' + c[2] + '" data-k="' + c[0] + '" data-u="' + uid + '" value="' + (r[c[0]] == null ? "" : r[c[0]]) + '"></div>'; }).join("") + '<div class="row sb" style="margin-top:6px"><b>المجموع: <span data-t="' + uid + '">0</span>/100</b><button class="btn sm" data-save="' + uid + '">حفظ تقييمي</button></div><input data-n="' + uid + '" maxlength="300" placeholder="ملاحظة (اختياري)" value="' + esc(r.note || "") + '"></div>';
      }
      $("#jform").innerHTML = blk(A, nA) + blk(B, nB); jBuilt = st.m.attempt;
      function tot(uid) { var s = 0; document.querySelectorAll('[data-u="' + uid + '"]').forEach(function (i) { s += Math.max(0, Math.min(+i.max, +i.value || 0)); }); document.querySelector('[data-t="' + uid + '"]').textContent = s; }
      [A, B].forEach(function (u) { tot(u); document.querySelectorAll('[data-u="' + u + '"]').forEach(function (i) { i.oninput = function () { tot(u); }; }); });
      document.querySelectorAll("#jform [data-save]").forEach(function (b) { b.onclick = function () { var u = b.dataset.save, v = {}; document.querySelectorAll('[data-u="' + u + '"]').forEach(function (i) { v[i.dataset.k] = Math.round(+i.value || 0); });
        act(b, async function () { await rpc("arena_score", { p_m: id, p_user: u, p_strategy: v.strategy, p_risk: v.risk, p_discipline: v.discipline, p_performance: v.performance, p_clarity: v.clarity, p_note: document.querySelector('[data-n="' + u + '"]').value }); refreshSummary(); }, "حُفظ التقييم"); }; });
    }
    var summ = {};
    async function refreshSummary() {
      var rows = await rpc("arena_score_summary", { p_m: id }); summ = {}; rows.forEach(function (r) { summ[r.user_id] = r; });
      var a = summ[A], b = summ[B]; st.tie = !!(a && b && +a.avg_total === +b.avg_total);
      var el = $("#jsum"); if (el) el.innerHTML = "المتوسط الحالي: " + esc(nA) + " <b>" + (a ? a.avg_total : "—") + "</b> (" + (a ? a.judges : 0) + " حكم) — " + esc(nB) + " <b>" + (b ? b.avg_total : "—") + "</b> (" + (b ? b.judges : 0) + " حكم) · المطلوب " + t.min_judges + " حكم لكل متسابق" + (st.tie ? ' <b style="color:var(--bad)">· تعادل</b>' : "");
    }

    /* --- شريط الإدارة --- */
    function adminBar() {
      var x = st.m, key = x.status + "|" + st.tie + "|" + x.attempt + "|" + (!!A && !!B); if (!S.isAdmin || key === st.adminKey) return; st.adminKey = key;
      var B_ = []; function btn(a, label, cls) { B_.push('<button class="btn ' + (cls || "g") + ' sm" data-a="' + a + '">' + label + "</button>"); }
      if (A && B) {
        if (x.status === "scheduled" || x.status === "postponed") btn("open", "🚪 فتح الساحة", "");
        if (x.status === "ready") btn("start", "▶️ بدء المواجهة", "");
        if (x.status === "live") { btn("pause", "⏸ إيقاف مؤقت"); btn("end", "⏹ إنهاء الوقت"); }
        if (x.status === "paused") { btn("resume", "▶️ استئناف", ""); btn("end", "⏹ إنهاء الوقت"); }
        if (["scheduled", "ready", "postponed"].indexOf(x.status) >= 0) btn("postpone", "🕒 تأجيل");
        if (["ready", "live", "paused", "judging", "postponed"].indexOf(x.status) >= 0) btn("replay", "🔁 إعادة المواجهة", "bad");
        if (x.status === "judging") btn("finalize", "🏁 اعتماد الفائز", "");
      }
      $("#abar").innerHTML = B_.join("") || '<span class="meta">' + (x.status === "finished" ? "المواجهة معتمدة ولا تُعدَّل." : "بانتظار تحديد المتسابقين.") + "</span>";
      var ex = "";
      if (x.status !== "finished") ex += '<div class="form c2"><label>الموعد<input type="datetime-local" id="sw" value="' + toLocalInput(x.scheduled_at) + '"></label><label>المدة (دقيقة)<input type="number" id="sm" min="5" max="240" value="' + x.duration_min + '"></label><button class="btn g sm" id="ssave">حفظ الموعد والمدة</button></div>';
      if (x.status === "judging" && st.tie) ex += '<div class="note warn">تعادل في التحكيم. اختر الفائز بقرار إداري:<br><select id="tb"><option value="' + A + '">' + esc(nA) + '</option><option value="' + B + '">' + esc(nB) + "</option></select></div>";
      if (x.status !== "finished" && A && B) ex += '<div class="form c2" style="margin-top:8px"><label>انسحاب/غياب<select id="fl"><option value="' + A + '">' + esc(nA) + '</option><option value="' + B + '">' + esc(nB) + '</option></select></label><label>السبب<input id="fr" maxlength="200" placeholder="غياب / انقطاع"></label><button class="btn bad sm" id="ffo">اعتماد الانسحاب (الخصم يتأهل)</button></div>';
      $("#aextra").innerHTML = ex;
      document.querySelectorAll("#abar [data-a]").forEach(function (b) { b.onclick = function () { control(b, b.dataset.a); }; });
      var sv = $("#ssave"); if (sv) sv.onclick = function () { act(sv, async function () { await rpc("arena_schedule", { p_m: id, p_when: fromLocalInput($("#sw").value), p_minutes: +$("#sm").value }); await refreshMatch(); }, "حُفظ الموعد"); };
      var fo = $("#ffo"); if (fo) fo.onclick = function () { if (!confirm("اعتماد الانسحاب وتأهل الخصم؟")) return; act(fo, async function () { await rpc("arena_forfeit", { p_m: id, p_loser: $("#fl").value, p_reason: $("#fr").value }); await liveAdmin(id, "end"); await refreshMatch(); }, "تم اعتماد الانسحاب"); };
    }
    async function control(b, a) {
      if (a === "replay" && !confirm("إعادة المواجهة تُلغي صفقات وتقييمات المحاولة الحالية. متأكد؟")) return;
      if (a === "finalize") {
        var tb = $("#tb") ? $("#tb").value : null;
        return act(b, async function () { var r = await rpc("arena_finalize", { p_m: id, p_tiebreak: tb }); await liveAdmin(id, "end"); await refreshMatch(); return r; }, "تم اعتماد الفائز وتأهله تلقائياً");
      }
      var when = null; if (a === "postpone") { var w = $("#sw") && $("#sw").value; if (!w) { toast("حدّد الموعد الجديد في خانة «الموعد» أولاً", true); return; } when = fromLocalInput(w); }
      act(b, async function () {
        var r = await rpc("arena_match_control", { p_m: id, p_action: a, p_when: when });
        if (a === "pause") { await liveAdmin(id, "mute", A); await liveAdmin(id, "mute", B); }
        if (a === "resume") { await liveAdmin(id, "unmute", A); await liveAdmin(id, "unmute", B); }
        if (a === "end" || a === "replay") await liveAdmin(id, "end");
        await refreshMatch(); return r;
      }, "تم");
    }

    /* --- النتيجة النهائية --- */
    async function resultBox() {
      var x = st.m, box = $("#resbox"); if (!box) return;
      if (x.status !== "finished") { box.innerHTML = ""; return; }
      var rows = await rpc("arena_score_summary", { p_m: id }); var d = {}; rows.forEach(function (r) { d[r.user_id] = r; });
      box.innerHTML = '<div class="card gold"><h3>🏁 النتيجة المعتمدة</h3>' + (x.bye ? "<div>تأهل بالراحة: <b>" + esc(nm[x.winner_id] || "") + "</b></div>" : "<div>الفائز: <b style='color:var(--gold2)'>" + esc(nm[x.winner_id] || "—") + "</b></div>" + (d[A] || d[B] ? "<div class='meta'>" + esc(nA) + " " + (d[A] ? d[A].avg_total : "—") + " — " + (d[B] ? d[B].avg_total : "—") + " " + esc(nB) + " (متوسط تقييم الحكام من 100)</div>" : "<div class='meta'>" + esc(x.note || "") + "</div>")) + "</div>";
    }

    /* --- التحديث الدوري --- */
    async function refreshMatch() {
      var r = await sel("arena_matches", function (q) { return q.select("*").eq("id", id).limit(1); }); if (!r[0]) return;
      var prev = st.m; st.m = r[0]; A = st.m.a_id; B = st.m.b_id;
      $("#mbadge").innerHTML = badge(M_STATUS, st.m.status) + (st.m.attempt > 1 ? ' <span class="badge warn">المحاولة ' + st.m.attempt + "</span>" : "");
      ensureStage(); tick(); adminBar(); tradeForm();
      if (prev.status !== st.m.status || prev.attempt !== st.m.attempt) { if (staff && jBuilt !== st.m.attempt) await buildJudge(); resultBox(); }
    }
    await refreshMatch(); await Promise.all([refreshVotes(), refreshChat(), refreshTrades(), staff ? buildJudge().then(refreshSummary) : 0, resultBox()]);
    every(3000, async function () { await refreshMatch(); await Promise.all([refreshChat(), refreshTrades(), refreshVotes(), (staff || st.m.status === "finished") ? refreshSummary() : 0]); });
    var prevHash = location.hash; timers.push(setInterval(function () { if (location.hash !== prevHash) window.removeEventListener("message", onMsg); }, 1000));
  }

  /* ---------- لوحة المالك ---------- */
  function tform(t) {
    t = t || { size: 8, match_minutes: 30, min_judges: 1 };
    return '<form class="form c2" id="tf"><label>عنوان البطولة<input name="title" required minlength="3" maxlength="120" value="' + esc(t.title || "") + '"></label><label>عدد المتسابقين<select name="size">' + [8, 16, 32, 64].map(function (n) { return '<option ' + (t.size === n ? "selected" : "") + ">" + n + "</option>"; }).join("") + '</select></label>' +
      '<label>موعد الانطلاق<input type="datetime-local" name="starts" value="' + toLocalInput(t.starts_at) + '"></label><label>آخر موعد للتسجيل<input type="datetime-local" name="closes" value="' + toLocalInput(t.reg_closes_at) + '"></label>' +
      '<label>مدة المواجهة (دقيقة)<input type="number" name="mins" min="5" max="240" value="' + t.match_minutes + '"></label><label>أقل عدد حكام لاعتماد النتيجة<input type="number" name="mj" min="1" max="9" value="' + t.min_judges + '"></label>' +
      '<label style="grid-column:1/-1">الوصف<textarea name="desc">' + esc(t.description || "") + '</textarea></label><label style="grid-column:1/-1">الجوائز (نص للعرض فقط)<textarea name="prize">' + esc(t.prize_text || "") + '</textarea></label>' +
      '<label style="grid-column:1/-1">شروط المشاركة<textarea name="elig">' + esc(t.eligibility_text || "") + '</textarea></label><label style="grid-column:1/-1">القواعد<textarea name="rules">' + esc(t.rules_text || "") + '</textarea></label><button class="btn" style="grid-column:1/-1">' + (t.id ? "حفظ التعديلات" : "إنشاء البطولة (مسودة)") + "</button></form>";
  }
  function tread(f, id) { return { id: id || null, title: f.title.value, size: +f.size.value, starts_at: fromLocalInput(f.starts.value), reg_closes_at: fromLocalInput(f.closes.value), match_minutes: +f.mins.value, min_judges: +f.mj.value, description: f.desc.value, prize_text: f.prize.value, eligibility_text: f.elig.value, rules_text: f.rules.value }; }

  async function pageAdmin() {
    var ts = await sel("arena_tournaments", function (q) { return q.select("*").order("created_at", { ascending: false }).limit(200); });
    $("#view").innerHTML = "<h1>لوحة <em>المالك</em></h1>" +
      "<h2>البطولات</h2>" + (ts.length ? '<div class="grid">' + ts.map(function (t) { return '<a class="card gold" href="#/admin/' + t.id + '"><div class="row sb"><b>' + esc(t.title) + "</b>" + badge(T_STATUS, t.status) + '</div><div class="meta">' + t.size + " متسابق</div></a>"; }).join("") + "</div>" : '<div class="empty">لا توجد بطولات. أنشئ الأولى.</div>') +
      '<h2>إنشاء بطولة</h2><div class="card">' + tform() + "</div>" +
      '<h2>الحكام</h2><div class="card" id="jbox"></div><h2>إعلان على تيليجرام</h2><div class="card"><div class="meta">يُرسل عبر خادم LIVE (إن كان البوت مضبوطاً هناك).</div><form class="row" id="tgf" style="flex-wrap:nowrap"><input id="tgt" maxlength="400" placeholder="نص الإعلان"><button class="btn sm">إرسال</button></form></div>' +
      '<h2>سجل العمليات (آخر 40)</h2><div class="card scroll" id="audit"></div>';
    var f = $("#tf"); f.onsubmit = function (ev) { ev.preventDefault(); act(f.querySelector("button"), async function () { var r = await rpc("arena_admin_save", { p: tread(f) }); location.hash = "#/admin/" + r.id; }, "أُنشئت البطولة كمسودة"); };
    $("#tgf").onsubmit = function (ev) { ev.preventDefault(); var v = $("#tgt").value.trim(); if (!v) return; tg(v).then(function () { toast("أُرسل الطلب (إن كان البوت مضبوطاً)"); $("#tgt").value = ""; }); };
    async function judges() {
      var js = await rpc("arena_judges_list"); $("#jbox").innerHTML = (js.length ? js.map(function (j) { return '<span class="badge gold" style="margin:2px">' + esc(j.name || j.email) + ' <button class="btn bad sm" data-rm="' + esc(j.email) + '">×</button></span>'; }).join(" ") : '<div class="meta">لا يوجد حكام بعد.</div>') +
        '<form class="row" id="jf" style="margin-top:10px;flex-wrap:nowrap"><input id="je" type="email" placeholder="إيميل حساب الحكم في المنصة" required><button class="btn sm">إضافة حكم</button></form>';
      $("#jf").onsubmit = function (ev) { ev.preventDefault(); act($("#jf button"), async function () { await rpc("arena_judge_set", { p_email: $("#je").value, p_on: true }); await judges(); }, "أُضيف الحكم"); };
      document.querySelectorAll("[data-rm]").forEach(function (b) { b.onclick = function () { act(b, async function () { await rpc("arena_judge_set", { p_email: b.dataset.rm, p_on: false }); await judges(); }, "أُزيل الحكم"); }; });
    }
    await judges();
    var au = await sel("arena_audit", function (q) { return q.select("*").order("id", { ascending: false }).limit(40); });
    $("#audit").innerHTML = au.length ? "<table><tr><th>الوقت</th><th>الإجراء</th><th>التفاصيل</th></tr>" + au.map(function (a) { return "<tr><td>" + new Date(a.at).toLocaleString("ar-IQ") + "</td><td>" + esc(a.action) + '</td><td class="meta">' + esc(JSON.stringify(a.detail)) + "</td></tr>"; }).join("") + "</table>" : '<div class="meta">لا عمليات بعد.</div>';
  }

  async function pageAdminT(id) {
    var tt = await sel("arena_tournaments", function (q) { return q.select("*").eq("id", id).limit(1); }); var t = tt[0]; if (!t) { $("#view").innerHTML = '<div class="empty">غير موجودة.</div>'; return; }
    var ents = await sel("arena_entries", function (q) { return q.select("*").eq("tournament_id", id).order("created_at").limit(500); });
    var pv = await sel("arena_entry_private", function (q) { return q.select("*").limit(1000); }); var pm = {}; pv.forEach(function (p) { pm[p.entry_id] = p; });
    var ms = await sel("arena_matches", function (q) { return q.select("*").eq("tournament_id", id).order("round").order("slot").limit(200); });
    var nm = {}; ents.forEach(function (e) { nm[e.user_id] = e.display_name; });
    var approved = ents.filter(function (e) { return e.status === "approved"; });
    var canDraw = (t.status === "registration" || t.status === "closed") && approved.length > t.size / 2 && approved.length <= t.size;
    var pre = t.status === "draft" || t.status === "registration" || t.status === "closed";
    $("#view").innerHTML = '<div class="row sb"><div><a class="meta" href="#/admin">← لوحة المالك</a><h1>' + esc(t.title) + "</h1>" + badge(T_STATUS, t.status) + ' <a class="btn g sm" href="#/t/' + t.id + '">الصفحة العامة</a></div></div>' +
      '<h2>الحالة</h2><div class="row">' + [["registration", "فتح التسجيل"], ["closed", "إغلاق التسجيل"], ["draft", "إرجاع لمسودة"], ["cancelled", "إلغاء البطولة"]].map(function (x) { return '<button class="btn ' + (x[0] === "cancelled" ? "bad" : "g") + ' sm" data-s="' + x[0] + '">' + x[1] + "</button>"; }).join("") + (["draft", "registration", "closed", "cancelled"].indexOf(t.status) >= 0 ? ' <button class="btn bad sm" id="tdel">🗑 حذف البطولة نهائياً</button>' : "") + "</div>" +
      '<h2>المتقدمون (' + ents.length + ") · المعتمدون " + approved.length + "/" + t.size + '</h2><div class="card scroll">' + (ents.length ? "<table><tr><th>الاسم</th><th>تيليجرام</th><th>حساب الوسيط</th><th>الحالة</th><th></th></tr>" + ents.map(function (e) { var p = pm[e.id] || {}; return "<tr><td>" + esc(e.display_name) + "</td><td>" + esc(p.telegram || "") + "</td><td>" + esc(p.broker_account || "") + "</td><td>" + esc(E_STATUS[e.status]) + "</td><td>" + (pre && e.status !== "withdrawn" ? (e.status !== "approved" ? '<button class="btn sm" data-ok="' + e.id + '">اعتماد</button> ' : "") + (e.status !== "rejected" ? '<button class="btn bad sm" data-no="' + e.id + '">رفض</button>' : "") : "") + "</td></tr>"; }).join("") + "</table>" : '<div class="meta">لا طلبات بعد.</div>') + "</div>" +
      "<h2>القرعة</h2>" + (ms.length ? '<div class="note">تمت القرعة ولا يمكن إعادتها.</div>' : '<div class="card"><div class="meta">المعتمدون ' + approved.length + " · المسموح من " + (t.size / 2 + 1) + " إلى " + t.size + " (الفرق عن " + t.size + " يتأهل بالراحة).</div>" + '<div class="row" style="margin:8px 0"><button class="btn" id="dauto" ' + (canDraw ? "" : "disabled") + '>🎲 قرعة تلقائية</button></div><details><summary class="meta">التوزيع اليدوي</summary><div id="man" style="margin-top:8px"></div></details></div>') +
      (ms.length ? '<h2>المواجهات والمواعيد</h2><div class="card scroll"><table><tr><th>الجولة</th><th>المواجهة</th><th>الحالة</th><th>الموعد</th><th>المدة</th><th></th></tr>' + ms.map(function (m) {
        var ed = ["finished", "live", "paused", "judging"].indexOf(m.status) < 0;
        return "<tr><td>" + m.round + "</td><td><a href='#/m/" + m.id + "'>" + esc(nm[m.a_id] || "—") + " ⚔️ " + esc(nm[m.b_id] || "—") + "</a></td><td>" + badge(M_STATUS, m.status) + "</td><td>" + (ed ? '<input type="datetime-local" data-w="' + m.id + '" value="' + toLocalInput(m.scheduled_at) + '">' : fmtDate(m.scheduled_at)) + "</td><td>" + (ed ? '<input type="number" min="5" max="240" style="width:80px" data-d="' + m.id + '" value="' + m.duration_min + '">' : m.duration_min) + "</td><td>" + (ed ? '<button class="btn g sm" data-sv="' + m.id + '">حفظ</button>' : "") + "</td></tr>";
      }).join("") + "</table></div>" : "") +
      '<h2>بيانات البطولة</h2><div class="card">' + tform(t) + "</div>";
    document.querySelectorAll("[data-s]").forEach(function (b) { b.onclick = function () { if (b.dataset.s === "cancelled" && !confirm("إلغاء البطولة؟")) return; act(b, async function () { var r = await rpc("arena_admin_status", { p_t: id, p_status: b.dataset.s }); await pageAdminT(id); return r; }, "تم تحديث الحالة"); }; });
    var dl = $("#tdel"); if (dl) dl.onclick = function () { if (!confirm("حذف البطولة وكل طلباتها نهائياً؟ لا يمكن التراجع.")) return; act(dl, async function () { await rpc("arena_admin_delete", { p_t: id }); location.hash = "#/admin"; }, "حُذفت البطولة"); };
    document.querySelectorAll("[data-ok]").forEach(function (b) { b.onclick = function () { act(b, async function () { await rpc("arena_review_entry", { p_entry: b.dataset.ok, p_ok: true }); await pageAdminT(id); }, "تم الاعتماد"); }; });
    document.querySelectorAll("[data-no]").forEach(function (b) { b.onclick = function () { act(b, async function () { await rpc("arena_review_entry", { p_entry: b.dataset.no, p_ok: false }); await pageAdminT(id); }, "تم الرفض"); }; });
    var da = $("#dauto"); if (da) da.onclick = function () { if (!confirm("سحب القرعة تلقائياً؟ لا يمكن التراجع.")) return; act(da, async function () { var r = await rpc("arena_draw", { p_t: id, p_mode: "auto" }); await pageAdminT(id); return r; }, "تمت القرعة"); };
    var man = $("#man"); if (man) {
      var opts = '<option value="">— راحة —</option>' + approved.map(function (e) { return '<option value="' + e.user_id + '">' + esc(e.display_name) + "</option>"; }).join(""), rows = "";
      for (var i = 0; i < t.size / 2; i++) rows += '<div class="row" style="margin:4px 0"><b style="width:70px">مواجهة ' + (i + 1) + '</b><select data-p="' + (2 * i) + '" style="max-width:220px">' + opts + '</select><span>⚔️</span><select data-p="' + (2 * i + 1) + '" style="max-width:220px">' + opts + "</select></div>";
      man.innerHTML = rows + '<button class="btn" id="dman" style="margin-top:8px" ' + (canDraw ? "" : "disabled") + ">تطبيق التوزيع اليدوي</button>";
      $("#dman").onclick = function () { var arr = []; man.querySelectorAll("select").forEach(function (s) { arr[+s.dataset.p] = s.value || null; }); if (!confirm("اعتماد هذا التوزيع؟ لا يمكن التراجع.")) return; act($("#dman"), async function () { var r = await rpc("arena_draw", { p_t: id, p_mode: "manual", p_manual: arr }); await pageAdminT(id); return r; }, "تم التوزيع"); };
    }
    document.querySelectorAll("[data-sv]").forEach(function (b) { b.onclick = function () { var m = b.dataset.sv; act(b, async function () { await rpc("arena_schedule", { p_m: m, p_when: fromLocalInput(document.querySelector('[data-w="' + m + '"]').value), p_minutes: +document.querySelector('[data-d="' + m + '"]').value }); }, "حُفظ"); }; });
    var f = $("#tf"); f.onsubmit = function (ev) { ev.preventDefault(); act(f.querySelector("button"), async function () { await rpc("arena_admin_save", { p: tread(f, id) }); await pageAdminT(id); }, "حُفظت التعديلات"); };
  }

  boot();
})();
