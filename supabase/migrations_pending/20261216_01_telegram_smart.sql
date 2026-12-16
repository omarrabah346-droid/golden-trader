-- VEXORA · رسائل التليجرام الجديدة + التأمين المبكر (مراجعة فقط، ما انطبقت على الإنتاج)
-- 2026-12-16 · يعتمد على 20261215_01_signal_integrity (vx_track، signal_events، vx_migration_backup).
--   (1) signals.be_at: لحظة إرسال تنبيه التأمين الفعلية. ينكتب مرة وحدة وما يتغير، وما يسبق النشر.
--   (2) tg_messages: كل رسالة (التوصية والتحديثات) لكل قناة، مع message_id. فريد (التوصية، النوع، القناة) = ما في تكرار حتى مع إعادة التشغيل.
--   (3) vx_track: نفس الدالة + دعم be_at (بدونه = نفس النتيجة حرفياً). نفس تعديل engine-core/vx-signal-core.mjs.
--   (4) إعدادات لوحة المالك (كلها افتراضياً آمنة: التأمين المبكر مطفي، المراقب مطفي).
--   (5) admin_tg_test(): رسائل اختبار للقناة التجريبية فقط (المحرك يرفض إذا القناة التجريبية رسمية).
-- ما يحذف أي صف وما يلمس الناسخ.
begin;
insert into public.vx_migration_backup (mig, obj, def)
  values ('20261216_01', 'vx_track', pg_get_functiondef('public.vx_track(public.signals, jsonb, int, double precision, int, boolean, bigint, int)'::regprocedure))
  on conflict (mig, obj) do nothing;

alter table public.signals add column if not exists be_at timestamptz;
create or replace function public.signal_be_guard() returns trigger language plpgsql set search_path = public as $$
begin
  if old.be_at is not null and new.be_at is distinct from old.be_at then raise exception 'BE_AT_LOCKED: لحظة التأمين تنكتب مرة وحدة'; end if;
  if new.be_at is not null and old.be_at is null then
    if coalesce(new.tg_sent, 0) <> 1 then raise exception 'BE_AT_UNPUBLISHED'; end if;
    if new.published_at is not null and new.be_at < new.published_at then raise exception 'BE_AT_BEFORE_PUBLISH'; end if;
    insert into public.signal_events (signal_id, kind, changes, reason) values (new.id, 'be_alert', jsonb_build_object('be_at', new.be_at), 'تنبيه تأمين مبكر انرسل: الوقف على الدخول من هذي اللحظة');
  end if;
  return new;
end $$;
drop trigger if exists signals_be_guard on public.signals;
create trigger signals_be_guard before update of be_at on public.signals for each row execute function public.signal_be_guard();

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
-- الصف المرسل ما يتعدّل نصّه ولا معرّفه (سجل)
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
  ('tg_watch', '0', false),                                   -- مراقب الدقيقة (cron كل دقيقة) — مطفي لحد الموافقة
  ('tg_be_on', '0', false),                                   -- التأمين المبكر: مطفي (الاختبار التاريخي ما أثبت فائدة)
  ('tg_be_dist', '{"M15":0.5,"H1":0.5}', false),             -- مسافة التأمين لكل فريم: رقم R أو "atr"
  ('tg_tp_msgs', '1', false),                                 -- رسائل الأهداف
  ('tg_tf_on', '{"M5":1,"M15":1,"M30":1,"H1":1,"H4":1}', false), -- نشر كل فريم
  ('tg_test_chat', '', false),                                -- القناة التجريبية الخاصة
  ('tg_max_lag_min', '15', false),                            -- ما نرسل حدث أقدم من هذا (بعد انقطاع)
  ('tg_watch_budget', '300', false)                           -- سقف طلبات M1 اليومي للمراقب
on conflict (key) do nothing;

create or replace function public.vx_track(s public.signals, bars jsonb, tfsec int, spread double precision, expiry int default 12, fallback boolean default false, pub_t bigint default null, bar_sec int default null)
returns jsonb language plpgsql immutable set search_path to 'public' as $$
declare d int := case when s.side = 'buy' then 1 else -1 end; tps double precision[] := array[s.tp1, s.tp2, s.tp3];
        close_t bigint := extract(epoch from s.sig_time)::bigint + tfsec; bs int := coalesce(bar_sec, tfsec);
        forming boolean := pub_t is not null and pub_t < close_t;
        st bigint := case when pub_t is not null and pub_t < close_t then (pub_t / bs) * bs else close_t end;
        half double precision := coalesce(spread, 0) / 2;
        e jsonb; t bigint; o double precision; h double precision; l double precision; c double precision;
        filled boolean := false; started boolean := false; entry double precision := s.entry; sl double precision := s.sl;
        best int := 0; remaining double precision := 1; realized double precision := 0; w double precision;
        fill_t bigint; exit_t bigint; reason text := ''; state text := 'pending'; last_c double precision; risk double precision;
        parts double precision[] := array[1.0/3, 1.0/3, 1.0/3];
        be_t bigint := extract(epoch from s.be_at)::bigint; early boolean := false;   -- التأمين المبكر (null = نفس السلوك السابق)
begin
  for e in select x from jsonb_array_elements(bars) x loop
    t := (e->>0)::bigint; if t < st then continue; end if;
    o := (e->>1)::double precision; h := (e->>2)::double precision; l := (e->>3)::double precision; c := (e->>4)::double precision; last_c := c;
    if not started then
      started := true;
      if coalesce(s.order_type, 'market') = 'market' then filled := true; entry := case when fallback or forming then s.entry else o end + d * half; fill_t := t;
        if d * (entry - sl) <= 0 then   -- السعر تجاوز الوقف قبل الدخول
          realized := -1 - coalesce(spread, 0) / abs(s.entry - s.sl); remaining := 0; state := 'closed'; exit_t := t; reason := 'sl'; exit;
        end if;
      end if;
    end if;
    risk := abs(entry - s.sl);
    if not filled then
      if t - close_t >= expiry * tfsec then state := 'expired'; exit_t := t; reason := 'limit_expired'; exit; end if;
      if not (case when d > 0 then l <= s.entry - half else h >= s.entry + half end) then continue; end if;
      filled := true; entry := s.entry; fill_t := t; risk := abs(entry - s.sl);
      if (case when d > 0 then l <= sl else h >= sl end) then
        realized := realized + remaining * (d * (sl - entry) / risk - half / risk); remaining := 0; state := 'closed'; exit_t := t; reason := 'sl'; exit;
      end if;
      continue;
    end if;
    if be_t is not null and t >= be_t and best = 0 and sl <> entry then sl := entry; early := true; end if;
    if (case when d > 0 then l <= sl else h >= sl end) then
      reason := case when best >= 1 or early then 'be' else 'sl' end;
      realized := realized + remaining * (d * (sl - entry) / risk - half / risk); remaining := 0; state := 'closed'; exit_t := t; exit;
    end if;
    while best < 3 and (case when d > 0 then h >= tps[best + 1] else l <= tps[best + 1] end) loop
      w := least(parts[best + 1], remaining);
      realized := realized + w * (d * (tps[best + 1] - entry) / risk - half / risk); remaining := remaining - w; best := best + 1;
      if best >= 1 then sl := entry; end if;
    end loop;
    if remaining <= 1e-9 then state := 'closed'; exit_t := t; reason := 'tp3'; exit; end if;
  end loop;
  if filled and state <> 'closed' then state := 'open'; end if;
  return jsonb_build_object('state', state, 'best', best, 'reason', reason, 'fill_t', fill_t, 'exit_t', exit_t, 'started', started,
    'r', case when state = 'closed' then round(realized::numeric, 3) end,
    'r_open', case when state = 'open' and risk > 0 then round((realized + remaining * (d * (last_c - entry) / risk - half / risk))::numeric, 3) end);
end $$;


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
-- select cron.schedule('tg-watch', '*/2 * * * *', $$ select net.http_post(url := coalesce(nullif(public.cfg('engine_url'), ''), 'https://rczvkpzxkwxzoivyiblo.supabase.co/functions/v1/albasha-engine'), body := '{"watch":true}'::jsonb, headers := jsonb_build_object('Content-Type','application/json','x-engine-secret', public.cfg('engine_secret'))) $$);
commit;
