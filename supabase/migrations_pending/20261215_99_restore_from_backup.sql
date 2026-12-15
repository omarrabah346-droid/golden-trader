-- VEXORA · استرجاع طارئ للبيانات من backup_20261215 (بعد ملفات التراجع، وبس إذا احتجنا نرجع البيانات نفسها)
-- يرجّع جداول signals و signal_events و config (عدا إعدادات الناسخ) كما كانت لحظة النسخ. ما يلمس الجداول الثانية.
begin;
alter table public.signals disable trigger user;
alter table public.signal_events disable trigger user;
delete from public.signal_events;
insert into public.signal_events select * from backup_20261215.signal_events;
select setval(pg_get_serial_sequence('public.signal_events', 'id'), greatest((select max(id) from public.signal_events), 1));
delete from public.signals;
insert into public.signals (id, sym, tf, side, sig_time, pct, entry, lo, hi, sl, tp1, tp2, tp3, order_type, dec, status, status_label, pips, best, tg_sent, created_at, updated_at, qscore, qparts, regime)
  select id, sym, tf, side, sig_time, pct, entry, lo, hi, sl, tp1, tp2, tp3, order_type, dec, status, status_label, pips, best, tg_sent, created_at, updated_at, qscore, qparts, regime
  from backup_20261215.signals;
-- إعدادات الناسخ (copier_* و cp_*) ما تنلمس: الناسخ خارج الإصدار وإعداداته تبقى مثل ما هي وقت الاسترجاع
delete from public.config where key not in (select key from backup_20261215.config) and key not like 'copier%' and key not like 'cp\_%';
insert into public.config select * from backup_20261215.config where key not like 'copier%' and key not like 'cp\_%'
  on conflict (key) do update set value = excluded.value;
alter table public.signal_events enable trigger user;
alter table public.signals enable trigger user;
commit;
