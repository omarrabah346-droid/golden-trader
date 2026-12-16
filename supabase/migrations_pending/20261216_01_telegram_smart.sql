-- VEXORA · رسائل التليجرام الجديدة + التأمين (مراجعة فقط، ما انطبقت على الإنتاج)
-- 2026-12-16 (نسخة 2 بعد ملاحظات المالك) · يعتمد على 20261215_01_signal_integrity (signal_events).
--   (1) signals.be_alert_at: لحظة إرسال تنبيه التأمين المبكر فقط. **ما يغيّر السجل الرسمي** (r_net يبقى على الخطة المنشورة).
--       r_secured: للعرض فقط = النتيجة لو المشترك نفّذ التأمين لحظة التنبيه.
--   (2) be_executions: تأكيد التنفيذ الفعلي من المشترك — منفصل تماماً عن التنبيه، وما ينكتب إلا بتأكيد صريح (المالك). ما مربوط بالناسخ.
--   (3) tg_messages: كل رسالة لكل قناة مع message_id. فريد (التوصية، النوع، القناة) = ما في تكرار حتى مع إعادة التشغيل.
--   (4) إعدادات لوحة المالك (كلها افتراضياً آمنة: التأمين المبكر مطفي، المراقب مطفي، مصدر MT5 مطفي، الفريمات المستقلة مطفية).
--   (5) admin_tg_test(): رسائل اختبار للقناة التجريبية فقط (المحرك يرفض إذا القناة التجريبية رسمية).
-- ما يغيّر vx_track ولا signal_track. ما يحذف أي صف وما يلمس الناسخ.
begin;
alter table public.signals add column if not exists be_alert_at timestamptz;   -- تنبيه انرسل (مو تنفيذ)
alter table public.signals add column if not exists r_secured numeric;         -- للعرض: لو نُفّذ التأمين لحظة التنبيه
create or replace function public.signal_be_guard() returns trigger language plpgsql set search_path = public as $$
begin
  if old.be_alert_at is not null and new.be_alert_at is distinct from old.be_alert_at then raise exception 'BE_ALERT_LOCKED: لحظة التنبيه تنكتب مرة وحدة'; end if;
  if new.be_alert_at is not null and old.be_alert_at is null then
    if coalesce(new.tg_sent, 0) <> 1 then raise exception 'BE_ALERT_UNPUBLISHED'; end if;
    if new.published_at is not null and new.be_alert_at < new.published_at then raise exception 'BE_ALERT_BEFORE_PUBLISH'; end if;
    insert into public.signal_events (signal_id, kind, changes, reason) values (new.id, 'be_alert_sent', jsonb_build_object('be_alert_at', new.be_alert_at), 'تنبيه تأمين مبكر انرسل (تنبيه فقط، مو تأكيد تنفيذ)');
  end if;
  return new;
end $$;
drop trigger if exists signals_be_guard on public.signals;
create trigger signals_be_guard before update of be_alert_at on public.signals for each row execute function public.signal_be_guard();

-- تأكيد التنفيذ الفعلي (منفصل عن التنبيه)
create table if not exists public.be_executions (
  id bigserial primary key,
  signal_id text not null,
  executed_at timestamptz not null,
  source text not null check (source in ('owner', 'member_report', 'broker_statement')),
  note text, created_by uuid default auth.uid(), created_at timestamptz not null default now()
);
create index if not exists be_executions_signal on public.be_executions (signal_id);
alter table public.be_executions enable row level security;
revoke all on public.be_executions from anon, authenticated;
grant select on public.be_executions to authenticated;
drop policy if exists "be_executions admin read" on public.be_executions;
create policy "be_executions admin read" on public.be_executions for select to authenticated using (public.is_admin());
create or replace function public.be_executions_nochange() returns trigger language plpgsql as $$ begin raise exception 'BE_EXECUTIONS_APPEND_ONLY'; end $$;
drop trigger if exists be_executions_nochange on public.be_executions;
create trigger be_executions_nochange before update or delete on public.be_executions for each row execute function public.be_executions_nochange();
create or replace function public.admin_record_be_execution(p_signal text, p_at timestamptz, p_source text, p_note text default null) returns bigint
language plpgsql security definer set search_path = public as $$
declare s public.signals; nid bigint;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  select * into s from public.signals where id = p_signal;
  if s.id is null then raise exception 'SIGNAL_NOT_FOUND'; end if;
  if coalesce(s.tg_sent, 0) <> 1 then raise exception 'SIGNAL_NOT_PUBLISHED'; end if;
  if p_at > now() + interval '1 minute' then raise exception 'FUTURE_TIME'; end if;
  insert into public.be_executions (signal_id, executed_at, source, note) values (p_signal, p_at, p_source, p_note) returning id into nid;
  insert into public.signal_events (signal_id, kind, changes, reason) values (p_signal, 'be_executed', jsonb_build_object('at', p_at, 'source', p_source), 'تأكيد تنفيذ التأمين (منفصل عن التنبيه)');
  return nid;
end $$;
revoke all on function public.admin_record_be_execution(text, timestamptz, text, text) from public, anon;
grant execute on function public.admin_record_be_execution(text, timestamptz, text, text) to authenticated;

create table if not exists public.tg_messages (
  id bigserial primary key,
  signal_id text not null,
  kind text not null check (kind in ('signal','be_alert','tp1','tp2','tp3','be_hit','sl','cancel')),
  chat text not null,
  status text not null check (status in ('claimed','sent','failed','skipped')),
  message_id bigint, reply_to bigint, text text, err text, attempts int not null default 1,
  event_at timestamptz, created_at timestamptz not null default now(), sent_at timestamptz,
  unique (signal_id, kind, chat)
);
create index if not exists tg_messages_signal on public.tg_messages (signal_id);
alter table public.tg_messages enable row level security;
revoke all on public.tg_messages from anon, authenticated;
grant select on public.tg_messages to authenticated;
drop policy if exists "tg_messages admin read" on public.tg_messages;
create policy "tg_messages admin read" on public.tg_messages for select to authenticated using (public.is_admin());
create or replace function public.tg_messages_guard() returns trigger language plpgsql set search_path = public as $$
begin
  if old.status = 'sent' and (new.status <> 'sent' or new.message_id is distinct from old.message_id or new.text is distinct from old.text) then raise exception 'TG_MESSAGE_LOCKED'; end if;
  return new;
end $$;
drop trigger if exists tg_messages_guard on public.tg_messages;
create trigger tg_messages_guard before update on public.tg_messages for each row execute function public.tg_messages_guard();
create or replace function public.tg_messages_nodelete() returns trigger language plpgsql as $$ begin raise exception 'TG_MESSAGES_APPEND_ONLY'; end $$;
drop trigger if exists tg_messages_nodelete on public.tg_messages;
create trigger tg_messages_nodelete before delete on public.tg_messages for each row execute function public.tg_messages_nodelete();

insert into public.config (key, value, members) values
  ('tg_watch', '0', false),                                   -- المراقب (Twelve Data كل دقيقتين) — مطفي لحد الموافقة
  ('tg_be_on', '0', false),                                   -- التأمين المبكر: مطفي (الاختبار التاريخي ما أثبت فائدة)
  ('tg_be_dist', '{"M15":0.5,"H1":0.5}', false),              -- مسافة التأمين المبكر لكل فريم: رقم R أو "atr"
  ('tg_tp_msgs', '1', false),                                 -- رسائل الأهداف
  ('tg_tf_on', '{"M5":1,"M15":1,"M30":1,"H1":1,"H4":1}', false), -- نشر كل فريم
  ('tg_test_chat', '', false),                                -- القناة التجريبية الخاصة
  ('tg_max_lag_min', '15', false),                            -- ما نرسل حدث أقدم من هذا (بعد انقطاع)
  ('tg_watch_budget', '300', false),                          -- سقف طلبات M1 اليومي للمراقب
  ('tg_feed_on', '0', false),                                 -- مصدر أسعار MT5 المحلي (قراءة فقط) — مطفي
  ('tg_feed_key', '', false),                                 -- مفتاح المصدر (منفصل عن سر المحرك)
  ('tf_independent', '0', false)                              -- M15 و H1 مستقلين (ما يحجبون بعض) — مطفي = السلوك الحالي
on conflict (key) do nothing;

-- اختبار الرسائل من لوحة المالك: يستدعي المحرك (tgtest) بسر المحرك من الخادم. المحرك يرسل للقناة التجريبية فقط.
create or replace function public.admin_tg_test() returns bigint language plpgsql security definer set search_path = public, extensions as $$
declare rid bigint; url text := coalesce(nullif(public.cfg('engine_url'), ''), 'https://rczvkpzxkwxzoivyiblo.supabase.co/functions/v1/albasha-engine');
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  if coalesce(public.cfg('tg_test_chat'), '') = '' then raise exception 'TEST_CHAT_MISSING: أضف القناة التجريبية أولاً'; end if;
  select net.http_post(url := url, body := jsonb_build_object('tgtest', true), headers := jsonb_build_object('Content-Type', 'application/json', 'x-engine-secret', public.cfg('engine_secret'))) into rid;
  return rid;
end $$;
revoke all on function public.admin_tg_test() from public, anon;
grant execute on function public.admin_tg_test() to authenticated;

-- المراقب (يتفعّل بعد موافقة المالك فقط). كل دقيقتين: الصفقة مفتوحة ~7–9 ساعات باليوم، فكل دقيقة = 420–535 طلب/يوم وهذا أكثر من الرصيد المتبقي بجانب المحرك.
-- مع مصدر MT5 شغّال، المتابعة تصير كل بضع ثواني بدون رصيد، والمراقب يبقى احتياط.
-- select cron.schedule('tg-watch', '*/2 * * * *', $$ select net.http_post(url := coalesce(nullif(public.cfg('engine_url'), ''), 'https://rczvkpzxkwxzoivyiblo.supabase.co/functions/v1/albasha-engine'), body := '{"watch":true}'::jsonb, headers := jsonb_build_object('Content-Type','application/json','x-engine-secret', public.cfg('engine_secret'))) $$);
commit;
