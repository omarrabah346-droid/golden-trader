-- اختياري (قرار المالك) · مو ضمن ملفات الإصدار المطلوبة
-- cron.job_run_details = سجل تشغيل المهام المجدولة (مو بيانات المنصة). حجمه 85MB تقريباً = نص قاعدة البيانات (172MB من 500MB)،
-- ويكبر تقريباً 14 ألف صف باليوم. هذا الملف يخلي آخر 7 أيام بس ويجدول التنظيف يومياً. التراجع: select cron.unschedule('vx-cron-history');

-- 1) نظرة قبل (قراءة فقط)
select count(*) rows, pg_size_pretty(pg_total_relation_size('cron.job_run_details')) size, min(start_time) oldest from cron.job_run_details;

-- 2) التنظيف (يحذف سجلات التشغيل الأقدم من 7 أيام فقط)
-- delete from cron.job_run_details where end_time < now() - interval '7 days';

-- 3) الجدولة اليومية 03:17 UTC
-- select cron.schedule('vx-cron-history', '17 3 * * *', $$delete from cron.job_run_details where end_time < now() - interval '7 days'$$);
