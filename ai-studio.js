/* VEXORA AI STUDIO — يوحّد «أدوات التسويق» و«مركز التسويق AI» ويضيف: Motion AI، استوديو التصاميم، استوديو الصوت، مكتبة المشاريع، المواد الجاهزة.
   لا يكرر قواعد البيانات: يستعمل vx_marketing_items و vx_marketing_integrations و vx_marketing_access الموجودة. لا يعدّل أي دالة قائمة.
   كل ما يحتاج محرك إنتاج (تحليل رابط / رندر MP4) يظهر «غير مفعّل» حتى يُسجَّل المحرك، ولا يُدّعى نجاحه. */
(function () {
  "use strict";
  var SITE = "https://albashafx.com";
  var ENGINES = [
    ["motion-analyzer", "محلل الروابط (SSRF-safe)", "يتطلب Worker"], ["motion-render", "رندر الفيديو (Chrome + FFmpeg)", "يتطلب Worker"],
    ["motion-voice-ar", "صوت عربي Piper (رجالي · فصحى)", "مجاني/محلي"], ["motion-voice-en", "صوت إنكليزي Kokoro (رجالي/نسائي)", "مجاني/محلي"],
    ["motion-music", "موسيقى ومؤثرات مولّدة (بدون حقوق)", "مجاني/محلي"]
  ];
  var DURS = [15, 30, 60, 90], FORMATS = { "9:16": [1080, 1920], "16:9": [1920, 1080], "1:1": [1080, 1080] };
  var SCENE_TYPES = [["kinetic", "نص حركي"], ["logo", "شعار"], ["cards", "بطاقات ميزات"], ["device", "واجهة على جهاز"], ["image", "صورة"], ["arena", "جائزة/بطولة"], ["cta", "دعوة للإجراء"]];
  var TRANS = [["zoom", "تقريب"], ["whip", "سحب"], ["rise", "صعود"]];
  var SAMPLES = [["ar-ad", "عربي · رجالي · إعلاني", "studio-samples/ar_ad.mp3"], ["ar-edu", "عربي · رجالي · تعليمي", "studio-samples/ar_edu.mp3"], ["ar-formal", "عربي · رجالي · رسمي", "studio-samples/ar_formal.mp3"],
    ["en-m", "English · male · ad", "studio-samples/en_male.mp3"], ["en-f", "English · female · ad", "studio-samples/en_female.mp3"]];

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function btn(text, fn, cls) { var b = el("button", cls || "btn", text); b.type = "button"; if (fn) b.onclick = fn; return b; }
  function row(label, input) { var l = el("label", "", label); l.appendChild(input); return l; }
  function inp(type, val, name) { var i = el("input", "f"); i.type = type || "text"; if (val != null) i.value = val; if (name) i.name = name; return i; }
  function sel(opts, val) { var s = el("select", "f"); opts.forEach(function (o) { var op = new Option(o[1], o[0]); s.add(op); }); if (val != null) s.value = val; return s; }
  function dl(name, content, mime) { var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([content], { type: mime })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1500); }
  function ask(msg, yes, fn) {          // نافذة تأكيد داخل الصفحة (confirm() محجوب في بعض المتصفحات)
    var ov = el("div"); ov.style.cssText = "position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.78);display:flex;align-items:center;justify-content:center;padding:14px;direction:rtl";
    var bx = el("div", "panel"); bx.style.cssText = "max-width:460px;width:100%"; bx.appendChild(el("p", "", msg));
    var r = el("div"); r.style.cssText = "display:flex;gap:10px;margin-top:10px"; var y = btn(yes, function () { ov.remove(); fn(); }, "btn primary"), n = btn("إلغاء", function () { ov.remove(); });
    r.append(y, n); bx.appendChild(r); ov.appendChild(bx); document.body.appendChild(ov);
  }
  function note(host, text) { var p = el("p", "label", text); p.setAttribute("role", "status"); host.appendChild(p); return p; }
  function isMissing(e) { return /PGRST202|PGRST205|does not exist|Could not find the function|schema cache/i.test(String(e && e.message || e)); }

  /* ---------- حماية مبدئية للرابط في الواجهة (الحماية الحقيقية SSRF في الـWorker؛ هذه طبقة إضافية) ---------- */
  function checkSiteUrl(raw) {
    var u; try { u = new URL(String(raw).trim()); } catch (e) { return "رابط غير صالح"; }
    if (u.protocol !== "https:") return "https فقط";
    if (u.username || u.password) return "ممنوع وضع بيانات دخول في الرابط";
    if (u.port && u.port !== "443") return "المنفذ غير مسموح";
    var h = u.hostname.toLowerCase();
    if (/^(localhost|.*\.localhost|.*\.local|.*\.internal)$/.test(h) || /^[\d.]+$/.test(h) || h.indexOf(":") >= 0 || h.indexOf(".") < 0) return "اسم موقع عام فقط (لا عناوين IP ولا أسماء داخلية)";
    return "";
  }
  function refLink(campaign, partner, path) {
    var u = new URL(SITE + (path || "/"));
    if (campaign && /^[a-z0-9-]{2,40}$/i.test(campaign)) u.searchParams.set("c", campaign.toLowerCase());
    if (partner && /^[a-z0-9]{4,12}$/i.test(partner)) u.searchParams.set("p", partner.toUpperCase());
    return u.href;
  }

  /* ---------- Motion AI ---------- */
  function motionPanel(view, ctx) {
    var api = ctx.api, root = el("div"); view.replaceChildren(root);
    var hd = el("section", "panel"); hd.append(el("h3", "", "VEXORA MOTION AI · إعلان من رابط موقع"));
    hd.append(el("p", "label", "أدخل رابط موقع عام. المحرك (Worker محمي) يحلل الصفحات العامة فقط، يستخرج الشعار والألوان والخدمات الحقيقية، يكتب السيناريو، يقسّمه لمشاهد، ويرندر MP4 مع تعليق صوتي وترجمة. لا يُنشر أي شيء تلقائياً."));
    var f = el("form", "k-form"); var url = inp("url", "https://albashafx.com"), dur = sel(DURS.map(function (d) { return [d, d + " ثانية"]; }), 30), fmt = sel(Object.keys(FORMATS).map(function (k) { return [k, k]; }), "9:16"),
      lang = sel([["ar", "العربية"], ["en", "English"]], "ar"), tone = sel([["ad", "إعلاني"], ["edu", "تعليمي"], ["formal", "رسمي"]], "ad"), camp = inp("text", "", "campaign");
    camp.placeholder = "رمز الحملة (اختياري) مثل tt-new"; camp.pattern = "[a-zA-Z0-9\\-]{2,40}";
    f.append(row("رابط الموقع", url), row("المدة", dur), row("المقاس", fmt), row("اللغة", lang), row("نبرة الصوت", tone), row("رمز الحملة (للتتبع)", camp));
    var idem = null, out = note(f, ""), go = btn("إنشاء إعلان", null, "btn primary"); go.type = "submit"; f.append(go);
    f.onsubmit = function (e) {
      e.preventDefault(); var bad = checkSiteUrl(url.value); if (bad) { out.textContent = "⚠️ " + bad; return; }
      go.disabled = true; out.textContent = "جارٍ الإرسال…";
      var brief = { duration: +dur.value, format: fmt.value, lang: lang.value, tone: tone.value, campaign: camp.value.trim() || null };
      idem = idem || ("w" + Date.now().toString(36) + Math.random().toString(36).slice(2, 12));      // مفتاح ثابت لهذه المحاولة: نقرتان = مهمة واحدة
      api.rpc("vx_motion_job_create", { p_url: url.value.trim(), p_brief: brief, p_idem: idem })
        .then(function () { idem = null; out.textContent = "دخل الطلب في الطابور. تابع التقدّم بالأسفل."; jobs.refresh(); })
        .catch(function (er) { var m = String(er && er.message || er); out.textContent = isMissing(er) ? "المحرك غير مفعّل على هذه النسخة بعد: يحتاج Worker وترحيل قاعدة بيانات وموافقة المالك. يمكنك الآن بناء المشروع يدوياً بالأسفل ثم تصديره للمحرك." : jobErr(m); if (!/DUPLICATE|IDEM/.test(m)) idem = null; })
        .then(function () { go.disabled = false; });
    };
    hd.append(f); root.append(hd);
    var jobs = jobsPanel(ctx); root.append(jobs.node);
    root.append(projectComposer(ctx, { dur: dur, fmt: fmt, lang: lang, tone: tone, camp: camp }));
    root.append(enginesPanel(ctx));
  }

  /* ---------- طابور الإنتاج: تقدّم المراحل، إلغاء، إعادة، معاينة، تنزيل، حفظ، فتح في المحرر ---------- */
  var JSTATE = { queued: "في الانتظار", running: "قيد الإنتاج", succeeded: "جاهز", failed: "فشل", canceled: "أُلغي" };
  var JERR = { DUPLICATE_ACTIVE: "لديك طلب نشط لنفس الموقع بالفعل.", ENGINE_PAUSED: "محرك الإنتاج متوقف حالياً من الإدارة.", DAILY_LIMIT: "وصلت حدّك اليومي من الإعلانات.", QUEUE_LIMIT: "لديك طلبات كافية في الانتظار، انتظر انتهاءها.", BAD_URL: "رابط غير صالح: https لموقع عام فقط.", FORBIDDEN: "ليست لديك صلاحية.", AUTH_REQUIRED: "سجّل الدخول أولاً.", ANALYZE_FAILED: "تعذّر تحليل الموقع (محجوب أو غير عام).", CAPTURE_FAILED: "تعذّر تصوير واجهات الموقع.", RENDER_FAILED: "تعذّر الرندر، أعد المحاولة.", TIMEOUT: "استغرق الإنتاج أطول من المسموح." };
  function jobErr(m) { var k = Object.keys(JERR).filter(function (x) { return String(m).indexOf(x) >= 0; })[0]; return k ? JERR[k] : "تعذّر تنفيذ الطلب."; }
  function jobsPanel(ctx) {
    var api = ctx.api, node = el("section", "panel"), list = el("div"), msg = note(node, ""), timer = null, rows = [], busy = {};
    node.append(el("h3", "", "طلبات الإنتاج"), list);
    function ticket(id, file) { return api.rpc("vx_motion_download_ticket", { p_id: id, p_file: file }).then(function (t) { if (!t || !t.base) throw new Error("NO_BASE"); return t.base.replace(/\/$/, "") + "/dl?t=" + encodeURIComponent(t.token) + "&f=" + file; }); }
    function say(t) { msg.textContent = t || ""; }
    function stageLine(st) { var c = el("div", "label"); c.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;margin:6px 0"; (st || []).forEach(function (x) { var b = el("span", "", (x.state === "done" ? "✓ " : x.state === "running" ? "… " : x.state === "failed" ? "✗ " : "○ ") + x.name); b.style.cssText = "padding:2px 8px;border-radius:99px;border:1px solid rgba(212,175,55," + (x.state === "running" ? ".9" : ".25") + ");font-size:12px;opacity:" + (x.state === "pending" ? ".55" : "1"); c.append(b); }); return c; }
    function card(j) {
      var c = el("div"); c.style.cssText = "border:1px solid rgba(212,175,55,.25);border-radius:12px;padding:10px;margin:8px 0";
      var host = ""; try { host = new URL(j.url).hostname; } catch (e) { }
      var top = el("div"); top.style.cssText = "display:flex;justify-content:space-between;gap:8px;align-items:center"; top.append(el("strong", "", host), el("span", "gold", JSTATE[j.state] || j.state)); c.append(top);
      if (j.state === "queued" || j.state === "running") {
        var bar = el("div"); bar.style.cssText = "height:8px;border-radius:99px;background:rgba(255,255,255,.1);overflow:hidden;margin:8px 0"; var fl = el("div"); fl.style.cssText = "height:100%;width:" + (j.progress || 0) + "%;background:linear-gradient(90deg,#8a6d1c,#D4AF37);transition:width .6s"; bar.append(fl);
        c.append(bar, el("p", "label", j.state === "queued" ? "في الانتظار حتى يفرغ المحرك…" : "التقدّم " + (j.progress || 0) + "%"), stageLine(j.stages));
        c.append(btn(j.cancel_requested ? "جارٍ الإلغاء…" : "إلغاء", function () { if (j.cancel_requested) return; api.rpc("vx_motion_job_cancel", { p_id: j.id }).then(function () { refresh(); }).catch(function (e) { say(jobErr(e && e.message)); }); }));
      } else if (j.state === "succeeded") {
        var r = j.result || {}; c.append(el("p", "label", (r.width || 0) + "×" + (r.height || 0) + " · " + Math.round(r.duration || 0) + " ث · " + ((r.bytes || 0) / 1048576).toFixed(1) + "MB"), stageLine(j.stages));
        var vh = el("div"); c.append(vh); var row2 = el("div"); row2.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;margin-top:8px";
        row2.append(btn("معاينة", function () { ticket(j.id, "mp4").then(function (u) { var v = document.createElement("video"); v.controls = true; v.playsInline = true; v.src = u; v.style.cssText = "width:100%;max-width:360px;border-radius:12px;background:#000"; vh.replaceChildren(v); }).catch(function (e) { say(jobErr(e && e.message)); }); }),
          btn("تنزيل MP4", function () { ticket(j.id, "mp4").then(function (u) { var a = document.createElement("a"); a.href = u + "&dl=1"; a.rel = "noopener"; document.body.appendChild(a); a.click(); a.remove(); }).catch(function (e) { say(jobErr(e && e.message)); }); }),
          btn("فتح في المحرر", function () { openInEditor(j); }, "btn primary"),
          btn(j.saved ? "✓ محفوظ في مكتبتي" : "حفظ في مكتبتي", function () { api.rpc("vx_motion_job_save", { p_id: j.id, p_saved: !j.saved }).then(function () { refresh(); }).catch(function (e) { say(jobErr(e && e.message)); }); }));
        c.append(row2);
      } else {
        c.append(el("p", "label", "⚠️ " + jobErr(j.error || "")), stageLine(j.stages));
        c.append(btn("إعادة المحاولة", function () { api.rpc("vx_motion_job_retry", { p_id: j.id }).then(function () { refresh(); }).catch(function (e) { say(jobErr(e && e.message)); }); }));
      }
      return c;
    }
    function openInEditor(j) {
      say("جارٍ تجهيز المشروع للمحرر…");
      Promise.all([ticket(j.id, "mp4"), ticket(j.id, "project")]).then(function (u) {
        return Promise.all([fetch(u[0]).then(function (r) { if (!r.ok) throw new Error("DL"); return r.blob(); }), fetch(u[1]).then(function (r) { if (!r.ok) throw new Error("DL"); return r.json(); })]);
      }).then(function (x) {
        window.VexoraHandoff = { kind: "motion", jobId: j.id, video: x[0], project: x[1], at: Date.now() };
        if (window.VexoraEditor) { window.VexoraEditor.panel(ctx.view, ctx); } else say("المحرر غير محمّل.");
      }).catch(function () { say("تعذّر نقل المشروع للمحرر (انتهى الرابط المؤقت؟ أعد المحاولة)."); });
    }
    function draw() { list.replaceChildren(); if (!rows.length) list.append(el("p", "label", "لا طلبات بعد.")); rows.forEach(function (j) { list.append(card(j)); }); }
    function refresh() {
      if (!node.isConnected && timer) { clearInterval(timer); timer = null; return Promise.resolve(); }
      return api.rpc("vx_motion_job_list", { p_limit: 8 }).then(function (r) { rows = r || []; draw(); var live = rows.some(function (j) { return j.state === "queued" || j.state === "running"; }); if (live && !timer) timer = setInterval(refresh, 3000); if (!live && timer) { clearInterval(timer); timer = null; } })
        .catch(function (e) { if (isMissing(e)) { list.replaceChildren(el("p", "label", "طابور الإنتاج غير مفعّل على هذه النسخة بعد.")); if (timer) { clearInterval(timer); timer = null; } } });
    }
    setTimeout(refresh, 0); return { node: node, refresh: refresh };
  }

  /* ---------- لوحة إدارة الإنتاج (للمالك فقط): حالة الـWorker والطابور والموارد والحدود ---------- */
  function prodPanel(view, ctx) {
    if (!ctx.access || !ctx.access.owner) { view.replaceChildren(el("p", "label", "هذه اللوحة للمالك فقط.")); return; }
    var api = ctx.api, root = el("div"), timer = null, dirty = false; view.replaceChildren(root);
    var head = el("section", "panel"), ctl = el("section", "panel"), wk = el("section", "panel"), jb = el("section", "panel"), us = el("section", "panel"), msg = note(head, ""); root.append(head, ctl, wk, jb, us);
    function bar(label, v) { var w = el("div"); w.style.cssText = "margin:6px 0"; w.append(el("span", "label", label + " " + (v == null ? "—" : v + "%"))); var b = el("div"); b.style.cssText = "height:8px;border-radius:99px;background:rgba(255,255,255,.1);overflow:hidden"; var f = el("div"); f.style.cssText = "height:100%;width:" + Math.min(100, v || 0) + "%;background:" + ((v || 0) > 85 ? "#e0564a" : "#D4AF37"); b.append(f); w.append(b); return w; }
    function tbl(cols, rows) { var t = el("div"); t.style.cssText = "overflow-x:auto"; var tb = document.createElement("table"); tb.style.cssText = "width:100%;border-collapse:collapse;font-size:13px"; var h = document.createElement("tr"); cols.forEach(function (c) { var th = document.createElement("th"); th.textContent = c; th.style.cssText = "text-align:right;padding:4px 8px;border-bottom:1px solid rgba(212,175,55,.3);white-space:nowrap"; h.append(th); }); tb.append(h); rows.forEach(function (r) { var tr = document.createElement("tr"); r.forEach(function (c) { var td = document.createElement("td"); td.textContent = c == null ? "—" : c; td.style.cssText = "padding:4px 8px;border-bottom:1px solid rgba(255,255,255,.06);white-space:nowrap"; tr.append(td); }); tb.append(tr); }); t.append(tb); return t; }
    function set(args) { return api.rpc("vx_motion_admin_set", args).then(function () { dirty = false; msg.textContent = "تم الحفظ."; return load(); }).catch(function (e) { msg.textContent = /BAD|check/i.test(String(e && e.message)) ? "قيمة غير مقبولة." : "تعذر الحفظ."; }); }
    function draw(o) {
      var e = o.engine || {}, st = e.paused ? "متوقف" : "يعمل";
      head.replaceChildren(el("h3", "", "إدارة إنتاج Motion AI"), el("p", "label", "حالة المحرك: " + st + " · الحد الحالي: " + e.max_concurrency + " مهمة في الوقت نفسه · الإنتاج الفعلي لا يبدأ إلا والمحرك «يعمل» وWorker متصل."), msg);
      if (dirty) { renderRest(o); return; }
      ctl.replaceChildren(el("h3", "", "التحكم والحدود"));
      var r = el("div"); r.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px";
      r.append(btn(e.paused ? "▶ استئناف المحرك" : "⏸ إيقاف المحرك", function () { ask(e.paused ? "تشغيل المحرك: ستبدأ الطلبات المنتظرة بالإنتاج. متابعة؟" : "إيقاف المحرك: لن تُسحب مهام جديدة (الجارية تكمل). متابعة؟", e.paused ? "استئناف" : "إيقاف", function () { set({ p_paused: !e.paused }); }); }, "btn primary"), btn("🧹 تنظيف الملفات المؤقتة والمنتهية", function () { ask("سيحذف الـWorker المؤقتات القديمة والفيديوهات المنتهية غير المحفوظة في مكتبة أصحابها. متابعة؟", "تنظيف", function () { set({ p_cleanup: true }); }); }));
      ctl.append(r);
      var f = el("div", "k-form"), mc = sel([[1, "1 (موصى به حالياً)"], [2, "2"], [3, "3"], [4, "4"]], e.max_concurrency), dl2 = inp("number", e.daily_limit_per_user), q = inp("number", e.max_queue_per_user), base = inp("text", e.dl_base || ""); base.placeholder = "https://dl.example.com"; dl2.min = "0"; dl2.max = "100"; q.min = "1"; q.max = "20";
      f.addEventListener("input", function () { dirty = true; }); f.addEventListener("change", function () { dirty = true; });
      f.append(row("مهام متزامنة (ارفعها فقط بعد قياس سعة الخادم)", mc), row("حد كل مشترك يومياً", dl2), row("حد الانتظار لكل مشترك", q), row("عنوان خادم التنزيل (https)", base), btn("حفظ الحدود", function () { set({ p_max_concurrency: +mc.value, p_daily: +dl2.value, p_queue: +q.value, p_dl_base: base.value.trim() }); }, "btn primary")); ctl.append(f);
      renderRest(o);
    }
    function renderRest(o) {
      wk.replaceChildren(el("h3", "", "Worker والموارد")); if (!(o.workers || []).length) wk.append(el("p", "label", "لا Worker مسجَّل بعد (لم يُفعَّل على الخادم)."));
      (o.workers || []).forEach(function (w) { var m = w.metrics || {}, c = el("div"); c.style.cssText = "border:1px solid rgba(212,175,55,.25);border-radius:12px;padding:10px;margin:6px 0"; c.append(el("strong", "", w.worker_id + " · " + (w.online ? "🟢 متصل" : "🔴 غير متصل") + " · " + (w.version || "")), el("p", "label", "آخر ظهور: " + new Date(w.last_seen).toLocaleString("ar-IQ") + (m.job ? " · ينتج الآن مهمة" : " · خامل")), bar("المعالج", m.cpu), bar("الذاكرة", m.mem), bar("القرص", m.disk), el("p", "label", (m.cores || "?") + " أنوية · " + (m.mem_total_mb || "?") + "MB · متاح " + (m.disk_free_gb != null ? m.disk_free_gb + "GB" : "؟") + " على القرص")); wk.append(c); });
      var cn = o.counts || {}; jb.replaceChildren(el("h3", "", "الطابور والمهام"), el("p", "label", "في الانتظار " + (cn.queued || 0) + " · قيد الإنتاج " + (cn.running || 0) + " · مكتملة " + (cn.succeeded || 0) + " · فاشلة " + (cn.failed || 0) + " · ملغاة " + (cn.canceled || 0) + (o.avg_duration_s != null ? " · متوسط زمن الإنتاج (7 أيام): " + o.avg_duration_s + " ث" : "")));
      jb.append(tbl(["المشترك", "الموقع", "الحالة", "المرحلة", "%", "محاولات", "زمن (ث)", "CPU (ث)", "ذروة RAM (MB)", "خطأ"], (o.recent || []).map(function (j) { var h = ""; try { h = new URL(j.url).hostname; } catch (x) { } return [j.user, h, j.state, j.stage, j.progress, j.attempts, j.duration_s, j.cpu_s, j.peak_rss_mb, j.error]; })));
      jb.append(el("p", "label", "الكلفة الإضافية الفعلية: 0$ — الإنتاج يعمل على الخادم القائم دون خدمات مدفوعة. ما يُقاس هنا هو استهلاك الموارد (ثواني CPU وذروة الذاكرة) لكل فيديو."));
      us.replaceChildren(el("h3", "", "الاستهلاك لكل مشترك (24 ساعة)")); us.append((o.usage_24h || []).length ? tbl(["المشترك", "عدد الفيديوهات", "ثواني الإنتاج"], o.usage_24h.map(function (u) { return [u.user, u.jobs, u.seconds]; })) : el("p", "label", "لا استهلاك مسجّل."));
    }
    function load() { if (!root.isConnected) { if (timer) clearInterval(timer); return Promise.resolve(); } return api.rpc("vx_motion_admin_overview").then(draw).catch(function (e) { head.replaceChildren(el("h3", "", "إدارة إنتاج Motion AI"), el("p", "label", isMissing(e) ? "طابور الإنتاج غير مفعّل على قاعدة البيانات بعد (ترحيل SQL بانتظار موافقتك)." : "تعذر جلب الحالة."), msg); [ctl, wk, jb, us].forEach(function (x) { x.replaceChildren(); }); if (timer) { clearInterval(timer); timer = null; } }); }
    load().then(function () { if (!timer && head.textContent.indexOf("بانتظار") < 0) timer = setInterval(load, 5000); });
  }

  /* ---------- نظرة عامة موحَّدة: روابط إلى الأنظمة القائمة دون تكرار ---------- */
  var HUB_MODULES = [["MOTION AI", "إعلان فيديو من رابط موقع", "Motion AI"], ["VIDEO EDITOR", "استوديو المونتاج بالخط الزمني", "مونتاج الفيديو"], ["DESIGN STUDIO", "تصاميم السوشيال", "استوديو التصاميم"], ["VOICE STUDIO", "الأصوات والعينات", "استوديو الصوت"],
    ["MARKETING AGENT", "وكيل التسويق الذكي", "وكيل التسويق"], ["CONTENT FACTORY", "مصنع المحتوى والإعلانات", "مصنع المحتوى والإعلانات"], ["MEDIA LIBRARY", "مكتبة المشاريع والفيديوهات", "المكتبة"], ["CONTENT CALENDAR", "تقويم المحتوى", "تقويم المحتوى"],
    ["VIRAL GROWTH ENGINE", "مركز الانتشار والإحالات", "#growth", "owner"], ["ANALYTICS", "تقارير الحملات", "التقارير", "owner"]];
  function hubOverview(view, ctx) {
    var root = el("section", "panel"); view.replaceChildren(root); root.append(el("h3", "", "VEXORA AI STUDIO — كل أدوات التسويق في مكان واحد"), el("p", "label", "كل بطاقة تفتح النظام القائم نفسه (بنفس صلاحياته وبياناته) دون تكرار محركات أو قواعد بيانات."));
    var g = el("div"); g.style.cssText = "display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px;margin-top:10px"; root.append(g);
    HUB_MODULES.forEach(function (m) {
      var tabBtn = null; if (m[2].charAt(0) !== "#") Array.prototype.forEach.call(ctx.tabs.children, function (b) { if (b.textContent === m[2]) tabBtn = b; });
      if (m[3] === "owner" && !ctx.access.owner) return; if (m[2].charAt(0) !== "#" && !tabBtn) return;
      var c = el("button", "btn"); c.type = "button"; c.style.cssText = "text-align:right;padding:12px;border-radius:14px;display:flex;flex-direction:column;gap:4px"; c.append(el("strong", "gold", m[0]), el("span", "label", m[1]));
      c.onclick = function () { if (m[2].charAt(0) === "#") location.hash = m[2].slice(1); else tabBtn.click(); }; g.append(c);
    });
    if (window.VexoraHandoffNotice) root.append(el("p", "label", window.VexoraHandoffNotice));
  }
  var V2_TYPES = [["kin2", "نص حركي (V2)"], ["brand", "كشف الشعار (V2)"], ["hero", "جهاز 3D بلقطة حقيقية (V2)"], ["pan", "تحليق داخل لقطة الصفحة (V2)"], ["orbit", "بطاقات مدارية 3D (V2)"], ["list", "قائمة (V2)"], ["cta2", "دعوة للإجراء (V2)"], ["event2", "حدث/بطولة (V2)"]];
  var V2_TRANS = [["zoom", "تقريب"], ["whip", "سحب"], ["rise", "صعود"], ["spin", "دوران"], ["push", "دفع"], ["glitch", "تشويش"], ["iris", "قزحية"], ["dip", "تعتيم"]];
  var V2_BG = ["aurora", "grid3d", "rays", "bokeh", "mesh", "contour", "hex", "dust", "halftone", "rings", "spot", "circuit", "silk", "prism", "stripes"].map(function (k) { return [k, k]; });
  var V2_STYLES = [["cinematic_premium", "سينمائي فاخر"], ["luxury_brand", "علامة فاخرة"], ["modern_technology", "تقنية حديثة"], ["viral_social", "فيروسي للسوشيال"], ["product_showcase", "عرض منتج"], ["corporate_commercial", "إعلان مؤسسي"]];
  function mainText(s) { if (s.type === "kin2" && s.lines && s.lines[0]) return s.lines[0].text || ""; if (s.type === "brand" || s.type === "cta2" || s.type === "event2") return s.title || ""; return null; }
  function setMainText(s, v) { if (s.type === "kin2" && s.lines && s.lines[0]) s.lines[0].text = v; else s.title = v; }
  function projectComposer(ctx, base) {
    var p = el("section", "panel"); p.append(el("h3", "", "مشروع الفيديو (قابل للتعديل)"));
    p.append(el("p", "label", "كل مشهد قابل للتعديل: النوع، المدة، النص على الشاشة، التعليق، الانتقال، الخلفية. استورد project.json الذي أنتجه المخرج الذكي (V2) فتبقى كل خصائصه (اللقطات الحقيقية، الكاميرا، المزامنة)، ثم صدّره وأعد توليد مشهد واحد في المحرك بالأمر: build2.py brief.json --scene رقم_المشهد"));
    var proj = null, scenes = [{ id: "s1", type: "kin2", start: 0, end: 3.5, transition: "zoom", bg: { kind: "aurora", seed: 3 }, lines: [{ text: "تداول بمعرفة… لا بالحظ.", size: 120, sync: 1 }], narration: [{ at: .35, text: "تداول بمعرفة… لا بالحظ." }] }];
    var list = el("div"), msg = note(p, ""), total = el("p", "label"), stSel = sel(V2_STYLES, "cinematic_premium"); p.append(row("الأسلوب (يُطبَّق عند إعادة الإنتاج)", stSel), list, total);
    function dur(s) { return +(s.end - s.start).toFixed(2) }
    function draw() {
      list.replaceChildren();
      scenes.forEach(function (s, i) {
        var r = el("div", "k-form"); r.style.cssText = "border:1px solid rgba(212,175,55,.25);border-radius:12px;padding:10px;margin:8px 0";
        var types = SCENE_TYPES.concat(V2_TYPES), t = sel(types, s.type), sec = inp("number", dur(s)), tx = inp("text", mainText(s) || ""), na = inp("text", (s.narration && s.narration[0] && s.narration[0].text) || ""), tr = sel(V2_TRANS, s.transition || "zoom"), bg = sel(V2_BG, (s.bg && s.bg.kind) || "aurora");
        sec.min = "1"; sec.max = "40"; sec.step = "0.5"; t.onchange = function () { s.type = t.value; draw(); }; sec.oninput = function () { s.end = +(s.start + +sec.value).toFixed(2); upd(); }; tx.oninput = function () { setMainText(s, tx.value); }; tr.onchange = function () { s.transition = tr.value; };
        na.oninput = function () { s.narration = s.narration && s.narration[0] ? s.narration : [{ at: s.start + .35, text: "" }]; s.narration[0].text = na.value; delete s.narration[0].say; delete s.narration[0].words; }; bg.onchange = function () { s.bg = Object.assign(s.bg || { seed: 1 }, { kind: bg.value }); };
        r.append(row("المشهد " + (i + 1) + " · " + s.id, t), row("المدة (ث)", sec)); if (mainText(s) !== null) r.append(row("النص على الشاشة", tx)); r.append(row("التعليق الصوتي", na), row("الانتقال", tr), row("الخلفية", bg), btn("حذف", function () { scenes.splice(i, 1); draw(); })); list.append(r);
      }); upd();
    }
    function upd() { var sum = scenes.reduce(function (a, s) { return a + dur(s); }, 0), tgt = proj ? proj.duration : base.dur.value; total.textContent = "المجموع: " + sum.toFixed(1) + " ثانية · الهدف: " + tgt + " ثانية" + (Math.abs(sum - tgt) > .8 ? " ⚠️ غير مطابق" : " ✓"); }
    function toProject() {
      var wh = FORMATS[base.fmt.value], t = 0, out = JSON.parse(JSON.stringify(proj || { id: "draft_" + Date.now().toString(36), lang: base.lang.value, format: { w: wh[0], h: wh[1], fps: 30 }, voice: { id: base.lang.value === "ar" ? "ar:kareem" : "en:bm_george" } }));
      out.style_hint = stSel.value; out.scenes = scenes.map(function (s0, i) { var s = JSON.parse(JSON.stringify(s0)), d = dur(s0); s.start = +t.toFixed(2); s.end = +(t + d).toFixed(2); s.id = s.id || "s" + (i + 1);
        if (s.narration && s.narration[0]) { s.narration[0].at = +(t + .35).toFixed(2); delete s.narration[0].words } t += d; return s });
      out.duration = +t.toFixed(2); delete out.cues; delete out.hits; return out;
    }
    var r2 = el("div"); r2.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;margin-top:8px";
    r2.append(btn("＋ مشهد", function () { var st = scenes.length ? scenes[scenes.length - 1].end : 0; scenes.push({ id: "s" + (scenes.length + 1), type: "kin2", start: st, end: st + 3, transition: "zoom", bg: { kind: "aurora", seed: scenes.length + 3 }, lines: [{ text: "نص جديد", size: 110, sync: 1 }], narration: [{ at: st + .35, text: "نص جديد" }] }); draw(); }),
      btn("تصدير project.json", function () { dl("vexora-motion-project.json", JSON.stringify(toProject(), null, 1), "application/json"); }),
      btn("استيراد project.json", function () {
        var fi = inp("file"); fi.accept = ".json,application/json"; fi.onchange = function () { var f = fi.files[0]; if (!f || f.size > 800000) { msg.textContent = "ملف غير صالح (الحد 800KB)"; return; } f.text().then(function (tx) { try { var j = JSON.parse(tx); if (!Array.isArray(j.scenes) || j.scenes.some(function (s) { return typeof s.start !== "number" || typeof s.end !== "number" || typeof s.type !== "string"; })) throw 0; proj = j; scenes = j.scenes; if (j.style && j.style.id) stSel.value = j.style.id; draw(); msg.textContent = "تم الاستيراد مع كل خصائص المشاهد (" + scenes.length + " مشهد)."; } catch (e) { msg.textContent = "ملف project.json غير صالح."; } }); }; fi.click();
      }),
      btn("حفظ كمسودة في المكتبة", function () {
        var pr = toProject(), body = scenes.map(function (s) { return (s.narration && s.narration[0] && s.narration[0].text) || ""; }).filter(Boolean).join("\n") + "\n\n---VEXORA-MOTION-PROJECT---\n" + JSON.stringify(pr);
        if (body.length > 60000) { msg.textContent = "المشروع أكبر من الحد المسموح للمسودة."; return; }
        ctx.api.rpc("vx_marketing_items", { section: "studio", changes: { id: null, title: "Motion AI · " + pr.id, channel: "", campaign_code: base.camp.value || "", source_url: "", scheduled_at: null, status: "draft", published_url: "", body: body } })
          .then(function () { msg.textContent = "حُفظ كمسودة في استوديو الفيديو (لم يُنشر)."; }).catch(function (e) { msg.textContent = e && e.message || "تعذر الحفظ."; });
      }));
    p.append(r2); draw(); return p;
  }
  function enginesPanel(ctx) {
    var p = el("section", "panel"); p.append(el("h3", "", "المحركات وحالتها"));
    var list = el("div"); p.append(list); var m = note(p, "");
    function draw(rows) {
      list.replaceChildren(); var byName = {}; (rows || []).forEach(function (r) { byName[r.provider] = r; });
      ENGINES.forEach(function (e) {
        var r = byName[e[0]], line = el("div", "n-pv"); line.append(el("span", "", e[1] + " — " + e[2]));
        var st = el("span", "gold", r ? (r.enabled ? "مفعّل" : "معطّل") + (r.checked_at ? " · آخر فحص " + new Date(r.checked_at).toLocaleString("ar-IQ") : "") : "غير مسجّل"); line.append(st);
        if (r && ctx.access.owner) line.append(btn(r.enabled ? "تعطيل" : "تفعيل", function () { ctx.api.rpc("vx_marketing_integrations", { provider_name: r.provider, is_enabled: !r.enabled }).then(load).catch(function () { m.textContent = "تعذر حفظ التغيير."; }); }));
        list.append(line);
      });
    }
    function load() { ctx.api.rpc("vx_marketing_integrations").then(function (rows) { draw(rows); }).catch(function (e) { draw([]); m.textContent = isMissing(e) ? "لا توجد بيانات محركات على هذه النسخة." : "تعذر تحميل الحالة."; }); }
    load(); return p;
  }

  /* ---------- استوديو التصاميم (يعمل كاملاً داخل المتصفح) ---------- */
  var TPL = { post: ["منشور 1:1", 1080, 1080], story: ["ستوري 9:16", 1080, 1920], cover: ["غلاف فيديو 16:9", 1280, 720], ad: ["إعلان 1.91:1", 1200, 628] };
  function designPanel(view, ctx) {
    var root = el("section", "panel"); view.replaceChildren(root); root.append(el("h3", "", "استوديو التصاميم الإعلانية"));
    var f = el("div", "k-form"), tpl = sel(Object.keys(TPL).map(function (k) { return [k, TPL[k][0]]; }), "post"), head = inp("text", "ابدأ رحلتك في التداول"), sub = inp("text", "أكاديمية فيكسورا — تعلّم بخطوات واضحة"), cta = inp("text", "albashafx.com"),
      camp = inp("text", ""), part = inp("text", ""), c1 = inp("color", "#D4AF37"), c2 = inp("color", "#0b0903"), logoIn = inp("file"), disc = inp("text", "المحتوى تعليمي وليس نصيحة استثمارية، والتداول ينطوي على مخاطر.");
    camp.placeholder = "رمز الحملة (c=)"; part.placeholder = "رمز الشريك (p=)"; logoIn.accept = "image/png,image/jpeg,image/webp";
    var brandIn = inp("file"); brandIn.accept = ".json,application/json";
    f.append(row("القالب", tpl), row("العنوان", head), row("السطر الثاني", sub), row("الدعوة / الرابط", cta), row("رمز الحملة", camp), row("رمز الشريك", part), row("اللون الذهبي/الأساسي", c1), row("لون الخلفية", c2), row("شعار الشريك (اختياري)", logoIn), row("استيراد هوية من brand.json (من المحرك)", brandIn), row("سطر التنبيه", disc));
    var cv = el("canvas"); cv.style.cssText = "max-width:100%;height:auto;border:1px solid rgba(212,175,55,.35);border-radius:12px;margin-top:10px;background:#000"; var msg = note(root, ""), logo = null, mark = new Image();
    mark.src = "logo-mark.png"; mark.onload = draw; root.append(f, cv);
    function wrap(ctx2, text, maxW) { var words = String(text).split(/\s+/), lines = [], cur = ""; words.forEach(function (w) { var t = cur ? cur + " " + w : w; if (ctx2.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }); if (cur) lines.push(cur); return lines; }
    function draw() {
      var T = TPL[tpl.value], W = T[1], H = T[2]; cv.width = W; cv.height = H; var g = cv.getContext("2d"), U = Math.min(W, H) / 1080;
      var bg = g.createRadialGradient(W / 2, H * .36, 0, W / 2, H * .5, Math.max(W, H) * .8); bg.addColorStop(0, "#2a1f0a"); bg.addColorStop(.45, c2.value); bg.addColorStop(1, "#05060a"); g.fillStyle = bg; g.fillRect(0, 0, W, H);
      var s = 7; for (var i = 0; i < 40; i++) { s = (s * 1664525 + 1013904223) >>> 0; var x = (s / 4294967296) * W; s = (s * 1664525 + 1013904223) >>> 0; var y = (s / 4294967296) * H, r = (2 + (i % 4)) * U, gr = g.createRadialGradient(x, y, 0, x, y, r * 4); gr.addColorStop(0, "rgba(255,226,140,.35)"); gr.addColorStop(1, "rgba(255,226,140,0)"); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * 4, 0, 6.283); g.fill(); }
      g.strokeStyle = c1.value; g.globalAlpha = .55; g.lineWidth = 3 * U; g.strokeRect(36 * U, 36 * U, W - 72 * U, H - 72 * U); g.globalAlpha = 1;
      g.direction = "rtl"; g.textAlign = "center"; g.textBaseline = "alphabetic"; var ff = '"Readex Pro","Noto Kufi Arabic","IBM Plex Sans Arabic",Tahoma,sans-serif';
      var hs = (H > W ? 96 : 84) * U; g.font = "800 " + hs + "px " + ff; var gh = g.createLinearGradient(0, H * .3, 0, H * .5); gh.addColorStop(0, "#fff4c9"); gh.addColorStop(.5, c1.value); gh.addColorStop(1, "#8c6a14"); g.fillStyle = gh;
      var y0 = H * (H > W ? .34 : .36); wrap(g, head.value, W * .8).forEach(function (ln, k) { g.fillText(ln, W / 2, y0 + k * hs * 1.25); }); var hl = wrap(g, head.value, W * .8).length;
      g.fillStyle = "#e8e2cf"; g.font = "600 " + 44 * U + "px " + ff; wrap(g, sub.value, W * .78).forEach(function (ln, k) { g.fillText(ln, W / 2, y0 + hl * hs * 1.25 + 30 * U + k * 60 * U); });
      var lk = (camp.value || part.value) ? refLink(camp.value, part.value).replace(/^https?:\/\//, "") : cta.value; g.direction = "ltr"; g.font = "700 " + 50 * U + "px Inter,Arial,sans-serif"; var tw = g.measureText(lk).width + 90 * U, py = H * .72;
      g.fillStyle = "rgba(212,175,55,.12)"; g.strokeStyle = c1.value; g.lineWidth = 3 * U; var rx = (W - tw) / 2; g.beginPath(); g.roundRect ? g.roundRect(rx, py - 58 * U, tw, 86 * U, 43 * U) : g.rect(rx, py - 58 * U, tw, 86 * U); g.fill(); g.stroke(); g.fillStyle = "#f5d76e"; g.fillText(lk, W / 2, py);
      g.direction = "rtl"; g.fillStyle = "#9b957f"; g.font = "500 " + 24 * U + "px " + ff; g.fillText(disc.value, W / 2, H - 70 * U);
      if (mark.complete && mark.naturalWidth) g.drawImage(mark, W / 2 - 55 * U, 70 * U, 110 * U, 110 * U);
      if (logo) { var lh = 90 * U, lw = lh * logo.naturalWidth / logo.naturalHeight; g.drawImage(logo, W - lw - 70 * U, H - lh - 110 * U, lw, lh); }
    }
    [tpl, head, sub, cta, camp, part, c1, c2, disc].forEach(function (i) { i.oninput = draw; i.onchange = draw; });
    logoIn.onchange = function () { var fl = logoIn.files[0]; if (!fl || fl.size > 2e6) { msg.textContent = "الشعار كبير جداً (حد 2MB)."; return; } var im = new Image(); im.onload = function () { logo = im; draw(); }; im.src = URL.createObjectURL(fl); };
    brandIn.onchange = function () { var fl = brandIn.files[0]; if (!fl || fl.size > 300000) return; fl.text().then(function (t) { try { var b = JSON.parse(t), acc = b.colors && b.colors.accent && b.colors.accent[0], bgc = b.colors && b.colors.background && b.colors.background[0]; if (/^#[0-9a-f]{6}$/i.test(acc || "")) c1.value = acc; if (/^#[0-9a-f]{6}$/i.test(bgc || "")) c2.value = bgc; if (b.title && !head.dataset.touched) head.value = String(b.title).slice(0, 60); msg.textContent = "تم استيراد الهوية (ألوان/عنوان) من الموقع المحلَّل."; draw(); } catch (e) { msg.textContent = "ملف الهوية غير صالح."; } }); };
    var r = el("div"); r.style.cssText = "display:flex;gap:8px;margin-top:8px;flex-wrap:wrap";
    r.append(btn("تصدير PNG", function () { cv.toBlob(function (b) { var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "vexora-design.png"; a.click(); }, "image/png"); }, "btn primary"),
      btn("تصدير JPG", function () { cv.toBlob(function (b) { var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "vexora-design.jpg"; a.click(); }, "image/jpeg", .92); }));
    root.append(r); draw();
  }

  /* ---------- استوديو الصوت ---------- */
  function voicePanel(view) {
    var root = el("section", "panel"); view.replaceChildren(root); root.append(el("h3", "", "استوديو التعليق الصوتي"));
    root.append(el("p", "label", "محركات مجانية ومحلية. المعاينات أدناه ملفات حقيقية مولّدة بنفس المحرك الذي ينتج الفيديو (وليست تشغيلاً من المتصفح). الدمج داخل MP4 يتم في Worker الإنتاج."));
    var s = sel(SAMPLES.map(function (x) { return [x[0], x[1]]; }), "ar-ad"), au = el("audio"); au.controls = true; au.preload = "none"; au.style.cssText = "width:100%;margin:8px 0";
    function set() { var x = SAMPLES.filter(function (y) { return y[0] === s.value; })[0]; au.src = x[2]; } s.onchange = set; set();
    var sp = inp("range", 1), pt = inp("range", 0); sp.min = ".8"; sp.max = "1.3"; sp.step = ".01"; pt.min = "-3"; pt.max = "3"; pt.step = ".5";
    var cfg = note(root, ""); function upd() { cfg.textContent = "السرعة " + (+sp.value).toFixed(2) + "× · النبرة " + pt.value + " نصف درجة"; } sp.oninput = pt.oninput = upd; upd();
    root.append(row("الصوت والنبرة", s), au, row("السرعة", sp), row("طبقة الصوت", pt));
    root.append(btn("نسخ إعدادات الصوت (JSON)", function () { var o = { voice: { id: /^ar/.test(s.value) ? "ar:kareem" : (s.value === "en-f" ? "en:af_bella" : "en:bm_george"), tone: /edu/.test(s.value) ? "edu" : /formal/.test(s.value) ? "formal" : "ad", speed: +sp.value, pitch: +pt.value } }; dl("vexora-voice.json", JSON.stringify(o, null, 1), "application/json"); }));
    var lim = el("ul"); ["العربية: صوت رجالي واحد (فصحى بالتشكيل التلقائي). لا يوجد صوت نسائي عربي ولا لهجة عراقية مجانية متاحة محلياً حالياً.", "الإنكليزية: أصوات رجالية ونسائية متعددة.", "ElevenLabs المدفوع يبقى كما هو في تبويب «استوديو الفيديو» ولا يُفعَّل دون موافقتك."].forEach(function (t) { lim.append(el("li", "", t)); }); root.append(lim);
  }

  /* ---------- المكتبة + استيراد الفيديوهات الـ14 ---------- */
  function libraryPanel(view, ctx) {
    var root = el("section", "panel"); view.replaceChildren(root); root.append(el("h3", "", "مكتبة المشاريع والمسودات")); var list = el("div"), msg = note(root, ""); root.append(list);
    var sections = [["studio", "استوديو الفيديو"], ["content", "مصنع المحتوى"], ["agent", "وكيل التسويق"], ["schedule", "التقويم"]], cache = {};
    function load() {
      list.replaceChildren(); sections.forEach(function (sc) {
        ctx.api.rpc("vx_marketing_items", { section: sc[0] }).then(function (rows) {
          rows = Array.isArray(rows) ? rows : []; cache[sc[0]] = rows; var h = el("h4", "", sc[1] + " (" + rows.length + ")"); list.append(h);
          rows.slice(0, 40).forEach(function (r) { var l = el("div", "n-pv"); l.append(el("span", "", (r.title || "—") + (r.channel ? " · " + r.channel : "")), el("span", "gold", { draft: "مسودة", review: "للمراجعة", approved: "معتمد", published: "نُشر يدوياً", archived: "مؤرشف" }[r.status] || r.status || "")); list.append(l); });
        }).catch(function (e) { msg.textContent = isMissing(e) ? "المكتبة غير مفعّلة على هذه النسخة." : "تعذر تحميل بعض الأقسام."; });
      });
    }
    load();
    if (ctx.access.owner) {
      var imp = el("div"); imp.style.cssText = "margin-top:12px;border-top:1px solid rgba(212,175,55,.25);padding-top:10px"; imp.append(el("h4", "", "استيراد الفيديوهات التسويقية (مسودات فقط)"));
      imp.append(el("p", "label", "اختر Marketing_14_Videos_Campaign.json. يُنشئ مسودات (status=draft) بلا جدولة ولا نشر، ويتخطى المكرر. ملفات MP4 نفسها لا تُرفع هنا: تبقى على جهازك وتُرفق عند النشر اليدوي."));
      var fi = inp("file"); fi.accept = ".json,application/json"; var res = note(imp, ""), run = btn("استيراد كمسودات", null, "btn primary"); run.disabled = true; var items = [];
      fi.onchange = function () { var f = fi.files[0]; run.disabled = true; if (!f || f.size > 400000) { res.textContent = "ملف غير صالح."; return; } f.text().then(function (t) { try { var j = JSON.parse(t); items = (j.items || []).filter(function (i) { return i && typeof i.title === "string" && typeof i.body === "string" && typeof i.video_file === "string" && /^[\w.\-]+\.mp4$/.test(i.video_file); }); res.textContent = items.length + " مادة صالحة (من " + (j.items || []).length + ")."; run.disabled = !items.length; } catch (e) { res.textContent = "JSON غير صالح."; } }); };
      run.onclick = function () {
        ask("سيُنشئ " + items.length + " مسودة في استوديو الفيديو بحالة «مسودة» فقط، بلا نشر ولا جدولة. متأكد؟", "نعم، استورد المسودات", function () {
          var have = {}; (cache.studio || []).forEach(function (r) { have[(r.title || "") + "|" + (r.channel || "")] = 1; }); var ok = 0, skip = 0, fail = 0;
          items.reduce(function (pr, it) { return pr.then(function () {
            var key = it.title + "|" + (it.channel || ""); if (have[key]) { skip++; return; }
            return ctx.api.rpc("vx_marketing_items", { section: "studio", changes: { id: null, title: it.title.slice(0, 160), channel: it.channel || "", campaign_code: /^[a-z0-9\-]{2,40}$/.test(it.campaign_code || "") ? it.campaign_code : "", source_url: "", scheduled_at: null, status: "draft", published_url: "", body: ("[ملف الفيديو المحلي: " + it.video_file + "]\n" + it.body).slice(0, 12000) } }).then(function () { ok++; }).catch(function () { fail++; });
          }); }, Promise.resolve()).then(function () { res.textContent = "اكتمل: أُنشئت " + ok + " مسودة، تُخطّي " + skip + " مكررة، فشل " + fail + ". لم يُنشر أي شيء."; load(); });
        });
      };
      imp.append(row("ملف الحملة", fi), run); root.append(imp);
    }
  }

  /* ---------- المواد الجاهزة + التقارير ---------- */
  function materialsPanel(view, ctx) {
    var root = el("section", "panel"); view.replaceChildren(root); root.append(el("h3", "", "المواد التسويقية الجاهزة من الإدارة"));
    root.append(el("p", "label", "النصوص الجاهزة، تصاميم السوشيال، الفيديوهات الترويجية وحزمة المواد تبقى في أماكنها الحالية داخل لوحة الشريك ومركز الانتشار دون تكرار. من هنا تصل إليها مباشرة:"));
    var r = el("div"); r.style.cssText = "display:flex;gap:8px;flex-wrap:wrap";
    r.append(btn("المواد في لوحة الشريك", function () { location.hash = "partner/dashboard"; }), btn("روابط الإحالة والحملات", function () { location.hash = "growth/mkt"; }));
    if (ctx.access.owner) r.append(btn("مركز الانتشار (Viral Growth Engine)", function () { location.hash = "growth"; })); root.append(r);
  }
  function reportsPanel(view, ctx) {
    var root = el("section", "panel"); view.replaceChildren(root); root.append(el("h3", "", "تقارير وتحليلات الحملات"));
    root.append(el("p", "label", "الأرقام تأتي من نظام الحملات الحالي فقط (زيارات وتسجيلات حسب رمز ?c=). لا أرقام مولّدة هنا."));
    root.append(btn("فتح الحملات والتقارير", function () { location.hash = "growth/mkt"; }, "btn primary"));
  }

  var PANELS = [["editor", "مونتاج الفيديو", function (v, c) { if (window.VexoraEditor) window.VexoraEditor.panel(v, c); else v.replaceChildren(el("p", "label", "محرر المونتاج غير محمّل.")); }, "studio"], ["motion", "Motion AI", motionPanel, "studio"], ["design", "استوديو التصاميم", designPanel, "studio"], ["voice", "استوديو الصوت", voicePanel, "studio"], ["library", "المكتبة", libraryPanel, "any"], ["materials", "المواد الجاهزة", materialsPanel, "any"], ["reports", "التقارير", reportsPanel, "owner"], ["prod", "إدارة الإنتاج", prodPanel, "owner"]];
  window.VexoraStudio = {
    tabs: function (ctx) {       // ctx: {tabs, view, api, access}
      var has = function (s) { return ctx.access.owner || (ctx.access.scopes || []).indexOf(s) >= 0; };
      PANELS.forEach(function (p) {
        var allowed = p[3] === "owner" ? ctx.access.owner : p[3] === "any" ? true : has(p[3]); if (!allowed) return;
        ctx.tabs.append(btn(p[1], function () { p[2](ctx.view, ctx); }));
      });
      var ov = btn("نظرة عامة", function () { hubOverview(ctx.view, ctx); }); ctx.tabs.insertBefore(ov, ctx.tabs.firstChild);
    }, checkSiteUrl: checkSiteUrl, refLink: refLink
  };
})();
