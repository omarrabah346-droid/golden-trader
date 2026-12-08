# VEXORA 3D — قائمة الواجهات وحالتها (فرع vexora-3d-global)

الطبقة البصرية: `site/vexora-3d.css` + `site/vexora-3d.js` (معزولة بـ `body.vx3d`، لا تعمل على الصفحة الرئيسية).
الحالة: ✅ مطوَّرة+مختبرة محلياً (وضع تجريبي) · 🟡 مطوَّرة، لم تُختبر (تحتاج بيانات Supabase حيّة) · ⬜ لم تُطوَّر بعد

## app.html (العضو/الأدمن) — 26 واجهة: ✅
trades, deep, strategy, risk, journal, record, copier, winrate, chart, ai, scanner, radar, analysis, zones, forecast, brief, news, path, inbox, rewards, broker-help, help, crm, ops, bi, compliance
+ القائمة الجانبية (مجموعات) + الشريط العلوي + الشريط السفلي للجوال.

## index.html (الأكاديمية/الأقسام) — 🟡
courses, certs, live, plans, tools, indicators, lab, mentor, coach, join, admin (الرئيسية: لم تُمَس).

## صفحات مستقلة — ⬜
arena, partners, business, growth, challenge, clips, quiz, verify, u, go, tools/*, learn/*


## تحديث 13:50 — خلفية الكرة + قائمة جانبية جديدة
- الخلفية: site/img/vx3d-globe.webp (67KB، RGBA) مشتقة من صورة المرجع المرفقة؛ أُزيلت الموجات والصور القديمة.
- القائمة: أيقونات SVG 3D جديدة، صفوف مسطحة، قسم نشط ذهبي، ◆ بدل السهم.
- مختبر: 26 مسار×6 مقاسات بلا تجاوز/أخطاء، 11 صفحة مستقلة (partners.html تجاوز قديم على الجوال)، الرئيسية مطابقة بكسلياً، صفحات الأكاديمية الديناميكية (courses/tools/plans/lab) تحميل بلا أخطاء ببيانات فارغة فقط.
