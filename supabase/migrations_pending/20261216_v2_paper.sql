-- VEXORA Engine v2 · جداول الوضع التجريبي (paper) — للمراجعة، ما تنطبق إلا بموافقة المالك.
-- منفصلة تماماً عن signals (التوصيات الحقيقية) وعن الناسخ. الناسخ يقرأ signals بس، فما يشوف أي شي من هنا.
begin;
create table if not exists public.v2_paper_signals (
  id bigserial primary key, created_at timestamptz not null default now(),
  mode text not null default 'paper' check (mode = 'paper'),
  engine text not null check (engine in ('intraday','trend','precision')), tf text, sym text not null default 'XAU/USD',
  side smallint not null check (side in (-1, 1)), status text not null default 'open' check (status in ('armed','armed_expired','triggered','open','closed')),
  decision_ts bigint, h1_close bigint, expires bigint, fill_time bigint, exit_ts bigint,
  entry double precision, sl double precision, tp1 double precision, tp2 double precision, tp3 double precision,
  score int, parts jsonb, why jsonb, regime jsonb, best int default 0, r numeric, reason text, telegram_text text, ver text);
create index if not exists v2_paper_signals_status on public.v2_paper_signals (status, engine);
create table if not exists public.v2_paper_events (id bigserial primary key, at timestamptz not null default now(), kind text not null, info jsonb);
alter table public.v2_paper_signals enable row level security;
alter table public.v2_paper_events enable row level security;
revoke all on public.v2_paper_signals, public.v2_paper_events from anon, authenticated;
grant select on public.v2_paper_signals, public.v2_paper_events to authenticated;
drop policy if exists v2_admin_read on public.v2_paper_signals;
create policy v2_admin_read on public.v2_paper_signals for select to authenticated using (public.is_admin());
drop policy if exists v2_admin_read_ev on public.v2_paper_events;
create policy v2_admin_read_ev on public.v2_paper_events for select to authenticated using (public.is_admin());
-- المستويات المنشورة ما تتغير بعد التسجيل (حتى بالوضع التجريبي)
create or replace function public.v2_lock_levels() returns trigger language plpgsql as $$
begin
  if old.status not in ('armed') and (new.sl is distinct from old.sl or new.tp1 is distinct from old.tp1 or new.tp2 is distinct from old.tp2 or new.tp3 is distinct from old.tp3 or new.side is distinct from old.side) then
    raise exception 'v2: مستويات التوصية مقفولة بعد التسجيل';
  end if;
  return new;
end $$;
drop trigger if exists v2_lock_levels on public.v2_paper_signals;
create trigger v2_lock_levels before update on public.v2_paper_signals for each row execute function public.v2_lock_levels();
-- تشغيل/إيقاف كل محرك من لوحة المالك (الأدمن بس)
create or replace function public.v2_set_engines(p jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v jsonb;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  v := jsonb_build_object('intraday', coalesce((p->>'intraday')::boolean, false), 'trend', coalesce((p->>'trend')::boolean, false), 'precision', coalesce((p->>'precision')::boolean, false));
  insert into public.config (key, value) values ('v2_engines', v::text) on conflict (key) do update set value = excluded.value;
  insert into public.v2_paper_events (kind, info) values ('v2_set_engines', v);
  return v;
end $$;
revoke all on function public.v2_set_engines(jsonb) from public, anon;
grant execute on function public.v2_set_engines(jsonb) to authenticated;
insert into public.config (key, value) values ('v2_engines', '{"intraday":false,"trend":false,"precision":false}'), ('v2_mode', 'paper') on conflict (key) do nothing;
commit;
-- الجدولة (بعد نشر الدالة وموافقة المالك فقط): كل 5 دقائق بالدقيقة 2، بعيد عن المحرك الحالي (1,6,11…)
-- select cron.schedule('vexora-v2', '2-57/5 * * * *', $$ select net.http_post(url := '<SUPABASE_URL>/functions/v1/vexora-engine-v2', headers := jsonb_build_object('Authorization','Bearer <SERVICE_ROLE>')) $$);
