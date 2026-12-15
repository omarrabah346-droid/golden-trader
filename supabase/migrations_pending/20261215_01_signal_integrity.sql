-- VEXORA · سلامة سجل التوصيات (مراجعة فقط، ما انطبقت على الإنتاج)
-- 2026-12-15 · يعالج على مستوى قاعدة البيانات، بغض النظر عن كود albasha-engine:
--   (1) تعديل مستويات التوصية بعد نشرها: يُمنع ويتسجّل كحدث edit_blocked، والسجل يبقى على المستويات المنشورة.
--   (2)(7) متابعة الصفقات المتجمدة: signal_track() يتابع كل توصية منشورة لحد ما تسكر، بدون حد يومي.
--   (6) الصفقة المفتوحة ما تنحسب ربح: vx_sig_r ترجع null للمفتوحة، وتستخدم النتيجة الصادقة r_net إذا موجودة.
--   (3)(4)(5) شمعة غير مكتملة / تكرار / بيانات قديمة لحظة النشر: تتسجّل كمخالفة (publish_violation) بدون إخفاء التوصية.
--       المنع الفعلي لازم يكون داخل المحرك قبل الإرسال لتيليجرام (انظر engine-core/vx-signal-core.mjs).
--   (8) نفس قواعد المتابعة بالضبط موجودة بـ engine-core (للمحرك والواجهة)، والاختبار يتأكد إن النتيجتين متطابقتين.
-- ما يحذف أي صف، وما يغير أي حدث قديم بـ signal_events. كل تغيير حالة ينضاف كحدث جديد عبر signal_audit الموجود.

begin;

-- ===== حفظ التعريفات الحية قبل استبدالها (حتى يكون التراجع حرفياً) =====
create table if not exists public.vx_migration_backup (mig text not null, obj text not null, def text not null, at timestamptz not null default now(), primary key (mig, obj));
alter table public.vx_migration_backup enable row level security;
revoke all on public.vx_migration_backup from anon, authenticated;
insert into public.vx_migration_backup (mig, obj, def)
  values ('20261215_01', 'vx_sig_r', pg_get_functiondef('public.vx_sig_r(public.signals)'::regprocedure))
  on conflict (mig, obj) do nothing;

-- ===== أعمدة النتيجة الصادقة =====
alter table public.signals add column if not exists r_net numeric;          -- النتيجة بوحدة المخاطرة بعد السبريد (للمسكّرة فقط)
alter table public.signals add column if not exists r_open numeric;         -- غير محققة للمفتوحة (للعرض فقط)
alter table public.signals add column if not exists mgmt text;              -- قاعدة الإدارة: thirds_be
alter table public.signals add column if not exists track_ver text;         -- نسخة المتابع
alter table public.signals add column if not exists track_tf text;          -- الفريم اللي انحسبت عليه النتيجة
alter table public.signals add column if not exists closed_at timestamptz;
alter table public.signals add column if not exists published_at timestamptz;

-- ===== (1) قفل التوصية بعد النشر + منع رجوع الحالة المسكّرة =====
create or replace function public.signal_integrity() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare blocked jsonb := '{}'; k text; allow boolean := coalesce(current_setting('vx.allow_edit', true), '') = '1';
        v text[] := '{}'; tsec int; risk double precision; mc timestamptz;
begin
  if tg_op = 'UPDATE' and old.tg_sent = 1 and not allow then
    foreach k in array array['sym','tf','side','sig_time','order_type','entry','lo','hi','sl','tp1','tp2','tp3'] loop
      if (to_jsonb(old) -> k) is distinct from (to_jsonb(new) -> k) then
        blocked := blocked || jsonb_build_object(k, jsonb_build_array(to_jsonb(old) -> k, to_jsonb(new) -> k));
      end if;
    end loop;
    if new.tg_sent is distinct from 1 then blocked := blocked || jsonb_build_object('tg_sent', jsonb_build_array(1, new.tg_sent)); end if;
    if old.status in ('win','loss','expired','breakeven') and new.status in ('pending','open') then
      blocked := blocked || jsonb_build_object('status', jsonb_build_array(old.status, new.status));
    end if;
    if blocked <> '{}' then
      new.sym := old.sym; new.tf := old.tf; new.side := old.side; new.sig_time := old.sig_time; new.order_type := old.order_type;
      new.entry := old.entry; new.lo := old.lo; new.hi := old.hi; new.sl := old.sl; new.tp1 := old.tp1; new.tp2 := old.tp2; new.tp3 := old.tp3;
      new.tg_sent := 1;
      if blocked ? 'status' then new.status := old.status; new.status_label := old.status_label; new.pips := old.pips; new.best := old.best; end if;
      insert into public.signal_events (signal_id, kind, changes, reason)
      values (old.id, 'edit_blocked', blocked, coalesce(nullif(current_setting('vx.reason', true), ''), 'تعديل بعد النشر مرفوض: السجل يبقى على المستويات المنشورة'));
    end if;
  end if;

  -- لحظة النشر: نسجّل المخالفات (بدون إخفاء: الرسالة ممكن تكون انرسلت فعلاً)
  if new.tg_sent = 1 and (tg_op = 'INSERT' or old.tg_sent is distinct from 1) then
    new.published_at := coalesce(new.published_at, now());
    begin   -- فحص المخالفات ما لازم يوقف كتابة المحرك أبداً

    tsec := public.tf_sec(new.tf);
    if now() < new.sig_time + make_interval(secs => tsec) then v := array_append(v, 'forming_candle'); end if;
    if now() > new.sig_time + make_interval(secs => tsec * (1 + coalesce(nullif((select value from public.config where key = 'qf_max_age_bars'), '')::int, 3))) then v := array_append(v, 'late_signal'); end if;
    select updated_at into mc from public.market_cache where sym = new.sym and tf = new.tf;
    if mc is null or mc < now() - make_interval(secs => 3 * tsec) then v := array_append(v, 'stale_data'); end if;
    risk := abs(coalesce(new.entry, 0) - coalesce(new.sl, 0));
    if exists (select 1 from public.signals g where g.id <> new.id and g.tg_sent = 1 and g.sym = new.sym and g.side = new.side
               and g.status in ('pending','open') and abs(g.entry - new.entry) <= 0.5 * nullif(risk, 0)) then v := array_append(v, 'duplicate'); end if;
    if array_length(v, 1) > 0 then
      insert into public.signal_events (signal_id, kind, changes, reason)
      values (new.id, 'publish_violation', jsonb_build_object('rules', to_jsonb(v), 'sig_time', new.sig_time, 'data_at', mc), 'نُشرت رغم مخالفة قواعد النشر');
    end if;
    exception when others then
      raise warning 'signal_integrity: violation check skipped for %: %', new.id, sqlerrm;
    end;
  end if;
  return new;
end $$;

drop trigger if exists signals_integrity on public.signals;
create trigger signals_integrity before insert or update on public.signals
  for each row execute function public.signal_integrity();

-- ===== (2)(7) المتابع المستمر: نفس قواعد engine-core/vx-signal-core.mjs → track() حرفياً =====
-- bars: مصفوفة [t,o,h,l,c] مرتبة. tfsec: فريم الإشارة. spread بوحدة السعر.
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
    if (case when d > 0 then l <= sl else h >= sl end) then
      reason := case when best >= 1 then 'be' else 'sl' end;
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

-- المستويات لحظة النشر (من signal_events): created + أي تعديل قبل حدث published. أي تعديل بعد النشر ما ينحسب.
create or replace function public.vx_pub_levels(g public.signals) returns public.signals
language plpgsql stable set search_path to 'public' as $$
declare b jsonb; pa timestamptz; e record; k text;
begin
  select changes into b from public.signal_events where signal_id = g.id and kind = 'created' order by at, id limit 1;
  if b is null then return g; end if;
  if coalesce(b->>'tg_sent', '0') <> '1' then
    select at into pa from public.signal_events where signal_id = g.id and kind = 'published' order by at, id limit 1;
    if pa is null then return g; end if;
    for e in select changes from public.signal_events where signal_id = g.id and kind in ('edited','status','published') and at <= pa order by at, id loop
      for k in select jsonb_object_keys(e.changes) loop
        if k in ('side','entry','sl','tp1','tp2','tp3') then b := b || jsonb_build_object(k, e.changes->k->1); end if;
      end loop;
    end loop;
  end if;
  g.side := coalesce(b->>'side', g.side);
  g.entry := coalesce((b->>'entry')::double precision, g.entry); g.sl := coalesce((b->>'sl')::double precision, g.sl);
  g.tp1 := coalesce((b->>'tp1')::double precision, g.tp1); g.tp2 := coalesce((b->>'tp2')::double precision, g.tp2); g.tp3 := coalesce((b->>'tp3')::double precision, g.tp3);
  return g;
end $$;

create or replace function public.vx_pip(sym text) returns double precision language sql immutable as $$
  select case when sym in ('BTC/USD') then 1 when sym in ('XAU/USD','ETH/USD') then 0.1 when sym in ('XAG/USD') then 0.01
              when sym like '%JPY' then 0.01 else 0.0001 end::double precision $$;

-- يتابع التوصيات المنشورة المفتوحة/المعلّقة، والقديمة اللي انحسبت ربح وهي مفتوحة.
-- tracker_mode = 'stale_only' (افتراضي): احتياط بس. إذا المحرك شغّال (حدّث market_cache آخر 20 دقيقة) المتابع ما يسوي شي،
-- حتى ما تنعالج نفس التوصية مرتين. وإذا المحرك واقف يعالج اللي ما تحدّثت آخر 30 دقيقة. 'all': كلها (مرة وحدة بخطوة 02).
-- قفل advisory يمنع تشغيلتين للمتابع بنفس الوقت.
create or replace function public.signal_track() returns integer
language plpgsql security definer set search_path to 'public' as $$
declare g public.signals; bars jsonb; ttf text; r jsonb; n int := 0; tsec int; sp double precision; spreads jsonb;
        mode text := coalesce((select value from public.config where key = 'tracker_mode'), 'stale_only');
        ver text := 'track-2026-12-15.5'; lbl text; stt text; risk double precision; p public.signals; pt bigint; hb jsonb;
begin
  if not pg_try_advisory_xact_lock(hashtext('vexora.signal_track')) then return 0; end if;
  if mode <> 'all' and coalesce((select max(updated_at) from public.market_cache), '-infinity') > now() - interval '20 minutes' then return 0; end if;
  spreads := coalesce(nullif((select value from public.config where key = 'qf_spread'), '')::jsonb, '{}');
  perform set_config('vx.allow_edit', '1', true);
  for g in select * from public.signals where tg_sent = 1 and r_net is null
            and (status in ('pending','open') or (status = 'win' and status_label like '%مفتوحة%'))
            and (mode = 'all' or updated_at < now() - interval '30 minutes') order by sig_time loop
    tsec := public.tf_sec(g.tf);
    -- شموع فريم الإشارة إذا تغطي البداية، وإلا H1 احتياط
    ttf := null;
    for ttf in select m.tf from public.market_cache m
               where m.sym = g.sym and m.tf in (g.tf, 'H1') and jsonb_typeof(m.data) = 'array' and jsonb_array_length(m.data) > 0
                 and (m.data->0->>0)::bigint <= extract(epoch from g.sig_time)::bigint
               order by (m.tf = g.tf) desc limit 1 loop end loop;
    if ttf is null then
      if g.sig_time < now() - interval '7 days' and g.status_label not like 'تعذّر التحقق%' then
        perform set_config('vx.reason', 'متابع: ما تتوفر أسعار تغطي التوصية', true);
        update public.signals set status_label = 'تعذّر التحقق: ما تتوفر أسعار', track_ver = ver, updated_at = now() where id = g.id;
        n := n + 1;
      end if;
      continue;
    end if;
    select data into bars from public.market_cache where sym = g.sym and tf = ttf;
    sp := coalesce((spreads->>g.sym)::double precision, 0);
    p := public.vx_pub_levels(g);                    -- يحكم على المستويات المنشورة، مو المعدّلة بعدين
    pt := extract(epoch from coalesce(g.published_at,
            (select min(at) from public.signal_events where signal_id = g.id and kind = 'published'),
            (select min(at) from public.signal_events where signal_id = g.id and kind = 'created' and changes->>'tg_sent' = '1'),
            g.created_at))::bigint;
    r := public.vx_track(p, bars, tsec, sp, 12, ttf <> g.tf, pt, public.tf_sec(ttf));
    -- شموع الفريم الأصلي خلصت قبل ما تسكر الصفقة: نكمل على H1 إذا يغطي البداية ويمتد أبعد
    if r->>'state' in ('pending','open') and ttf <> 'H1' then
      hb := null;
      select m.data into hb from public.market_cache m where m.sym = g.sym and m.tf = 'H1' and jsonb_typeof(m.data) = 'array' and jsonb_array_length(m.data) > 0
        and (m.data->0->>0)::bigint <= extract(epoch from g.sig_time)::bigint
        and (m.data->-1->>0)::bigint > (bars->-1->>0)::bigint;
      if hb is not null then bars := hb; ttf := 'H1'; end if;
    end if;
    r := public.vx_track(p, bars, tsec, sp, 12, ttf <> g.tf, pt, public.tf_sec(ttf));
    if not (r->>'started')::boolean then continue; end if;
    risk := abs(p.entry - p.sl);
    stt := case r->>'state' when 'closed' then case when r->>'reason' = 'tp3' then 'win'
                                                     when (r->>'r')::numeric > 0 then 'win' when (r->>'r')::numeric < 0 then 'loss' else 'breakeven' end
                            else r->>'state' end;
    lbl := case when stt = 'pending' then 'بانتظار التفعيل' when stt = 'expired' then 'انتهت بدون تفعيل'
                when stt = 'open' then case when (r->>'best')::int > 0 then 'مفتوحة · تحقق الهدف ' || (r->>'best') else 'مفتوحة' end
                when r->>'reason' = 'tp3' then 'الهدف 3 ✓' when r->>'reason' = 'sl' then 'ضربت الوقف'
                else 'الهدف ' || (r->>'best') || ' ✓ ثم الخروج على الدخول' end
           || case when ttf <> g.tf then ' (تحقق على ' || ttf || ')' else '' end;
    if stt is distinct from g.status or lbl is distinct from g.status_label or (r->>'r') is not null then
      perform set_config('vx.reason', 'متابع مستمر ' || ver || ' · ثلث عند كل هدف والوقف للدخول بعد الهدف 1 · بعد السبريد', true);
      update public.signals set status = stt, status_label = lbl, best = (r->>'best')::int,
        r_net = (r->>'r')::numeric, r_open = (r->>'r_open')::numeric, mgmt = 'thirds_be', track_ver = ver, track_tf = ttf,
        pips = case when r->>'r' is not null and risk > 0 then round((r->>'r')::numeric * risk / public.vx_pip(g.sym))::int end,
        closed_at = case when r->>'exit_t' is not null and stt in ('win','loss','breakeven','expired') then to_timestamp((r->>'exit_t')::bigint) end,
        updated_at = now()
      where id = g.id;
      n := n + 1;
    end if;
  end loop;
  -- إعادة تقييم الصفقات القديمة المسكّرة: نحسب r_net الصادق بعمود جديد بس. الحالة والتسمية القديمة ما تتغير،
  -- والحدث 'rescored' يوثّق القيمة القديمة (vx_sig_r) والجديدة.
  for g in select * from public.signals where tg_sent = 1 and r_net is null and status in ('win','loss') and status_label not like '%مفتوحة%' order by sig_time loop
    ttf := null;
    for ttf in select m.tf from public.market_cache m where m.sym = g.sym and m.tf in (g.tf, 'H1') and jsonb_typeof(m.data) = 'array' and jsonb_array_length(m.data) > 0
                 and (m.data->0->>0)::bigint <= extract(epoch from g.sig_time)::bigint order by (m.tf = g.tf) desc limit 1 loop end loop;
    if ttf is null then continue; end if;
    select data into bars from public.market_cache where sym = g.sym and tf = ttf;
    p := public.vx_pub_levels(g);
    pt := extract(epoch from coalesce(g.published_at, (select min(at) from public.signal_events where signal_id = g.id and kind = 'published'),
            (select min(at) from public.signal_events where signal_id = g.id and kind = 'created' and changes->>'tg_sent' = '1'), g.created_at))::bigint;
    r := public.vx_track(p, bars, public.tf_sec(g.tf), coalesce((spreads->>g.sym)::double precision, 0), 12, ttf <> g.tf, pt, public.tf_sec(ttf));
    if r->>'state' <> 'closed' and ttf <> 'H1' then
      hb := null;
      select m.data into hb from public.market_cache m where m.sym = g.sym and m.tf = 'H1' and jsonb_typeof(m.data) = 'array' and jsonb_array_length(m.data) > 0
        and (m.data->0->>0)::bigint <= extract(epoch from g.sig_time)::bigint and (m.data->-1->>0)::bigint > (bars->-1->>0)::bigint;
      if hb is not null then bars := hb; ttf := 'H1';
        r := public.vx_track(p, bars, public.tf_sec(g.tf), coalesce((spreads->>g.sym)::double precision, 0), 12, true, pt, 3600); end if;
    end if;
    if r->>'state' <> 'closed' then continue; end if;
    insert into public.signal_events (signal_id, kind, changes, reason) values (g.id, 'rescored',
      jsonb_build_object('r_old', public.vx_sig_r(g), 'r_net', (r->>'r')::numeric, 'track_tf', ttf, 'mgmt', 'thirds_be', 'ver', ver),
      'إعادة تقييم صادقة: ثلث عند كل هدف والوقف للدخول بعد الهدف 1، بعد السبريد، على المستويات المنشورة');
    update public.signals set r_net = (r->>'r')::numeric, mgmt = 'thirds_be', track_ver = ver, track_tf = ttf where id = g.id;
    n := n + 1;
  end loop;
  return n;
end $$;

-- ===== (6) الإحصائيات: المفتوحة ما تنحسب، والنتيجة الصادقة أولاً =====
create or replace function public.vx_sig_r(s public.signals) returns numeric language sql immutable as $$
  select case
    when s.r_net is not null then s.r_net
    when s.status not in ('win','loss') or s.status_label like '%مفتوحة%' then null
    when s.status = 'loss' then -1
    when s.entry is not null and s.sl is not null and abs(s.entry - s.sl) > 0 then
      round((abs(coalesce(case coalesce(s.best, 1) when 3 then s.tp3 when 2 then s.tp2 else s.tp1 end, s.tp1) - s.entry) / abs(s.entry - s.sl))::numeric, 3)
    else null end;
$$;

revoke all on function public.signal_track() from public, anon, authenticated;
revoke all on function public.vx_track(public.signals, jsonb, int, double precision, int, boolean, bigint, int) from public, anon, authenticated;
revoke all on function public.vx_pub_levels(public.signals) from public, anon, authenticated;

-- الجدولة (يشغّلها المالك بعد المراجعة):
-- select cron.schedule('vx-track', '3-58/5 * * * *', $$select public.signal_track()$$);

commit;
