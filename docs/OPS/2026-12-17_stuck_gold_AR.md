# 2026-12-17 · صفقات ذهب M5 عالقة كانت تمنع الإشارات الجديدة

**العَرَض:** من نشر 16-12 ما تولّدت ولا إشارة ذهب (0 منشورة، 0 مرفوضة)، والمحرك شغّال بدون أخطاء.

**السبب:** 5 صفقات XAU/USD M5 (6–8 ديسمبر، tg_sent=0) بقت open لأن شموع M5 بالكاش (1000 شمعة) ما تغطي بدايتها،
وبديل H1 بالمحرك ينجلب بس إذا سلسلة الفريم مو موجودة أصلاً. قاعدة "ما نولّد إشارة والسابقة فعّالة" بالمحرك الجديد
تشوف كل المفتوحة بأي عمر (القديم كان يشوف آخر 3 أيام بس)، فصارت تمنع كل إشارة ذهب جديدة.

**الإجراء (بموافقة المالك «امسح القديمات»، بدون حذف):** انسكرت بنتيجتها الحقيقية بـ public.vx_track على شموع H1 من market_cache
(نفس قواعد المتابع: ثلث عند كل هدف، الوقف للدخول بعد الهدف 1، سبريد 0.27). 4 خسارة (وقف) + 1 ربح (هدف 1 ثم الدخول).
النسخ الأصلية: vx_migration_backup mig='20261217_stuck' (5 صفوف). signal_events سجّلت التعديل تلقائياً.

**الرجوع:** `update public.signals s set (status,status_label,best,r_net,r_open,mgmt,track_ver,track_tf,pips,closed_at)=
(select x.status,x.status_label,x.best,x.r_net,x.r_open,x.mgmt,x.track_ver,x.track_tf,x.pips,x.closed_at
 from jsonb_populate_record(null::public.signals, b.def::jsonb) x) from public.vx_migration_backup b
 where b.mig='20261217_stuck' and b.obj='signals:'||s.id;` (مع set_config('vx.allow_edit','1',true))

**إصلاح الكود (فرع fix/watch-skip-old، f4f0fb2، ما انرفع):** المفتوحة الأقدم من 3 أيام وغير المنشورة ما تمنع إشارات جديدة. اختبار runonce يعيد الحالة.

## النشر (17-12 ~14:28 UTC، بموافقة المالك «ارفع التصليح»)
- albasha-engine/index.ts: 388be516… → fad92ead… (ENGINE_VER engine-2026-12-17.1). التعديل طُبّق كفروقات على النسخة الحيّة وتطابق الهاش قبل النشر وبعد إعادة التحميل.
- الرجوع: نسخة main السابقة 9c65f31 (هاش 388be516).
- بعد إغلاق العالقات: أول إشارة ذهب XAU/USD|M5|1797516600 (sell market) انرسلت 14:26 UTC للقناتين ومعرّفات الرسائل محفوظة.
