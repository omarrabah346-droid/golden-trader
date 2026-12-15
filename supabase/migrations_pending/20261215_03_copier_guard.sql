-- VEXORA · حماية ناسخ الصفقات (مراجعة فقط، ما انطبقت على الإنتاج)
-- يعتمد على 20261215_01 (أعمدة published_at و track_ver ودالة vx_pub_levels).
-- مبني على نص copier_pull الحي المقروء من الإنتاج 2026-12-15 (بصمة 77c5495433fc492c)، والتغيير محصور بشروط اختيار التوصيات.
-- صيغة الرد للـ EA (copier_pull_txt) ما تتغير حرف، فالـ EA الحالي (VexoraCopier.ex5) يشتغل بدون تحديث.
--
-- الضمانات:
--  (1) بس المنشورة: tg_sent = 1
--  (2) ما انرفضت بفلتر الجودة: ما إلها سجل بـ signal_rejections
--  (3) فعّالة فعلاً: pending/open، ما تحقق أي هدف بعد (best = 0)، وما معلّمة «تعذّر التحقق»
--  (4) طازجة: خلال 30 دقيقة من لحظة النشر (published_at)، مو من وقت الشمعة.
--      المحرك الجديد ينشر بعد إغلاق الشمعة، فشرط sig_time القديم كان راح يمنع كل توصيات H1.
--  (5) المستويات = المستويات المنشورة (vx_pub_levels)، حتى لو صار تعديل
--  (6) منع تكرار التنفيذ: كل توصية تنسلّم لكل حساب **مرة وحدة**. إذا ضاع تأكيد الاستلام (الـ EA فتح الصفقة بس التقرير ما وصل)
--      ما تنعاد أبداً، فما يصير تنفيذ مكرر. تنعاد بس إذا الـ EA نفسه بلّغ عن خطأ (kind = 'error') بعد آخر تسليم، وبحد أقصى 3 مرات.
--      الأفضلية للأمان: صفقة فائتة أهون من صفقة حقيقية مكررة. التسليمات بدون تأكيد تبين بالاستعلام بآخر الملف.
--  (7) إدارة الصفقات المفتوحة ما تتأثر: cmd و run و max_open و left_today وتقارير copier_report كما هي.

begin;

create table if not exists public.copier_deliveries (
  account text not null,
  signal_id text not null,
  n int not null default 1,
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  primary key (account, signal_id)
);
alter table public.copier_deliveries enable row level security;   -- ما أكو سياسات: للدوال (security definer) بس
revoke all on public.copier_deliveries from anon, authenticated;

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
    with cand as (
      select p.*, g.pct as g_pct, g.sig_time as g_time
      from public.signals g
      cross join lateral (select (public.vx_pub_levels(g)).*) p
      where g.tg_sent = 1                                                                 -- (1)
        and not exists (select 1 from public.signal_rejections r where r.signal_id = g.id) -- (2)
        and g.status in ('pending','open') and coalesce(g.best, 0) = 0                    -- (3)
        and g.status_label not like 'تعذّر التحقق%'
        and coalesce(g.published_at, g.created_at) > now() - interval '30 minutes'       -- (4)
        and g.sl is not null
        and (s->'syms') @> jsonb_build_array(g.sym)
        and ((L->>'src') = 'all' or coalesce(g.pct, 0) >= (L->>'min_pct')::numeric)
        and not exists (select 1 from public.copier_events e where e.account = a.account and e.signal_id = g.id and e.kind in ('open','skip'))
        and not exists (select 1 from public.copier_deliveries d where d.account = a.account and d.signal_id = g.id   -- (6)
                        and (d.n >= 3 or not exists (select 1 from public.copier_events x where x.account = a.account and x.signal_id = g.id
                                                     and x.kind = 'error' and x.at > d.last_at)))
      order by g.sig_time
      for update of g skip locked                                                         -- سحبين بنفس اللحظة ما ياخذون نفس التوصية
    ), upd as (
      insert into public.copier_deliveries as d (account, signal_id) select a.account, cand.id from cand
      on conflict (account, signal_id) do update set n = d.n + 1, last_at = now()
      returning d.signal_id
    )
    select coalesce(jsonb_agg(jsonb_build_object('id', cand.id, 'sym', cand.sym, 'bsym', replace(cand.sym, '/', ''), 'side', cand.side, 'type', coalesce(cand.order_type, 'market'),
        'entry', cand.entry, 'lo', cand.lo, 'hi', cand.hi, 'sl', cand.sl, 'tp1', cand.tp1, 'tp2', cand.tp2, 'tp3', cand.tp3, 'pct', cand.g_pct, 'tf', cand.tf, 'time', cand.g_time) order by cand.g_time), '[]')
      into sigs
    from cand where cand.id in (select signal_id from upd);
  end if;
  c := a.cmd;
  if c <> '' then update public.copier_accounts set cmd = '' where user_id = a.user_id; end if;
  return jsonb_build_object('ok', true, 'run', run, 'why', why, 'settings', s, 'max_open', least((s->>'max_open')::int, (L->>'max_open')::int),
    'left_today', greatest(0, (s->>'max_day')::int - (t->>'opened')::int), 'cmd', c, 'signals', coalesce(sigs, '[]'), 'server_time', now());
end $function$;

commit;

-- مراقبة (قراءة فقط): تسليمات ما انأكدت خلال 5 دقائق
-- select d.account, d.signal_id, d.n, d.first_at from public.copier_deliveries d
-- where d.first_at < now() - interval '5 minutes'
--   and not exists (select 1 from public.copier_events e where e.account = d.account and e.signal_id = d.signal_id and e.kind in ('open','skip','error'));
