-- تراجع v2 التجريبي: يشيل جداوله ودوالّه بس. ما يلمس signals ولا الناسخ.
begin;
-- select cron.unschedule('vexora-v2');
drop function if exists public.v2_set_engines(jsonb);
drop trigger if exists v2_lock_levels on public.v2_paper_signals;
drop function if exists public.v2_lock_levels();
drop table if exists public.v2_paper_events;
drop table if exists public.v2_paper_signals;
delete from public.config where key in ('v2_engines', 'v2_mode');
commit;
