-- ============================================================
-- VEXORA · رادار السوق · قياس المنضمين لكل رابط دعوة والمغادرين (اختياري، بموافقة المالك) — ما مطبّق على الإنتاج
-- يعيد تعريف public.tg_process بنفس نصّه الحالي بالإنتاج (نسخة 2026-12-17) ويضيف فقط تسجيل الانضمام/المغادرة بجدول radar_joins
-- داخل فرع chat_member. ما يغيّر أي سلوك ثاني (طلبات الانضمام، الدفع، الرسائل الخاصة).
-- tg_poll الحالي يطلب أصلاً تحديثات chat_member، فما يحتاج تغيير.
-- رقم المستخدم ما ينحفظ: نحفظ بصمة md5 بس.
-- الرجوع: أعد تشغيل نص tg_process الأصلي (محفوظ بـ 20261217_radar_03_tg_joins_rollback.sql)
-- ============================================================
CREATE OR REPLACE FUNCTION public.tg_process()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare
  r      record;
  upd    jsonb;
  ev     jsonb;
  chat   text;
  uid    bigint;
  uname  text;
  pid    uuid;
  pname  text;
  chats  text[] := public.tg_signal_chats();
  site   text := public.cfg('site_url');
  ib     text := public.cfg('ib_link');
  nl     text := chr(10);
  st_new text;
  st_old text;
begin
  for r in
    select q.request_id, resp.status_code, resp.content
    from public.tg_requests q
    join net._http_response resp on resp.id = q.request_id
  loop
    delete from public.tg_requests where request_id = r.request_id;
    continue when r.status_code is distinct from 200;

    for upd in select * from jsonb_array_elements(coalesce(r.content::jsonb -> 'result', '[]'::jsonb)) loop
      update public.config set value = ((upd ->> 'update_id')::bigint + 1)::text where key = 'tg_offset';

      -- 1) طلب انضمام لقناة التوصيات
      if upd ? 'chat_join_request' then
        ev    := upd -> 'chat_join_request';
        chat  := ev -> 'chat' ->> 'id';
        uid   := (ev -> 'from' ->> 'id')::bigint;
        uname := lower(coalesce(ev -> 'from' ->> 'username', ''));
        continue when not (chat = any(chats));

        select id, full_name into pid, pname from public.profiles
        where status = 'approved' and (telegram_id = uid or (uname <> '' and public.tg_norm(telegram) = uname))
        order by (telegram_id = uid) desc nulls last
        limit 1;

        if pid is not null then
          update public.profiles set telegram_id = uid where id = pid;
          perform public.tg_call('approveChatJoinRequest', jsonb_build_object('chat_id', chat, 'user_id', uid));
          perform public.tg_call('sendMessage', jsonb_build_object('chat_id', uid, 'parse_mode', 'HTML', 'text',
            '👑 أهلاً ' || public.h(coalesce(nullif(pname, ''), 'بيك')) || nl || nl ||
            '✅ تم قبولك بقناة توصيات <b>فيكسورا</b>.' || nl ||
            'التوصيات واللوحة الكاملة بالموقع: ' || site || nl || nl || '● 👑 فيكسورا 💎'));
        else
          perform public.tg_call('declineChatJoinRequest', jsonb_build_object('chat_id', chat, 'user_id', uid));
          perform public.tg_call('sendMessage', jsonb_build_object('chat_id', uid, 'parse_mode', 'HTML', 'text',
            '👑 أهلاً بيك بـ <b>فيكسورا</b>' || nl || nl ||
            'قناة التوصيات مخصصة لأعضاء الموقع المفعّلين بس. حتى تنضم:' || nl ||
            '1️⃣ افتح حساب INFINOX من هذا الرابط: ' || ib || nl ||
            '2️⃣ سجّل بالموقع: ' || site || nl ||
            '3️⃣ اكتب بملفك رقم حساب INFINOX ويوزر تيليجرام' ||
              case when uname <> '' then ' (<b>@' || public.h(uname) || '</b>)' else '' end || nl ||
            '4️⃣ بعد التفعيل ارجع اطلب الانضمام مرة ثانية' || nl || nl ||
            case when uname = '' then '⚠️ حسابك بتيليجرام ما بيه يوزر (Username). سوّيله يوزر من الإعدادات.' || nl || nl else '' end ||
            'للمساعدة: @omo_rabah' || nl || '● 👑 فيكسورا 💎'));
        end if;

      -- 2) أي شخص ينضم للقناة: نحفظ رقمه إذا يوزره يطابق عضو
      elsif upd ? 'chat_member' then
        ev    := upd -> 'chat_member' -> 'new_chat_member' -> 'user';
        uid   := (ev ->> 'id')::bigint;
        uname := lower(coalesce(ev ->> 'username', ''));
        if uname <> '' then
          update public.profiles set telegram_id = uid
          where telegram_id is null and public.tg_norm(telegram) = uname;
        end if;
        -- رادار السوق (إضافة 2026-12-17): انضمام عبر رابط حملة، أو مغادرة. بصمة بدل رقم المستخدم.
        if to_regclass('public.radar_joins') is not null and uid is not null then
          st_new := upd -> 'chat_member' -> 'new_chat_member' ->> 'status';
          st_old := upd -> 'chat_member' -> 'old_chat_member' ->> 'status';
          if st_new in ('member','restricted') and st_old in ('left','kicked') then
            insert into public.radar_joins (chat, invite_name, user_hash, status)
            values (upd -> 'chat_member' -> 'chat' ->> 'id', nullif(upd -> 'chat_member' -> 'invite_link' ->> 'name', ''), md5('radar:' || uid), 'joined');
          elsif st_new in ('left','kicked') and st_old in ('member','restricted','administrator') then
            insert into public.radar_joins (chat, invite_name, user_hash, status)
            values (upd -> 'chat_member' -> 'chat' ->> 'id', null, md5('radar:' || uid), 'left');
          end if;
        end if;

      -- 0) أزرار الدفع (تفعيل / رفض) من محادثة المدير
      elsif upd ? 'callback_query' then
        ev := upd -> 'callback_query';
        perform public.pay_callback(ev);

      -- 3) شخص راسل البوت بالخاص
      elsif upd ? 'message' and (upd -> 'message' -> 'chat' ->> 'type') = 'private' then
        ev    := upd -> 'message' -> 'from';
        uid   := (ev ->> 'id')::bigint;
        uname := lower(coalesce(ev ->> 'username', ''));
        if uname <> '' then
          update public.profiles set telegram_id = uid
          where telegram_id is null and public.tg_norm(telegram) = uname;
        end if;
        if public.news_tg_link(upd) then null; elsif coalesce(upd -> 'message' ->> 'text', '') like '/start%' then
          perform public.tg_call('sendMessage', jsonb_build_object('chat_id', uid, 'text',
            '👑 أهلاً بيك بـ فيكسورا' || nl || 'الموقع: ' || site || nl || 'للمساعدة: @omo_rabah'));
        end if;
      end if;
    end loop;
  end loop;
end $function$;
