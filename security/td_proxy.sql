-- =====================================================================
-- VEXORA · وسيط Twelve Data الآمن — جداول التخزين المؤقت وتحديد المعدل
-- الصق في: Supabase → SQL Editor → New query → Run  (آمن للتكرار)
-- كل الجداول مقفلة بـ RLS بلا أي سياسة = لا يصل لها المتصفح أبداً،
-- والدالة تستعملها عبر service_role فقط.
-- =====================================================================
create table if not exists public.td_cache (
  k          text primary key,           -- مثال: XAU/USD|1h|1000
  payload    jsonb not null,
  fetched_at timestamptz not null default now()
);
create table if not exists public.td_rate (          -- عدّاد طلبات لكل مستخدم في الدقيقة
  uid uuid not null, win timestamptz not null, n int not null default 0,
  primary key (uid, win)
);
create table if not exists public.td_budget (        -- ميزانية Twelve Data (8/دقيقة و800/يوم)
  scope text not null, win text not null, n int not null default 0,
  primary key (scope, win)
);
alter table public.td_cache  enable row level security;
alter table public.td_rate   enable row level security;
alter table public.td_budget enable row level security;
revoke all on public.td_cache, public.td_rate, public.td_budget from anon, authenticated;

-- حدّ لكل مستخدم: يرجع true إذا مسموح
create or replace function public.td_rate_hit(p_uid uuid, p_limit int) returns boolean
language plpgsql security definer set search_path = public as $$
declare w timestamptz := date_trunc('minute', now()); c int;
begin
  insert into td_rate(uid, win, n) values (p_uid, w, 1)
  on conflict (uid, win) do update set n = td_rate.n + 1 returning n into c;
  delete from td_rate where win < now() - interval '10 minutes' and random() < 0.05;
  return c <= p_limit;
end $$;

-- ميزانية المزوّد: يأخذ وحدة واحدة إذا لم تتجاوز حد الدقيقة والحد اليومي
create or replace function public.td_budget_take(p_min int, p_day int) returns boolean
language plpgsql security definer set search_path = public as $$
declare m text := to_char(now() at time zone 'utc','YYYY-MM-DD"T"HH24:MI');
        d text := to_char(now() at time zone 'utc','YYYY-MM-DD'); cm int; cd int;
begin
  select coalesce(n,0) into cm from td_budget where scope='min' and win=m;
  select coalesce(n,0) into cd from td_budget where scope='day' and win=d;
  if coalesce(cm,0) >= p_min or coalesce(cd,0) >= p_day then return false; end if;
  insert into td_budget values ('min', m, 1) on conflict (scope, win) do update set n = td_budget.n + 1;
  insert into td_budget values ('day', d, 1) on conflict (scope, win) do update set n = td_budget.n + 1;
  delete from td_budget where scope='min' and win < to_char((now() - interval '1 hour') at time zone 'utc','YYYY-MM-DD"T"HH24:MI');
  return true;
end $$;

revoke all on function public.td_rate_hit(uuid,int), public.td_budget_take(int,int) from public, anon, authenticated;
grant execute on function public.td_rate_hit(uuid,int), public.td_budget_take(int,int) to service_role;
grant select, insert, update, delete on public.td_cache, public.td_rate, public.td_budget to service_role;
