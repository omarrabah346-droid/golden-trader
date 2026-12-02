/* VEXORA TRADING STARS: المرحلة A (واجهة محلية). لا اتصال بقاعدة بيانات ولا إرسال. التخزين محلي بمتصفح الزائر فقط. */
(function () {
  "use strict";
  /* إعدادات الموسم: تُعدَّل بقرار الإدارة فقط. null = غير محدد (لا نعرض عدّاً تنازلياً وهمياً). */
  var CFG = { season: "الموسم الأول", launch: null /* مثال: "2027-01-15T18:00:00+03:00" */, regOpen: false, prize: "غير معلنة" };
  window.TS_CONFIG = CFG;
  var $ = function (i) { return document.getElementById(i); };

  /* رمز دعوة المتسابق: معامل ومفتاح مستقلان تماماً عن إحالات الشركاء (p / vx_p) */
  try {
    var raw = new URLSearchParams(location.search).get("ts");
    if (raw && /^[a-z0-9]{4,12}$/i.test(raw)) {
      var code = raw.toUpperCase();
      /* أول زيارة بهذه الجلسة فقط تُحتسب (يمنع تضخيم العدّاد بتحديث الصفحة). محلي بالمتصفح بالمرحلة B/E. */
      if (!sessionStorage.getItem("vx_ts")) { var inv = JSON.parse(localStorage.getItem("ts_inv_v1") || "{}"); inv[code] = inv[code] || { visits: 0, signups: 0 }; inv[code].visits++; localStorage.setItem("ts_inv_v1", JSON.stringify(inv)); }
      sessionStorage.setItem("vx_ts", code);
    }
  } catch (e) {}

  /* العد التنازلي */
  var cd = $("cd");
  if (cd) {
    var t = CFG.launch ? Date.parse(CFG.launch) : NaN;
    if (!isFinite(t)) {
      cd.innerHTML = '<div class="tbd">موعد الانطلاق يُعلن قريباً. لن نعرض تاريخاً قبل اعتماده.</div>';
    } else {
      var tick = function () {
        var d = Math.max(0, t - Date.now()), s = Math.floor(d / 1000);
        var v = [[Math.floor(s / 86400), "يوم"], [Math.floor(s % 86400 / 3600), "ساعة"], [Math.floor(s % 3600 / 60), "دقيقة"], [s % 60, "ثانية"]];
        cd.innerHTML = '<div class="cd" role="timer" aria-live="off">' + v.map(function (x) { return "<div><b>" + String(x[0]).padStart(2, "0") + "</b><span>" + x[1] + "</span></div>"; }).join("") + "</div>";
      };
      tick(); setInterval(tick, 1000);
    }
  }
  var st = $("regState");
  if (st) st.textContent = CFG.regOpen ? "التسجيل مفتوح" : "التسجيل لم يُفتح رسمياً بعد";
  var pz = $("prizeState"); if (pz) pz.textContent = CFG.prize;

  /* نموذج التسجيل */
  var form = $("jf");
  if (!form) return;
  var KEY = "ts_draft_v1";
  var COUNTRIES = ["العراق", "السعودية", "الإمارات", "الكويت", "قطر", "البحرين", "عُمان", "الأردن", "مصر", "المغرب", "الجزائر", "تونس", "لبنان", "فلسطين", "أخرى"];
  $("country").innerHTML = '<option value="">اختر الدولة</option>' + COUNTRIES.map(function (c) { return "<option>" + c + "</option>"; }).join("");
  var fields = {
    name: function (v) { return v.trim().length >= 2 && v.trim().length <= 40 || "الاسم الإعلامي من 2 إلى 40 حرفاً"; },
    country: function (v) { return !!v || "اختر الدولة"; },
    age: function (v) { return (+v >= 18 && +v <= 90) || "المشاركة لمن عمره 18 سنة فأكثر"; },
    exp: function (v) { return (v !== "" && +v >= 0 && +v <= 60) || "أدخل سنوات الخبرة (0 إلى 60)"; },
    bio: function (v) { return (v.trim().length >= 20 && v.trim().length <= 600) || "النبذة من 20 إلى 600 حرف"; },
    link: function (v) { return !v.trim() || /^https:\/\/[^\s]{4,200}$/.test(v.trim()) || "الرابط يبدأ بـ https://"; }
  };
  var checks = { cPub: "وافق على نشر ملفك الشخصي", cLive: "وافق على البث والتسجيل", cTerms: "وافق على القواعد", cNoMoney: "أكّد أنك فهمت أن الدخول مجاني" };
  function setErr(id, m) { var e = $(id + "E"), el = $(id); if (e) e.textContent = m || ""; if (el) el.setAttribute("aria-invalid", m ? "true" : "false"); }
  try { var d = JSON.parse(localStorage.getItem(KEY) || "null"); if (d) { Object.keys(fields).forEach(function (k) { if (d[k] != null) $(k).value = d[k]; }); (d.spec || []).forEach(function (s) { var c = form.querySelector('input[name=spec][value="' + s + '"]'); if (c) c.checked = true; }); $("draftNote").hidden = false; } } catch (e) {}
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var ok = true, data = {};
    Object.keys(fields).forEach(function (k) { var r = fields[k]($(k).value); data[k] = $(k).value.trim(); if (r !== true) { setErr(k, r); ok = false; } else setErr(k, ""); });
    Object.keys(checks).forEach(function (k) { if (!$(k).checked) { setErr(k, checks[k]); ok = false; } else setErr(k, ""); });
    data.spec = [].slice.call(form.querySelectorAll("input[name=spec]:checked")).map(function (c) { return c.value; });
    if (!data.spec.length) { $("specE").textContent = "اختر تخصصاً واحداً على الأقل"; ok = false; } else $("specE").textContent = "";
    if (!ok) { var first = form.querySelector('[aria-invalid="true"],.err:not(:empty)'); if (first) first.scrollIntoView({ block: "center" }); return; }
    try { var inv = sessionStorage.getItem("vx_ts"); if (inv) { data.invitedBy = inv; if (!sessionStorage.getItem("vx_ts_s")) { var q = JSON.parse(localStorage.getItem("ts_inv_v1") || "{}"); q[inv] = q[inv] || { visits: 0, signups: 0 }; q[inv].signups++; localStorage.setItem("ts_inv_v1", JSON.stringify(q)); sessionStorage.setItem("vx_ts_s", "1"); } } localStorage.setItem(KEY, JSON.stringify(data)); } catch (x) {}
    $("done").hidden = false; $("done").scrollIntoView({ block: "center" });
  });
  $("clr").onclick = function () { try { localStorage.removeItem(KEY); } catch (e) {} form.reset(); $("draftNote").hidden = true; $("done").hidden = true; };
})();
