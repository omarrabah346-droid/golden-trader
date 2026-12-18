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
    async growth(d) { if (isDemo()) return DEMO_GROWTH; const a = V9.api(); return a.rgrowth ? a.rgrowth(d) : null; },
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
  @media (max-width:560px){.vxr-t{font-size:15px}.vxr-it{padding:12px}}
  .vxr-hero{display:grid;grid-template-columns:auto 1fr;gap:14px;align-items:center;padding:12px 14px;margin-bottom:8px;overflow:hidden}
  .vxr-radar{position:relative;width:64px;height:64px;border-radius:50%;border:2px solid var(--accent,#D4AF37);background:radial-gradient(circle,rgba(212,175,55,.10) 0 30%,transparent 31% 58%,rgba(212,175,55,.10) 59% 60%,transparent 61%);overflow:hidden;flex:none}
  .vxr-radar i{position:absolute;inset:0;border-radius:50%;background:conic-gradient(from 0deg,rgba(212,175,55,.55),rgba(212,175,55,0) 70deg,transparent 360deg);animation:vxrSweep 3.2s linear infinite}
  .vxr-radar b{position:absolute;width:7px;height:7px;border-radius:50%;background:#22c687;top:22%;inset-inline-start:62%;box-shadow:0 0 8px #22c687;animation:vxrBlip 3.2s ease-in-out infinite}
  @keyframes vxrSweep{to{transform:rotate(360deg)}}@keyframes vxrBlip{0%,60%,100%{opacity:.2}70%{opacity:1}}
  .vxr-hero-b{display:grid;gap:8px;min-width:0}
  .vxr-tick{overflow:hidden;white-space:nowrap;border:1px solid var(--line,#2a2a2a);border-radius:10px;padding:6px 0;background:var(--panel-2,#0c0c0c);mask-image:linear-gradient(90deg,transparent,#000 6%,#000 94%,transparent)}
  .vxr-tick-in{display:inline-flex;gap:28px;padding-inline-start:100%;animation:vxrTick 38s linear infinite}.vxr-tick:hover .vxr-tick-in{animation-play-state:paused}
  .vxr-tick-in span{font-size:13px;font-weight:700}.vxr-tick-in .c{color:#f0606f}.vxr-tick-in .h{color:#f0a040}
  @keyframes vxrTick{to{transform:translateX(100%)}}
  .vxr-sess{display:flex;gap:6px;flex-wrap:wrap}.vxr-sess span{font-size:12px;border:1px solid var(--line,#2a2a2a);border-radius:99px;padding:2px 10px;display:inline-flex;gap:6px;align-items:center}
  .vxr-sess i{width:8px;height:8px;border-radius:50%;background:#555}.vxr-sess .on i{background:#22c687;box-shadow:0 0 6px #22c687}
  .vxr-cd{font-size:13px;color:var(--muted,#aaa)}.vxr-cd b{color:var(--accent,#D4AF37);font-variant-numeric:tabular-nums}
  .vxr-flt{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0 10px}.vxr-flt button{font:inherit;font-size:12px;background:var(--panel,#111);border:1px solid var(--line,#2a2a2a);color:var(--muted,#aaa);border-radius:99px;padding:4px 11px;cursor:pointer}
  .vxr-flt button.on{border-color:var(--accent,#D4AF37);color:var(--accent,#D4AF37)}.vxr-flt .sep{width:1px;background:var(--line,#2a2a2a);margin:0 4px}
  .vxr-it.img{grid-template-columns:168px 1fr;gap:12px}.vxr-it.img>.vxr-img{grid-row:1/span 9}.vxr-img{width:100%;aspect-ratio:16/10;object-fit:cover;border-radius:10px;background:#111;display:block}
  .vxr-it.img>*:not(.vxr-img){grid-column:2}
  @media (max-width:560px){.vxr-it.img{grid-template-columns:1fr}.vxr-it.img>*:not(.vxr-img){grid-column:1}.vxr-it.img>.vxr-img{grid-row:auto}}
  .vxr-tl{position:relative;display:grid;gap:10px;padding-inline-start:22px;border-inline-start:2px solid var(--line,#2a2a2a);margin:6px 6px 14px}
  .vxr-tl div{position:relative;font-size:13px}.vxr-tl div:before{content:"";position:absolute;inset-inline-start:-29px;top:5px;width:12px;height:12px;border-radius:50%;background:var(--panel,#111);border:2px solid var(--accent,#D4AF37)}
  .vxr-tl .past{opacity:.55}.vxr-tl .now{color:#22c687;font-weight:800}.vxr-tl .now:before{background:#22c687;border-color:#22c687}
  .vxr-beat{color:#22c687;font-weight:800}.vxr-miss{color:#f0606f;font-weight:800}
  .vxr-kinds{display:grid;gap:6px;grid-template-columns:repeat(auto-fill,minmax(210px,1fr))}.vxr-kinds label{border:1px solid var(--line,#222);border-radius:10px;padding:6px 8px;justify-content:space-between}
  .vxr-pv{display:grid;grid-template-columns:minmax(0,320px) 1fr;gap:12px;align-items:start}.vxr-pv [data-svg] svg{width:100%;height:auto;border-radius:10px;display:block}
  .vxr-pv textarea{width:100%;min-height:150px;background:var(--panel-2,#0c0c0c);color:inherit;border:1px solid var(--line,#2a2a2a);border-radius:10px;padding:8px;font:inherit;font-size:13px}
  @media (max-width:700px){.vxr-pv{grid-template-columns:1fr}}
  .vxr-kpi{display:grid;gap:8px;grid-template-columns:repeat(auto-fill,minmax(120px,1fr))}.vxr-kpi div{border:1px solid var(--line,#222);border-radius:12px;padding:8px 10px}.vxr-kpi b{display:block;font-size:20px}.vxr-kpi small{color:var(--muted,#aaa)}
  @media (prefers-reduced-motion:reduce){.vxr-radar i,.vxr-radar b,.vxr-tick-in{animation:none}.vxr-tick-in{padding-inline-start:0}}`;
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
      const hero = document.createElement("div"); hero.id = "vxrHero"; view.insertBefore(hero, bar); heroInit(hero);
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
  function card(x, img) {
    if (!img || typeof img !== "object") img = null;   // map(card) يمرر رقم العنصر
    const L = LV[x.level] || LV.general, warn = ["unverified", "rumor"].includes(x.verify);
    return `<article class="panel vxr-it${img ? " img" : ""}" data-rg="${e(regionOf(x))}" data-lv="${e(x.level || "general")}">${img ? `<img class="vxr-img" src="${e(img.src)}" alt="" loading="lazy" decoding="async" width="480" height="300" title="صورة توضيحية للموضوع: ${e(img.credit)}">` : ""}<div class="vxr-h"><span class="v9-st ${L[2]}">${L[0]} ${e(L[1])}</span><span class="label">${e(VF[x.verify] || "")}${x.n_sources > 1 ? ` · <bdi>${x.n_sources}</bdi> مصادر` : ""}</span></div>
      <h3 class="vxr-t">${e(x.title)}</h3>${x.summary_ar ? `<p class="vxr-s">${e(x.summary_ar)}</p>` : ""}${x.untranslated ? `<p class="label">بانتظار الترجمة (النص الأصلي)</p>` : ""}
      ${warn ? `<span class="vxr-warn">⚠️ ${e(VF[x.verify])}</span>` : ""}
      ${(x.markets || []).length ? `<div class="vxr-m" aria-label="الأسواق التي قد تتأثر">${x.markets.map(m => `<span>${e(MK[m] || m)}</span>`).join("")}</div>` : ""}
      ${(x.scenarios || []).length ? `<ul class="vxr-sc">${x.scenarios.map(s => `<li>${e(s)}</li>`).join("")}</ul>` : ""}
      <div class="vxr-f"><span>🕐 <bdi dir="ltr">${e(bgd(x.date))}</bdi> بغداد</span><span>${e(x.source_name || "")}</span><a href="${e(x.link)}" target="_blank" rel="noopener nofollow">🔗 المصدر الأصلي</a>
      <button type="button" class="v9-lnk" data-share="${e(x.title)}">📤 شارك</button></div></article>`;
  }
  const empty = (t, p) => `<div class="panel vxr-empty"><h3 style="margin:0 0 6px;font-size:15px">${e(t)}</h3><p class="label" style="margin:0">${e(p)}</p></div>`;
  const R = {
    async news(k) { const xs = await api.feed(k), bl = await bgList(); return xs.length ? filters(xs) + `<div class="vxr-list" id="vxrList">${xs.map(x => card(x, thumbFor(x, bl))).join("")}</div>` : empty("ما أكو أخبار بهذا التبويب الحين", "الرادار يحدّث المصادر كل بضع دقائق. أول ما ينزل خبر مؤكد يطلع هنا."); },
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
      return ev.length ? timeline(ev) + `<section class="panel"><div style="overflow-x:auto"><table class="vxr-tbl"><thead><tr><th>الوقت (بغداد)</th><th>الحدث</th><th>الفعلي</th><th>المتوقع</th><th>السابق</th></tr></thead><tbody>${ev.map(x => `<tr><td><bdi dir="ltr">${e(bgd(x.at))}</bdi></td><td>${e(x.title_ar || x.title)} <span class="label">${e(x.country || "")}</span></td><td>${actualCell(x)}</td><td><bdi dir="ltr">${e(x.forecast || "—")}</bdi></td><td><bdi dir="ltr">${e(x.previous || "—")}</bdi></td></tr>`).join("")}</tbody></table></div></section>`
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
    await owner3(box, s);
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

  /* ===== المرحلة 3: رادار متحرك + شريط العاجل + حالة الأسواق + عداد الخبر القادم ===== */
  const MKTS = [["سيدني", "Australia/Sydney", 7, 16], ["طوكيو", "Asia/Tokyo", 9, 18], ["لندن", "Europe/London", 8, 17], ["نيويورك", "America/New_York", 8, 17]];
  function sessions(now = new Date()) {
    return MKTS.map(([ar, tz, o, c]) => { const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", weekday: "short", hour12: false }).formatToParts(now).map(x => [x.type, x.value]));
      const m = (+p.hour % 24) * 60 + +p.minute, wk = p.weekday === "Sat" || p.weekday === "Sun"; return { ar, open: !wk && m >= o * 60 && m < c * 60 }; });
  }
  let cdTimer = null;
  async function heroInit(el) {
    let xs = [], ev = []; try { xs = (await api.feed(null)).filter(x => ["critical", "high"].includes(x.level)).slice(0, 8); } catch (_) {}
    try { const a = new Date(), b = new Date(Date.now() + 2 * 864e5); ev = isDemo() ? DEMO_CAL : await BR.econ(a.toISOString(), b.toISOString()); } catch (_) {}
    const nx = (ev || []).filter(x => (!x.impact || x.impact === "High") && Date.parse(x.at) > (isDemo() ? Date.parse(DEMO_NOW) : Date.now())).sort((a, b) => Date.parse(a.at) - Date.parse(b.at))[0];
    const tick = xs.length ? xs.map(x => `<span class="${x.level === "critical" ? "c" : "h"}">${x.level === "critical" ? "🔴" : "🟠"} ${e(x.title)}</span>`).join("") : `<span>ماكو أخبار عاجلة الحين</span>`;
    el.innerHTML = `<section class="panel vxr-hero" aria-label="رادار السوق: لمحة سريعة"><div class="vxr-radar" aria-hidden="true"><i></i><b></b></div><div class="vxr-hero-b">
      <div class="vxr-tick" aria-label="شريط الأخبار العاجلة"><div class="vxr-tick-in">${tick}</div></div>
      <div class="vxr-sess" aria-label="حالة الأسواق">${sessions().map(s => `<span class="${s.open ? "on" : ""}"><i></i>${e(s.ar)} ${s.open ? "مفتوحة" : "مسكّرة"}</span>`).join("")}</div>
      ${nx ? `<div class="vxr-cd">⏳ الخبر القادم: <b>${e(nx.title_ar || nx.title)}</b> بعد <b id="vxrCd">--:--:--</b> · <bdi dir="ltr">${e(bgd(nx.at))}</bdi> بغداد</div>` : `<div class="vxr-cd">ماكو خبر عالي التأثير خلال يومين.</div>`}</div></section>`;
    clearInterval(cdTimer); if (!nx) return;
    const t0 = Date.parse(nx.at), base = isDemo() ? Date.parse(DEMO_NOW) - Date.now() : 0;
    const upd = () => { const d = Math.max(0, t0 - (Date.now() + base)), h = Math.floor(d / 36e5), m = Math.floor(d % 36e5 / 6e4), sc = Math.floor(d % 6e4 / 1e3), o = document.getElementById("vxrCd"); if (!o) return clearInterval(cdTimer); o.textContent = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sc).padStart(2, "0")}`; };
    upd(); cdTimer = setInterval(upd, 1000);
  }
  /* ===== الصور: خلفية مرخّصة حسب الموضوع (مصغّرة 480px، تحميل كسول، ملف المصادر ينجلب مرة وحدة) ===== */
  let BGL = null;
  async function bgList() { if (BGL) return BGL; try { BGL = await (await fetch("media/radar/bg/credits.json", { cache: "force-cache" })).json(); } catch (_) { BGL = []; } return BGL; }
  const BG_RULES = [["ecb", /ECB|European Central Bank|لاغارد|المركزي الأوروبي/i], ["fed", /\bFed\b|FOMC|Powell|الفيدرالي|باول/i], ["cb", /Bank of England|\bBoE\b|Bank of Japan|\bBoJ\b|بنك إنجلترا|بنك اليابان|المركزي|البنوك المركزية/i],
    ["oil", /OPEC|crude|\boil\b|النفط|أوبك/i], ["crypto", /bitcoin|crypto|بيتكوين/i], ["war", /\bwar\b|missile|Iran|Israel|Ukraine|حرب|صواريخ|إيران|إسرائيل|أوكرانيا/i], ["inflation", /CPI|inflation|التضخم/i],
    ["jobs", /payroll|jobless|unemployment|البطالة|الوظائف/i], ["usd", /dollar|DXY|Treasury|الدولار/i], ["markets", /stocks|Nasdaq|S&P|الأسهم/i]];
  const hsh = v => { let h = 2166136261; for (const c of String(v)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  function bgCatOf(x) { if (x.tab === "trump") return "trump"; const t = `${x.title} ${x.title_en || ""} ${x.summary_ar || ""}`; for (const [c, re] of BG_RULES) if (re.test(t)) return c; return x.tab === "gold" ? "gold_up" : "breaking"; }
  function thumbFor(x, list) { const pool = (list || []).filter(b => b.cat === bgCatOf(x)); if (!pool.length) return null; const b = pool[hsh(x.link || x.title) % pool.length]; return { src: "media/radar/bg/thumb/" + b.file, credit: `${b.artist} · ${b.license} · Wikimedia Commons` }; }
  /* ===== الفلترة حسب الأصل والتأثير ===== */
  const RG = { us: "🇺🇸 أمريكا", eu: "🇪🇺 أوروبا", uk: "🇬🇧 بريطانيا", ru: "🇷🇺 روسيا", cn: "🇨🇳 الصين", jp: "🇯🇵 اليابان", world: "🌍 العالم" };
  const regionOf = x => RG[x.region] ? x.region : "world";
  function filters(xs) {
    const rgs = [...new Set(xs.map(regionOf))], lvs = ["critical", "high", "medium", "analysis"].filter(l => xs.some(x => x.level === l));
    return `<div class="vxr-flt" role="group" aria-label="فلترة الأخبار"><button type="button" class="on" data-f="rg:">كل المصادر</button>${rgs.map(r => `<button type="button" data-f="rg:${r}">${e(RG[r])}</button>`).join("")}
      <span class="sep" aria-hidden="true"></span><button type="button" class="on" data-f="lv:">كل التأثيرات</button>${lvs.map(l => `<button type="button" data-f="lv:${l}">${LV[l][0]} ${e(LV[l][1])}</button>`).join("")}</div>`;
  }
  const FLT = { rg: "", lv: "" };
  document.addEventListener("click", ev => {
    const b = ev.target.closest("[data-f]"); if (!b) return; const [k, v] = b.dataset.f.split(":"); FLT[k] = v;
    b.parentElement.querySelectorAll(`[data-f^="${k}:"]`).forEach(x => x.classList.toggle("on", x === b));
    document.querySelectorAll("#vxrList > article").forEach(a => { a.hidden = (FLT.rg && a.dataset.rg !== FLT.rg) || (FLT.lv && a.dataset.lv !== FLT.lv); });
  });
  /* ===== التقويم: مخطط زمني + الفعلي مقابل المتوقع والسابق ===== */
  const num = v => parseFloat(String(v ?? "").replace(/[^\d.\-−]/g, "").replace("−", "-"));
  function actualCell(x) { if (x.actual == null || x.actual === "") return `<span class="label">لم يصدر</span>`; const a = num(x.actual), f = num(x.forecast); const c = isFinite(a) && isFinite(f) ? (a > f ? "vxr-beat" : a < f ? "vxr-miss" : "") : ""; return `<bdi dir="ltr" class="${c}">${e(x.actual)}</bdi>`; }
  function timeline(ev) {
    const now = isDemo() ? Date.parse(DEMO_NOW) : Date.now(), xs = ev.slice(0, 12); let marked = false;
    return `<section class="panel"><h3 class="v9-h3">🕐 المخطط الزمني (بتوقيت بغداد)</h3><div class="vxr-tl">${xs.map(x => { const t = Date.parse(x.at), past = t < now; let s = "";
      if (!past && !marked) { marked = true; s += `<div class="now">● الآن</div>`; }
      return s + `<div class="${past ? "past" : ""}"><bdi dir="ltr">${e(bgd(x.at))}</bdi> · ${e(x.title_ar || x.title)}${x.forecast ? ` <span class="label">المتوقع <bdi dir="ltr">${e(x.forecast)}</bdi></span>` : ""}</div>`; }).join("")}</div></section>`;
  }
  /* ===== لوحة المالك v3: الأنواع، الموافقة لكل نوع، الحد، الجدول، المعاينة والتعديل، سجل الإرسال، النمو ===== */
  const KINDS = [["breaking", "عاجل مؤكد"], ["news", "أخبار مهمة"], ["trump_said", "ماذا قال ترامب؟"], ["now", "ماذا يحدث الآن؟"], ["gold_15m", "الذهب خلال 15 دقيقة"], ["why_up", "لماذا ارتفع الذهب؟"], ["why_down", "لماذا هبط الذهب؟"],
    ["gold_today", "ماذا ينتظر الذهب اليوم؟"], ["pre_event", "قبل الخبر بـ30 دقيقة"], ["reaction", "رد فعل الأسواق"], ["vs_actual", "التوقعات مقابل الفعلي"], ["world_map", "خريطة الأسواق"], ["markets_perf", "أداء الأسواق"],
    ["week_top", "أقوى أحداث الأسبوع"], ["fact_check", "حقيقة أم شائعة؟"], ["morning", "صباح الأسواق"], ["london_open", "افتتاح لندن"], ["ny_open", "افتتاح نيويورك"], ["quiz", "سؤال/اختبار"], ["challenge", "تحدي الذهب"],
    ["pre_ny", "سؤال قبل نيويورك"], ["daily_wrap", "حصيلة اليوم"], ["weekly_wrap", "حصيلة الأسبوع"], ["next_day", "استعدادات الغد"], ["whales", "الأموال الكبيرة"]];
  const TPLS = ["breaking", "trump", "trump_said", "gold_up", "gold_down", "gold_15m", "why_up", "why_down", "gold_today", "fed", "economy", "vs_actual", "pre_event", "reaction", "now", "world_map", "markets_perf", "week_top", "week_ahead", "daily_wrap", "whales", "analysts_vs", "challenge", "fact_check"];
  const J = (v, d) => { try { return JSON.parse(v); } catch (_) { return d; } };
  let PV = null;
  async function previewSVG(p) {
    if (!p.template) return `<p class="label">منشور نصي بدون صورة.</p>`;
    try {
      if (!PV) { const m = await import("./media/radar/radar-preview.mjs"); const faces = [400, 700, 800, 900].map(w => new FontFace("Cairo", `url(media/fonts/Cairo_${{ 400: "400Regular", 700: "700Bold", 800: "800ExtraBold", 900: "900Black" }[w]}.ttf)`, { weight: String(w) }));
        await Promise.all(faces.map(f => f.load().then(x => document.fonts.add(x))));
        // القياس بعنصر SVG مخفي (نفس محرك الرسم) حتى الكلمات تنحط بمكانها بالضبط
        const ns = "http://www.w3.org/2000/svg", sv = document.createElementNS(ns, "svg"), tx = document.createElementNS(ns, "text");
        sv.setAttribute("style", "position:absolute;width:0;height:0;overflow:hidden;visibility:hidden;direction:ltr"); tx.setAttribute("font-family", "Cairo"); sv.appendChild(tx); document.body.appendChild(sv);
        PV = { m, measure: (t, { size, weight }) => { tx.setAttribute("font-size", size); tx.setAttribute("font-weight", weight); tx.textContent = t; return tx.getComputedTextLength(); } }; }
      const d = p.data || {}, b = PV.m.pickBackground({ template: p.template, text: [d.head, d.title, d.summary, d.quote].filter(Boolean).join(" "), up: d.up ?? null, key: d.bgKey || d.title || d.head || p.template });
      // الصفحة RTL: نثبّت SVG على LTR حتى مواضع الكلمات المحسوبة تطابق الخادم (resvg)
      return PV.m.renderSVG(p.template, d, "square", { measure: PV.measure, bg: { href: "media/radar/bg/thumb/" + b.file, credit: b.credit } }).replace("<svg ", '<svg direction="ltr" style="direction:ltr" ');
    } catch (err) { return `<p class="label">تعذرت معاينة الصورة: ${e(err.message)}</p>`; }
  }
  async function owner3(box, s) {
    const c = s.cfg || {}, off = new Set(J(c.radar_kinds_off, [])), auto = new Set(J(c.radar_auto_kinds, [])), sched = J(c.radar_schedule, []);
    const sec = document.createElement("div"); sec.innerHTML = `
      <h4 class="v9-h3">🛡 فصل المسارات</h4><p class="label">قناة الرادار للأخبار والمعلومات والتفاعل فقط. أي منشور فيه صفقات/توصيات/نتائج ينحجب تلقائياً، والنشر يتوقف إذا القناة مسجّلة كقناة توصيات.
        الوجهة: <b class="${s.dest_ok === false ? "vxr-bad" : "vxr-ok"}">${s.dest_ok === false ? "مرفوضة — قناة توصيات" : "سليمة"}</b></p>
      <h4 class="v9-h3">🧩 أنواع المنشورات (تشغيل/إيقاف · موافقة يدوية أو تلقائية)</h4>
      <div class="vxr-kinds">${KINDS.map(([k, t]) => `<label><span>${e(t)}</span><span style="display:flex;gap:10px"><span><input type="checkbox" data-kon="${k}" ${off.has(k) ? "" : "checked"} aria-label="تشغيل ${e(t)}"> شغّال</span><span><input type="checkbox" data-kauto="${k}" ${auto.has(k) ? "checked" : ""} aria-label="نشر تلقائي ${e(t)}"> تلقائي</span></span></label>`).join("")}</div>
      <h4 class="v9-h3">🗓 الجدول اليومي (بتوقيت بغداد) · الحد اليومي <input type="number" min="1" max="7" value="${e(c.radar_daily_max || 6)}" data-dmax style="width:64px"> منشور (العاجل المؤكد مستثنى)</h4>
      <div id="vxrSched" style="display:grid;gap:6px">${sched.map((x, i) => `<div class="vxr-h" style="justify-content:flex-start"><input type="time" value="${e(x.at)}" data-st="${i}"><select data-sk="${i}">${KINDS.map(([k, t]) => `<option value="${k}" ${k === x.kind ? "selected" : ""}>${e(t)}</option>`).join("")}</select><button type="button" class="v9-lnk" data-sdel="${i}">حذف</button></div>`).join("")}</div>
      <div class="vxr-h" style="justify-content:flex-start;margin-top:6px"><button type="button" class="v9-lnk" data-sadd>➕ فقرة</button><button type="button" class="v9-lnk" data-a="save3">💾 حفظ الأنواع والجدول</button><span class="label">افتتاح لندن/نيويورك وقبل/بعد الأخبار تنضاف تلقائياً حسب التوقيت الصيفي.</span></div>
      <h4 class="v9-h3">👁 المعاينة قبل النشر (<bdi>${(s.queue || []).length}</bdi>)</h4>
      <div id="vxrPvList" style="display:grid;gap:12px">${(s.queue || []).slice(0, 6).map(p => `<div class="panel vxr-pv" style="padding:10px" data-pid="${p.id}"><div data-svg="${p.id}"><p class="label">جاري تجهيز الصورة…</p></div>
        <div style="display:grid;gap:6px"><div class="vxr-h"><b>${e(p.kind)} · ${e(p.status)}</b><select data-tpl="${p.id}" aria-label="القالب"><option value="">بدون صورة</option>${TPLS.map(t => `<option ${t === p.template ? "selected" : ""}>${t}</option>`).join("")}</select></div>
        ${p.status === "blocked" ? `<p class="vxr-bad" style="margin:0">⛔ ${e(p.reason || "محجوب")}</p>` : ""}
        <textarea data-body="${p.id}" aria-label="نص المنشور">${e(p.body || "")}</textarea>
        <div class="vxr-h" style="justify-content:flex-start"><button type="button" class="v9-lnk" data-edit="${p.id}">💾 حفظ التعديل</button>${p.status === "draft" ? `<button type="button" class="v9-lnk" data-post="approve" data-id="${p.id}">✅ موافقة</button>` : ""}<button type="button" class="v9-lnk" data-post="reject" data-id="${p.id}">✖ رفض</button></div></div></div>`).join("") || `<p class="label">الطابور فارغ.</p>`}</div>
      <h4 class="v9-h3">🧾 سجل الإرسال والأخطاء</h4>
      ${(s.send_log || []).length ? `<div style="overflow-x:auto"><table class="vxr-tbl"><thead><tr><th>الوقت</th><th>النوع</th><th>النتيجة</th></tr></thead><tbody>${s.send_log.slice(0, 15).map(x => `<tr><td><bdi dir="ltr">${e(bgd(x.at))}</bdi></td><td>${e(x.kind || "")}</td><td class="${x.ok ? "vxr-ok" : "vxr-bad"}">${x.ok ? "انرسل" : e(x.err || "فشل")}</td></tr>`).join("")}</tbody></table></div>` : `<p class="label">ماكو محاولات إرسال بعد.</p>`}
      <h4 class="v9-h3">📈 نمو القناة (بيانات حقيقية فقط)</h4><div id="vxrGrowth"><p class="label">جاري التحميل…</p></div>`;
    box.appendChild(sec);
    for (const p of (s.queue || []).slice(0, 6)) previewSVG(p).then(svg => { const el = sec.querySelector(`[data-svg="${p.id}"]`); if (el) el.innerHTML = svg; });
    api.growth(30).then(g => { const el = sec.querySelector("#vxrGrowth"); if (!el) return; if (!g) { el.innerHTML = `<p class="label">إحصائيات النمو تحتاج تحديث قاعدة البيانات (Migration 04).</p>`; return; }
      const k = (t, v, sub) => `<div><small>${e(t)}</small><b>${e(v)}</b>${sub ? `<small>${e(sub)}</small>` : ""}</div>`, ch = (a, b) => b ? `${a >= b ? "▲" : "▼"} مقابل ${b} بالفترة السابقة` : "";
      el.innerHTML = `<div class="vxr-kpi">${k("انضموا عبر الحملات", g.joined, ch(g.compare?.this?.joined, g.compare?.prev?.joined))}${k("غادروا", g.left)}${k("صافي النمو", g.net)}${k("المشاركون بالاستطلاعات", g.poll_voters)}${k("زيارات الموقع", g.visits)}${k("تسجيلات", g.signups)}</div>
        <p class="label">أفضل المحتوى: ${(g.best_kinds || []).slice(0, 3).map(x => `${e(x.kind)} (${e(x.score)})`).join(" · ") || "ماكو بيانات كافية بعد"}</p>
        <p class="label">أوقات مقترحة: ${(g.best_hours || []).slice(0, 3).map(x => `<bdi dir="ltr">${String(x.hour).padStart(2, "0")}:00</bdi>`).join(" · ") || e(g.best_hours_note || "ماكو بيانات كافية")}</p>
        <p class="label">غير متوفر للقياس: ${(g.unavailable || []).map(e).join("، ")}.</p>`; }).catch(err => { const el = sec.querySelector("#vxrGrowth"); if (el) el.innerHTML = `<p class="down">${e(err.message)}</p>`; });
    sec.addEventListener("click", async ev => {
      const b = ev.target.closest("[data-sadd],[data-sdel],[data-edit],[data-a=save3]"); if (!b) return;
      if (b.dataset.sadd !== undefined || b.dataset.sdel !== undefined) { const L = collectSched(sec); if (b.dataset.sadd !== undefined) L.push({ at: "12:00", kind: "now" }); else L.splice(+b.dataset.sdel, 1); s.cfg.radar_schedule = JSON.stringify(L); box.remove(); return owner(document.getElementById("vxrPane")); }
      b.disabled = true;
      try {
        if (b.dataset.edit) { const id = +b.dataset.edit; await api.admin({ a: "post", do: "edit", id, body: sec.querySelector(`[data-body="${id}"]`).value }); const t = sec.querySelector(`[data-tpl="${id}"]`).value; await api.admin({ a: "post", do: "template", id, template: t }); }
        else { const offL = KINDS.map(([k]) => k).filter(k => !sec.querySelector(`[data-kon="${k}"]`).checked), autoL = KINDS.map(([k]) => k).filter(k => sec.querySelector(`[data-kauto="${k}"]`).checked);
          await api.admin({ a: "cfg", cfg: { radar_kinds_off: JSON.stringify(offL), radar_auto_kinds: JSON.stringify(autoL), radar_daily_max: String(Math.min(7, Math.max(1, +sec.querySelector("[data-dmax]").value || 6))), radar_schedule: JSON.stringify(collectSched(sec)) } }); }
        V9.toast && V9.toast("✓ انحفظ"); show(cur);
      } catch (err) { V9.toast ? V9.toast(err.message, true) : alert(err.message); b.disabled = false; }
    });
  }
  const collectSched = sec => [...sec.querySelectorAll("[data-st]")].map(i => ({ at: i.value, kind: sec.querySelector(`[data-sk="${i.dataset.st}"]`).value })).filter(x => /^\d\d:\d\d$/.test(x.at)).sort((a, b) => a.at.localeCompare(b.at));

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
  const DEMO_CAL = [
    { title: "Official Bank Rate", title_ar: "قرار فائدة بنك إنجلترا", country: "GBP", at: "2026-12-17T12:00:00Z", forecast: "4.25%", previous: "4.00%", actual: "4.00%", impact: "High" },
    { title: "Main Refinancing Rate", title_ar: "قرار الفائدة الأوروبية", country: "EUR", at: "2026-12-17T13:15:00Z", forecast: "2.90%", previous: "2.65%", actual: "2.90%", impact: "High" },
    { title: "Unemployment Claims", title_ar: "طلبات إعانة البطالة الأسبوعية", country: "USD", at: "2026-12-17T13:30:00Z", forecast: "195K", previous: "", actual: "181K", impact: "High" },
    { title: "ECB Press Conference", title_ar: "مؤتمر البنك المركزي الأوروبي", country: "EUR", at: "2026-12-17T13:45:00Z", impact: "High" },
    { title: "BOJ Policy Rate", title_ar: "قرار فائدة بنك اليابان", country: "JPY", at: "2026-12-18T03:30:00Z", forecast: "<1.50%", previous: "<1.25%", impact: "High" },
    { title: "BOJ Press Conference", title_ar: "مؤتمر بنك اليابان", country: "JPY", at: "2026-12-18T06:30:00Z", impact: "High" }];
  const DEMO_NOW = "2026-12-17T14:00:00Z";
  const DEMO_REG = { central_banks: "eu", world: "us", gold: "world", trump: "us", ru_analysts: "ru" };
  DEMO.forEach((x, i) => { x.region = i === 1 ? "uk" : x.tab === "world" && /النفط/.test(x.title) ? "world" : DEMO_REG[x.tab] || "world"; });
  const DEMO_GROWTH = { joined: 0, left: 0, net: 0, poll_voters: 0, visits: 0, signups: 0, best_kinds: [], best_hours: [], best_hours_note: "وضع تجريبي: ما أكو بيانات حقيقية بعد", compare: { this: {}, prev: {} }, unavailable: ["مشاهدات كل منشور", "عدد المشاركات/إعادة التوجيه لكل منشور", "أسباب المغادرة"] };
  const DEMO_Q = [
    { id: 1, created_at: "2026-12-17T13:46:00Z", kind: "gold_15m", status: "draft", template: "gold_15m", body: "⏱ الذهب خلال آخر 15 دقيقة\n\n📉 3,692.85 ← 3,679.09\n⚡ −13.76$ (−0.37%) بين 16:30 و16:45", data: { time: "17/12 16:45 بتوقيت بغداد", prev: 3692.85, now: 3679.09, delta: -13.76, pct: -0.37, series: [3696.15, 3688.28, 3685.31, 3686.89, 3692.85, 3685.78, 3681.85, 3679.09], window: "16:30–16:45", source: "أسعار XAU/USD من محرك فيكسورا · شموع 5 دقائق", up: false } },
    { id: 2, created_at: "2026-12-17T16:00:00Z", kind: "challenge", status: "draft", template: "challenge", body: "📡 تحدي الذهب اليوم\n\nبرأيك وين راح يكون الذهب الساعة 23:00 بتوقيت بغداد؟\n📌 السعر المرجعي: 3,675.58", data: { title: "تحدي الذهب اليوم", time: "17/12 19:00 بتوقيت بغداد", question: "برأيك وين يكون الذهب الساعة 23:00؟", options: ["فوق 3,686", "تحت 3,666", "بين 3,666 و3,686"], deadline: "المرجع 3,675.58 · الإغلاق 23:00 بغداد", source: "تحدي المتابعين" } },
    { id: 3, created_at: "2026-12-17T16:05:00Z", kind: "news", status: "blocked", template: null, body: "🟢 شراء الذهب\nنقطة الدخول: 3650.20\nالهدف 1: 3656.20", reason: "حارس الفصل: دخول بسعر، هدف بسعر", data: {} },
  ];
  const DEMO_ADMIN = p => p.a === "status" ? { cfg: { radar_on: "0", radar_publish: "0", radar_tr_on: "0", radar_daily_max: "6", radar_ai_month_usd: "3", radar_channel_link: "https://t.me/vexoranews123", radar_kinds_off: "[]", radar_auto_kinds: "[]",
      radar_schedule: JSON.stringify([{ at: "09:00", kind: "morning" }, { at: "10:00", kind: "gold_today" }, { at: "13:00", kind: "quiz" }, { at: "19:00", kind: "challenge" }, { at: "22:00", kind: "daily_wrap" }, { at: "23:00", kind: "next_day" }]) },
      sources: [], queue: DEMO_Q, rejected: [], runs: [], sent_today: 0, cost_month: 0, dest_ok: true, send_log: [] } : { ok: true };
  const DEMO_ADMIN_OLD = p => p.a === "status" ? { cfg: { radar_on: "0", radar_publish: "0", radar_tr_on: "0", radar_daily_max: "12", radar_ai_month_usd: "3", radar_channel_link: "https://t.me/vexoranews123" }, sources: [], queue: [], rejected: [], runs: [], sent_today: 0, cost_month: 0 } : { ok: true };
})();
