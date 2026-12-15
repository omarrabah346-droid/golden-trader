-- تراجع عن 20261215_01 (الأعمدة الجديدة تبقى لأنها تحمل نتائج موثّقة؛ ما تأثر على شي إذا ما انقرت)
begin;
drop trigger if exists signals_integrity on public.signals;
drop function if exists public.signal_integrity();
drop function if exists public.signal_track();
drop function if exists public.vx_track(public.signals, jsonb, int, double precision, int, boolean, bigint, int);
drop function if exists public.vx_pub_levels(public.signals);
drop function if exists public.vx_pip(text);
-- vx_sig_r كما كانت بالإنتاج (schema dump 2026-11-23)
create or replace function public.vx_sig_r(s public.signals) returns numeric language sql immutable as $$
  select case
    when s.status = 'loss' then -1
    when s.status = 'win' and s.entry is not null and s.sl is not null and abs(s.entry - s.sl) > 0 then
      round((abs(coalesce(case coalesce(s.best, 1) when 3 then s.tp3 when 2 then s.tp2 else s.tp1 end, s.tp1) - s.entry) / abs(s.entry - s.sl))::numeric, 3)
    else null end;
$$;
commit;
-- وإذا انجدول المتابع: select cron.unschedule('vx-track');
