/* VEXORA: تحت كل درس: سؤال/تطبيق مع صورة للكوتش + واجب عملي + إنجازات. يحتاج جداول lesson_* (SQL خاص) */
(function () {
  "use strict";
  var H = {}, esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var css = document.createElement("style");
  css.textContent = ".lh{margin:26px 0 8px;border:1px solid var(--line,rgba(212,175,55,.3));border-radius:16px;padding:16px;background:rgba(255,255,255,.02)}.lh h3{margin:0 0 10px;font-size:17px}.lh .bd{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 12px}.lh .bg{padding:4px 10px;border-radius:99px;border:1px solid rgba(212,175,55,.4);font-size:12.5px}.lh .bg.off{opacity:.38;filter:grayscale(1)}.lh textarea{width:100%;min-height:84px;border-radius:12px;padding:10px;background:rgba(0,0,0,.3);color:inherit;border:1px solid rgba(255,255,255,.15);font:inherit;box-sizing:border-box}.lh .row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0}.lh .th{border-top:1px solid rgba(255,255,255,.1);padding:12px 0}.lh .rp{margin:8px 0 0;padding:8px 12px;border-radius:10px;background:rgba(212,175,55,.09);font-size:14px;white-space:pre-wrap}.lh .me{background:rgba(255,255,255,.06)}.lh img.pic{max-width:100%;max-height:340px;border-radius:10px;margin-top:8px;display:block}.lh .tk{padding:10px 12px;border-radius:12px;background:rgba(212,175,55,.1);margin:0 0 12px;font-size:14.5px;white-space:pre-wrap}.lh .msg{font-size:13px;min-height:18px}.lh small{opacity:.7}";
  document.head.appendChild(css);

  function day(d) { var x = d || new Date(); return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0"); }
  function streak(days) {
    var set = {}; days.forEach(function (d) { set[d] = 1; }); var n = 0, c = new Date();
    if (!set[day(c)]) c.setDate(c.getDate() - 1);
    while (set[day(c)]) { n++; c.setDate(c.getDate() - 1); } return n;
  }
  function compress(file) {
    return new Promise(function (ok, bad) {
      if (!/^image\//.test(file.type)) return bad(new Error("اختر صورة فقط"));
      var im = new Image(), u = URL.createObjectURL(file);
      im.onload = function () { var m = 1600, k = Math.min(1, m / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob(function (b) { b ? ok(b) : bad(new Error("تعذّر تجهيز الصورة")); }, "image/jpeg", .82); };
      im.onerror = function () { bad(new Error("الصورة غير صالحة")); }; im.src = u;
    });
  }
  function uid() { return (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2)); }

  H.mount = async function (x) {
    var sb = x.sb, S = x.S, l = x.l, lc = document.getElementById("lc"); if (!sb || !lc || !S.user) return;
    var admin = !!x.isAdmin, ok = admin || (S.profile && S.profile.status === "approved"); if (!ok) return;
    var sec = document.createElement("section"); sec.className = "lh"; sec.id = "vxlh"; var nav = lc.querySelector(".lnav");
    if (nav) nav.insertAdjacentElement("beforebegin", sec); else lc.appendChild(sec);
    sec.innerHTML = '<p class="msg">جاري التحميل…</p>';
    var me = S.user.id, today = day();
    try { await sb.from("user_activity").upsert({ user_id: me, day: today }, { onConflict: "user_id,day", ignoreDuplicates: true }); } catch (e) { }
    var res = await Promise.all([
      sb.from("user_activity").select("day").eq("user_id", me).order("day", { ascending: false }).limit(60),
      sb.from("lesson_questions").select("id,lesson_id,user_id,to_user,kind,body,image_path,status,created_at").eq("lesson_id", l.id).order("created_at", { ascending: false }).limit(60),
      sb.from("lesson_tasks").select("prompt").eq("lesson_id", l.id).maybeSingle(),
      sb.from("lesson_questions").select("id,kind,status").eq("user_id", me).limit(500),
      sb.from("lesson_coaches").select("user_id,display_name").eq("active", true)
    ]);
    if (res[1].error) { sec.innerHTML = ""; sec.hidden = true; return; } // الجداول غير مفعّلة بعد: نخفي القسم بصمت
    var days = (res[0].data || []).map(function (r) { return r.day; }), st = streak(days), qs = res[1].data || [], task = (res[2].data || {}).prompt || "", mine = res[3].data || [], coaches = (res[4] && res[4].data) || [], coach = coaches.some(function (c) { return c.user_id === me; }), staff = admin || coach;
    var done = Object.keys(S.progress || {}).length;
    var B = [["🌱", "أول درس", done >= 1], ["⭐", "5 دروس", done >= 5], ["🏅", "15 درساً", done >= 15], ["🔥", "3 أيام متتالية", st >= 3], ["🔥🔥", "7 أيام متتالية", st >= 7], ["🙋", "أول سؤال للكوتش", mine.length >= 1], ["✅", "أول واجب مقبول", mine.some(function (q) { return q.kind === "assignment" && q.status === "approved"; })]];
    var names = {};
    if (staff && qs.length) { var ids = Array.from(new Set(qs.map(function (q) { return q.user_id; }))); var pr = await sb.rpc("lesson_names", { ids: ids }); (pr.data || []).forEach(function (p) { names[p.id] = p.full_name || "متدرب"; }); }
    var reps = {}; if (qs.length) { var rr = await sb.from("lesson_replies").select("id,question_id,author_id,body,created_at").in("question_id", qs.map(function (q) { return q.id; })).order("created_at"); (rr.data || []).forEach(function (r) { (reps[r.question_id] = reps[r.question_id] || []).push(r); }); }

    var html = '<h3>🏆 إنجازاتي ' + (st ? '<small>· سلسلتك ' + st + ' ' + (st === 1 ? "يوم" : "أيام") + '</small>' : "") + '</h3><div class="bd">' + B.map(function (b) { return '<span class="bg' + (b[2] ? "" : " off") + '">' + b[0] + " " + esc(b[1]) + "</span>"; }).join("") + "</div>";
    html += '<h3>🙋 اسأل الكوتش أو سلّم تطبيقك</h3>';
    if (task || admin) html += '<div class="tk" id="lhTask">' + (task ? "📝 <b>واجب هذا الدرس:</b>\n" + esc(task) : '<small>لا يوجد واجب لهذا الدرس بعد.</small>') + "</div>";
    if (admin) html += '<div class="row"><textarea id="lhTaskIn" placeholder="اكتب واجب هذا الدرس (يظهر للمتدربين)">' + esc(task) + '</textarea></div><div class="row"><button class="btn sm" type="button" id="lhTaskSave">حفظ الواجب</button></div>';
    if (staff) html += '<div class="row"><a class="btn sm ghost" href="#coachbox">📥 صندوق الكوتش</a></div>';
    html += '<div class="row"><label>إلى: <select id="lhTo"><option value="">إدارة الأكاديمية</option>' + coaches.filter(function (c) { return c.user_id !== me; }).map(function (c) { return '<option value="' + esc(c.user_id) + '">' + esc(c.display_name) + '</option>'; }).join('') + '</select></label></div>' +
      '<div class="row"><label><input type="radio" name="lhk" value="question" checked> سؤال: شنو ما فهمت؟</label><label><input type="radio" name="lhk" value="assignment"> تطبيق / واجب</label></div>' +
      '<textarea id="lhBody" maxlength="2000" placeholder="اكتب سؤالك أو وصف تطبيقك، وأرفق صورة الشارت أو الصفقة إن أردت"></textarea>' +
      '<div class="row"><input type="file" id="lhFile" accept="image/*"><button class="btn gold sm" type="button" id="lhSend">إرسال للكوتش</button><span class="msg" id="lhMsg"></span></div><div id="lhList"></div>';
    sec.innerHTML = html;

    var msg = function (t, bad) { var m = document.getElementById("lhMsg"); if (m) { m.textContent = t || ""; m.style.color = bad ? "#ff8b84" : "#9be3b5"; } };
    function qHTML(q) {
      var who = staff && q.user_id !== me ? '<b>' + esc(names[q.user_id] || "متدرب") + "</b> · " : "";
      var kind = q.kind === "assignment" ? "📝 تطبيق" : "🙋 سؤال", stt = q.status === "approved" ? "✅ مقبول" : q.status === "answered" ? "💬 تم الرد" : "⏳ بانتظار الكوتش";
      var rp = (reps[q.id] || []).map(function (r) { return '<div class="rp ' + (r.author_id === me ? "me" : "") + '">' + (r.author_id === q.user_id ? "المتدرب" : "الكوتش") + ": " + esc(r.body) + "</div>"; }).join("");
      var box = '<div class="row"><textarea data-rb="' + q.id + '" style="min-height:54px" placeholder="' + (staff && q.user_id !== me ? "ردّك للمتدرب" : "رد على الكوتش (اختياري)") + '"></textarea></div><div class="row"><button class="btn sm" type="button" data-rs="' + q.id + '">إرسال الرد</button>' +
        (staff && q.user_id !== me ? (q.kind === "assignment" ? '<button class="btn sm gold" type="button" data-ap="' + q.id + '">✅ قبول التطبيق</button>' : "") : "") + '</div>';
      return '<div class="th" data-q="' + q.id + '"><div>' + who + kind + " · " + stt + ' <small>' + new Date(q.created_at).toLocaleDateString("ar") + "</small></div><div style=\"white-space:pre-wrap;margin-top:6px\">" + esc(q.body) + '</div>' + (q.image_path ? '<img class="pic" alt="" data-img="' + esc(q.image_path) + '">' : "") + rp + ((staff || q.user_id === me) ? box : "") + "</div>";
    }
    function paint() {
      var L = document.getElementById("lhList"); L.innerHTML = qs.length ? qs.map(function (q) { return staff || q.user_id === me ? qHTML(q) : ""; }).join("") || '<small>لا توجد أسئلة بعد.</small>' : '<small>لا توجد أسئلة بعد على هذا الدرس.</small>';
      L.querySelectorAll("img[data-img]").forEach(function (im) { sb.storage.from("lesson-uploads").createSignedUrl(im.dataset.img, 3600).then(function (r) { if (r.data) im.src = r.data.signedUrl; }); });
    }
    paint();

    document.getElementById("lhSend").onclick = async function () {
      var b = document.getElementById("lhBody").value.trim(), f = document.getElementById("lhFile").files[0], k = (sec.querySelector('input[name=lhk]:checked') || {}).value || "question";
      if (!b && !f) return msg("اكتب نصاً أو أرفق صورة", 1); msg("جاري الإرسال…"); this.disabled = true;
      try {
        var path = ""; if (f) { var blob = await compress(f); path = me + "/" + uid() + ".jpg"; var up = await sb.storage.from("lesson-uploads").upload(path, blob, { contentType: "image/jpeg" }); if (up.error) throw up.error; }
        var ins = await sb.from("lesson_questions").insert({ lesson_id: l.id, user_id: me, kind: k, body: b, image_path: path, to_user: (document.getElementById("lhTo").value || null) }).select().single(); if (ins.error) throw ins.error;
        qs.unshift(ins.data); document.getElementById("lhBody").value = ""; document.getElementById("lhFile").value = ""; paint(); msg("وصل الكوتش ✔");
      } catch (e) { msg("تعذّر الإرسال: " + (e.message || e), 1); }
      this.disabled = false;
    };
    var ts = document.getElementById("lhTaskSave"); if (ts) ts.onclick = async function () { var v = document.getElementById("lhTaskIn").value.trim(); var r = await sb.from("lesson_tasks").upsert({ lesson_id: l.id, prompt: v, updated_at: new Date().toISOString() }); msg(r.error ? "تعذّر الحفظ" : "تم حفظ الواجب", !!r.error); if (!r.error) document.getElementById("lhTask").innerHTML = v ? "📝 <b>واجب هذا الدرس:</b>\n" + esc(v) : "<small>لا يوجد واجب لهذا الدرس بعد.</small>"; };
    sec.addEventListener("click", async function (e) {
      var rs = e.target.closest("[data-rs]"), ap = e.target.closest("[data-ap]");
      if (rs) { var id = rs.dataset.rs, ta = sec.querySelector('[data-rb="' + id + '"]'), t = ta.value.trim(); if (!t) return; rs.disabled = true;
        var r = await sb.from("lesson_replies").insert({ question_id: id, author_id: me, body: t }).select().single();
        if (r.error) { msg("تعذّر الرد", 1); rs.disabled = false; return; }
        (reps[id] = reps[id] || []).push(r.data);
        if (staff) { var q = qs.filter(function (z) { return z.id === id; })[0]; if (q && q.status === "open") { var u = await sb.from("lesson_questions").update({ status: "answered" }).eq("id", id); if (!u.error) q.status = "answered"; } }
        paint(); }
      if (ap) { var id2 = ap.dataset.ap, u2 = await sb.from("lesson_questions").update({ status: "approved" }).eq("id", id2); if (!u2.error) { qs.forEach(function (z) { if (z.id === id2) z.status = "approved"; }); paint(); } else msg("تعذّر القبول", 1); }
    });
  };

  async function isCoach(sb, me) { var r = await sb.from("lesson_coaches").select("user_id").eq("user_id", me).eq("active", true).maybeSingle(); return !!(r && r.data); }
  H.inbox = async function (x) {
    var sb = x.sb, view = document.getElementById("view"), me = x.S.user && x.S.user.id; if (!view) return;
    var staff = x.isAdmin || (me && await isCoach(sb, me));
    if (!staff) { view.innerHTML = '<div class="wrap"><p class="muted">لحسابات الكوتش والإدارة فقط.</p></div>'; return; }
    view.innerHTML = '<div class="wrap"><h1>📥 صندوق الكوتش</h1><p class="muted">جاري التحميل…</p></div>';
    var r = await sb.from("lesson_questions").select("id,lesson_id,user_id,to_user,kind,body,status,created_at").neq("status", "approved").order("created_at", { ascending: false }).limit(80);
    if (r.error) { view.innerHTML = '<div class="wrap"><h1>📥 صندوق الكوتش</h1><p class="muted">الجداول غير مفعّلة بعد.</p></div>'; return; }
    var rows = r.data || [], ids = Array.from(new Set(rows.map(function (q) { return q.user_id; }))), nm = {};
    if (ids.length) { var p = await sb.rpc("lesson_names", { ids: ids }); (p.data || []).forEach(function (z) { nm[z.id] = z.full_name || "متدرب"; }); }
    var title = {}; (x.S.lessons || []).forEach(function (l) { title[l.id] = l.title; });
    var html = '<div class="wrap"><h1>📥 صندوق الكوتش</h1>' + (rows.length ? rows.map(function (q) { return '<a class="panel" style="display:block;margin:8px 0;text-decoration:none;color:inherit" href="#lesson/' + encodeURIComponent(q.lesson_id) + '"><b>' + esc(nm[q.user_id] || "متدرب") + "</b> · " + (q.kind === "assignment" ? "📝 تطبيق" : "🙋 سؤال") + " · " + (q.status === "open" ? "⏳ جديد" : "💬 رُدّ عليه") + '<div class="muted">' + esc(title[q.lesson_id] || q.lesson_id) + "</div><div>" + esc((q.body || "(صورة)").slice(0, 140)) + "</div></a>"; }).join("") : '<p class="muted">لا توجد أسئلة مفتوحة.</p>');
    if (x.isAdmin) {
      var cl = await sb.from("lesson_coaches").select("user_id,display_name,active").order("display_name");
      html += '<h2 style="margin-top:28px">👥 مستلمو الأسئلة (كوتشات وشركاء)</h2><div class="panel" id="lcBox">' + ((cl.data || []).map(function (c) { return '<div class="row"><b>' + esc(c.display_name) + "</b> " + (c.active ? "" : "<small>(موقوف)</small>") + ' <button class="btn sm ghost" type="button" data-lcx="' + esc(c.user_id) + '" data-on="' + (c.active ? 1 : 0) + '">' + (c.active ? "إيقاف" : "تفعيل") + "</button></div>"; }).join("") || "<small>لم تضف أحداً بعد.</small>") +
        '<div class="row"><input id="lcEmail" type="email" placeholder="إيميل حساب الكوتش أو الشريك في المنصة" style="min-width:240px"><input id="lcName" type="text" placeholder="الاسم الذي يظهر للمتدربين" maxlength="40"><button class="btn gold sm" type="button" id="lcAdd">إضافة</button><span class="msg" id="lcMsg"></span></div></div>';
    }
    view.innerHTML = html + "</div>";
    var add = document.getElementById("lcAdd");
    if (add) add.onclick = async function () {
      var em = document.getElementById("lcEmail").value.trim().toLowerCase(), nmv = document.getElementById("lcName").value.trim(), m = document.getElementById("lcMsg");
      if (!em || !nmv) { m.textContent = "اكتب الإيميل والاسم"; return; }
      var u = await sb.from("profiles").select("id").eq("email", em).maybeSingle();
      if (!u.data) { m.textContent = "لا يوجد حساب بهذا الإيميل"; return; }
      var w = await sb.from("lesson_coaches").upsert({ user_id: u.data.id, display_name: nmv, active: true }); m.textContent = w.error ? "تعذّرت الإضافة" : "تمت الإضافة"; if (!w.error) H.inbox(x);
    };
    var box = document.getElementById("lcBox");
    if (box) box.addEventListener("click", async function (e) { var b = e.target.closest("[data-lcx]"); if (!b) return; await sb.from("lesson_coaches").update({ active: b.dataset.on !== "1" }).eq("user_id", b.dataset.lcx); H.inbox(x); });
  };

  /* رابط «صندوق الكوتش» في قائمة الأكاديمية لحسابات الكوتش/الإدارة مع عدد الأسئلة الجديدة */
  H.nav = async function (x) {
    try {
      var sb = x.sb, me = x.S.user && x.S.user.id, who = document.getElementById("who"); if (!sb || !me || !who) return;
      var staff = x.isAdmin || await isCoach(sb, me), a = document.getElementById("navCoach");
      if (!staff) { if (a) a.remove(); return; }
      who = document.getElementById("who"); a = document.getElementById("navCoach");
      if (!a || !who.contains(a)) { if (a) a.remove(); a = document.createElement("a"); a.id = "navCoach"; a.className = "btn sm"; a.href = "#coachbox"; who.insertBefore(a, who.firstChild); }
      var c = await sb.from("lesson_questions").select("id").eq("status", "open").neq("user_id", me).limit(99);
      a.textContent = "📥 صندوق الكوتش" + (c.data && c.data.length ? " (" + c.data.length + ")" : "");
    } catch (e) { }
  };
  window.VXLessonHub = H;
})();
