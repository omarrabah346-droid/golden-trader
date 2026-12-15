-- تراجع عن 20261215_01 (الأعمدة الجديدة تبقى لأنها تحمل نتائج موثّقة؛ ما تأثر على شي إذا ما انقرت)
begin;
drop trigger if exists signals_integrity on public.signals;
drop function if exists public.signal_integrity();
drop function if exists public.signal_track();
drop function if exists public.vx_track(public.signals, jsonb, int, double precision, int, boolean, bigint, int);
drop function if exists public.vx_pub_levels(public.signals);
drop function if exists public.vx_pip(text);
-- vx_sig_r: التعريف الحي المحفوظ لحظة تطبيق 01 (حرفياً)
do $$ declare d text; begin
  select def into d from public.vx_migration_backup where mig = '20261215_01' and obj = 'vx_sig_r';
  if d is null then raise exception 'vx_migration_backup: ما أكو تعريف محفوظ لـ vx_sig_r'; end if;
  execute d;
end $$;
delete from public.vx_migration_backup where mig = '20261215_01';
do $$ begin if not exists (select 1 from public.vx_migration_backup) then drop table public.vx_migration_backup; end if; end $$;
commit;
-- وإذا انجدول المتابع: select cron.unschedule('vx-track');
