-- VEXORA · نسخة احتياطية قبل الإصدار (تنسخ بيانات بس، ما تعدّل أي جدول أصلي). شغّلها أول شي.
begin;
create schema if not exists backup_20261215;
create table backup_20261215.signals         as table public.signals;
create table backup_20261215.signal_events   as table public.signal_events;
create table backup_20261215.config          as table public.config;
create table backup_20261215.copier_accounts as table public.copier_accounts;
create table backup_20261215.copier_events   as table public.copier_events;
revoke all on schema backup_20261215 from public, anon, authenticated;
select (select count(*) from backup_20261215.signals) signals, (select count(*) from backup_20261215.signal_events) events,
       (select count(*) from backup_20261215.copier_events) copier_events;
commit;
