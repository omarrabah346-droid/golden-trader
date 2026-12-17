-- ============================================================
-- VEXORA · رادار السوق (المرحلة 2) · ترحيل مستقل للمراجعة — ما مطبّق على الإنتاج. ينطبق بعد 20261217_radar_01.sql
-- 1) ميزانية الترجمة: حجز ذرّي قبل كل طلب (عدد الأخبار الفعلي، يوم بغداد، ما يتجاوز السقف حتى مع تشغيل متزامن)
-- 2) بيانات السوق الرسمية (عوائد، EFFR، CPI) للبطاقات
-- 3) الاستطلاعات والتحديات ونتائجها، روابط الدعوة والمنضمين، حملات الموقع (زيارات وتسجيلات عبر نظام الحملات الموجود)
-- كل شي جديد مطفي. الترجمة المدفوعة تبقى مطفية (radar_tr_on = 0) حتى موافقة المالك.
-- الرجوع: 20261217_radar_02_rollback.sql
-- ============================================================

-- 1) ميزانية الترجمة ------------------------------------------------------------
alter table public.radar_runs add column if not exists reserved boolean not null default false;
-- بداية اليوم بتوقيت بغداد (UTC+3 ثابت) كـ timestamptz
create or replace function public.radar_bgd_day_start(t timestamptz default now()) returns timestamptz
language sql immutable as $$ select date_trunc('day', t at time zone 'Asia/Baghdad') at time zone 'Asia/Baghdad' $$;
-- يحجز n ترجمة بكلفة تقديرية. يرجّع رقم الحجز، أو null إذا يتجاوز السقف اليومي (عدد أخبار) أو الشهري (دولار).
-- القفل يخلي دورتين متزامنتين ما يحجزون نفس الحصة.
create or replace function public.radar_tr_reserve(p_n int, p_est_usd numeric) returns bigint
language plpgsql security definer set search_path = public as $$
declare day_used int; month_used numeric; lim_day int; lim_month numeric; rid bigint;
begin
  if coalesce(p_n, 0) <= 0 then return null; end if;
  perform pg_advisory_xact_lock(hashtext('vexora.radar_tr_budget'));
  lim_day := coalesce(nullif(public.cfg('radar_ai_daily'), '')::int, 60);
  lim_month := coalesce(nullif(public.cfg('radar_ai_month_usd'), '')::numeric, 3);
  select coalesce(sum(translated), 0) into day_used from public.radar_runs where action = 'translate' and at >= public.radar_bgd_day_start();
  select coalesce(sum(cost_usd), 0) into month_used from public.radar_runs where action = 'translate' and at >= date_trunc('month', now() at time zone 'Asia/Baghdad') at time zone 'Asia/Baghdad';
  if day_used + p_n > lim_day or month_used + coalesce(p_est_usd, 0) > lim_month then return null; end if;
  insert into public.radar_runs (action, translated, cost_usd, reserved) values ('translate', p_n, coalesce(p_est_usd, 0), true) returning id into rid;
  return rid;
end $$;
-- بعد الطلب: الكلفة الفعلية (أو صفر وإرجاع الحصة إذا فشل الطلب)
create or replace function public.radar_tr_settle(p_id bigint, p_ok boolean, p_n int, p_in int, p_out int, p_usd numeric, p_ms int, p_err text default null) returns void
language sql security definer set search_path = public as $$
  update public.radar_runs set translated = case when p_ok then p_n else 0 end, tokens_in = p_in, tokens_out = p_out, cost_usd = case when p_ok then p_usd else 0 end,
    tr_ms = p_ms, err = left(p_err, 200), reserved = false where id = p_id and action = 'translate' $$;
revoke all on function public.radar_tr_reserve(int, numeric), public.radar_tr_settle(bigint, boolean, int, int, int, numeric, int, text) from public, anon, authenticated;

-- 2) بيانات رسمية للبطاقات -------------------------------------------------------
create table if not exists public.radar_data (key text primary key, data jsonb not null, source text, updated_at timestamptz not null default now());

-- 3) الاستطلاعات والتحديات -------------------------------------------------------
create table if not exists public.radar_polls (
  id bigserial primary key, post_id bigint references public.radar_posts(id), kind text not null check (kind in ('quiz','opinion','gold_challenge')),
  question text not null, options jsonb not null, correct_option int, explanation text,
  ref_price numeric, ref_at timestamptz, closes_at timestamptz not null,
  chat text, tg_message_id bigint, tg_poll_id text,
  results jsonb, total_voters int, resolved_at timestamptz, outcome jsonb, created_at timestamptz not null default now());
create index if not exists radar_polls_open_idx on public.radar_polls (closes_at) where resolved_at is null;

-- 4) روابط الدعوة والمنضمين --------------------------------------------------------
create table if not exists public.radar_invites (
  id bigserial primary key, name text not null unique check (name ~ '^radar-[a-z0-9-]{2,24}$'), chat text not null, link text, created_at timestamptz not null default now(), revoked boolean not null default false);
create table if not exists public.radar_joins (
  id bigserial primary key, chat text not null, invite_name text, user_hash text not null, status text not null check (status in ('joined','left')), at timestamptz not null default now());
create index if not exists radar_joins_inv_idx on public.radar_joins (invite_name, at);

-- 5) حملات الموقع: نفس نظام الحملات الموجود (camp_visits + profiles.signup_campaign) يقيس الزيارات والتسجيلات من روابط الرادار
insert into public.campaigns (name, goal, code, channel, active)
select x.name, 'رادار السوق: زيارات وتسجيلات من منشورات القناة', x.code, 'telegram', true from (values
  ('رادار · الأخبار', 'radar-news'), ('رادار · الذهب', 'radar-gold'), ('رادار · ترامب', 'radar-trump'), ('رادار · التحديات', 'radar-challenge'),
  ('رادار · سؤال اليوم', 'radar-quiz'), ('رادار · الحصيلة', 'radar-wrap'), ('رادار · الستوري', 'radar-story')) x(name, code)
where not exists (select 1 from public.campaigns c where c.code = x.code);

-- 6) إعدادات جديدة (مطفية / محافظة). الجدول: رادار الذهب 12:00 وتحركات الأسواق 18:00 حتى ما يتعارضون ويّا افتتاح لندن ونيويورك شتاءً
update public.config set value = '[{"at":"09:00","kind":"agenda"},{"at":"12:00","kind":"gold_radar"},{"at":"13:00","kind":"analysts"},{"at":"15:00","kind":"us_data"},{"at":"18:00","kind":"markets_move"},{"at":"19:00","kind":"challenge"},{"at":"21:00","kind":"daily_wrap"},{"at":"23:00","kind":"next_day"}]' where key = 'radar_schedule' and value like '%"11:00","kind":"gold_radar"%';
insert into public.config (key, value, members) values
  ('radar_tr_provider', 'anthropic', false),     -- anthropic (مدفوع) | cloudflare (مجاني بحد يومي، يحتاج حساب) | none
  ('radar_min_gap_min', '25', false),            -- أقل فاصل بين منشورين عاديين (العاجل مستثنى)
  ('radar_gold_move_usd', '12', false),          -- حركة الذهب خلال 15 دقيقة اللي تستاهل منشور
  ('radar_gold_cooldown_min', '90', false),
  ('radar_slots_on', '0', false),                -- منشورات الجدول اليومي
  ('radar_polls_on', '0', false)                 -- الاستطلاعات والتحديات
on conflict (key) do nothing;

-- 7) النمو: أرقام متوفرة فعلياً بس
create or replace function public.radar_growth(p_days int default 30) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare since timestamptz := now() - make_interval(days => greatest(p_days, 1));
begin
  if not public.has_perm('news') then raise exception 'FORBIDDEN'; end if;
  return jsonb_build_object(
    'campaigns', coalesce((select jsonb_agg(jsonb_build_object('code', c.code, 'visits', (select count(*) from public.camp_visits v where v.code = c.code and v.created_at >= since),
        'signups', (select count(*) from public.profiles p where p.signup_campaign = c.code and p.created_at >= since)) order by c.code) from public.campaigns c where c.code like 'radar-%'), '[]'),
    'invites', coalesce((select jsonb_agg(jsonb_build_object('name', i.name, 'link', i.link, 'joined', (select count(*) from public.radar_joins j where j.invite_name = i.name and j.status = 'joined' and j.at >= since))) from public.radar_invites i where not i.revoked), '[]'),
    'left', (select count(*) from public.radar_joins where status = 'left' and at >= since),
    'joined_total', (select count(*) from public.radar_joins where status = 'joined' and at >= since),
    'posts', (select count(*) from public.radar_posts where status = 'sent' and sent_at >= since),
    'polls', coalesce((select jsonb_agg(jsonb_build_object('kind', kind, 'question', question, 'voters', total_voters, 'at', created_at) order by total_voters desc nulls last) from (select * from public.radar_polls where resolved_at is not null and created_at >= since order by total_voters desc nulls last limit 10) z), '[]'),
    'by_kind', coalesce((select jsonb_object_agg(kind, n) from (select kind, count(*) n from public.radar_posts where status = 'sent' and sent_at >= since group by kind) k), '{}'),
    'unavailable', jsonb_build_array('مشاهدات كل منشور', 'إعادة التوجيه لكل منشور', 'أسباب المغادرة'),
    'days', p_days);
end $$;
revoke all on function public.radar_growth(int) from public, anon; grant execute on function public.radar_growth(int) to authenticated;

-- 8) لوحة المالك: نفس الدالة مع المفاتيح الجديدة وإنشاء رابط دعوة (الإنشاء الفعلي بتيليجرام تسويه دالة الخادم)
create or replace function public.admin_radar(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a text := coalesce(p->>'a', ''); k text; v text;
begin
  if not public.has_perm('news') then raise exception 'FORBIDDEN'; end if;
  if a = 'status' then
    return jsonb_build_object(
      'cfg', (select jsonb_object_agg(key, value) from public.config where key like 'radar\_%' escape '\'),
      'sources', (select coalesce(jsonb_agg(to_jsonb(s) order by s.grp, s.key), '[]') from public.radar_sources s),
      'queue', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'status', status, 'body', body_html, 'created_at', created_at, 'reason', reason, 'auto', auto) order by created_at desc), '[]')
                from (select * from public.radar_posts where status in ('draft','approved','failed') order by created_at desc limit 50) q),
      'sent_today', (select count(*) from public.radar_posts where status = 'sent' and sent_at >= public.radar_bgd_day_start()),
      'rejected', (select coalesce(jsonb_agg(jsonb_build_object('title', coalesce(title_ar, title), 'source', source, 'reason', rejected_reason, 'at', fetched_at) order by fetched_at desc), '[]')
                   from (select * from public.radar_items where status = 'rejected' and rejected_reason not like 'مصدر تأكيد%' order by fetched_at desc limit 40) x),
      'runs', (select coalesce(jsonb_agg(to_jsonb(x) order by x.at desc), '[]') from (select * from public.radar_runs order by at desc limit 40) x),
      'tr_today', (select coalesce(sum(translated), 0) from public.radar_runs where action = 'translate' and at >= public.radar_bgd_day_start()),
      'cost_month', (select coalesce(sum(cost_usd), 0) from public.radar_runs where action = 'translate' and at >= date_trunc('month', now() at time zone 'Asia/Baghdad') at time zone 'Asia/Baghdad'));
  elsif a = 'source' then
    update public.radar_sources set enabled = coalesce((p->>'enabled')::boolean, enabled), every_min = coalesce((p->>'every_min')::int, every_min), updated_at = now()
     where key = p->>'key' and (coalesce((p->>'enabled')::boolean, false) = false or use_mode <> 'blocked');
    if not found then raise exception 'BAD_SOURCE: مصدر غير موجود أو محجوب (ما نتجاوز الحماية)'; end if;
  elsif a = 'add_source' then
    insert into public.radar_sources (key, name, grp, region, kind, tier, url, use_mode, lang, note)
    values (p->>'key', p->>'name', p->>'grp', coalesce(p->>'region', 'world'), p->>'kind', p->>'tier', p->>'url', coalesce(p->>'use_mode', 'headline'), p->>'lang', p->>'note');
  elsif a = 'disable_source' then
    update public.radar_sources set enabled = false, updated_at = now() where key = p->>'key';
  elsif a = 'post' then
    if p->>'do' = 'approve' then update public.radar_posts set status = 'approved', approved_by = auth.uid(), approved_at = now() where id = (p->>'id')::bigint and status in ('draft','failed');
    elsif p->>'do' = 'reject' then update public.radar_posts set status = 'rejected', reason = left(coalesce(p->>'reason', 'رفض يدوي'), 200) where id = (p->>'id')::bigint and status in ('draft','approved','failed');
    else raise exception 'BAD_ACTION'; end if;
  elsif a = 'invite' then
    insert into public.radar_invites (name, chat) values (p->>'name', coalesce(nullif(public.cfg('radar_chat'), ''), 'unset'));
  elsif a = 'cfg' then
    for k, v in select key, value from jsonb_each_text(coalesce(p->'cfg', '{}')) loop
      if k not in ('radar_on','radar_publish','radar_tr_on','radar_chat','radar_test_chat','radar_channel_link','radar_auto_kinds','radar_daily_max','radar_quiet','radar_schedule','radar_ai_daily','radar_ai_month_usd','radar_img',
                   'radar_tr_provider','radar_min_gap_min','radar_gold_move_usd','radar_gold_cooldown_min','radar_slots_on','radar_polls_on') then raise exception 'BAD_KEY %', k; end if;
      insert into public.config (key, value, members) values (k, v, false) on conflict (key) do update set value = excluded.value;
    end loop;
  elsif a = 'stop' then
    update public.config set value = '0' where key in ('radar_publish');
    update public.radar_posts set status = 'draft', reason = 'إيقاف فوري من المالك' where status = 'approved';
  else raise exception 'BAD_ACTION';
  end if;
  perform public.log_admin('رادار السوق: ' || a, 'radar', p - 'cfg' || jsonb_build_object('keys', (select jsonb_agg(x) from jsonb_object_keys(coalesce(p->'cfg', '{}')) x)));
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.admin_radar(jsonb) from public, anon; grant execute on function public.admin_radar(jsonb) to authenticated;

alter table public.radar_data enable row level security; alter table public.radar_polls enable row level security;
alter table public.radar_invites enable row level security; alter table public.radar_joins enable row level security;
revoke all on public.radar_data, public.radar_polls, public.radar_invites, public.radar_joins from anon, authenticated;

-- 9) مصادر المرحلة 2 (مطفية). BEA و EIA تشتغل بدون ترويسات، BLS و DOL و RBA بترويسة النظام القديم
alter table public.radar_sources add column if not exists hdr text not null default 'legacy' check (hdr in ('legacy','none'));
alter table public.radar_sources add column if not exists confirm_only boolean not null default false;
alter table public.radar_sources drop constraint if exists radar_sources_kind_check;
alter table public.radar_sources add constraint radar_sources_kind_check check (kind in ('rss','tg','json','csv','web','fedreg','data'));
update public.radar_sources set status = 'ok', http = 200, hdr = 'none', note = 'بدون ترويسات' where key in ('bea','eia');
update public.radar_sources set status = 'ok', http = 200, url = 'https://www.bls.gov/feed/bls_latest.rss', note = 'بترويسة النظام القديم' where key = 'bls';
update public.radar_sources set status = 'ok', http = 200, use_mode = 'public', note = 'بترويسة النظام القديم' where key = 'rba';
insert into public.radar_sources (key, name, grp, region, kind, tier, url, use_mode, status, http, hdr, confirm_only, note) values
 ('dol','US Department of Labor','us','us','rss','official','https://www.dol.gov/rss/releases.xml','public','ok',200,'legacy',false,'طلبات إعانة البطالة الرسمية'),
 ('wh_actions','White House — Presidential Actions','trump','us','rss','official','https://www.whitehouse.gov/presidential-actions/feed/','public','ok',200,'legacy',false,'قرارات رسمية'),
 ('fedreg_pres','Federal Register — Presidential Documents','trump','us','fedreg','official','https://www.federalregister.gov/api/v1/documents.json?conditions%5Btype%5D%5B%5D=PRESDOCU&order=newest&per_page=20','public','ok',200,'legacy',false,'API رسمي'),
 ('gnews_trump','Google News — Trump (تأكيد)','trump','us','rss','media','https://news.google.com/rss/search?q=Trump+(tariff+OR+Fed+OR+China+OR+Russia+OR+Iran+OR+oil+OR+gold)+when:1d&hl=en-US&gl=US&ceid=US:en','headline','ok',200,'legacy',true,'للتأكيد بس'),
 ('nyfed_effr','NY Fed — EFFR','us','us','data','official','https://markets.newyorkfed.org/api/rates/unsecured/effr/last/5.json','data','ok',200,'legacy',false,null),
 ('ust_yield','US Treasury — Yields','us','us','data','official','https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value_month={YYYYMM}','data','ok',200,'legacy',false,null)
on conflict (key) do nothing;

-- 10) (اختياري، بموافقة المالك) مصدر «FXStreet عربي» بنظام الأخبار القديم فاشل من فترة طويلة (403 من Cloudflare):
-- update public.news_feeds set enabled = false where id = 1 and url like '%ar.fxstreet.com%';

-- 11) منشورات الجدول: نوع واحد باليوم (حتى لو دورتين اشتغلن بنفس الوقت)
alter table public.radar_posts add column if not exists day_key text;
create unique index if not exists radar_posts_kind_day_uq on public.radar_posts (kind, day_key) where day_key is not null;
alter table public.radar_posts add column if not exists campaign text;
