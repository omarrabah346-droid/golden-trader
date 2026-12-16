-- تراجع 20261216_01_telegram_smart: يرجّع vx_track حرفياً من النسخة المحفوظة، ويشيل المشغّلات والدالة. ما يحذف أي بيانات (be_at و tg_messages يبقون للسجل).
begin;
select cron.unschedule('tg-watch') where exists (select 1 from cron.job where jobname = 'tg-watch');
do $$ declare d text; begin select def into d from public.vx_migration_backup where mig = '20261216_01' and obj = 'vx_track'; if d is null then raise exception 'NO_BACKUP'; end if; execute d; end $$;
drop trigger if exists signals_be_guard on public.signals;
drop function if exists public.signal_be_guard();
drop function if exists public.admin_tg_test();
update public.config set value = '0' where key in ('tg_watch', 'tg_be_on');
commit;
