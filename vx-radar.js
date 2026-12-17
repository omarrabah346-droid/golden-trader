/* VEXORA · رادار السوق: تبويبات فوق القسم الموجود (حالة السوق تبقى نفسها بالضبط كأول تبويب) + لوحة المالك.
   ما يعيد بناء القسم: يلف V9.rPage ويضيف شريط تبويبات وحاوية ثانية. القراءة من دوال الخادم radar_feed / radar_analysts / admin_radar.
   بالوضع التجريبي المحلي (بدون Supabase) يعرض عينة من عناوين حقيقية ليوم 17-12 مكتوب عليها «وضع تجريبي». */
(function () {
  "use strict";
  const BR = window.VXR_BRIDGE; if (!BR || !BR.V9 || !BR.V9.rPage) return;
  const V9 = BR.V9, isAdminUser = () => BR.isAdminUser(), esc = BR.esc;   // الإخفاء بالواجهة بس؛ الحماية الفعلية بالخادم (admin_radar يرفض غير المالك)
  const TABS = [
    ["status", "📊", "حالة السوق"], ["breaking", "🚨", "الأخبار العاجلة"], ["world", "🌍", "الأخبار العالمية"], ["trump", "🇺🇸", "تصريحات ترامب"],
    ["gold", "🥇", "رادار الذهب"], ["ru_analysts", "🇷🇺", "المحللون الروس"], ["global_analysts", "🌐", "المحللون العالميون"], ["whales", "🐋", "الأموال الكبيرة"],
    ["central_banks", "🏦", "البنوك المركزية"], ["ranking", "🏆", "ترتيب المحللين"], ["ai_analysis", "🤖", "التحليل الذكي"], ["calendar", "📅", "التقويم الاقتصادي"],
  ];
  const LV = { critical: ["🔴", "عاجل جداً", "down"], high: ["🟠", "تأثير مرتفع", "hv"], medium: ["🟡", "تأثير متوسط", "side"], analysis: ["🔵", "تحليل اقتصادي", "lv"], general: ["⚪", "خبر عام", ""] };
  const VF = { official: "مصدر رسمي", confirmed: "مؤكد من أكثر من مصدر", reported: "مصدر واحد", unverified: "غير موثّق", rumor: "شائعة / غير مؤكد" };
  const MK = { gold: "🥇 الذهب", usd: "💵 الدولار", us_indices: "📈 المؤشرات الأمريكية", oil: "🛢 النفط", eur: "💶 اليورو", gbp: "💷 الإسترليني", jpy: "💴 الين", cny: "🇨🇳 اليوان", cad: "🇨🇦 الكندي", btc: "₿ البيتكوين", rub: "🇷🇺 الروبل" };
  const e = s => (typeof esc === "function" ? esc(s ?? "") : String(s ?? ""));
  const isDemo = () => { try { return !!V9.api().demo; } catch (_) { return true; } };
  const bgd = t => { try { return new Date(t).toLocaleString("en-GB", { timeZone: "Asia/Baghdad", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(",", ""); } catch (_) { return ""; } };

  /* ===== الاتصال ===== */
  const api = {
    async feed(tab) { if (isDemo()) return DEMO.filter(x => !tab || x.tab === tab || (tab === "breaking" && ["critical", "high"].includes(x.level))); return V9.api().rfeed(tab === "breaking" ? null : tab, 50).then(xs => tab === "breaking" ? xs.filter(x => ["critical", "high"].includes(x.level)) : xs); },
    async analysts() { if (isDemo()) return { rank: [], consensus: [], days: 30, min_sample: 5 }; return V9.api().ranalysts(30, 5); },
    async admin(p) { if (isDemo()) return DEMO_ADMIN(p); return V9.api().radmin(p); },
  };

  /* ===== الشكل ===== */
  const css = `.vxr-tabs{display:flex;gap:6px;overflow-x:auto;padding:2px 2px 6px;scrollbar-width:thin;-webkit-overflow-scrolling:touch}
  .vxr-tabs button{flex:0 0 auto;display:flex;gap:6px;align-items:center;background:var(--panel,#111);border:1px solid var(--line,#2a2a2a);color:var(--muted,#aaa);border-radius:99px;padding:8px 14px;font:inherit;font-size:13px;cursor:pointer;white-space:nowrap}
  .vxr-tabs button.on{background:var(--accent-bg,rgba(212,175,55,.14));border-color:var(--accent,#D4AF37);color:var(--accent,#D4AF37);font-weight:700}
  .vxr-list{display:grid;gap:10px}.vxr-it{display:grid;gap:6px;padding:14px 16px}.vxr-h{display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap}
  .vxr-t{font-size:16px;font-weight:800;line-height:1.5;margin:0}.vxr-s{margin:0;color:var(--muted,#aaa);font-size:14px;line-height:1.7}
  .vxr-m{display:flex;gap:6px;flex-wrap:wrap}.vxr-m span{font-size:12px;border:1px solid var(--line,#2a2a2a);border-radius:99px;padding:2px 9px;color:var(--muted,#aaa)}
  .vxr-f{display:flex;gap:10px;flex-wrap:wrap;align-items:center;font-size:12px;color:var(--muted,#999)}.vxr-f a{color:var(--accent,#D4AF37)}
  .vxr-sc{margin:2px 0 0;padding-inline-start:18px;font-size:13px;color:var(--muted,#aaa)}.vxr-warn{color:#f0a040;font-size:12px;font-weight:700}
  .vxr-empty{padding:18px}.vxr-grid2{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(280px,1fr))}
  .vxr-tbl{width:100%;border-collapse:collapse;font-size:13px}.vxr-tbl th,.vxr-tbl td{padding:8px 6px;border-bottom:1px solid var(--line,#222);text-align:start}
  .vxr-adm label{display:flex;gap:8px;align-items:center;font-size:13px}.vxr-adm input[type=text],.vxr-adm input[type=number]{background:var(--panel-2,#0c0c0c);border:1px solid var(--line,#2a2a2a);color:inherit;border-radius:8px;padding:6px 8px;font:inherit;width:100%}
  .vxr-kill{background:#3a0d12;border:1px solid #f0606f;color:#ffb3bb;border-radius:10px;padding:10px 14px;font:inherit;font-weight:800;cursor:pointer}
  .vxr-ok{color:#22c687}.vxr-bad{color:#f0606f}.vxr-prev{white-space:pre-wrap;font-size:13px;line-height:1.7;background:var(--panel-2,#0c0c0c);border:1px solid var(--line,#222);border-radius:10px;padding:10px;max-height:260px;overflow:auto}
  @media (max-width:560px){.vxr-t{font-size:15px}.vxr-it{padding:12px}}`;
  function ensureCss() { if (document.getElementById("vxrCss")) return; const s = document.createElement("style"); s.id = "vxrCss"; s.textContent = css; document.head.appendChild(s); }

  /* ===== التبويبات حول القسم الموجود ===== */
  let cur = "status";
  const orig = V9.rPage.bind(V9);
  V9.rPage = async function () {
    ensureCss();
    const view = document.getElementById("v9RdView"), body = document.getElementById("v9RdBody"); if (!view || !body) return orig();
    let bar = document.getElementById("vxrTabs"), pane = document.getElementById("vxrPane");
    if (!bar) {
      bar = document.createElement("nav"); bar.id = "vxrTabs"; bar.className = "vxr-tabs"; bar.setAttribute("role", "tablist"); bar.setAttribute("aria-label", "تبويبات رادار السوق");
      bar.innerHTML = TABS.map(([k, i, t]) => `<button type="button" role="tab" data-k="${k}" aria-selected="${k === cur}" class="${k === cur ? "on" : ""}"><span aria-hidden="true">${i}</span><span>${e(t)}</span></button>`).join("");
      view.insertBefore(bar, body);
      pane = document.createElement("div"); pane.id = "vxrPane"; pane.className = "v3-wrap"; pane.hidden = true; view.appendChild(pane);
      bar.addEventListener("click", ev => { const b = ev.target.closest("[data-k]"); if (b) show(b.dataset.k); });
    }
    return show(cur);
  };
  async function show(k) {
    cur = k; const bar = document.getElementById("vxrTabs"), body = document.getElementById("v9RdBody"), pane = document.getElementById("vxrPane");
    bar.querySelectorAll("button").forEach(b => { const on = b.dataset.k === k; b.classList.toggle("on", on); b.setAttribute("aria-selected", on); });
    if (k === "status") { pane.hidden = true; body.hidden = false; return orig(); }
    body.hidden = true; pane.hidden = false; pane.innerHTML = `<div class="panel label">جاري التحميل…</div>`;
    try { pane.innerHTML = head(k) + await (R[k] || R.news)(k); } catch (err) { pane.innerHTML = head(k) + `<div class="panel down">${e(V9.err ? V9.err(err) : err.message)}</div>`; }
    if (typeof isAdminUser === "function" && isAdminUser()) owner(pane);
  }
  const head = k => { const t = TABS.find(x => x[0] === k); return `<div class="panel v3-hdr"><div class="v3-ttl"><span class="v3-logo">${t[1]}</span><div><h2>${e(t[2])}${isDemo() ? ' <span class="v9-st side">وضع تجريبي</span>' : ""}</h2><p>${e(INTRO[k] || "")}</p></div></div></div>`; };
  const INTRO = {
    breaking: "الأخبار المؤكدة اللي ممكن تحرك السوق الحين. «عاجل» بس للقرار الرسمي أو المؤكد من أكثر من مصدر.",
    world: "أهم الأخبار الاقتصادية العالمية، مترجمة وملخّصة مع رابط المصدر الأصلي.",
    trump: "تصريحات ترامب اللي تخص الرسوم والصين وروسيا وإيران والفيدرالي والدولار والنفط والذهب. الترجمة بتصرّف والنص الأصلي هو المرجع.",
    gold: "كل خبر يخص الذهب، وحركة السعر من أسعار المنصة.",
    ru_analysts: "ملخص بكلماتنا لتحليلات قنوات روسية عامة، مع اسم القناة والرابط. التوقع ينحفظ قبل النتيجة.",
    global_analysts: "تحليلات عامة مسموح استخدامها. مرحلة أولى: ماكو مصدر عالمي مجاني مفتوح للتوصيات بعد.",
    whales: "صافي مراكز المضاربين الكبار من تقرير CFTC الأسبوعي (COT).",
    central_banks: "قرارات وبيانات البنوك المركزية من مصادرها الرسمية.",
    ranking: "ترتيب المحللين من توقعات محفوظة قبل النتيجة: الصافي، التراجع، العدد، نسبة النجاح، وحجم العينة.",
    ai_analysis: "قراءة للأخبار: الأسواق اللي ممكن تتأثر وسيناريوهات «إذا… ممكن…» بدون جزم بالاتجاه.",
    calendar: "مواعيد البيانات المهمة بتوقيت بغداد.",
  };

  /* ===== محتوى التبويبات ===== */
  function card(x) {
    const L = LV[x.level] || LV.general, warn = ["unverified", "rumor"].includes(x.verify);
    return `<article class="panel vxr-it"><div class="vxr-h"><span class="v9-st ${L[2]}">${L[0]} ${e(L[1])}</span><span class="label">${e(VF[x.verify] || "")}${x.n_sources > 1 ? ` · <bdi>${x.n_sources}</bdi> مصادر` : ""}</span></div>
      <h3 class="vxr-t">${e(x.title)}</h3>${x.summary_ar ? `<p class="vxr-s">${e(x.summary_ar)}</p>` : ""}${x.untranslated ? `<p class="label">بانتظار الترجمة (النص الأصلي)</p>` : ""}
      ${warn ? `<span class="vxr-warn">⚠️ ${e(VF[x.verify])}</span>` : ""}
      ${(x.markets || []).length ? `<div class="vxr-m" aria-label="الأسواق التي قد تتأثر">${x.markets.map(m => `<span>${e(MK[m] || m)}</span>`).join("")}</div>` : ""}
      ${(x.scenarios || []).length ? `<ul class="vxr-sc">${x.scenarios.map(s => `<li>${e(s)}</li>`).join("")}</ul>` : ""}
      <div class="vxr-f"><span>🕐 <bdi dir="ltr">${e(bgd(x.date))}</bdi> بغداد</span><span>${e(x.source_name || "")}</span><a href="${e(x.link)}" target="_blank" rel="noopener nofollow">🔗 المصدر الأصلي</a>
      <button type="button" class="v9-lnk" data-share="${e(x.title)}">📤 شارك</button></div></article>`;
  }
  const empty = (t, p) => `<div class="panel vxr-empty"><h3 style="margin:0 0 6px;font-size:15px">${e(t)}</h3><p class="label" style="margin:0">${e(p)}</p></div>`;
  const R = {
    async news(k) { const xs = await api.feed(k); return xs.length ? `<div class="vxr-list">${xs.map(card).join("")}</div>` : empty("ما أكو أخبار بهذا التبويب الحين", "الرادار يحدّث المصادر كل بضع دقائق. أول ما ينزل خبر مؤكد يطلع هنا."); },
    async ai_analysis() { const xs = (await api.feed(null)).filter(x => (x.scenarios || []).length || x.level === "analysis"); return xs.length ? `<div class="vxr-list">${xs.map(card).join("")}</div>` : empty("ماكو قراءات الحين", "القراءة تنكتب للأخبار ذات التأثير المرتفع بس."); },
    async global_analysts() { return empty("قيد الإضافة", "ما لگينا مصدر عالمي مجاني يسمح بإعادة استخدام توصياته. نضيف مصدر بس إذا شروطه تسمح. التحليلات الروسية متوفرة بتبويبها."); },
    async ranking() {
      const d = await api.analysts(), rows = d.rank || [];
      const tbl = rows.length ? `<table class="vxr-tbl"><thead><tr><th>المحلل</th><th>العدد</th><th>النجاح</th><th>الصافي</th><th></th></tr></thead><tbody>${rows.map(r => `<tr><td>${e(r.analyst)}</td><td><bdi>${r.n}</bdi></td><td><bdi>${r.win_rate}%</bdi></td><td class="${r.net >= 0 ? "up" : "down"}"><bdi dir="ltr">${r.net}</bdi></td><td>${r.small ? '<span class="label">عينة صغيرة</span>' : ""}</td></tr>`).join("")}</tbody></table>`
        : empty("لسه ما أكو عينة كافية", `الترتيب يحتاج توقعات انتهت صلاحيتها وانقيّمت. أقل عدد للدخول بالترتيب: ${d.min_sample || 5}.`);
      const cons = (d.consensus || []).map(c => `<div class="v2-t"><span>${e(c.asset)}</span><b class="num">${c.n}</b><small>🟢 ${c.up} · 🔴 ${c.down} · 🟡 ${c.wait}</small></div>`).join("");
      return `<section class="panel"><h3 class="v9-h3">🏆 آخر ${d.days || 30} يوم</h3>${tbl}<p class="label">التوافق ما يضمن نجاح الصفقة. الأرقام من توقعات انحفظت قبل النتيجة، والتعديل اللاحق ينحفظ كنسخة جديدة بدون حذف الأصل.</p></section>${cons ? `<div class="v3-sum">${cons}</div>` : ""}`;
    },
    async whales() {
      let c = null; try { c = await BR.cot(); } catch (_) {}
      const g = Array.isArray(c) ? c.filter(x => /XAU|GOLD/i.test(x.asset || x.code || "")) : (c && (c.XAU || c.gold)) ? [].concat(c.XAU || c.gold) : [];
      if (!g.length) return empty("ما وصل تقرير COT بعد", "التقرير يصدر كل جمعة من CFTC ويتحدث تلقائياً.");
      const s = [...g].sort((a, b) => String(a.report_date).localeCompare(String(b.report_date))), L = s[s.length - 1], P = s[s.length - 2], ch = P ? L.net_nc - P.net_nc : 0;
      return `<div class="v3-sum"><div class="v2-t"><span>صافي مراكز المضاربين الكبار · الذهب</span><b class="num">${(+L.net_nc).toLocaleString("en-US")}</b><small>تقرير <bdi dir="ltr">${e(L.report_date)}</bdi></small></div>
        <div class="v2-t"><span>التغير الأسبوعي</span><b class="num ${ch >= 0 ? "up" : "down"}">${ch >= 0 ? "+" : ""}${ch.toLocaleString("en-US")}</b><small>شراء <bdi>${(+L.long_nc).toLocaleString("en-US")}</bdi> · بيع <bdi>${(+L.short_nc).toLocaleString("en-US")}</bdi></small></div></div>
        <section class="panel">${V9.spark ? V9.spark(s.map(x => +x.net_nc), "#D4AF37") : ""}<p class="label">المصدر: CFTC · Commitments of Traders. الرقم يوصف مراكز الأسبوع الماضي، مو توصية.</p></section>`;
    },
    async calendar() {
      let ev = []; try { const a = new Date(), b = new Date(Date.now() + 7 * 864e5); ev = isDemo() ? DEMO_CAL : await BR.econ(a.toISOString(), b.toISOString()); } catch (_) {}
      ev = (ev || []).filter(x => !x.impact || x.impact === "High").slice(0, 40);
      return ev.length ? `<section class="panel"><table class="vxr-tbl"><thead><tr><th>الوقت (بغداد)</th><th>الحدث</th><th>المتوقع</th><th>السابق</th></tr></thead><tbody>${ev.map(x => `<tr><td><bdi dir="ltr">${e(bgd(x.at))}</bdi></td><td>${e(x.title_ar || x.title)} <span class="label">${e(x.country || "")}</span></td><td><bdi dir="ltr">${e(x.forecast || "—")}</bdi></td><td><bdi dir="ltr">${e(x.previous || "—")}</bdi></td></tr>`).join("")}</tbody></table></section>`
        : empty("ماكو أحداث مهمة بالأيام الجاية", "التقويم يتحدث تلقائياً من نظام الأخبار الموجود.");
    },
  };
  document.addEventListener("click", async ev => {
    const b = ev.target.closest("[data-share]"); if (!b) return;
    const text = b.dataset.share + "\n📡 رادار السوق · فيكسورا", url = "https://t.me/vexoranews123";
    try { if (navigator.share) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(text + "\n" + url); V9.toast && V9.toast("انسخ الخبر مع رابط القناة"); } } catch (_) {}
  });

  /* ===== لوحة المالك ===== */
  async function owner(pane) {
    const box = document.createElement("section"); box.className = "panel vxr-adm"; box.id = "vxrAdm"; pane.appendChild(box);
    let s; try { s = await api.admin({ a: "status" }); } catch (err) { box.innerHTML = `<p class="down">${e(err.message)}</p>`; return; }
    const c = s.cfg || {}, on = k => c[k] === "1";
    box.innerHTML = `<h3 class="v9-h3">⚙️ لوحة المالك · رادار السوق</h3>
      <div class="vxr-h"><button type="button" class="vxr-kill" data-a="stop">⛔ إيقاف فوري لكل النشر</button>
        <span class="label">النشر: <b class="${on("radar_publish") ? "vxr-ok" : "vxr-bad"}">${on("radar_publish") ? "شغّال" : "موقوف"}</b> · الجلب: <b>${on("radar_on") ? "شغّال" : "موقوف"}</b> · الترجمة: <b>${on("radar_tr_on") ? "شغّالة" : "موقوفة"}</b> · انرسل اليوم <bdi>${s.sent_today || 0}</bdi>/<bdi>${e(c.radar_daily_max || "12")}</bdi> · كلفة الترجمة هذا الشهر <bdi dir="ltr">$${(+s.cost_month || 0).toFixed(2)}</bdi> من <bdi dir="ltr">$${e(c.radar_ai_month_usd || "3")}</bdi></span></div>
      <div class="vxr-grid2" style="margin-top:10px">
        <div style="display:grid;gap:8px">${[["radar_on", "الجلب والمعالجة"], ["radar_tr_on", "الترجمة بالذكاء الاصطناعي (تصرف)"], ["radar_publish", "النشر بالقناة"], ["radar_img", "صورة مع كل منشور"]].map(([k, t]) => `<label><input type="checkbox" data-cfg="${k}" ${on(k) ? "checked" : ""}> ${e(t)}</label>`).join("")}</div>
        <div style="display:grid;gap:8px">${[["radar_chat", "القناة (مثل @vexoranews123)"], ["radar_test_chat", "قناة التجربة"], ["radar_daily_max", "حد المنشورات باليوم"], ["radar_quiet", "ساعات الهدوء (بغداد) مثل 00:30-08:30"], ["radar_ai_month_usd", "سقف كلفة الترجمة بالشهر ($)"]].map(([k, t]) => `<label style="display:grid;gap:4px"><span class="label">${e(t)}</span><input type="text" data-cfgv="${k}" value="${e(c[k] || "")}"></label>`).join("")}
          <button type="button" class="v9-lnk" data-a="savecfg">💾 حفظ الإعدادات</button></div></div>
      <h4 class="v9-h3">📝 بانتظار المراجعة (<bdi>${(s.queue || []).length}</bdi>)</h4>
      ${(s.queue || []).length ? (s.queue || []).map(p => `<div class="panel" style="padding:10px;display:grid;gap:6px"><div class="vxr-h"><b>${e(p.kind)} · ${e(p.status)}</b><span class="label"><bdi dir="ltr">${e(bgd(p.created_at))}</bdi></span></div><div class="vxr-prev">${e(p.body).replace(/&lt;(\/?)(b|i|code|blockquote)&gt;/g, "<$1$2>").replace(/&lt;a href=&quot;[^&]*&quot;&gt;|&lt;\/a&gt;/g, "")}</div>${p.reason ? `<span class="label">${e(p.reason)}</span>` : ""}<div class="vxr-h"><button type="button" class="v9-lnk" data-post="approve" data-id="${p.id}">✅ موافقة</button><button type="button" class="v9-lnk" data-post="reject" data-id="${p.id}">✖ رفض</button></div></div>`).join("") : `<p class="label">ماكو منشورات بانتظار المراجعة.</p>`}
      <h4 class="v9-h3">📡 المصادر</h4>
      <div style="overflow-x:auto"><table class="vxr-tbl"><thead><tr><th>المصدر</th><th>الحالة</th><th>آخر نجاح</th><th>السرعة</th><th>مفعّل</th></tr></thead><tbody>
      ${(s.sources || []).map(x => `<tr><td>${e(x.name)} <span class="label">${e(x.grp)}</span></td><td class="${x.status === "ok" ? "vxr-ok" : "vxr-bad"}">${e(x.status)}${x.http ? ` <bdi>${x.http}</bdi>` : ""}${x.last_err ? `<br><span class="label">${e(x.last_err)}</span>` : ""}</td><td><bdi dir="ltr">${x.last_ok_at ? e(bgd(x.last_ok_at)) : "—"}</bdi></td><td><bdi dir="ltr">${x.last_ms != null ? x.last_ms + " ms" : "—"}</bdi></td>
        <td>${x.use_mode === "blocked" ? '<span class="label">محجوب</span>' : `<input type="checkbox" data-src="${e(x.key)}" ${x.enabled ? "checked" : ""} aria-label="تفعيل ${e(x.name)}">`}</td></tr>`).join("")}</tbody></table></div>
      <h4 class="v9-h3">🚫 أخبار مرفوضة وأسبابها</h4>
      ${(s.rejected || []).slice(0, 15).map(x => `<p class="label" style="margin:2px 0">${e(x.title)} — <b>${e(x.reason)}</b> <span>(${e(x.source)})</span></p>`).join("") || `<p class="label">ماكو.</p>`}
      <h4 class="v9-h3">📈 الإحصائيات المتوفرة</h4>
      <p class="label">المتوفر فعلياً: المنشورات المرسلة، أداء المصادر وسرعتها، زيارات الموقع وتسجيلاته من روابط التتبع (utm_medium=radar) عبر نظام التتبع الموجود، وعدد المنضمين لكل رابط دعوة. غير متوفر من بوت تيليجرام: عدد المشاهدات وإعادة التوجيه لكل منشور والمغادرين — يحتاج حساب مستخدم (MTProto) أو لوحة Telegram نفسها.</p>`;
    box.addEventListener("click", async ev => {
      const b = ev.target.closest("[data-a],[data-post]"); if (!b) return; b.disabled = true;
      try {
        if (b.dataset.a === "stop") { if (!confirm("إيقاف كل النشر فوراً؟")) { b.disabled = false; return; } await api.admin({ a: "stop" }); }
        else if (b.dataset.a === "savecfg") { const cfg = {}; box.querySelectorAll("[data-cfg]").forEach(i => cfg[i.dataset.cfg] = i.checked ? "1" : "0"); box.querySelectorAll("[data-cfgv]").forEach(i => cfg[i.dataset.cfgv] = i.value.trim()); await api.admin({ a: "cfg", cfg }); }
        else if (b.dataset.post) await api.admin({ a: "post", do: b.dataset.post, id: +b.dataset.id });
        V9.toast && V9.toast("✓ انحفظ"); show(cur);
      } catch (err) { V9.toast ? V9.toast(err.message, true) : alert(err.message); b.disabled = false; }
    });
    box.addEventListener("change", async ev => { const i = ev.target.closest("[data-src]"); if (!i) return; try { await api.admin({ a: "source", key: i.dataset.src, enabled: i.checked }); } catch (err) { i.checked = !i.checked; V9.toast && V9.toast(err.message, true); } });
  }

  /* ===== عينة الوضع التجريبي: عناوين حقيقية ليوم 2026-12-17 (ترجمة وتلخيص بكلماتنا) ===== */
  const D = (h, m) => `2026-12-17T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00Z`;
  const DEMO = [
    { tab: "central_banks", level: "critical", verify: "official", n_sources: 3, title: "البنك المركزي الأوروبي يرفع الفائدة ويلحق بالفيدرالي", summary_ar: "القرار جاء بعد تثبيت بنك إنجلترا للفائدة عند 4% بتصويت متقارب.", link: "https://www.ecb.europa.eu/press/pr/html/index.en.html", date: D(13, 15), source_name: "ECB", markets: ["eur", "usd", "gold"], scenarios: ["إذا فهم السوق القرار تشديداً أكثر من المتوقع: ممكن يقوى اليورو ويضغط على الذهب.", "إذا فُهم حذراً: ممكن يرجع الضغط على الدولار."] },
    { tab: "central_banks", level: "high", verify: "official", n_sources: 2, title: "بنك إنجلترا يثبت الفائدة عند 4% بتصويت متقارب", summary_ar: "التثبيت جاء عكس توقعات الرفع، والرفع ممكن بشهر شباط حسب التغطية.", link: "https://www.bankofengland.co.uk/monetary-policy-summary-and-minutes/2026/december-2026", date: D(12, 0), source_name: "Bank of England", markets: ["gbp", "usd"], scenarios: [] },
    { tab: "world", level: "high", verify: "reported", n_sources: 1, title: "طلبات إعانة البطالة الأمريكية 181 ألف مقابل 195 ألف متوقع", summary_ar: "أقل من المتوقع، ومؤشر فيلادلفيا للأعمال جاء أضعف بكثير (2.3 مقابل 12).", link: "https://www.forexlive.com/", date: D(13, 30), source_name: "ForexLive", markets: ["usd", "gold", "us_indices"], scenarios: [] },
    { tab: "gold", level: "medium", verify: "reported", n_sources: 1, title: "الذهب يرتفع قليلاً مع تراجع الدولار وصعود الأسهم", summary_ar: "تحرك محدود قبل قرارات البنوك المركزية الأوروبية.", link: "https://www.investing.com/", date: D(11, 12), source_name: "Investing.com", markets: ["gold", "usd"], scenarios: [] },
    { tab: "world", level: "medium", verify: "reported", n_sources: 1, title: "النفط يواصل الصعود بعد هجمات على ناقلات بالشرق الأوسط", summary_ar: "مخاوف الإمدادات تعود للواجهة.", link: "https://www.investing.com/", date: D(13, 30), source_name: "Investing.com", markets: ["oil", "gold"], scenarios: [] },
    { tab: "trump", level: "medium", verify: "reported", n_sources: 1, title: "ترامب: الفيدرالي نزّل الأسهم 1500 نقطة وسياسته بالفائدة «جنون»", summary_ar: "طالب بخفض الفائدة. (منشور 10 كانون الأول)", link: "https://trumpstruth.org/", date: "2026-12-10T19:12:15Z", source_name: "Trump's Truth", markets: ["usd", "us_indices", "gold"], trump_topics: ["fed", "rates"], scenarios: [] },
    { tab: "ru_analysts", level: "analysis", verify: "unverified", n_sources: 1, title: "قناة SOLFER: الذهب عند أدنى مستوى بسنة تحت ضغط الدولار", summary_ar: "ربطت النزول بتوقعات رفع أسرع للفائدة الأمريكية. (منشور 18 تشرين الثاني)", link: "https://t.me/solfergroup/307", date: "2026-11-18T09:06:31Z", source_name: "SOLFER Аналитика", markets: ["gold", "usd"], scenarios: [] },
  ];
  const DEMO_CAL = [{ title: "BOJ Policy Rate", title_ar: "قرار فائدة بنك اليابان", country: "JPY", at: "2026-12-18T03:30:00Z", forecast: "<1.50%", previous: "<1.25%", impact: "High" }];
  const DEMO_ADMIN = p => p.a === "status" ? { cfg: { radar_on: "0", radar_publish: "0", radar_tr_on: "0", radar_daily_max: "12", radar_ai_month_usd: "3", radar_channel_link: "https://t.me/vexoranews123" }, sources: [], queue: [], rejected: [], runs: [], sent_today: 0, cost_month: 0 } : { ok: true };
})();
