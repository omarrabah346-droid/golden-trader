-- تراجع 20261216_01_telegram_smart: يشيل المشغّلات والدوال ويطفي الإعدادات. ما يحذف أي بيانات (الأعمدة والجداول تبقى للسجل).
begin;
select cron.unschedule('tg-watch') where exists (select 1 from cron.job where jobname = 'tg-watch');
drop trigger if exists signals_be_guard on public.signals;
drop function if exists public.signal_be_guard();
drop function if exists public.admin_tg_test();
drop function if exists public.admin_record_be_execution(text, timestamptz, text, text);
update public.config set value = '0' where key in ('tg_watch', 'tg_be_on', 'tg_feed_on', 'tf_independent');
commit;
