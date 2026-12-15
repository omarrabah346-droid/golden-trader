-- VEXORA · سياسة الاحتفاظ بسجلات المهام المجدولة: آخر 7 أيام — جاهزة للمراجعة، ما تنطبق إلا بموافقة المالك
-- ─────────────────────────────────────────────────────────────────────────────────────────────
-- النطاق: جدول واحد بس = cron.job_run_details (سجل «متى اشتغلت المهمة ونجحت لو لا»). ما بيه أي بيانات منصة.
-- مستثنى صراحة وما ينلمس أبداً: بيانات المستخدمين (profiles و auth.*)، التوصيات (signals و signal_events و signal_rejections)،
-- المدفوعات والاشتراكات (purchases و subscriptions و pay_*)، سجلات التدقيق (signal_events و *_audit و *_events و vx_migration_backup)،
-- والنسخة الاحتياطية backup_20261215، وتعريف المهام نفسها cron.job.
-- الحجم اليوم: ~85MB من 172MB (نص قاعدة البيانات)، ويزيد ~14 ألف صف باليوم.
-- الوقت: 03:17 UTC يومياً. ما يتصادم ويه المحرك (1,6,11,16,…) ولا المتابع (3,8,13,18,…) ولا مهام الأخبار (0,2,10,12,…)
-- ولا التقويم (0,5,10,15,…). المهام اللي تشتغل كل دقيقة (تيليجرام والدفع) خفيفة (<0.2 ثانية) والحذف ما يقفل صفوفها.
-- الحذف على دفعات (50 ألف صف كحد أعلى بكل تشغيلة) حتى ما يطوّل أو يثقل القاعدة. أول أيام ينظّف القديم تدريجياً.
-- التراجع: select cron.unschedule('vx-cron-history');   (السجلات المحذوفة ما ترجع، بس هي سجلات تشغيل مو بيانات)

-- ═════ 1) نظرة قبل (قراءة فقط) ═════
select count(*) as rows_total,
       count(*) filter (where end_time < now() - interval '7 days') as rows_older_than_7d,
       pg_size_pretty(pg_total_relation_size('cron.job_run_details')) as size_now,
       min(start_time) as oldest
from cron.job_run_details;

-- ═════ 2) التطبيق (بعد الموافقة: احذف علامات التعليق عن هذا القسم وشغّله) ═════
-- begin;
-- -- حارس: المهمة لازم تلمس cron.job_run_details بس
-- do $$ begin
--   if exists (select 1 from cron.job where jobname = 'vx-cron-history') then perform cron.unschedule('vx-cron-history'); end if;
-- end $$;
-- select cron.schedule('vx-cron-history', '17 3 * * *', $job$
--   delete from cron.job_run_details
--   where runid in (select runid from cron.job_run_details
--                   where end_time is not null and end_time < now() - interval '7 days'
--                   order by runid limit 50000)
-- $job$);
-- do $$ declare c text; begin
--   select command into c from cron.job where jobname = 'vx-cron-history';
--   if c !~ 'delete from cron\.job_run_details' or c ~* '(public\.|auth\.|storage\.|backup_|cron\.job[^_])' then
--     raise exception 'مهمة التنظيف تلمس شي غير cron.job_run_details: %', c;
--   end if;
-- end $$;
-- commit;

-- ═════ 3) فحص بعد يوم (قراءة فقط) ═════
-- select jobname, schedule, active from cron.job where jobname = 'vx-cron-history';
-- select status, return_message, start_time from cron.job_run_details
--   where jobid = (select jobid from cron.job where jobname = 'vx-cron-history') order by start_time desc limit 3;
-- select pg_size_pretty(pg_total_relation_size('cron.job_run_details'));
-- ملاحظة: المساحة على القرص تنفك تدريجياً (autovacuum). إذا تحتاج تنزل الأرقام فوراً بلوحة Supabase: vacuum cron.job_run_details;
