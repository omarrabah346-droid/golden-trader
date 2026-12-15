-- VEXORA · خطوة 2 (بعد 20261215_01 وبعد نشر albasha-engine الجديد) — مراجعة فقط
-- 1) معالجة الصفقات المتجمدة وإعادة تقييم القديمة مرة وحدة، بدون إشعارات push للأعضاء عن صفقات قديمة.
-- 2) جدولة المتابع كل 5 دقائق كاحتياط (المحرك الجديد يتابع بنفسه؛ هذا يغطي أي فريم ما ينفحص).
-- ما ينحذف شي، وكل تغيير ينضاف كحدث جديد بـ signal_events.

begin;
-- إشعارات push التلقائية (on_signal_push) لصفقات عمرها أيام تربك الأعضاء: نوقفها لهاي الخطوة بس
alter table public.signals disable trigger signal_push;
insert into public.config (key, value) values ('tracker_mode', 'all') on conflict (key) do update set value = excluded.value;
select public.signal_track() as updated;
alter table public.signals enable trigger signal_push;
commit;

-- للمراجعة بعد التشغيل (قراءة فقط):
-- select id, status, status_label, r_net, track_tf from public.signals where track_ver like 'track-%' order by sig_time;
-- select kind, count(*) from public.signal_events where at > now() - interval '10 minutes' group by 1;

-- الجدولة:
-- select cron.schedule('vx-track', '3-58/5 * * * *', $$select public.signal_track()$$);
