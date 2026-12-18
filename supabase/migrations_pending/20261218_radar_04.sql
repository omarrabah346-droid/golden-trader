-- VEXORA · رادار السوق · المرحلة 3 (للمراجعة — ما تتطبق على الإنتاج قبل الموافقة)
-- يعتمد على 20261217_radar_01 و 02 (و 03 اختياري). التراجع: 20261218_radar_04_rollback.sql
-- 1) فصل مسار الأخبار عن الصفقات بقاعدة البيانات (طبقة ثانية بعد حارس دالة الخادم):
--    • قناة الرادار ما تنحفظ إذا هي قناة توصيات (trigger على config يخص مفاتيح الرادار فقط، ما يلمس مفاتيح المحرك)
--    • أي منشور رادار نوعه صفقات أو نصه بيه دخول/أهداف/وقف/نتائج ينقلب «blocked» قبل ما يصير approved/sent
-- 2) سجل محاولات الإرسال والأخطاء. 3) إعدادات المرحلة 3 (مطفية/يدوية). 4) لوحة المالك v3. 5) radar_growth v2.
-- ما يغيّر أي شي بقنوات التوصيات أو آلية إرسال نتائجها أو المحرك أو الناسخ.

-- 1-أ) حالة «blocked»
alter table public.radar_posts drop constraint if exists radar_posts_status_check;
alter table public.radar_posts add constraint radar_posts_status_check check (status in ('draft','approved','sent','rejected','failed','skipped','blocked'));

-- 1-ب) الوجهة
create or replace function public.radar_norm_chat(c text) returns text language sql immutable as $$
  select case when c is null or btrim(c) = '' then ''
              when btrim(c) ~ '^-?[0-9]+$' then btrim(c)
              else '@' || lower(regexp_replace(regexp_replace(btrim(c), '^https?://t\.me/', '', 'i'), '^@', '')) end
$$;
create or replace function public.radar_dest_ok(c text) returns boolean language plpgsql stable security definer set search_path = public as $$
declare sig text[];
begin
  if public.radar_norm_chat(c) = '' then return true; end if;   -- فارغ = ما ينشر أصلاً
  begin sig := public.tg_signal_chats(); exception when others then return false; end;   -- ما قدرنا نتحقق = نرفض
  sig := coalesce(sig, '{}') || string_to_array(public.cfg('tg_chat') || ',' || public.cfg('vip_chat') || ',' || public.cfg('tg_vip_chat') || ',' || public.cfg('copier_chat'), ',');
  return not exists (select 1 from unnest(sig) s where public.radar_norm_chat(trim(s)) <> '' and public.radar_norm_chat(trim(s)) = public.radar_norm_chat(c));
end $$;
revoke all on function public.radar_dest_ok(text) from public, anon, authenticated;

create or replace function public.radar_config_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.key in ('radar_chat', 'radar_test_chat') and not public.radar_dest_ok(new.value) then
    raise exception 'RADAR_DEST: قناة الرادار ما تكون قناة توصيات/VIP/ناسخ';
  end if;
  return new;
end $$;
drop trigger if exists radar_config_guard on public.config;
create trigger radar_config_guard before insert or update on public.config
  for each row when (new.key in ('radar_chat', 'radar_test_chat')) execute function public.radar_config_guard();

-- 1-ج) المحتوى (نفس فكرة radar/core/guard.mjs، مبسطة بتعابير Postgres)
create or replace function public.radar_trade_hit(t text) returns text language sql immutable as $$
  select case
    when t ~* '(نقطة|منطقة|سعر)\s*(ال)?دخول\s*[:：]?\s*[0-9]' or t ~* 'entry\s*(price|zone)?\s*[:@]?\s*[0-9]' then 'دخول بسعر'
    when t ~* '(هدف|أهداف)\s*(الأول|الثاني|الثالث|[0-9])?\s*[:：]\s*[0-9]' or t ~* '\mTP\s*[0-9]?\s*[:@=]?\s*[0-9]' then 'هدف بسعر'
    when t ~* '(وقف|ستوب)\s*(ال)?(خسارة)?\s*[:：]\s*[0-9]' or t ~* '\mSL\s*[:@=]?\s*[0-9]' or t ~* 'stop\s*loss\s*[:@]?\s*[0-9]' then 'وقف بسعر'
    when t ~* 'تأمين\s*(ال)?صفق' or t ~* 'break\s*-?even' then 'تأمين صفقة'
    when t ~ '[+−-]\s*[0-9]+(\.[0-9]+)?\s*R([^A-Za-z]|$)' then 'نتيجة بالـR'
    when t ~* '(نتائج|ملخص|حصيلة|سجل)\s*(ال)?(صفقات|توصيات|إشارات)' or t ~ 'صفقة\s*(رابحة|خاسرة)' then 'نتائج صفقات'
    when t ~* '(نسبة|معدل)\s*(ال)?(نجاح|فوز|ربح)[^\n]{0,40}[0-9]+\s*%' or t ~* 'win\s*rate' then 'نسبة نجاح'
    when t ~* '(توصية|إشارة|اشارة)\s*(شراء|بيع)' then 'توصية'
    when t ~* '\mVIP\M' or t ~ 'الناسخ' or t ~* 'copy\s*trad' then 'VIP/الناسخ'
    else null end
$$;
create or replace function public.radar_post_guard() returns trigger language plpgsql set search_path = public as $$
declare why text;
begin
  if new.status not in ('approved', 'sent') then return new; end if;
  if regexp_replace(coalesce(new.kind, ''), '^slot:', '') in ('results','signal','signals','trade','trades','trade_result','trade_results','tp_hit','sl_hit','breakeven','vip','copier','daily_summary','weekly_summary','signal_summary','performance','ranking','analyst_ranking','win_rate')
     or coalesce(new.template, '') = 'results' then why := 'نوع صفقات ممنوع';
  else why := public.radar_trade_hit(coalesce(new.body_html, '') || ' ' || coalesce(new.kb::text, '') || ' ' || coalesce(new.poll::text, ''));
  end if;
  if why is not null then new.status := 'blocked'; new.reason := left('حارس الفصل: ' || why, 200); end if;
  return new;
end $$;
drop trigger if exists radar_post_guard on public.radar_posts;
create trigger radar_post_guard before insert or update of status, body_html, kind, template, kb, poll on public.radar_posts for each row execute function public.radar_post_guard();

-- 2) سجل الإرسال والأخطاء (يكتبه الخادم مع كل محاولة)
create table if not exists public.radar_send_log (
  id bigserial primary key, at timestamptz not null default now(), post_id bigint, kind text, ok boolean not null, err text, chat_hash text
);
create index if not exists radar_send_log_at_idx on public.radar_send_log (at desc);
alter table public.radar_send_log enable row level security;
revoke all on public.radar_send_log from anon, authenticated;

-- 3) إعدادات المرحلة 3: كلها يدوية/مطفية لحد موافقة المالك
insert into public.config (key, value, members) values
  ('radar_kinds_off', '[]', false), ('radar_events_on', '0', false), ('radar_challenge_band', '10', false)
on conflict (key) do nothing;
update public.config set value = '6' where key = 'radar_daily_max' and value in ('12', '');
update public.config set value = '[{"at":"09:00","kind":"morning"},{"at":"10:00","kind":"gold_today"},{"at":"13:00","kind":"quiz"},{"at":"19:00","kind":"challenge"},{"at":"22:00","kind":"daily_wrap"},{"at":"23:00","kind":"next_day"}]'
 where key = 'radar_schedule';

-- 4) لوحة المالك v3
create or replace function public.admin_radar(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a text := coalesce(p->>'a', ''); k text; v text; hit text;
begin
  if not public.has_perm('news') then raise exception 'FORBIDDEN'; end if;
  if a = 'status' then
    return jsonb_build_object(
      'cfg', (select jsonb_object_agg(key, value) from public.config where key like 'radar\_%' escape '\'),
      'sources', (select coalesce(jsonb_agg(to_jsonb(s) order by s.grp, s.key), '[]') from public.radar_sources s),
      'queue', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'status', status, 'template', template, 'body', body_html, 'kb', kb, 'poll', poll, 'data', data, 'created_at', created_at, 'reason', reason, 'auto', auto) order by created_at desc), '[]')
                from (select * from public.radar_posts where status in ('draft','approved','failed','blocked') order by created_at desc limit 50) q),
      'sent_today', (select count(*) from public.radar_posts where status = 'sent' and sent_at >= public.radar_bgd_day_start()),
      'rejected', (select coalesce(jsonb_agg(jsonb_build_object('title', coalesce(title_ar, title), 'source', source, 'reason', rejected_reason, 'at', fetched_at) order by fetched_at desc), '[]')
                   from (select * from public.radar_items where status = 'rejected' and rejected_reason not like 'مصدر تأكيد%' order by fetched_at desc limit 40) x),
      'runs', (select coalesce(jsonb_agg(to_jsonb(x) order by x.at desc), '[]') from (select * from public.radar_runs order by at desc limit 40) x),
      'send_log', (select coalesce(jsonb_agg(to_jsonb(x) - 'chat_hash' order by x.at desc), '[]') from (select * from public.radar_send_log order by at desc limit 40) x),
      'dest_ok', public.radar_dest_ok(public.cfg('radar_chat')),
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
    elsif p->>'do' = 'reject' then update public.radar_posts set status = 'rejected', reason = left(coalesce(p->>'reason', 'رفض يدوي'), 200) where id = (p->>'id')::bigint and status in ('draft','approved','failed','blocked');
    elsif p->>'do' = 'edit' then   -- تعديل النص قبل الإرسال: يرجع مسودة، والحارس يفحصه
      hit := public.radar_trade_hit(coalesce(p->>'body', ''));
      if hit is not null then raise exception 'RADAR_GUARD: %', hit; end if;
      update public.radar_posts set body_html = left(p->>'body', 4000), status = 'draft', reason = 'عدّله المالك' where id = (p->>'id')::bigint and status in ('draft','failed','blocked');
    elsif p->>'do' = 'template' then
      if coalesce(p->>'template', '') = 'results' then raise exception 'RADAR_GUARD: قالب الصفقات ممنوع'; end if;
      update public.radar_posts set template = nullif(p->>'template', '') where id = (p->>'id')::bigint and status in ('draft','failed');
    else raise exception 'BAD_ACTION'; end if;
  elsif a = 'invite' then
    insert into public.radar_invites (name, chat) values (p->>'name', coalesce(nullif(public.cfg('radar_chat'), ''), 'unset'));
  elsif a = 'cfg' then
    for k, v in select key, value from jsonb_each_text(coalesce(p->'cfg', '{}')) loop
      if k not in ('radar_on','radar_publish','radar_tr_on','radar_chat','radar_test_chat','radar_channel_link','radar_auto_kinds','radar_daily_max','radar_quiet','radar_schedule','radar_ai_daily','radar_ai_month_usd','radar_img',
                   'radar_tr_provider','radar_min_gap_min','radar_gold_move_usd','radar_gold_cooldown_min','radar_slots_on','radar_polls_on','radar_kinds_off','radar_events_on','radar_challenge_band') then raise exception 'BAD_KEY %', k; end if;
      if k = 'radar_daily_max' and (v !~ '^[0-9]+$' or v::int < 1 or v::int > 7) then raise exception 'BAD_VALUE: الحد اليومي بين 1 و 7'; end if;
      insert into public.config (key, value, members) values (k, v, false) on conflict (key) do update set value = excluded.value;   -- trigger الوجهة يرفض قناة توصيات
    end loop;
  elsif a = 'stop' then   -- إيقاف طارئ: النشر والجدولة والاستطلاعات وأحداث التقويم
    update public.config set value = '0' where key in ('radar_publish', 'radar_slots_on', 'radar_polls_on', 'radar_events_on');
    update public.radar_posts set status = 'draft', reason = 'إيقاف فوري من المالك' where status = 'approved';
  else raise exception 'BAD_ACTION';
  end if;
  perform public.log_admin('رادار السوق: ' || a, 'radar', (p - 'cfg' - 'body') || jsonb_build_object('keys', (select jsonb_agg(x) from jsonb_object_keys(coalesce(p->'cfg', '{}')) x)));
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.admin_radar(jsonb) from public, anon; grant execute on function public.admin_radar(jsonb) to authenticated;

-- 5) radar_growth v2: صافي النمو، المشاركون بالاستطلاعات، الزيارات والتسجيلات، أفضل المحتوى، مقارنة الفترة بالسابقة، أوقات مقترحة
create or replace function public.radar_growth(p_days int default 30) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare d int := greatest(p_days, 1); since timestamptz := now() - make_interval(days => d); prev timestamptz := now() - make_interval(days => 2 * d);
begin
  if not public.has_perm('news') then raise exception 'FORBIDDEN'; end if;
  return jsonb_build_object(
    'days', d,
    'joined', (select count(*) from public.radar_joins where status = 'joined' and at >= since),
    'left', (select count(*) from public.radar_joins where status = 'left' and at >= since),
    'net', (select count(*) filter (where status = 'joined') - count(*) filter (where status = 'left') from public.radar_joins where at >= since),
    'poll_voters', (select coalesce(sum(total_voters), 0) from public.radar_polls where resolved_at is not null and created_at >= since),
    'visits', (select count(*) from public.camp_visits where code like 'radar-%' and created_at >= since),
    'signups', (select count(*) from public.profiles where signup_campaign like 'radar-%' and created_at >= since),
    'campaigns', coalesce((select jsonb_agg(jsonb_build_object('code', c.code,
        'visits', (select count(*) from public.camp_visits v where v.code = c.code and v.created_at >= since),
        'signups', (select count(*) from public.profiles p where p.signup_campaign = c.code and p.created_at >= since),
        'joined', (select count(*) from public.radar_joins j where j.invite_name = c.code and j.status = 'joined' and j.at >= since)) order by c.code)
      from public.campaigns c where c.code like 'radar-%'), '[]'),
    'invites', coalesce((select jsonb_agg(jsonb_build_object('name', i.name, 'link', i.link, 'joined', (select count(*) from public.radar_joins j where j.invite_name = i.name and j.status = 'joined' and j.at >= since))) from public.radar_invites i), '[]'),
    -- أفضل أنواع المحتوى: متوسط المصوتين (للاستطلاعات) والزيارات من حملة النوع لكل منشور
    'best_kinds', coalesce((select jsonb_agg(x order by (x->>'score')::numeric desc) from (
        select jsonb_build_object('kind', p.kind, 'posts', count(*),
          'avg_voters', round(avg(pl.total_voters)::numeric, 1),
          'visits_per_post', round(((select count(*) from public.camp_visits v where v.code = max(p.campaign) and v.created_at >= since)::numeric / count(*)), 2),
          'score', coalesce(avg(pl.total_voters), 0) + ((select count(*) from public.camp_visits v where v.code = max(p.campaign) and v.created_at >= since)::numeric / count(*))) x
        from public.radar_posts p left join public.radar_polls pl on pl.post_id = p.id
        where p.status = 'sent' and p.sent_at >= since group by p.kind) z), '[]'),
    'compare', jsonb_build_object(
      'this', jsonb_build_object('joined', (select count(*) from public.radar_joins where status = 'joined' and at >= since), 'visits', (select count(*) from public.camp_visits where code like 'radar-%' and created_at >= since),
                                 'voters', (select coalesce(sum(total_voters), 0) from public.radar_polls where created_at >= since), 'posts', (select count(*) from public.radar_posts where status = 'sent' and sent_at >= since)),
      'prev', jsonb_build_object('joined', (select count(*) from public.radar_joins where status = 'joined' and at >= prev and at < since), 'visits', (select count(*) from public.camp_visits where code like 'radar-%' and created_at >= prev and created_at < since),
                                 'voters', (select coalesce(sum(total_voters), 0) from public.radar_polls where created_at >= prev and created_at < since), 'posts', (select count(*) from public.radar_posts where status = 'sent' and sent_at >= prev and sent_at < since))),
    'week', jsonb_build_object('joined', (select count(*) from public.radar_joins where status = 'joined' and at >= now() - interval '7 days'), 'voters', (select coalesce(sum(total_voters), 0) from public.radar_polls where created_at >= now() - interval '7 days')),
    'month', jsonb_build_object('joined', (select count(*) from public.radar_joins where status = 'joined' and at >= now() - interval '30 days'), 'voters', (select coalesce(sum(total_voters), 0) from public.radar_polls where created_at >= now() - interval '30 days')),
    -- أوقات مقترحة: ساعة النشر (بغداد) حسب متوسط المصوتين الحقيقي؛ نحتاج 5 استطلاعات على الأقل لكل ساعة وإلا ما نقترح
    'best_hours', coalesce((select jsonb_agg(jsonb_build_object('hour', h, 'polls', n, 'avg_voters', av) order by av desc) from (
        select extract(hour from (pl.created_at at time zone 'Asia/Baghdad'))::int h, count(*) n, round(avg(pl.total_voters)::numeric, 1) av
        from public.radar_polls pl where pl.resolved_at is not null and pl.created_at >= since group by 1 having count(*) >= 5) hh), '[]'),
    'best_hours_note', 'الاقتراح يظهر بس لما يكون أكو 5 استطلاعات أو أكثر بنفس الساعة',
    'posts', (select count(*) from public.radar_posts where status = 'sent' and sent_at >= since),
    'blocked', (select count(*) from public.radar_posts where status = 'blocked' and created_at >= since),
    'unavailable', jsonb_build_array('مشاهدات كل منشور', 'عدد المشاركات/إعادة التوجيه لكل منشور', 'أسباب المغادرة', 'المغادرون اللي انضموا قبل تفعيل تتبع الانضمام'));
end $$;
revoke all on function public.radar_growth(int) from public, anon; grant execute on function public.radar_growth(int) to authenticated;

-- 6) مصادر المرحلة 3 (مطفية). المحجوب بـ robots.txt ينضاف كـ blocked حتى ما ينفعّل بالغلط
alter table public.radar_sources drop constraint if exists radar_sources_kind_check;
alter table public.radar_sources add constraint radar_sources_kind_check check (kind in ('rss','tg','json','csv','web','fedreg','data'));
insert into public.radar_sources (key, name, grp, region, kind, tier, url, use_mode, status, http, hdr, confirm_only, note, enabled) values
 ('fed_speeches','Federal Reserve — Speeches','cb','us','rss','official','https://www.federalreserve.gov/feeds/speeches.xml','public','ok',200,'legacy',false,'خطابات أعضاء الفيدرالي',false),
 ('cbr_events','Bank of Russia — Events','cb','ru','rss','official','https://www.cbr.ru/rss/eventrss','public','ok',200,'legacy',false,'الأخبار الاقتصادية الروسية الرسمية',false),
 ('sec_press','SEC — Press Releases','us','us','rss','official','https://www.sec.gov/news/pressreleases.rss','public','ok',200,'legacy',false,'المؤسسات والصناديق وتنظيم العملات الرقمية',false),
 ('gnews_pboc_gold','Google News — PBOC gold (تأكيد)','cb','cn','rss','media','https://news.google.com/rss/search?q=PBOC+gold+reserves+when:7d&hl=en-US&gl=US&ceid=US:en','headline','unknown',null,'legacy',true,'للتأكيد فقط',false),
 ('cointelegraph','Cointelegraph (عناوين)','world','world','rss','media','https://cointelegraph.com/rss','headline','unknown',null,'legacy',false,'عناوين وروابط فقط',false),
 ('gld_holdings','SPDR GLD holdings','gold','us','csv','official','https://www.spdrgoldshares.com/assets/dynamic/GLD/GLD_US_archive_EN.csv','blocked','blocked',null,'legacy',false,'robots.txt يمنع',false),
 ('sec_13f','SEC EDGAR 13F','us','us','rss','official','https://www.sec.gov/cgi-bin/browse-edgar?action=getcurrent&type=13F-HR&output=atom','blocked','blocked',null,'legacy',false,'robots.txt يمنع',false)
on conflict (key) do nothing;

-- 7) radar_feed v2 للموقع: الأصل (region) والعنوان الإنجليزي للفلترة واختيار الصورة،
--    والأخبار غير المؤكدة (⚪) تظهر للمالك بس — عدا التحليلات المنسوبة لأصحابها
create or replace function public.radar_feed(p_tab text default null, p_limit int default 40)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by x.date desc), '[]'::jsonb) from (
    select i.id, i.tab, i.level, i.verify, coalesce(i.title_ar, i.title) title, i.title_en, i.summary_ar, i.link, i.date, i.markets, i.scenarios, i.trump_topics,
           s.name source_name, s.region, s.grp, cardinality(i.sources) n_sources, (i.title_ar is null) untranslated
    from public.radar_items i join public.radar_sources s on s.key = i.source
    where i.status = 'ready' and (p_tab is null or i.tab = p_tab) and (public.is_admin() or public.is_member())
      and (public.is_admin() or i.verify not in ('unverified','rumor') or i.level = 'analysis')
    order by i.date desc nulls last limit least(greatest(p_limit, 1), 100)) x $$;
revoke all on function public.radar_feed(text, int) from public, anon; grant execute on function public.radar_feed(text, int) to authenticated;
