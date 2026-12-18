-- رجوع رادار السوق (المرحلة 1): يشيل كل اللي أضافه 20261217_radar_01.sql بس. ما يلمس news_* أو المحرك.
select cron.unschedule('market-radar') where exists (select 1 from cron.job where jobname = 'market-radar');
drop function if exists public.admin_radar(jsonb);
drop function if exists public.radar_analysts(int, int);
drop function if exists public.radar_feed(text, int);
drop table if exists public.radar_posts;
drop table if exists public.radar_runs;
drop trigger if exists radar_calls_guard on public.radar_calls;
drop table if exists public.radar_calls;
drop function if exists public.radar_calls_guard();
drop table if exists public.radar_items;
drop table if exists public.radar_sources;
delete from public.config where key like 'radar\_%' escape '\';
