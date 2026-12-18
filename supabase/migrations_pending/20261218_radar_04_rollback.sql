-- VEXORA · رادار السوق · تراجع المرحلة 3 (20261218_radar_04): يرجع كلشي لحالة 02/03 بالضبط
drop trigger if exists radar_post_guard on public.radar_posts;
drop trigger if exists radar_config_guard on public.config;
drop function if exists public.radar_post_guard();
drop function if exists public.radar_config_guard();
drop function if exists public.radar_trade_hit(text);
drop function if exists public.radar_dest_ok(text);
drop function if exists public.radar_norm_chat(text);
drop table if exists public.radar_send_log;
delete from public.radar_sources where key in ('fed_speeches','cbr_events','sec_press','gnews_pboc_gold','cointelegraph','gld_holdings','sec_13f');
update public.radar_posts set status = 'rejected', reason = coalesce(reason, 'تراجع 04') where status = 'blocked';
alter table public.radar_posts drop constraint if exists radar_posts_status_check;
alter table public.radar_posts add constraint radar_posts_status_check check (status in ('draft','approved','sent','rejected','failed','skipped'));
delete from public.config where key in ('radar_kinds_off', 'radar_events_on', 'radar_challenge_band');
update public.config set value = '12' where key = 'radar_daily_max' and value = '6';
update public.config set value = '[{"at":"09:00","kind":"agenda"},{"at":"12:00","kind":"gold_radar"},{"at":"13:00","kind":"analysts"},{"at":"15:00","kind":"us_data"},{"at":"18:00","kind":"markets_move"},{"at":"19:00","kind":"challenge"},{"at":"21:00","kind":"daily_wrap"},{"at":"23:00","kind":"next_day"}]' where key = 'radar_schedule';

-- لوحة المالك و radar_growth كما بملف 02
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

-- radar_feed كما بملف 01
create or replace function public.radar_feed(p_tab text default null, p_limit int default 40)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by x.date desc), '[]'::jsonb) from (
    select i.id, i.tab, i.level, i.verify, coalesce(i.title_ar, i.title) title, i.summary_ar, i.link, i.date, i.markets, i.scenarios, i.trump_topics,
           s.name source_name, cardinality(i.sources) n_sources, (i.title_ar is null) untranslated
    from public.radar_items i join public.radar_sources s on s.key = i.source
    where i.status = 'ready' and (p_tab is null or i.tab = p_tab) and (public.is_admin() or public.is_member())
    order by i.date desc nulls last limit least(greatest(p_limit, 1), 100)) x $$;
revoke all on function public.radar_feed(text, int) from public, anon; grant execute on function public.radar_feed(text, int) to authenticated;
