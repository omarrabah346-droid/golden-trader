/* VEXORA BUSINESS: لوحة المالك/الموظفين ولوحة الراعي. كل الكتابة عبر دوال Supabase المحمية، والصلاحيات تُفرض في القاعدة لا هنا. لا إرسال تلقائي لأي مراسلة. */
(function () {
  "use strict";
  var CFG = { URL: "https://rczvkpzxkwxzoivyiblo.supabase.co", KEY: "sb_publishable_S4Huon2QXOIltvxoFIDdXQ_h79LR245", TOKEN_KEY: "sb-rczvkpzxkwxzoivyiblo-auth-token" };
  if (window.VX_BIZ_CFG) CFG = Object.assign(CFG, window.VX_BIZ_CFG);
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var S = { sb: null, user: null, admin: false, perms: [], sponsors: [], tab: "" };
  var can = function (p) { return S.admin || S.perms.indexOf(p) >= 0; };
  var PERMS = { sales: "المبيعات", ads: "الإعلانات", finance: "المالية", prospects: "العملاء المحتملون" };
  function toast(t, err) { var e = document.createElement("div"); e.className = "toast" + (err ? " err" : ""); e.textContent = t; document.body.appendChild(e); setTimeout(function () { e.remove(); }, 3600); }
  function ok(r) { if (r.error) throw new Error(r.error.message || "خطأ"); return r.data; }
  var rpc = async function (fn, a) { return ok(await S.sb.rpc(fn, a || {})); };
  var sel = async function (t, b) { return ok(await b(S.sb.from(t))); };
  async function act(fn, args, msg, then) { try { await rpc(fn, args); toast(msg || "تم"); if (then) await then(); else await show(S.tab); } catch (e) { toast(e.message, true); } }
  function d(x) { return x ? new Date(x).toLocaleDateString("ar-IQ") : "غير محدد"; }
  function dt(x) { return x ? new Date(x).toLocaleString("ar-IQ", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "غير محدد"; }
  function money(n, c) { return Number(n || 0).toLocaleString("en-US") + " " + esc(c || "USD"); }
  function badge(t, k) { return '<span class="badge ' + (k || "") + '">' + esc(t) + "</span>"; }
  function accessToken() { try { var j = JSON.parse(localStorage.getItem(CFG.TOKEN_KEY) || "null"); return j && j.access_token || ""; } catch (e) { return ""; } }
  function fd(form) { var o = {}; $$("[name]", form).forEach(function (i) { o[i.name] = i.type === "checkbox" ? i.checked : i.value; }); return o; }
  function csv(rows, name) { var b = new Blob(["﻿" + rows.map(function (r) { return r.map(function (c) { c = String(c == null ? "" : c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(","); }).join("\n")], { type: "text/csv;charset=utf-8" }); var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000); }
  var AST = { new: ["جديد", "gold"], reviewing: ["قيد الدراسة", "warn"], approved: ["مقبول", "ok"], rejected: ["مرفوض", ""], converted: ["تحوّل لراعٍ", "ok"] };
  var ADS = { draft: ["مسودة", ""], pending: ["بانتظار المراجعة", "warn"], approved: ["معتمد", "ok"], rejected: ["مرفوض", ""], paused: ["موقوف", ""] };

  /* ---------- الإقلاع ---------- */
  async function boot() {
    if (!window.supabase) { $("#view").innerHTML = '<div class="empty">تعذّر تحميل المكتبة</div>'; return; }
    S.sb = window.supabase.createClient(CFG.URL, CFG.KEY);
    var ses = (await S.sb.auth.getSession()).data.session; S.user = ses && ses.user;
    if (!S.user) { $("#view").innerHTML = '<div class="empty">سجّل الدخول بحسابك في المنصة أولاً.<br><br><a class="btn" href="app.html#signup">تسجيل الدخول</a></div>'; return; }
    try { var p = await sel("profiles", function (q) { return q.select("role,full_name,email").eq("id", S.user.id).limit(1); }); S.admin = !!(p[0] && p[0].role === "admin"); $("#who").textContent = (p[0] && p[0].full_name) || S.user.email || ""; } catch (e) { }
    try { var st = await sel("biz_staff", function (q) { return q.select("perms").eq("user_id", S.user.id).limit(1); }); S.perms = (st[0] && st[0].perms) || []; } catch (e) { }
    try { var m = await sel("biz_sponsor_users", function (q) { return q.select("sponsor_id").eq("user_id", S.user.id); }); var ids = m.map(function (x) { return x.sponsor_id; }); S.sponsors = ids.length ? await sel("biz_sponsors", function (q) { return q.select("*").in("id", ids); }) : []; } catch (e) { }
    var staff = S.admin || S.perms.length;
    if (!staff && !S.sponsors.length) { $("#view").innerHTML = '<div class="empty">حسابك غير مرتبط بأي راعٍ بعد.<br>إن قدّمت طلب رعاية سنربط حسابك بعد الموافقة.<br><br><a class="btn" href="sponsors.html#apply">طلب رعاية</a></div>'; return; }
    S.mode = staff ? "staff" : "sponsor"; S.sp = S.sponsors[0] || null;
    var tabs = S.mode === "staff" ? staffTabs() : [["home", "نظرة عامة"], ["ads", "إعلاناتي"], ["contracts", "العقود والفواتير"], ["reports", "التقارير"], ["meet", "اجتماع"], ["notes", "الإشعارات"]];
    $("#nav").innerHTML = tabs.map(function (t) { return '<a href="#' + t[0] + '" data-t="' + t[0] + '">' + t[1] + "</a>"; }).join("");
    window.addEventListener("hashchange", function () { show(location.hash.slice(1) || tabs[0][0]); });
    await show(location.hash.slice(1) || tabs[0][0]);
  }
  function staffTabs() {
    var t = [["home", "نظرة عامة"]];
    if (can("sales")) t.push(["apps", "الطلبات"], ["sponsors", "الرعاة"], ["packages", "الباقات"], ["meetings", "الاجتماعات"]);
    if (can("finance")) t.push(["contracts", "العقود والمدفوعات"], ["revenue", "الإيرادات"]);
    if (can("ads")) t.push(["ads", "الإعلانات"]);
    if (can("prospects")) t.push(["prospects", "Sponsor AI"]);
    if (S.admin) t.push(["staff", "الموظفون"], ["audit", "السجل"]);
    return t;
  }
  async function show(tab) {
    S.tab = tab; $$("#nav a").forEach(function (a) { a.classList.toggle("on", a.dataset.t === tab); });
    var v = $("#view"); v.innerHTML = '<div class="empty">…</div>';
    try { var fn = (S.mode === "staff" ? ST : SP)[tab] || (S.mode === "staff" ? ST : SP).home; v.innerHTML = await fn(); wire(v); } catch (e) { v.innerHTML = '<div class="note warn">' + esc(e.message) + "</div>"; }
  }
  function wire(v) {
    $$("form[data-fn]", v).forEach(function (f) { f.onsubmit = function (e) { e.preventDefault(); S.sub = e.submitter || null; var h = H[f.dataset.fn]; if (h) h(f, fd(f)); }; });
    $$("[data-a]", v).forEach(function (b) { b.onclick = function () { var h = H[b.dataset.a]; if (h) h(b, b.dataset); }; });
    var sw = $("#spsw", v); if (sw) sw.onchange = function () { S.sp = S.sponsors.filter(function (x) { return x.id === sw.value; })[0]; show(S.tab); };
  }

  /* ---------- لوحة الموظفين ---------- */
  var ST = {
    home: async function () {
      var r = await rpc("biz_daily_report"), n = await sel("biz_notifications", function (q) { return q.select("*").eq("for_staff", true).order("id", { ascending: false }).limit(20); });
      var K = [["new_applications_24h", "طلبات جديدة (24س)"], ["applications_open", "طلبات مفتوحة"], ["ads_pending", "إعلانات بانتظار الاعتماد"], ["contracts_expiring_30d", "عقود تنتهي خلال 30 يوماً"], ["meetings_requested", "اجتماعات مطلوبة"], ["outreach_awaiting_approval", "رسائل بانتظار موافقتك"], ["prospects_new", "عملاء محتملون جدد"], ["views_24h", "مشاهدات إعلانات (24س)"], ["clicks_24h", "نقرات (24س)"]];
      return "<h1>نظرة عامة</h1>" + '<div class="kpis">' + K.map(function (k) { return '<div class="kpi"><b>' + (r[k[0]] == null ? 0 : r[k[0]]) + "</b><span>" + k[1] + "</span></div>"; }).join("") + "</div>" +
        '<div class="row"><button class="btn" data-a="expiry">فحص انتهاء العقود وإرسال التنبيهات</button>' + (S.admin ? '<button class="btn g" data-a="tgreport">أرسل التقرير لتيليجرام</button>' : "") + '<button class="btn g" data-a="copyreport">انسخ التقرير</button></div>' +
        "<h2>آخر الإشعارات</h2>" + (n.length ? n.map(function (x) { return '<div class="item"><b>' + esc(x.title) + '</b><span class="meta">' + esc(x.body) + " · " + dt(x.at) + "</span></div>"; }).join("") : '<div class="empty">لا إشعارات</div>') + '<div hidden id="rep">' + esc(JSON.stringify(r)) + "</div>";
    },
    apps: async function () {
      var a = await sel("biz_applications", function (q) { return q.select("*").order("created_at", { ascending: false }).limit(100); }), pk = {}; (await sel("biz_packages", function (q) { return q.select("id,name_ar"); })).forEach(function (p) { pk[p.id] = p.name_ar; });
      return "<h1>طلبات الرعاية</h1>" + (a.length ? a.map(function (x) {
        var s = AST[x.status] || [x.status, ""];
        return '<div class="item"><div class="row sb"><b>' + esc(x.company) + "</b>" + badge(s[0], s[1]) + '</div><div class="meta">' + esc(x.contact_name) + " · " + esc(x.email) + " · " + esc(x.phone) + " · " + esc(x.country) + (x.website ? ' · <a href="' + esc(x.website) + '" target="_blank" rel="noopener">الموقع</a>' : "") + " · " + dt(x.created_at) + "</div>" +
          "<div>" + (x.package_id ? "الباقة: " + esc(pk[x.package_id] || "") + " · " : "") + esc(x.interest) + "</div>" + (x.message ? '<pre class="msgbody">' + esc(x.message) + "</pre>" : "") + (x.want_meeting ? '<div class="note">يطلب اجتماعاً: ' + esc(x.meeting_pref) + "</div>" : "") + (x.staff_note ? '<div class="meta">ملاحظة: ' + esc(x.staff_note) + "</div>" : "") +
          (x.status !== "converted" ? '<form data-fn="appRev" data-id="' + x.id + '" class="row"><input name="note" placeholder="ملاحظة" style="flex:1;min-width:160px" value="' + esc(x.staff_note) + '"><select name="status" style="width:auto">' + ["new", "reviewing", "approved", "rejected"].map(function (k) { return '<option value="' + k + '"' + (k === x.status ? " selected" : "") + ">" + AST[k][0] + "</option>"; }).join("") + '</select><button class="btn sm g">حفظ</button><input name="uemail" placeholder="إيميل حساب الراعي بالمنصة (اختياري)" style="flex:1;min-width:200px"><button type="button" class="btn sm" data-a="convert" data-id="' + x.id + '">تحويل لراعٍ</button></form>' : "") + "</div>";
      }).join("") : '<div class="empty">لا طلبات بعد</div>');
    },
    sponsors: async function () {
      var s = await sel("biz_sponsors", function (q) { return q.select("*").order("created_at", { ascending: false }); }), n = {}; (await sel("biz_sponsor_notes", function (q) { return q.select("*"); })).forEach(function (x) { n[x.sponsor_id] = x.note; });
      return "<h1>الرعاة</h1><details class=\"card\"><summary>➕ راعٍ جديد (يدوي)</summary>" + sponsorForm({}) + "</details>" + (s.length ? s.map(function (x) {
        return '<details class="card" style="margin-top:10px"><summary>' + esc(x.name) + " " + badge(x.status, x.status === "active" ? "ok" : "") + "</summary>" + sponsorForm(x, n[x.id]) +
          '<h3 style="margin-top:14px">حسابات الراعي المرتبطة</h3><form data-fn="link" data-id="' + x.id + '" class="row"><input name="email" placeholder="إيميل حساب بالمنصة" style="flex:1"><button class="btn sm">ربط</button><button class="btn sm g" name="off" value="1" data-off="1">فصل</button></form><div class="meta" id="ul-' + x.id + '"><button class="btn sm g" data-a="users" data-id="' + x.id + '">عرض المرتبطين</button></div></details>';
      }).join("") : '<div class="empty" style="margin-top:12px">لا رعاة</div>');
    },
    packages: async function () {
      var p = await sel("biz_packages", function (q) { return q.select("*").order("sort"); });
      return "<h1>الباقات والأسعار</h1><p class=\"lead\">أنت من يحدد الأسماء والأسعار. باقة بلا سعر تظهر «السعر عند الطلب».</p><details class=\"card\" open><summary>➕ باقة جديدة</summary>" + pkgForm({}) + "</details>" + p.map(function (x) { return '<details class="card" style="margin-top:10px"><summary>' + esc(x.name_ar) + " " + badge(x.active ? "فعّالة" : "موقوفة", x.active ? "ok" : "") + "</summary>" + pkgForm(x) + '<button class="btn bad sm" data-a="pkdel" data-id="' + x.id + '">حذف الباقة</button></details>'; }).join("");
    },
    meetings: async function () {
      var m = await sel("biz_meetings", function (q) { return q.select("*").order("created_at", { ascending: false }).limit(60); });
      return "<h1>الاجتماعات</h1>" + (m.length ? m.map(function (x) { return '<div class="item"><div class="row sb"><b>' + esc(x.topic || "اجتماع") + "</b>" + badge(x.status, x.status === "scheduled" ? "gold" : x.status === "done" ? "ok" : "") + '</div><div class="meta">المفضّل: ' + esc(x.preferred) + " · طُلب " + dt(x.created_at) + (x.scheduled_at ? " · الموعد " + dt(x.scheduled_at) : "") + '</div><form data-fn="meet" data-id="' + x.id + '" class="row"><input type="datetime-local" name="when" style="width:auto"><select name="status" style="width:auto">' + ["requested", "scheduled", "done", "cancelled"].map(function (k) { return '<option ' + (k === x.status ? "selected" : "") + ">" + k + "</option>"; }).join("") + '</select><input name="note" placeholder="ملاحظة" value="' + esc(x.note) + '" style="flex:1"><button class="btn sm">حفظ</button></form></div>'; }).join("") : '<div class="empty">لا اجتماعات</div>');
    },
    contracts: async function () {
      var c = await sel("biz_contracts", function (q) { return q.select("*").order("end_date", { ascending: false }); }), sp = await sel("biz_sponsors", function (q) { return q.select("id,name"); }), pk = await sel("biz_packages", function (q) { return q.select("id,name_ar"); }), pay = await sel("biz_payments", function (q) { return q.select("*").order("paid_at"); }), inv = await sel("biz_invoices", function (q) { return q.select("*").order("issued_at"); });
      var nm = {}; sp.forEach(function (x) { nm[x.id] = x.name; });
      var opt = function (a, k, l) { return a.map(function (x) { return '<option value="' + x.id + '">' + esc(x[l]) + "</option>"; }).join(""); };
      return "<h1>العقود والمدفوعات</h1><p class=\"lead\">المدفوعات تُسجَّل يدوياً بعد استلامك المبلغ. النظام لا يستقبل أموالاً.</p>" +
        '<details class="card"><summary>➕ عقد جديد</summary><form data-fn="contract" class="form c2"><label>الراعي<select name="sponsor_id" required>' + opt(sp, "id", "name") + '</select></label><label>الباقة<select name="package_id"><option value="">بلا</option>' + opt(pk, "id", "name_ar") + '</select></label><label>العنوان<input name="title" maxlength="120"></label><label>القيمة<input name="amount" type="number" min="0" step="0.01"></label><label>العملة<input name="currency" value="USD"></label><label>الحالة<select name="status"><option value="draft">مسودة</option><option value="active">فعّال</option><option value="cancelled">ملغى</option></select></label><label>البداية<input type="date" name="start_date" required></label><label>النهاية<input type="date" name="end_date" required></label><label style="grid-column:1/-1">الشروط<textarea name="terms"></textarea></label><button class="btn">حفظ</button></form></details>' +
        (c.length ? c.map(function (x) {
          var paid = pay.filter(function (p) { return p.contract_id === x.id; }), sum = paid.reduce(function (a, p) { return a + Number(p.amount); }, 0), iv = inv.filter(function (i) { return i.contract_id === x.id; });
          return '<details class="card" style="margin-top:10px"><summary>' + esc(nm[x.sponsor_id] || "") + " · " + esc(x.title || "عقد") + " " + badge(x.status, x.status === "active" ? "ok" : "") + '</summary><div class="meta">' + d(x.start_date) + " ← " + d(x.end_date) + " · القيمة " + money(x.amount, x.currency) + " · المدفوع " + money(sum, x.currency) + " · المتبقي " + money(Number(x.amount) - sum, x.currency) + "</div>" +
            "<h3>الدفعات</h3>" + (paid.map(function (p) { return '<div class="meta">' + d(p.paid_at) + " · " + money(p.amount, p.currency) + " · " + esc(p.method) + " " + esc(p.reference) + "</div>"; }).join("") || '<div class="meta">لا دفعات</div>') +
            '<form data-fn="pay" data-id="' + x.id + '" class="row"><input name="amount" type="number" min="0.01" step="0.01" placeholder="المبلغ" required style="width:110px"><input name="paid" type="date" style="width:auto"><input name="method" placeholder="الطريقة" style="width:120px"><input name="ref" placeholder="مرجع" style="width:120px"><button class="btn sm">تسجيل دفعة</button></form>' +
            "<h3>الفواتير</h3>" + (iv.map(function (i) { return '<div class="row meta"><span>' + esc(i.number) + " · " + money(i.amount, i.currency) + " · " + badge(i.status, i.status === "paid" ? "ok" : "") + '</span><button class="btn sm g" data-a="invst" data-id="' + i.id + '" data-s="' + (i.status === "paid" ? "unpaid" : "paid") + '">' + (i.status === "paid" ? "إلغاء الدفع" : "تم الدفع") + '</button><button class="btn sm g" data-a="invprint" data-id="' + i.id + '" data-c="' + x.id + '">طباعة</button></div>'; }).join("") || '<div class="meta">لا فواتير</div>') +
            '<form data-fn="invoice" data-id="' + x.id + '" class="row"><input name="number" placeholder="رقم الفاتورة" required style="width:130px"><input name="amount" type="number" min="0" step="0.01" placeholder="المبلغ" required style="width:110px"><input name="due" type="date" style="width:auto"><button class="btn sm">إصدار فاتورة</button></form></details>';
        }).join("") : '<div class="empty" style="margin-top:12px">لا عقود</div>');
    },
    revenue: async function () {
      var y = new Date().getFullYear(), m = await rpc("biz_revenue", { p_year: y }), ys = await rpc("biz_revenue_years");
      var mm = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
      return "<h1>الإيرادات</h1><p class=\"lead\">من الدفعات المسجّلة فعلاً فقط.</p><h2>شهرياً (" + y + ")</h2>" + (m.length ? '<table><tr><th>الشهر</th><th>المجموع</th></tr>' + m.map(function (x) { return "<tr><td>" + mm[x.month - 1] + "</td><td>" + money(x.total, x.currency) + "</td></tr>"; }).join("") + "</table>" : '<div class="empty">لا دفعات هذه السنة</div>') + "<h2>سنوياً</h2>" + (ys.length ? '<table><tr><th>السنة</th><th>المجموع</th></tr>' + ys.map(function (x) { return "<tr><td>" + x.year + "</td><td>" + money(x.total, x.currency) + "</td></tr>"; }).join("") + "</table>" : '<div class="empty">لا بيانات</div>');
    },
    ads: async function () {
      var ads = await sel("biz_ads", function (q) { return q.select("*").order("created_at", { ascending: false }).limit(100); }), sl = await sel("biz_ad_slots", function (q) { return q.select("*").order("key"); }), sp = await sel("biz_sponsors", function (q) { return q.select("id,name"); });
      var nm = {}; sp.forEach(function (x) { nm[x.id] = x.name; });
      var pend = ads.filter(function (a) { return a.status === "pending"; });
      return "<h1>الإعلانات</h1><h2>بانتظار الاعتماد (" + pend.length + ")</h2>" + (pend.map(function (a) { return adCard(a, nm, true); }).join("") || '<div class="empty">لا شيء بانتظار المراجعة</div>') +
        "<h2>كل الإعلانات</h2>" + ads.filter(function (a) { return a.status !== "pending"; }).map(function (a) { return adCard(a, nm, false); }).join("") +
        "<h2>مساحات الإعلان</h2>" + sl.map(function (s) { return '<form data-fn="slot" data-key="' + s.key + '" class="item"><div class="row sb"><b>' + esc(s.label_ar) + '</b><span class="meta">' + esc(s.key) + " · " + esc(s.size_hint) + " · " + s.media_types.join("/") + '</span></div><div class="row"><label class="row"><input type="checkbox" name="active" style="width:auto"' + (s.active ? " checked" : "") + '> فعّالة</label><label class="row">أقصى عدد معروض <input type="number" name="max" min="1" max="12" value="' + s.max_ads + '" style="width:80px"></label><button class="btn sm">حفظ</button></div></form>'; }).join("");
    },
    prospects: async function () {
      var p = await sel("biz_prospects", function (q) { return q.select("*").order("fit_score", { ascending: false }).limit(200); }), o = await sel("biz_outreach", function (q) { return q.select("*").order("created_at", { ascending: false }); });
      var tpl = JSON.stringify([{ company: "اسم الشركة", website: "https://example.com", category: "وسيط/تقنية/تعليم", country: "", fit_score: 70, fit_notes: "لماذا تناسب", source_urls: ["https://رابط-المصدر-العام"], contacts: [{ name: "الاسم", title: "Marketing Manager", url: "https://رابط-الصفحة-العامة", source: "https://رابط-المصدر" }] }], null, 1);
      return "<h1>Sponsor AI: العملاء المحتملون</h1>" +
        '<div class="note">النظام لا يتصفح الإنترنت ولا يرسل أي رسالة بنفسه. تجمع الشركات من مصادر عامة (بنفسك أو بمساعدتي في محادثة)، تلصقها هنا بصيغة JSON مع روابط المصادر، ثم تُصاغ مسودات العروض، <b>وتوافق عليها أنت</b>، وترسلها أنت بيدك. أي عميل بلا رابط مصدر عام يُرفض عند الاستيراد.</div>' +
        '<details class="card"><summary>📥 استيراد عملاء محتملين (JSON)</summary><form data-fn="import" class="form"><textarea name="json" rows="9" placeholder="الصق المصفوفة هنا" style="font-family:monospace;direction:ltr"></textarea><button class="btn">استيراد</button></form><details><summary class="meta">نموذج الصيغة</summary><pre class="msgbody" style="direction:ltr">' + esc(tpl) + "</pre></details></details>" +
        '<div class="row" style="margin:12px 0"><span class="chips"><span class="chip">الجدد: ' + p.filter(function (x) { return x.status === "new"; }).length + '</span><span class="chip">مسودات بانتظارك: ' + o.filter(function (x) { return x.status === "draft"; }).length + '</span><span class="chip">أُرسلت: ' + o.filter(function (x) { return x.status === "sent_manual"; }).length + "</span></span></div>" +
        (p.length ? p.map(function (x) {
          var os = o.filter(function (y) { return y.prospect_id === x.id; });
          return '<details class="card" style="margin-top:10px"><summary>' + esc(x.company) + " " + badge("ملاءمة " + x.fit_score + "%", x.fit_score >= 70 ? "ok" : "") + " " + badge(x.status, "gold") + '</summary><div class="meta">' + esc(x.category) + " · " + esc(x.country) + (x.website ? ' · <a href="' + esc(x.website) + '" target="_blank" rel="noopener">الموقع</a>' : "") + "</div>" + (x.fit_notes ? "<div>" + esc(x.fit_notes) + "</div>" : "") +
            "<h3>المصادر</h3>" + x.source_urls.map(function (u) { return /^https?:\/\//.test(u) ? '<div><a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(u) + "</a></div>" : "<div>" + esc(u) + "</div>"; }).join("") +
            "<h3>جهات تواصل عامة</h3>" + ((x.contacts || []).map(function (c) { return '<div class="meta">' + esc(c.name) + " · " + esc(c.title) + " " + (c.url && /^https?:\/\//.test(c.url) ? '<a href="' + esc(c.url) + '" target="_blank" rel="noopener">رابط</a>' : "") + (c.email ? " · " + esc(c.email) : "") + (c.source ? ' · <a href="' + esc(c.source) + '" target="_blank" rel="noopener">المصدر</a>' : "") + "</div>"; }).join("") || '<div class="meta">لا</div>') +
            '<div class="row" style="margin:8px 0"><button class="btn sm" data-a="draft" data-id="' + x.id + '" data-l="ar">صياغة عرض (عربي)</button><button class="btn sm" data-a="draft" data-id="' + x.id + '" data-l="en">Draft offer (EN)</button>' + (x.status === "sent" ? '<button class="btn sm g" data-a="follow" data-id="' + x.id + '" data-l="ar">متابعة (عربي)</button><button class="btn sm g" data-a="follow" data-id="' + x.id + '" data-l="en">Follow-up (EN)</button>' : "") + '</div><div id="dr-' + x.id + '"></div>' +
            os.map(function (m) { return '<div class="item"><div class="row sb"><b>' + esc(m.subject) + "</b>" + badge(m.status, m.status === "approved" ? "ok" : m.status === "sent_manual" ? "gold" : "") + '</div><pre class="msgbody">' + esc(m.body) + '</pre><div class="row">' +
              (S.admin && m.status !== "sent_manual" ? '<button class="btn sm" data-a="odec" data-id="' + m.id + '" data-y="1">موافقة</button><button class="btn sm bad" data-a="odec" data-id="' + m.id + '" data-y="0">رفض</button>' : "") +
              (m.status === "approved" ? '<button class="btn sm g" data-a="ocopy" data-id="' + m.id + '">نسخ النص</button><button class="btn sm g" data-a="omail" data-id="' + m.id + '" data-p="' + x.id + '">فتح في البريد</button>' + (S.admin ? '<button class="btn sm" data-a="osent" data-id="' + m.id + '">سجّلتها كمُرسلة</button>' : "") : "") + "</div></div>"; }).join("") + "</details>";
        }).join("") : '<div class="empty">لا عملاء محتملين بعد</div>');
    },
    staff: async function () {
      var s = await rpc("biz_staff_list");
      return "<h1>الموظفون والصلاحيات</h1><p class=\"lead\">يحتاج الموظف حساباً في المنصة. أدخل إيميله واختر صلاحياته (بلا اختيار = إزالته).</p><form data-fn=\"staff\" class=\"card form\"><label>إيميل الموظف<input name=\"email\" type=\"email\" required></label><div class=\"row\">" + Object.keys(PERMS).map(function (k) { return '<label class="row"><input type="checkbox" name="p_' + k + '" style="width:auto"> ' + PERMS[k] + "</label>"; }).join("") + '</div><button class="btn">حفظ</button></form><h2>الحاليون</h2>' + (s.map(function (x) { return '<div class="item"><b>' + esc(x.email) + '</b><div class="chips">' + x.perms.map(function (p) { return '<span class="chip">' + (PERMS[p] || p) + "</span>"; }).join("") + "</div></div>"; }).join("") || '<div class="empty">لا موظفين</div>');
    },
    audit: async function () {
      var a = await sel("biz_audit", function (q) { return q.select("*").order("id", { ascending: false }).limit(150); });
      return "<h1>سجل التدقيق</h1>" + '<div class="scroll"><table><tr><th>الوقت</th><th>الإجراء</th><th>التفاصيل</th></tr>' + a.map(function (x) { return "<tr><td>" + dt(x.at) + "</td><td>" + esc(x.action) + '</td><td class="meta">' + esc(JSON.stringify(x.detail)) + "</td></tr>"; }).join("") + "</table></div>";
    }
  };
  function sponsorForm(x, note) {
    return '<form data-fn="sponsor" data-id="' + (x.id || "") + '" class="form c2"><label>الاسم<input name="name" required value="' + esc(x.name) + '"></label><label>الموقع<input name="website" value="' + esc(x.website) + '"></label><label>رابط الشعار (https)<input name="logo_url" value="' + esc(x.logo_url) + '"></label><label>المجال<input name="category" value="' + esc(x.category) + '"></label><label>المسؤول<input name="contact_name" value="' + esc(x.contact_name) + '"></label><label>الإيميل<input name="contact_email" value="' + esc(x.contact_email) + '"></label><label>الهاتف<input name="contact_phone" value="' + esc(x.contact_phone) + '"></label><label>الحالة<select name="status">' + ["active", "paused", "archived"].map(function (k) { return "<option" + (k === (x.status || "active") ? " selected" : "") + ">" + k + "</option>"; }).join("") + '</select></label><label style="grid-column:1/-1">ملاحظات داخلية (لا يراها الراعي)<textarea name="note">' + esc(note) + "</textarea></label><button class=\"btn\">حفظ</button></form>";
  }
  function pkgForm(x) {
    return '<form data-fn="package" data-id="' + (x.id || "") + '" class="form c2"><label>الاسم (عربي)<input name="name_ar" required value="' + esc(x.name_ar) + '"></label><label>Name (EN)<input name="name_en" value="' + esc(x.name_en) + '"></label><label>النوع<select name="kind">' + [["general", "عامة"], ["tournament", "بطولة"], ["live", "بث مباشر"], ["ads", "إعلانات"]].map(function (k) { return '<option value="' + k[0] + '"' + (k[0] === x.kind ? " selected" : "") + ">" + k[1] + "</option>"; }).join("") + '</select></label><label>المدة<select name="period"><option value="monthly"' + (x.period === "monthly" ? " selected" : "") + '>شهرية</option><option value="yearly"' + (x.period === "yearly" ? " selected" : "") + '>سنوية</option></select></label><label>السعر (فارغ = عند الطلب)<input name="price" type="number" min="0" step="0.01" value="' + (x.price == null ? "" : x.price) + '"></label><label>العملة<input name="currency" value="' + esc(x.currency || "USD") + '"></label><label>المحتويات بالعربي (سطر لكل ميزة)<textarea name="includes_ar">' + esc(x.includes_ar) + '</textarea></label><label>Includes (EN)<textarea name="includes_en">' + esc(x.includes_en) + '</textarea></label><label class="row"><input type="checkbox" name="active" style="width:auto"' + (x.active === false ? "" : " checked") + '> فعّالة</label><label>الترتيب<input type="number" name="sort" value="' + (x.sort || 0) + '"></label><button class="btn">حفظ</button></form>';
  }
  function adCard(a, nm, review) {
    var s = ADS[a.status] || [a.status, ""], media = a.media_type === "video" ? '<video class="adprev" src="' + esc(a.media_url) + '" controls preload="metadata"></video>' : '<img class="adprev" src="' + esc(a.media_url) + '" alt="' + esc(a.alt_text) + '">';
    return '<div class="item"><div class="row sb"><b>' + esc(a.title) + "</b>" + badge(s[0], s[1]) + '</div><div class="meta">' + esc(nm[a.sponsor_id] || "") + " · " + esc(a.slot_key) + " · " + esc(a.media_type) + (a.starts_at || a.ends_at ? " · " + d(a.starts_at) + " ← " + d(a.ends_at) : "") + (a.click_url ? ' · <a href="' + esc(a.click_url) + '" target="_blank" rel="noopener nofollow">الرابط</a>' : "") + "</div>" + media + (a.reject_reason ? '<div class="note warn">سبب الرفض: ' + esc(a.reject_reason) + "</div>" : "") +
      (review ? '<div class="row"><button class="btn sm" data-a="adok" data-id="' + a.id + '">اعتماد</button><input id="rj-' + a.id + '" placeholder="سبب الرفض" style="flex:1;min-width:160px"><button class="btn sm bad" data-a="adno" data-id="' + a.id + '">رفض</button></div>' : (a.status === "approved" || a.status === "paused" ? '<button class="btn sm g" data-a="adpause" data-id="' + a.id + '" data-p="' + (a.status === "approved" ? "1" : "0") + '">' + (a.status === "approved" ? "إيقاف" : "استئناف") + "</button>" : "")) + "</div>";
  }

  /* ---------- لوحة الراعي ---------- */
  function spHead() { return S.sponsors.length > 1 ? '<label style="max-width:320px">الراعي<select id="spsw">' + S.sponsors.map(function (x) { return '<option value="' + x.id + '"' + (x.id === S.sp.id ? " selected" : "") + ">" + esc(x.name) + "</option>"; }).join("") + "</select></label>" : ""; }
  var SP = {
    home: async function () {
      var st = await rpc("biz_ad_stats", { p_sponsor: S.sp.id, p_from: new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10), p_to: new Date().toISOString().slice(0, 10) }), c = await sel("biz_contracts", function (q) { return q.select("*").eq("sponsor_id", S.sp.id); });
      var v = st.reduce(function (a, x) { return a + Number(x.views); }, 0), k = st.reduce(function (a, x) { return a + Number(x.clicks); }, 0), act = c.filter(function (x) { return x.status === "active" && new Date(x.end_date) >= new Date(new Date().toDateString()); });
      return "<h1>" + esc(S.sp.name) + "</h1>" + spHead() + '<div class="kpis"><div class="kpi"><b>' + v + "</b><span>مشاهدات (30 يوماً)</span></div><div class=\"kpi\"><b>" + k + "</b><span>نقرات</span></div><div class=\"kpi\"><b>" + (v ? (k / v * 100).toFixed(1) + "%" : "0%") + "</b><span>نسبة النقر</span></div><div class=\"kpi\"><b>" + act.length + "</b><span>عقود فعّالة</span></div></div>" +
        '<div class="note">الأرقام تستثني الروبوتات والتكرار والنقرات بلا مشاهدة سابقة. لا نضخّم الأرقام.</div>' + (act.length ? act.map(function (x) { return '<div class="item"><b>' + esc(x.title || "عقد رعاية") + '</b><span class="meta">ينتهي ' + d(x.end_date) + "</span></div>"; }).join("") : '<div class="empty">لا عقد فعّال حالياً. لن تظهر إعلاناتك حتى يُفعَّل عقد.</div>');
    },
    ads: async function () {
      var ads = await sel("biz_ads", function (q) { return q.select("*").eq("sponsor_id", S.sp.id).order("created_at", { ascending: false }); }), sl = await sel("biz_ad_slots", function (q) { return q.select("*").eq("active", true); }), c = await sel("biz_contracts", function (q) { return q.select("id,title,end_date,status").eq("sponsor_id", S.sp.id).eq("status", "active"); }), nm = {}; nm[S.sp.id] = S.sp.name;
      return "<h1>إعلاناتي</h1>" + spHead() + '<div class="note">كل إعلان يُراجَع قبل الظهور، ولا يظهر إلا ضمن عقد فعّال وتواريخه، ويتوقف تلقائياً بانتهاء العقد. ممنوع: وعود أرباح مضمونة، أو دعوات تداول بأموال حقيقية بلا تحذير، أو محتوى مضلل.</div>' +
        '<details class="card" open><summary>➕ إعلان جديد</summary><form data-fn="adnew" class="form c2"><label>العنوان<input name="title" required maxlength="120"></label><label>المساحة<select name="slot_key">' + sl.map(function (s) { return '<option value="' + s.key + '" data-mt="' + s.media_types.join(",") + '">' + esc(s.label_ar) + " (" + esc(s.size_hint) + ")</option>"; }).join("") + '</select></label><label>النوع<select name="media_type"><option value="image">صورة</option><option value="logo">شعار</option><option value="video">فيديو (حيث يُسمح)</option></select></label><label>العقد<select name="contract_id">' + (c.length ? c.map(function (x) { return '<option value="' + x.id + '">' + esc(x.title || "عقد") + " · ينتهي " + d(x.end_date) + "</option>"; }).join("") : '<option value="">لا عقد فعّال</option>') + '</select></label><label>رفع ملف (صورة ≤15MB / فيديو mp4,webm)<input type="file" name="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"></label><label>أو رابط https للوسيط<input name="media_url" placeholder="https://"></label><label>رابط النقر (اختياري، https)<input name="click_url" placeholder="https://"></label><label>نص بديل للصورة<input name="alt_text" maxlength="160"></label><label>يبدأ<input type="datetime-local" name="starts_at"></label><label>ينتهي<input type="datetime-local" name="ends_at"></label><button class="btn">حفظ كمسودة</button></form></details><h2>إعلاناتك</h2>' +
        (ads.map(function (a) { return adCard(a, nm, false).replace(/<\/div>$/, "") + (a.status === "draft" || a.status === "rejected" ? '<button class="btn sm" data-a="adsub" data-id="' + a.id + '">إرسال للمراجعة</button>' : "") + "</div>"; }).join("") || '<div class="empty">لا إعلانات بعد</div>');
    },
    contracts: async function () {
      var c = await sel("biz_contracts", function (q) { return q.select("*").eq("sponsor_id", S.sp.id).order("end_date", { ascending: false }); }), pay = await sel("biz_payments", function (q) { return q.select("*"); }), inv = await sel("biz_invoices", function (q) { return q.select("*"); });
      return "<h1>العقود والفواتير</h1>" + spHead() + (c.map(function (x) { var paid = pay.filter(function (p) { return p.contract_id === x.id; }).reduce(function (a, p) { return a + Number(p.amount); }, 0); return '<div class="card" style="margin-bottom:10px"><div class="row sb"><b>' + esc(x.title || "عقد") + "</b>" + badge(x.status, x.status === "active" ? "ok" : "") + '</div><div class="meta">' + d(x.start_date) + " ← " + d(x.end_date) + " · القيمة " + money(x.amount, x.currency) + " · المدفوع " + money(paid, x.currency) + "</div>" + inv.filter(function (i) { return i.contract_id === x.id; }).map(function (i) { return '<div class="row meta"><span>فاتورة ' + esc(i.number) + " · " + money(i.amount, i.currency) + " · " + esc(i.status) + '</span><button class="btn sm g" data-a="invprint" data-id="' + i.id + '" data-c="' + x.id + '">طباعة</button></div>'; }).join("") + '<button class="btn sm" data-a="renew" data-id="' + x.id + '">طلب تجديد</button></div>'; }).join("") || '<div class="empty">لا عقود</div>');
    },
    reports: async function () {
      var to = new Date().toISOString().slice(0, 10), from = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
      return "<h1>التقارير</h1>" + spHead() + '<form data-fn="report" class="card row"><label>من<input type="date" name="from" value="' + from + '"></label><label>إلى<input type="date" name="to" value="' + to + '"></label><button class="btn">عرض</button><button class="btn g" name="csv" value="1" data-csv="1">تصدير CSV</button></form><div id="rep"></div>';
    },
    meet: async function () {
      var m = await sel("biz_meetings", function (q) { return q.select("*").eq("sponsor_id", S.sp.id).order("created_at", { ascending: false }); });
      return "<h1>طلب اجتماع</h1>" + spHead() + '<form data-fn="mreq" class="card form"><label>الموضوع<input name="topic" required maxlength="200"></label><label>الأوقات المناسبة<input name="pref" maxlength="200"></label><button class="btn">إرسال الطلب</button></form><h2>طلباتك</h2>' + (m.map(function (x) { return '<div class="item"><b>' + esc(x.topic) + "</b><span class=\"meta\">" + esc(x.status) + (x.scheduled_at ? " · " + dt(x.scheduled_at) : "") + "</span></div>"; }).join("") || '<div class="empty">لا طلبات</div>');
    },
    notes: async function () {
      var n = await sel("biz_notifications", function (q) { return q.select("*").eq("user_id", S.user.id).order("id", { ascending: false }).limit(50); });
      return "<h1>الإشعارات</h1>" + (n.map(function (x) { return '<div class="item"><b>' + esc(x.title) + '</b><span class="meta">' + esc(x.body) + " · " + dt(x.at) + "</span></div>"; }).join("") || '<div class="empty">لا إشعارات</div>');
    }
  };

  /* ---------- قوالب الصياغة (محلية، بلا إرسال) ---------- */
  function offer(p, l) {
    var cat = p.category ? (l === "ar" ? " في مجال " + p.category : " in " + p.category) : "";
    return l === "ar" ? { s: "عرض شراكة ورعاية مع فيكسورا: " + p.company, b: "السلام عليكم،\n\nأتواصل معكم بخصوص فرصة شراكة ورعاية مع منصة فيكسورا (albashafx.com)، وهي منصة عربية لتعليم التداول تضم أكاديمية وبثاً مباشراً وبطولات تداول تجريبية.\n\nنرى أن " + p.company + cat + " قد تناسب جمهورنا. نقدم باقات شهرية وسنوية للظهور داخل الأكاديمية والبث والبطولات، مع تقارير أداء حقيقية.\n\nيسعدنا إرسال ملف التعريف وتحديد موعد قصير للتعارف: albashafx.com/sponsors.html\n\nمع التحية،\nفريق فيكسورا" }
      : { s: "Partnership & sponsorship proposal: VEXORA x " + p.company, b: "Hello,\n\nI am reaching out about a sponsorship opportunity with VEXORA (albashafx.com), an Arabic trading-education platform with an academy, live sessions and simulated trading tournaments.\n\nWe believe " + p.company + cat + " could be a good fit for our audience. We offer monthly and yearly packages across the academy, live sessions and tournaments, with real performance reports.\n\nWe would be glad to share our media kit and set up a short intro call: albashafx.com/sponsors.html\n\nBest regards,\nVEXORA Team" };
  }
  function follow(p, l) {
    return l === "ar" ? { s: "متابعة: عرض الرعاية مع فيكسورا", b: "السلام عليكم،\n\nأتابع رسالتي السابقة بخصوص رعاية " + p.company + " لمنصة فيكسورا. إن كان الوقت غير مناسب فيسعدنا التواصل لاحقاً، وإن رغبتم بالتفاصيل فملف التعريف هنا: albashafx.com/sponsors.html\n\nمع التحية،\nفريق فيكسورا" }
      : { s: "Following up: VEXORA sponsorship", b: "Hello,\n\nFollowing up on my earlier note about sponsoring VEXORA with " + p.company + ". If the timing is not right we are happy to reconnect later; the media kit is here: albashafx.com/sponsors.html\n\nBest regards,\nVEXORA Team" };
  }

  /* ---------- المعالجات ---------- */
  var H = {
    appRev: function (f, v) { var id = f.dataset.id; act("biz_app_review", { p_id: id, p_status: v.status, p_note: v.note }, "حُفظ"); },
    convert: function (b) { var f = b.closest("form"); act("biz_convert", { p_app: b.dataset.id, p_user_email: f.uemail.value }, "تم التحويل لراعٍ"); },
    sponsor: function (f, v) { var o = Object.assign({}, v); if (f.dataset.id) o.id = f.dataset.id; act("biz_sponsor_save", { p: o }, "حُفظ"); },
    link: function (f, v) { var off = S.sub && S.sub.dataset && S.sub.dataset.off; act("biz_sponsor_link", { p_sponsor: f.dataset.id, p_email: v.email, p_on: !off }, off ? "فُصل" : "رُبط"); },
    users: async function (b) { try { var u = await rpc("biz_sponsor_users_list", { p_sponsor: b.dataset.id }); $("#ul-" + b.dataset.id).innerHTML = u.map(function (x) { return esc(x.email) + " · " + esc(x.name || ""); }).join("<br>") || "لا حسابات مرتبطة"; } catch (e) { toast(e.message, true); } },
    package: function (f, v) { var o = Object.assign({}, v, { active: !!v.active }); if (f.dataset.id) o.id = f.dataset.id; act("biz_package_save", { p: o }, "حُفظت"); },
    pkdel: function (b) { if (confirm("حذف الباقة نهائياً؟")) act("biz_package_delete", { p_id: b.dataset.id }, "حُذفت"); },
    meet: function (f, v) { act("biz_meeting_set", { p_id: f.dataset.id, p_status: v.status, p_when: v.when ? new Date(v.when).toISOString() : null, p_note: v.note }, "حُفظ"); },
    contract: function (f, v) { act("biz_contract_save", { p: v }, "حُفظ العقد"); },
    pay: function (f, v) { act("biz_payment_add", { p_contract: f.dataset.id, p_amount: Number(v.amount), p_paid: v.paid || null, p_method: v.method, p_ref: v.ref, p_note: "" }, "سُجّلت الدفعة"); },
    invoice: function (f, v) { act("biz_invoice_save", { p: { contract_id: f.dataset.id, number: v.number, amount: v.amount, due_at: v.due } }, "أُصدرت الفاتورة"); },
    invst: function (b) { act("biz_invoice_save", { p: { id: b.dataset.id, status: b.dataset.s } }, "تم"); },
    invprint: async function (b) {
      try { var i = (await sel("biz_invoices", function (q) { return q.select("*").eq("id", b.dataset.id).limit(1); }))[0], c = (await sel("biz_contracts", function (q) { return q.select("*").eq("id", b.dataset.c).limit(1); }))[0], s = (await sel("biz_sponsors", function (q) { return q.select("name").eq("id", c.sponsor_id).limit(1); }))[0];
        var w = window.open("", "_blank"); w.document.write('<!doctype html><meta charset="utf-8"><title>فاتورة ' + esc(i.number) + '</title><body dir="rtl" style="font-family:sans-serif;max-width:640px;margin:30px auto"><h1>فاتورة ' + esc(i.number) + "</h1><p>VEXORA · albashafx.com</p><p><b>إلى:</b> " + esc(s.name) + "</p><p>العقد: " + esc(c.title) + "</p><p>التاريخ: " + d(i.issued_at) + (i.due_at ? " · الاستحقاق " + d(i.due_at) : "") + "</p><h2>" + money(i.amount, i.currency) + "</h2><p>الحالة: " + esc(i.status) + "</p></body>"); w.document.close(); w.print(); } catch (e) { toast(e.message, true); } },
    renew: function (b) { act("biz_request_renewal", { p_contract: b.dataset.id }, "أُرسل طلب التجديد"); },
    slot: function (f, v) { act("biz_slot_save", { p: { key: f.dataset.key, active: !!v.active, max_ads: v.max } }, "حُفظت"); },
    adok: function (b) { act("biz_ad_review", { p_id: b.dataset.id, p_ok: true, p_reason: "" }, "اعتُمد"); },
    adno: function (b) { act("biz_ad_review", { p_id: b.dataset.id, p_ok: false, p_reason: ($("#rj-" + b.dataset.id) || {}).value || "" }, "رُفض"); },
    adpause: function (b) { act("biz_ad_pause", { p_id: b.dataset.id, p_pause: b.dataset.p === "1" }, "تم"); },
    adsub: function (b) { act("biz_ad_submit", { p_id: b.dataset.id }, "أُرسل للمراجعة"); },
    adnew: async function (f, v) {
      try {
        var url = (v.media_url || "").trim(), file = f.file.files[0];
        if (file) {
          if (file.size > 15 * 1048576) throw new Error("الملف أكبر من 15MB");
          var ext = (file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5), path = S.sp.id + "/" + Date.now() + "." + ext;
          var up = await S.sb.storage.from("biz-media").upload(path, file, { contentType: file.type, upsert: false }); if (up.error) throw new Error("فشل الرفع: " + up.error.message);
          url = S.sb.storage.from("biz-media").getPublicUrl(path).data.publicUrl;
        }
        if (!url) throw new Error("ارفع ملفاً أو ضع رابط https");
        var sl = f.slot_key.selectedOptions[0].dataset.mt.split(","); if (sl.indexOf(v.media_type) < 0) throw new Error("هذه المساحة تقبل: " + sl.join(" / "));
        await rpc("biz_ad_save", { p: { sponsor_id: S.sp.id, contract_id: v.contract_id, slot_key: v.slot_key, title: v.title, media_type: v.media_type, media_url: url, click_url: v.click_url, alt_text: v.alt_text, starts_at: v.starts_at ? new Date(v.starts_at).toISOString() : "", ends_at: v.ends_at ? new Date(v.ends_at).toISOString() : "" } });
        toast("حُفظ كمسودة، أرسله للمراجعة"); await show("ads");
      } catch (e) { toast(e.message, true); }
    },
    report: async function (f, v) {
      try { var r = await rpc("biz_ad_stats", { p_sponsor: S.sp.id, p_from: v.from, p_to: v.to }), csvMode = S.sub && S.sub.dataset && S.sub.dataset.csv;
        if (csvMode) { csv([["الإعلان", "اليوم", "مشاهدات", "نقرات"]].concat(r.map(function (x) { return [x.title, x.day, x.views, x.clicks]; })), "vexora-report-" + v.from + "_" + v.to + ".csv"); return; }
        var by = {}; r.forEach(function (x) { var o = by[x.ad_id] || (by[x.ad_id] = { t: x.title, v: 0, c: 0 }); o.v += Number(x.views); o.c += Number(x.clicks); });
        $("#rep").innerHTML = Object.keys(by).length ? '<table><tr><th>الإعلان</th><th>مشاهدات</th><th>نقرات</th><th>نسبة النقر</th></tr>' + Object.keys(by).map(function (k) { var o = by[k]; return "<tr><td>" + esc(o.t) + "</td><td>" + o.v + "</td><td>" + o.c + "</td><td>" + (o.v ? (o.c / o.v * 100).toFixed(1) : 0) + "%</td></tr>"; }).join("") + "</table>" : '<div class="empty">لا بيانات في هذه الفترة</div>';
      } catch (e) { toast(e.message, true); } },
    mreq: function (f, v) { act("biz_request_meeting", { p_sponsor: S.sp.id, p_topic: v.topic, p_pref: v.pref }, "أُرسل الطلب"); },
    expiry: async function () { try { var r = await rpc("biz_check_expiry"); toast("عقود تنتهي قريباً: " + r.expiring); await show("home"); } catch (e) { toast(e.message, true); } },
    copyreport: function () { try { var r = JSON.parse($("#rep").textContent); navigator.clipboard.writeText(reportText(r)); toast("نُسخ"); } catch (e) { toast("تعذّر النسخ", true); } },
    tgreport: async function () { try { var u = (window.VX_LIVE && window.VX_LIVE.url || "").trim(); if (!/^https:\/\//.test(u)) throw new Error("خادم LIVE غير مضبوط"); var r = await fetch(u.replace(/\/$/, "") + "/api/arena/telegram", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + accessToken() }, body: JSON.stringify({ text: reportText(JSON.parse($("#rep").textContent)) }) }); toast(r.ok ? "أُرسل إن كان تيليجرام مضبوطاً على الخادم" : "تعذّر الإرسال", !r.ok); } catch (e) { toast(e.message, true); } },
    import: async function (f, v) { var j; try { j = JSON.parse(v.json); } catch (e) { return toast("JSON غير صالح", true); } try { var r = await rpc("biz_prospects_import", { p: j }); toast("استُورد " + r.imported + (r.skipped_no_source ? " · رُفض بلا مصدر: " + r.skipped_no_source : "")); await show("prospects"); } catch (e) { toast(e.message, true); } },
    draft: async function (b) { try { var p = (await sel("biz_prospects", function (q) { return q.select("*").eq("id", b.dataset.id).limit(1); }))[0], o = offer(p, b.dataset.l); await rpc("biz_outreach_save", { p_prospect: p.id, p_lang: b.dataset.l, p_subject: o.s, p_body: o.b }); toast("حُفظت المسودة. عدّلها إن شئت ثم وافق"); await show("prospects"); } catch (e) { toast(e.message, true); } },
    follow: async function (b) { try { var p = (await sel("biz_prospects", function (q) { return q.select("*").eq("id", b.dataset.id).limit(1); }))[0], o = follow(p, b.dataset.l); await rpc("biz_outreach_save", { p_prospect: p.id, p_lang: b.dataset.l, p_subject: o.s, p_body: o.b }); toast("حُفظت مسودة المتابعة"); await show("prospects"); } catch (e) { toast(e.message, true); } },
    odec: function (b) { act("biz_outreach_decide", { p_id: b.dataset.id, p_approve: b.dataset.y === "1" }, b.dataset.y === "1" ? "وافقت. أرسلها أنت بيدك" : "رُفضت"); },
    ocopy: async function (b) { var m = (await sel("biz_outreach", function (q) { return q.select("subject,body").eq("id", b.dataset.id).limit(1); }))[0]; navigator.clipboard.writeText(m.subject + "\n\n" + m.body); toast("نُسخ"); },
    omail: async function (b) { var m = (await sel("biz_outreach", function (q) { return q.select("subject,body").eq("id", b.dataset.id).limit(1); }))[0], p = (await sel("biz_prospects", function (q) { return q.select("contacts").eq("id", b.dataset.p).limit(1); }))[0], to = ((p.contacts || []).filter(function (c) { return c.email; })[0] || {}).email || ""; location.href = "mailto:" + encodeURIComponent(to) + "?subject=" + encodeURIComponent(m.subject) + "&body=" + encodeURIComponent(m.body); },
    osent: function (b) { act("biz_outreach_mark_sent", { p_id: b.dataset.id, p_note: "أرسلها المالك يدوياً" }, "سُجّلت كمُرسلة"); },
    staff: function (f, v) { var ps = Object.keys(PERMS).filter(function (k) { return v["p_" + k]; }); act("biz_staff_set", { p_email: v.email, p_perms: ps }, "حُفظ"); }
  };
  function reportText(r) { return "📊 VEXORA BUSINESS: التقرير اليومي\nطلبات جديدة (24س): " + r.new_applications_24h + "\nطلبات مفتوحة: " + r.applications_open + "\nإعلانات بانتظار الاعتماد: " + r.ads_pending + "\nعقود تنتهي خلال 30 يوماً: " + r.contracts_expiring_30d + "\nاجتماعات مطلوبة: " + r.meetings_requested + "\nرسائل بانتظار موافقتك: " + r.outreach_awaiting_approval + "\nمشاهدات/نقرات (24س): " + r.views_24h + " / " + r.clicks_24h; }
  boot();
})();
