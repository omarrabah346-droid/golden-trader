-- رجوع المرحلة 2 من رادار السوق (يرجّع admin_radar لنسخة المرحلة 1 بإعادة تشغيل جزئها من 20261217_radar_01.sql)
drop function if exists public.radar_growth(int);
drop function if exists public.radar_tr_settle(bigint, boolean, int, int, int, numeric, int, text);
drop function if exists public.radar_tr_reserve(int, numeric);
drop table if exists public.radar_joins;
drop table if exists public.radar_invites;
drop table if exists public.radar_polls;
drop table if exists public.radar_data;
delete from public.radar_sources where key in ('dol','wh_actions','fedreg_pres','gnews_trump','nyfed_effr','ust_yield');
alter table public.radar_sources drop column if exists hdr, drop column if exists confirm_only;
alter table public.radar_runs drop column if exists reserved;
delete from public.campaigns c where c.code like 'radar-%' and not exists (select 1 from public.camp_visits v where v.code = c.code) and not exists (select 1 from public.profiles p where p.signup_campaign = c.code);
delete from public.config where key in ('radar_tr_provider','radar_min_gap_min','radar_gold_move_usd','radar_gold_cooldown_min','radar_slots_on','radar_polls_on');
drop function if exists public.radar_bgd_day_start(timestamptz);
-- ملاحظة: radar_sources_kind_check الموسّع يبقى (ما يضر). admin_radar: أعد تشغيل قسم 8 من 20261217_radar_01.sql.
