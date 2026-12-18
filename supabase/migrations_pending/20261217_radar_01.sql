-- ============================================================
-- VEXORA · رادار السوق (المرحلة 1) · ترحيل مستقل للمراجعة — ما مطبّق على الإنتاج
-- يضيف جداول ودوال جديدة بس. ما يغيّر نظام الأخبار الحالي (news_*) ولا المحرك ولا الناسخ ولا الصفقات.
-- كل شي مطفي افتراضياً: radar_on = 0 (ما يجلب)، radar_publish = 0 (ما ينشر أبداً)، radar_tr_on = 0 (ما يترجم = ما يصرف).
-- الرجوع: 20261217_radar_01_rollback.sql
-- ============================================================

-- 1) المصادر وحالتها
create table if not exists public.radar_sources (
  key text primary key,
  name text not null,
  grp text not null check (grp in ('us','gold','cb','world','ru','trump')),
  region text not null default 'world',
  kind text not null check (kind in ('rss','tg','json','csv','web')),
  tier text not null check (tier in ('official','media','social')),
  url text not null check (url ~* '^https?://'),
  use_mode text not null check (use_mode in ('public','headline','summary','data','blocked')),
  lang text,
  enabled boolean not null default false,
  every_min int not null default 10 check (every_min between 2 and 1440),
  status text not null default 'unknown',
  http int, last_ok_at timestamptz, last_try_at timestamptz, last_err text, last_ms int,
  fail_count int not null default 0, items_24h int not null default 0,
  note text, updated_at timestamptz not null default now()
);

-- 2) الأخبار بعد المعالجة (المكرر ينربط بالأصل بعمود sources، ما ينحذف شي من السجل)
create table if not exists public.radar_items (
  id bigserial primary key,
  guid text not null unique,
  source text not null references public.radar_sources(key) on update cascade,
  sources text[] not null default '{}',
  link text not null,
  lang text, title text not null, title_ar text, title_en text, summary_ar text, descr text,
  date timestamptz, fetched_at timestamptz not null default now(),
  fp text, level text check (level in ('critical','high','medium','analysis','general')),
  verify text check (verify in ('official','confirmed','reported','unverified','rumor')),
  tab text, topics text[] not null default '{}', markets text[] not null default '{}', scenarios jsonb not null default '[]',
  trump_topics text[] not null default '{}', views int,
  status text not null default 'new' check (status in ('new','pending_tr','ready','rejected')),
  rejected_reason text
);
create index if not exists radar_items_tab_idx on public.radar_items (tab, date desc) where status = 'ready';
create index if not exists radar_items_fp_idx on public.radar_items (fp);
create index if not exists radar_items_date_idx on public.radar_items (date desc);

-- 3) توقعات المحللين: تنحفظ قبل النتيجة. الأعمدة الأصلية ما تتعدّل، والتعديل نسخة جديدة (revision_of)
create table if not exists public.radar_calls (
  id bigserial primary key,
  hash text not null unique,
  revision_of text,
  analyst text not null, source text not null, link text,
  asset text not null, dir text not null check (dir in ('up','down','wait')),
  entry numeric, targets numeric[] not null default '{}', stop numeric, tf text,
  at timestamptz not null, valid_until timestamptz, body text,
  recorded_at timestamptz not null default now(),
  outcome jsonb, evaluated_at timestamptz
);
create index if not exists radar_calls_asset_idx on public.radar_calls (asset, at desc);
create or replace function public.radar_calls_guard() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then raise exception 'RADAR_CALLS_APPEND_ONLY: ما ينحذف توقع محفوظ'; end if;
  if (new.hash, new.analyst, new.source, new.asset, new.dir, new.entry, new.targets, new.stop, new.tf, new.at, new.valid_until, new.body, new.recorded_at)
     is distinct from (old.hash, old.analyst, old.source, old.asset, old.dir, old.entry, old.targets, old.stop, old.tf, old.at, old.valid_until, old.body, old.recorded_at)
  then raise exception 'RADAR_CALLS_IMMUTABLE: التوقع الأصلي ما يتعدّل، سجّل نسخة جديدة بـ revision_of'; end if;
  return new;
end $$;
drop trigger if exists radar_calls_guard on public.radar_calls;
create trigger radar_calls_guard before update or delete on public.radar_calls for each row execute function public.radar_calls_guard();

-- 4) المنشورات: مسودة → موافقة → إرسال. الإرسال بس إذا radar_publish = 1
create table if not exists public.radar_posts (
  id bigserial primary key,
  kind text not null,                          -- breaking / trump / gold_move / analysts / slot:<kind> / manual
  item_id bigint references public.radar_items(id),
  template text, data jsonb not null default '{}', body_html text not null, kb jsonb, poll jsonb,
  status text not null default 'draft' check (status in ('draft','approved','sent','rejected','failed','skipped')),
  auto boolean not null default false,
  created_at timestamptz not null default now(), scheduled_for timestamptz,
  approved_by uuid, approved_at timestamptz, sent_at timestamptz, chat text, tg_message_id bigint,
  reason text, attempts int not null default 0,
  unique (kind, item_id)
);
create index if not exists radar_posts_status_idx on public.radar_posts (status, created_at desc);

-- 5) سجل التشغيل (سرعة الجلب والترجمة والأخطاء)
create table if not exists public.radar_runs (
  id bigserial primary key, at timestamptz not null default now(), action text not null,
  source text, ms int, parsed int, kept int, stale int, dups int, translated int, tr_ms int, tokens_in int, tokens_out int, cost_usd numeric(10,5), err text
);
create index if not exists radar_runs_at_idx on public.radar_runs (at desc);

-- 6) الإعدادات (كلها مطفية)
insert into public.config (key, value, members) values
  ('radar_on', '0', false),                    -- الجلب والمعالجة
  ('radar_publish', '0', false),               -- زر الإيقاف الفوري لكل النشر (0 = ما ينرسل شي)
  ('radar_tr_on', '0', false),                 -- الترجمة بالذكاء الاصطناعي (تصرف من مفتاح Anthropic الموجود)
  ('radar_chat', '', false),                   -- القناة الرسمية للرادار (فارغ = ما ينرسل)
  ('radar_test_chat', '', false),              -- قناة تجريبية للمعاينة
  ('radar_channel_link', 'https://t.me/vexoranews123', false),
  ('radar_auto_kinds', '[]', false),           -- أنواع تنشر بدون موافقة يدوية مثلاً ["slot:agenda"]
  ('radar_daily_max', '12', false),
  ('radar_quiet', '00:30-08:30', false),       -- ساعات هدوء بتوقيت بغداد (العاجل جداً مستثنى)
  ('radar_schedule', '[{"at":"09:00","kind":"agenda"},{"at":"11:00","kind":"gold_radar"},{"at":"13:00","kind":"analysts"},{"at":"15:00","kind":"us_data"},{"at":"17:00","kind":"markets_move"},{"at":"19:00","kind":"challenge"},{"at":"21:00","kind":"daily_wrap"},{"at":"23:00","kind":"next_day"}]', false),
  ('radar_ai_daily', '60', false),             -- حد طلبات الترجمة باليوم
  ('radar_ai_month_usd', '3', false),          -- سقف كلفة الترجمة بالشهر (دولار)
  ('radar_img', '1', false)                    -- صورة مع كل منشور (تنولّد بالخادم وتنرسل مباشرة، ما تنخزن)
on conflict (key) do nothing;

-- 7) الحماية: كل الجداول مقفولة (RLS بدون سياسات قراءة عامة). القراءة للموقع عبر دوال محددة الأعمدة.
alter table public.radar_sources enable row level security;
alter table public.radar_items enable row level security;
alter table public.radar_calls enable row level security;
alter table public.radar_posts enable row level security;
alter table public.radar_runs enable row level security;
revoke all on public.radar_sources, public.radar_items, public.radar_calls, public.radar_posts, public.radar_runs from anon, authenticated;

-- قراءة الأخبار الجاهزة للأعضاء (نفس شرط باقي أقسام المنصة) — أعمدة آمنة بس
create or replace function public.radar_feed(p_tab text default null, p_limit int default 40)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by x.date desc), '[]'::jsonb) from (
    select i.id, i.tab, i.level, i.verify, coalesce(i.title_ar, i.title) title, i.summary_ar, i.link, i.date, i.markets, i.scenarios, i.trump_topics,
           s.name source_name, cardinality(i.sources) n_sources, (i.title_ar is null) untranslated
    from public.radar_items i join public.radar_sources s on s.key = i.source
    where i.status = 'ready' and (p_tab is null or i.tab = p_tab) and (public.is_admin() or public.is_member())
    order by i.date desc nulls last limit least(greatest(p_limit, 1), 100)) x $$;
revoke all on function public.radar_feed(text, int) from public, anon; grant execute on function public.radar_feed(text, int) to authenticated;

-- ترتيب المحللين (من التوقعات المقيّمة بس) + التوافق الحالي
create or replace function public.radar_analysts(p_days int default 30, p_min int default 5)
returns jsonb language sql stable security definer set search_path = public as $$
  with ev as (select analyst, (outcome->>'status') st, coalesce((outcome->>'r')::numeric, (outcome->>'pct')::numeric, 0) v from public.radar_calls
              where revision_of is null and at > now() - make_interval(days => greatest(p_days, 1)) and outcome->>'status' in ('win','loss','expired','flat'))
  select jsonb_build_object(
    'rank', coalesce((select jsonb_agg(r order by r.small, r.net desc) from (
        select analyst, count(*) n, count(*) filter (where st = 'win') wins, round(100.0 * count(*) filter (where st = 'win') / count(*), 1) win_rate,
               round(sum(v), 2) net, count(*) < p_min small from ev group by analyst) r), '[]'),
    'consensus', coalesce((select jsonb_agg(c) from (
        select asset, count(*) n, count(*) filter (where dir = 'up') up, count(*) filter (where dir = 'down') down, count(*) filter (where dir = 'wait') wait
        from (select distinct on (analyst, asset) analyst, asset, dir from public.radar_calls where revision_of is null and (valid_until is null or valid_until > now()) order by analyst, asset, at desc) z
        group by asset) c), '[]'),
    'days', p_days, 'min_sample', p_min)
  where public.is_admin() or public.is_member() $$;
revoke all on function public.radar_analysts(int, int) from public, anon; grant execute on function public.radar_analysts(int, int) to authenticated;

-- 8) لوحة المالك (صلاحية الأخبار نفسها المستخدمة بنظام الأخبار الحالي)
create or replace function public.admin_radar(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a text := coalesce(p->>'a', ''); r jsonb; k text; v text;
begin
  if not public.has_perm('news') then raise exception 'FORBIDDEN'; end if;
  if a = 'status' then
    return jsonb_build_object(
      'cfg', (select jsonb_object_agg(key, value) from public.config where key like 'radar\_%' escape '\'),
      'sources', (select coalesce(jsonb_agg(to_jsonb(s) order by s.grp, s.key), '[]') from public.radar_sources s),
      'queue', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'status', status, 'body', body_html, 'created_at', created_at, 'reason', reason, 'auto', auto) order by created_at desc), '[]')
                from (select * from public.radar_posts where status in ('draft','approved','failed') order by created_at desc limit 50) q),
      'sent_today', (select count(*) from public.radar_posts where status = 'sent' and sent_at > date_trunc('day', now() at time zone 'Asia/Baghdad') at time zone 'Asia/Baghdad'),
      'rejected', (select coalesce(jsonb_agg(jsonb_build_object('title', coalesce(title_ar, title), 'source', source, 'reason', rejected_reason, 'at', fetched_at) order by fetched_at desc), '[]')
                   from (select * from public.radar_items where status = 'rejected' order by fetched_at desc limit 40) x),
      'runs', (select coalesce(jsonb_agg(to_jsonb(x) order by x.at desc), '[]') from (select * from public.radar_runs order by at desc limit 40) x),
      'cost_month', (select coalesce(sum(cost_usd), 0) from public.radar_runs where at > date_trunc('month', now())));
  elsif a = 'source' then
    update public.radar_sources set enabled = coalesce((p->>'enabled')::boolean, enabled), every_min = coalesce((p->>'every_min')::int, every_min), updated_at = now()
     where key = p->>'key' and (coalesce((p->>'enabled')::boolean, false) = false or use_mode <> 'blocked');
    if not found then raise exception 'BAD_SOURCE: مصدر غير موجود أو محجوب (ما نتجاوز الحماية)'; end if;
  elsif a = 'add_source' then
    insert into public.radar_sources (key, name, grp, region, kind, tier, url, use_mode, lang, note)
    values (p->>'key', p->>'name', p->>'grp', coalesce(p->>'region', 'world'), p->>'kind', p->>'tier', p->>'url', coalesce(p->>'use_mode', 'headline'), p->>'lang', p->>'note');
  elsif a = 'disable_source' then
    update public.radar_sources set enabled = false, updated_at = now() where key = p->>'key';   -- «حذف» = تعطيل (السجل يبقى لأن الأخبار مرتبطة بيه)
  elsif a = 'post' then
    if p->>'do' = 'approve' then update public.radar_posts set status = 'approved', approved_by = auth.uid(), approved_at = now() where id = (p->>'id')::bigint and status in ('draft','failed');
    elsif p->>'do' = 'reject' then update public.radar_posts set status = 'rejected', reason = left(coalesce(p->>'reason', 'رفض يدوي'), 200) where id = (p->>'id')::bigint and status in ('draft','approved','failed');
    else raise exception 'BAD_ACTION'; end if;
  elsif a = 'cfg' then
    for k, v in select key, value from jsonb_each_text(coalesce(p->'cfg', '{}')) loop
      if k not in ('radar_on','radar_publish','radar_tr_on','radar_chat','radar_test_chat','radar_channel_link','radar_auto_kinds','radar_daily_max','radar_quiet','radar_schedule','radar_ai_daily','radar_ai_month_usd','radar_img') then raise exception 'BAD_KEY %', k; end if;
      insert into public.config (key, value, members) values (k, v, false) on conflict (key) do update set value = excluded.value;
    end loop;
  elsif a = 'stop' then   -- زر الإيقاف الفوري
    update public.config set value = '0' where key in ('radar_publish');
    update public.radar_posts set status = 'draft', reason = 'إيقاف فوري من المالك' where status = 'approved';
  else raise exception 'BAD_ACTION';
  end if;
  perform public.log_admin('رادار السوق: ' || a, 'radar', p - 'cfg' || jsonb_build_object('keys', (select jsonb_agg(x) from jsonb_object_keys(coalesce(p->'cfg', '{}')) x)));
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.admin_radar(jsonb) from public, anon; grant execute on function public.admin_radar(jsonb) to authenticated;

-- 9) المصادر الأولية (كلها مطفية؛ المالك يفعّل من اللوحة). المحجوب ما يقبل التفعيل.
-- القائمة نفسها بـ radar/core/sources.mjs (الفحص الفعلي 2026-12-17).
insert into public.radar_sources (key, name, grp, region, kind, tier, url, use_mode, lang, status, http, note) values
 ('fed','Federal Reserve','cb','us','rss','official','https://www.federalreserve.gov/feeds/press_all.xml','public',null,'ok',200,null),
 ('whitehouse','White House','us','us','rss','official','https://www.whitehouse.gov/news/feed/','public',null,'ok',200,'ملف كبير، نقرأ أول 20'),
 ('truth','Truth Social — @realDonaldTrump','trump','us','rss','official','https://truthsocial.com/@realDonaldTrump.rss','blocked',null,'blocked',403,'Cloudflare'),
 ('trumpstruth','Trump''s Truth (أرشيف عام)','trump','us','rss','media','https://trumpstruth.org/feed','headline',null,'ok',200,'غير رسمي'),
 ('bls','BLS','us','us','rss','official','https://www.bls.gov/feed/bls_latest.rss','public',null,'blocked',403,'يحجب خوادم السحابة'),
 ('bea','BEA','us','us','rss','official','https://apps.bea.gov/rss/rss.xml','public',null,'error',400,null),
 ('cftc','CFTC COT','us','us','json','official','https://publicreporting.cftc.gov/resource/6dca-aqww.json','data',null,'ok',200,'مستخدم بـ cot_tick'),
 ('investing','Investing.com (سلع)','gold','world','rss','media','https://www.investing.com/rss/news_11.rss','headline',null,'ok',200,null),
 ('forexlive','ForexLive','gold','world','rss','media','https://www.forexlive.com/feed/news','headline',null,'ok',200,null),
 ('ecb','ECB','cb','eu','rss','official','https://www.ecb.europa.eu/rss/press.xml','public',null,'ok',200,null),
 ('boe','Bank of England','cb','uk','rss','official','https://www.bankofengland.co.uk/rss/news','public',null,'ok',200,null),
 ('boj','Bank of Japan','cb','jp','rss','official','https://www.boj.or.jp/en/rss/whatsnew.xml','public',null,'ok',200,null),
 ('bis','BIS','cb','world','rss','official','https://www.bis.org/doclist/all_pressrels.rss','public',null,'ok',200,null),
 ('cbr','البنك المركزي الروسي','cb','ru','rss','official','https://www.cbr.ru/rss/RssNews','public','ru','ok',200,null),
 ('snb','Swiss National Bank','cb','ch','rss','official','https://www.snb.ch/public/en/rss/news','public',null,'ok',200,null),
 ('boc','Bank of Canada','cb','ca','rss','official','https://www.bankofcanada.ca/content_type/press-releases/feed/','public',null,'ok',200,null),
 ('imf','IMF','cb','world','rss','official','https://www.imf.org/en/News/rss?language=eng','public',null,'blocked',403,'Akamai'),
 ('eia','EIA','cb','us','rss','official','https://www.eia.gov/rss/todayinenergy.xml','public',null,'error',400,null),
 ('bbc','BBC Business','world','world','rss','media','https://feeds.bbci.co.uk/news/business/rss.xml','headline',null,'ok',200,null),
 ('cnbc','CNBC Economy','world','us','rss','media','https://www.cnbc.com/id/20910258/device/rss/rss.html','headline',null,'ok',200,null),
 ('aljazeera','الجزيرة (اقتصاد)','world','world','rss','media','https://www.aljazeera.net/aljazeerarss/a7c186be-1baa-4bd4-9d80-a84db769f779/73d0e1b4-532f-45ef-b135-bfdff8b8cab9','headline','ar','ok',200,null),
 ('tg_atlant','Atlant Trade','ru','ru','tg','social','https://t.me/s/AtlantTrade1','summary','ru','ok',200,null),
 ('tg_finbors','FINBORS','ru','ru','tg','social','https://t.me/s/finbors','summary','ru','ok',200,'منشورات إعلانية تنفلتر'),
 ('tg_solfer','SOLFER Аналитика','ru','ru','tg','social','https://t.me/s/solfergroup','summary','ru','ok',200,null),
 ('tg_breakout','Трейд Радар','ru','ru','tg','social','https://t.me/s/breakoutsystem','summary','ru','ok',200,'آخر منشورات قديمة (غير نشطة؟)'),
 ('tg_ruinv','Investing.com на русском','ru','ru','tg','media','https://t.me/s/ruinvestingcom','summary','ru','ok',200,'أغلبها صور'),
 ('tg_selfinv','Сам ты инвестор!','ru','ru','tg','social','https://t.me/s/selfinvestor','summary','ru','ok',200,null)
on conflict (key) do nothing;

-- 10) الجدولة (معلّقة: المالك يشغّلها بعد الموافقة). تستدعي دالة الخادم market-radar بنفس سر المحرك.
-- select cron.schedule('market-radar', '*/5 * * * *', $$ select net.http_post(url := 'https://rczvkpzxkwxzoivyiblo.supabase.co/functions/v1/market-radar', body := '{"tick":true}'::jsonb, headers := jsonb_build_object('Content-Type','application/json','x-engine-secret', public.cfg('engine_secret'))) $$);
