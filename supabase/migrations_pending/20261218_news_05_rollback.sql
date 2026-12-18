-- VEXORA · تراجع 20261218_news_05: news_send كما كانت على الإنتاج (نسخة 18-12)، وحذف الدوال المساعدة
CREATE OR REPLACE FUNCTION public.news_send()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare r record; rid bigint; n int := 0; lim int := greatest(1, coalesce(nullif(public.cfg('news_rate'),'')::int, 25)); rsp record; mid bigint;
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
drop function if exists public.news_share_kb(jsonb);
drop function if exists public.news_with_footer(text);
drop function if exists public.news_footer();
drop function if exists public.news_is_news_chat(text);
