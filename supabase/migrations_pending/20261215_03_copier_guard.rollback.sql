-- تراجع عن 20261215_03: يرجع copier_pull حرفياً كما قُرئ من الإنتاج 2026-12-15 (بصمة 77c5495433fc492c) ويحذف جدول التسليمات
begin;
CREATE OR REPLACE FUNCTION public.copier_pull(tok text, acct text, info jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a public.copier_accounts; L jsonb := public.cp_limits(); s jsonb; t jsonb; why text := ''; run boolean := true;
  bal numeric := nullif(info->>'balance','')::numeric; demo boolean := coalesce((info->>'demo')::boolean, false); sigs jsonb; c text;
  dpnl numeric; base numeric;
begin
  select * into a from public.copier_accounts where token = tok and tok is not null and length(tok) >= 20;
  if a.user_id is null or a.account <> btrim(coalesce(acct,'')) then return jsonb_build_object('ok', false, 'why', 'BAD_TOKEN'); end if;
  -- اليوم الجديد: نحفظ رصيد بداية اليوم
  update public.copier_accounts set balance = bal, equity = nullif(info->>'equity','')::numeric, currency = left(coalesce(info->>'currency',''),8),
    is_demo = demo, ea_version = left(coalesce(info->>'ver',''),20), last_seen = now(),
    server = coalesce(nullif(left(info->>'server',60),''), server),
    day_bal = case when day_start is distinct from (now() at time zone 'Asia/Riyadh')::date then bal else day_bal end,
    day_start = (now() at time zone 'Asia/Riyadh')::date
  where user_id = a.user_id returning * into a;
  s := public.cp_clean(a.settings);
  t := public.cp_today(a.user_id);
  base := coalesce(nullif(a.day_bal, 0), bal, 0);
  dpnl := coalesce((t->>'pnl')::numeric, 0);
  if not (L->>'on')::boolean then run := false; why := 'GLOBAL_OFF';
  elsif a.status <> 'approved' then run := false; why := 'NOT_APPROVED';
  elsif not a.active then run := false; why := 'USER_OFF';
  elsif not demo and not (L->>'live')::boolean then run := false; why := 'LIVE_LOCKED';
  elsif coalesce(bal, 0) < (L->>'min_bal')::numeric then run := false; why := 'LOW_BALANCE';
  elsif (t->>'opened')::int >= (s->>'max_day')::int then run := false; why := 'DAY_MAX_TRADES';
  elsif base > 0 and (s->>'day_target')::numeric > 0 and dpnl >= base * (s->>'day_target')::numeric / 100 then run := false; why := 'DAY_TARGET';
  elsif base > 0 and dpnl <= -base * (s->>'day_stop')::numeric / 100 then run := false; why := 'DAY_STOP';
  end if;
  if run then
    select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'sym', g.sym, 'bsym', replace(g.sym, '/', ''), 'side', g.side, 'type', coalesce(g.order_type, 'market'),
        'entry', g.entry, 'lo', g.lo, 'hi', g.hi, 'sl', g.sl, 'tp1', g.tp1, 'tp2', g.tp2, 'tp3', g.tp3, 'pct', g.pct, 'tf', g.tf, 'time', g.sig_time) order by g.sig_time), '[]')
      into sigs
    from public.signals g
    where g.status in ('pending','open') and g.sig_time > now() - interval '30 minutes' and g.sl is not null
      and (s->'syms') @> jsonb_build_array(g.sym)
      and ((L->>'src') = 'all' or coalesce(g.pct, 0) >= (L->>'min_pct')::numeric)
      and not exists (select 1 from public.copier_events e where e.account = a.account and e.signal_id = g.id and e.kind in ('open','skip'));
  end if;
  c := a.cmd;
  if c <> '' then update public.copier_accounts set cmd = '' where user_id = a.user_id; end if;
  return jsonb_build_object('ok', true, 'run', run, 'why', why, 'settings', s, 'max_open', least((s->>'max_open')::int, (L->>'max_open')::int),
    'left_today', greatest(0, (s->>'max_day')::int - (t->>'opened')::int), 'cmd', c, 'signals', coalesce(sigs, '[]'), 'server_time', now());
end $function$
;
drop table if exists public.copier_deliveries;
commit;
