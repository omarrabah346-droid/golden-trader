-- VEXORA · قناة الأخبار: النهاية المعتمدة تحت كل منشور + زر مشاركة + حارس الصفقات (للمراجعة — يحتاج 20261218_radar_04 لدالة radar_trade_hit)
-- يغيّر news_send بس بمسار target='channel' لما تكون الوجهة قناة أخبار (news_chat / tg_news / tg_news_test) ومو قناة توصيات.
-- رسائل قنوات التوصيات والمستخدمين ما تتغير. التراجع: 20261218_news_05_rollback.sql
create or replace function public.news_is_news_chat(c text) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(c, '') <> ''
     and public.radar_norm_chat(c) in (select public.radar_norm_chat(trim(x)) from unnest(string_to_array(public.cfg('news_chat') || ',' || public.cfg('tg_news') || ',' || public.cfg('tg_news_test') || ',' || public.cfg('radar_chat'), ',')) x where trim(x) <> '')
     and public.radar_norm_chat(c) not in (select public.radar_norm_chat(trim(s)) from unnest(coalesce(public.tg_signal_chats(), '{}') || string_to_array(public.cfg('tg_chat'), ',')) s where trim(coalesce(s, '')) <> '')
$$;
create or replace function public.news_footer() returns text language sql immutable as $$
  select E'\n\n\u200F📡 تابع رادار السوق\nhttps://t.me/vexoranews123\n\n\u200F🌐 اكتشف منصة VEXORA\nhttps://albashafx.com'
$$;
create or replace function public.news_with_footer(b text) returns text language sql immutable as $$
  select case when position('📡 تابع رادار السوق' in coalesce(b, '')) > 0 then b else coalesce(b, '') || public.news_footer() end
$$;
create or replace function public.news_share_kb(kb jsonb) returns jsonb language sql immutable as $$
  select case when coalesce(kb::text, '') like '%t.me/share/url%' then kb
    else jsonb_build_object('inline_keyboard', coalesce(kb->'inline_keyboard', '[]'::jsonb) || jsonb_build_array(jsonb_build_array(
      jsonb_build_object('text', '📤 شارك المنشور', 'url', 'https://t.me/share/url?url=https%3A%2F%2Ft.me%2Fvexoranews123&text=' || '%F0%9F%93%A1%20%D8%B1%D8%A7%D8%AF%D8%A7%D8%B1%20%D8%A7%D9%84%D8%B3%D9%88%D9%82'),
      jsonb_build_object('text', '➕ تابع رادار السوق', 'url', 'https://t.me/vexoranews123')))) end
$$;
revoke all on function public.news_is_news_chat(text) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.news_send()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare r record; rid bigint; n int := 0; lim int := greatest(1, coalesce(nullif(public.cfg('news_rate'),'')::int, 25)); rsp record; mid bigint; hit text;
begin
  for r in select * from public.news_outbox where status = 'sending' and req_id is not null loop
    select status_code, content into rsp from net._http_response where id = r.req_id;
    if found then
      if rsp.status_code is null then
        -- ما وصل ردّ HTTP (انقطاع/مهلة): ما نعرف إذا انرسلت. لا نعيد الإرسال ولا نكتب err فارغ (العمود NOT NULL)
        update public.news_outbox set status = 'unknown', err = 'no HTTP response (timeout?): delivery unknown, check channel before resending' where id = r.id;
        update public.news_events set status = 'unknown' where outbox_id = r.id;
      elsif rsp.status_code = 200 then
        update public.news_outbox set status = 'sent', sent_at = now() where id = r.id;
        begin mid := (rsp.content::jsonb -> 'result' ->> 'message_id')::bigint; exception when others then mid := null; end;
        update public.news_events set status = case when status = 'digested' then 'digested' else 'sent' end, tg_message_id = coalesce(mid, tg_message_id) where outbox_id = r.id;
        if r.target = 'channel' then
          insert into public.econ_updates (event_id, kind, changes)
          select x, 'sent', jsonb_build_object('kind', r.kind, 'chat', r.chat) from unnest(r.event_ids) x where exists (select 1 from public.econ_events where id = x);
        end if;
      else
        if r.photo is not null and rsp.status_code = 400 then
          update public.news_outbox set status = 'queued', req_id = null, photo = null, created_at = now(),
                 err = 'photo→text: ' || left(coalesce(rsp.content, ''), 200) where id = r.id;
        else
          update public.news_outbox set status = 'failed', err = left(coalesce(rsp.content, 'HTTP ' || rsp.status_code::text, 'no content'), 300) where id = r.id;
          update public.news_events set status = 'failed' where outbox_id = r.id and status = 'queued';
        end if;
        if rsp.status_code = 403 and r.target <> 'channel' then update public.news_tg set active = false where chat_id::text = r.chat; end if;
      end if;
    elsif r.sent_at is null and r.created_at < now() - interval '10 minutes' then
      -- ما وصل ردّ: ما نعرف إذا انرسلت. لا نعيد الإرسال أبداً تلقائياً (احتمال منشور مكرر)
      update public.news_outbox set status = 'unknown', err = 'timeout: delivery unknown, check channel before resending' where id = r.id;
      update public.news_events set status = 'unknown' where outbox_id = r.id;
    end if;
  end loop;

  if public.cfg('tg_token') = '' then
    update public.news_outbox set status = 'failed', err = 'TG_TOKEN_MISSING' where status = 'queued' and created_at < now() - interval '30 minutes';
    return 0;
  end if;
  -- حماية: رسالة قناة عالقة أكثر من 30 دقيقة ما تنرسل أبداً (تذكير/خبر قديم). هذا يمنع تفريغ تراكم دفعة وحدة
  update public.news_outbox set status = 'failed', err = 'stale: not sent (older than 30 min)' where status = 'queued' and target = 'channel' and created_at < now() - interval '30 minutes';
  update public.news_events set status = 'expired' where status = 'queued' and outbox_id in (select id from public.news_outbox where status = 'failed' and err like 'stale:%');
  for r in select * from public.news_outbox where status = 'queued' order by (target = 'channel') desc, id limit lim for update skip locked loop
    -- قناة الأخبار فقط (مو قنوات التوصيات): حارس الصفقات + النهاية المعتمدة + زر مشاركة
    if r.target = 'channel' and public.news_is_news_chat(r.chat) then
      hit := public.radar_trade_hit(coalesce(r.body, '') || ' ' || coalesce(r.kb::text, ''));
      if hit is not null then
        update public.news_outbox set status = 'failed', err = left('حارس الفصل: ' || hit, 300) where id = r.id;
        continue;
      end if;
      r.body := public.news_with_footer(r.body);
      r.kb := public.news_share_kb(r.kb);
      update public.news_outbox set body = r.body, kb = r.kb where id = r.id;
    end if;
    if r.photo is not null and char_length(regexp_replace(r.body, '<[^>]+>', '', 'g')) <= 1000 then
      rid := public.tg_call('sendPhoto', jsonb_build_object('chat_id', r.chat, 'photo', r.photo, 'caption', r.body, 'parse_mode', 'HTML')
             || case when r.kb is not null then jsonb_build_object('reply_markup', r.kb) else '{}'::jsonb end);
    else
      rid := public.tg_call('sendMessage', jsonb_build_object('chat_id', r.chat, 'text', r.body, 'parse_mode', 'HTML', 'disable_web_page_preview', true)
             || case when r.kb is not null then jsonb_build_object('reply_markup', r.kb) else '{}'::jsonb end
             || case when r.reply_to is not null then jsonb_build_object('reply_parameters', jsonb_build_object('message_id', r.reply_to, 'allow_sending_without_reply', true)) else '{}'::jsonb end);
    end if;
    update public.news_outbox set status = 'sending', req_id = rid where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $function$;
