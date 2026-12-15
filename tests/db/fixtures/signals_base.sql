-- أساس معزول: نسخة من تعريفات الإنتاج (schema dump بتاريخ 2026-11-23) للجداول والدوال اللي تمس التوصيات
create role anon nologin; create role authenticated nologin;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create table public.config (key text primary key, value text);
create table public.market_cache (sym text, tf text, data jsonb, updated_at timestamptz default now(), primary key (sym, tf));
create table public.push_log (scope text, title text, body text, kind text, at timestamptz default now());
create function public.push_enqueue(scope text, uid uuid, title text, body text, link text, tag text, kind text) returns void language sql as $$ insert into public.push_log (scope, title, body, kind) values (scope, title, body, kind) $$;
CREATE TABLE IF NOT EXISTS "public"."signals" (
    "id" "text" NOT NULL,
    "sym" "text" NOT NULL,
    "tf" "text" NOT NULL,
    "side" "text" NOT NULL,
    "sig_time" timestamp with time zone NOT NULL,
    "pct" integer,
    "entry" double precision,
    "lo" double precision,
    "hi" double precision,
    "sl" double precision,
    "tp1" double precision,
    "tp2" double precision,
    "tp3" double precision,
    "order_type" "text",
    "dec" integer DEFAULT 5,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "status_label" "text" DEFAULT ''::"text" NOT NULL,
    "pips" integer,
    "best" integer DEFAULT 0,
    "tg_sent" integer DEFAULT 0 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "qscore" integer,
    "qparts" "jsonb",
    "regime" "jsonb",
    CONSTRAINT "signals_side_check" CHECK (("side" = ANY (ARRAY['buy'::"text", 'sell'::"text"])))
);
CREATE TABLE IF NOT EXISTS "public"."signal_events" (
    "id" bigint NOT NULL,
    "signal_id" "text" NOT NULL,
    "at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "kind" "text" NOT NULL,
    "changes" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "reason" "text" DEFAULT ''::"text" NOT NULL,
    "actor" "uuid"
);
create sequence public.signal_events_id_seq; alter table public.signal_events alter column id set default nextval($$public.signal_events_id_seq$$); alter table public.signal_events add primary key (id); alter table public.signals add primary key (id);
CREATE OR REPLACE FUNCTION "public"."tf_sec"("tf" "text") RETURNS integer
    LANGUAGE "sql" IMMUTABLE
    AS $$
  select case tf when 'M5' then 300 when 'M15' then 900 when 'M30' then 1800 when 'H1' then 3600 when 'H4' then 14400 when 'D1' then 86400 else 3600 end;
$$;
CREATE OR REPLACE FUNCTION "public"."vx_sig_r"("s" "public"."signals") RETURNS numeric
    LANGUAGE "sql" IMMUTABLE
    AS $$
  select case
    when s.status = 'loss' then -1
    when s.status = 'win' and s.entry is not null and s.sl is not null and abs(s.entry - s.sl) > 0 then
      round((abs(coalesce(case coalesce(s.best, 1) when 3 then s.tp3 when 2 then s.tp2 else s.tp1 end, s.tp1) - s.entry) / abs(s.entry - s.sl))::numeric, 3)
    else null end;
$$;
CREATE OR REPLACE FUNCTION "public"."signal_audit"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare ch jsonb := '{}'; k text; why text := coalesce(current_setting('vx.reason', true), '');
begin
  if tg_op = 'DELETE' then
    if auth.uid() is not null then raise exception 'التوصيات ما تنحذف حتى يبقى السجل موثّق'; end if;
    insert into public.signal_events (signal_id, kind, changes, reason) values (old.id, 'deleted', to_jsonb(old), why);
    return old;
  end if;
  if tg_op = 'INSERT' then
    insert into public.signal_events (signal_id, kind, changes, actor) values (new.id, 'created',
      jsonb_build_object('sym', new.sym, 'tf', new.tf, 'side', new.side, 'entry', new.entry, 'sl', new.sl, 'tp1', new.tp1, 'tp2', new.tp2, 'tp3', new.tp3, 'tg_sent', new.tg_sent), auth.uid());
    return new;
  end if;
  foreach k in array array['side','entry','lo','hi','sl','tp1','tp2','tp3','status','tg_sent'] loop
    if (to_jsonb(old) -> k) is distinct from (to_jsonb(new) -> k) then
      ch := ch || jsonb_build_object(k, jsonb_build_array(to_jsonb(old) -> k, to_jsonb(new) -> k));
    end if;
  end loop;
  if ch <> '{}' then
    insert into public.signal_events (signal_id, kind, changes, reason, actor) values (new.id,
      case when ch ? 'tg_sent' and new.tg_sent = 1 then 'published'
           when ch ? 'status' and new.status in ('win','loss','expired') then 'closed'
           when ch ?| array['entry','lo','hi','sl','tp1','tp2','tp3','side'] then 'edited'
           else 'status' end, ch, why, auth.uid());
  end if;
  return new;
end $$;
CREATE OR REPLACE FUNCTION "public"."on_signal_push"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare nm text; sd text;
begin
  if new.tg_sent <> 1 then return new; end if;
  nm := case new.sym when 'XAU/USD' then 'الذهب' when 'XAG/USD' then 'الفضة' when 'BTC/USD' then 'البيتكوين' when 'ETH/USD' then 'الإيثيريوم' else new.sym end;
  sd := case new.side when 'buy' then '🟢 شراء' else '🔴 بيع' end;
  if tg_op = 'INSERT' or (old.tg_sent is distinct from 1) then
    -- ما نكتب المستويات بالإشعار (تبين على شاشة القفل)
    perform public.push_enqueue('members', null, '📊 توصية جديدة على ' || nm, sd || ' · ' || new.tf || ' · افتح المنصة للتفاصيل', 'app.html#trades', 'sig' || new.id, 'sig_new');
  elsif new.status is distinct from old.status and new.status in ('win', 'loss') then
    perform public.push_enqueue('members', null,
      case new.status when 'win' then '✅ ' || nm || ': ' || coalesce(nullif(new.status_label, ''), 'هدف تحقق') else '🛑 ' || nm || ': ضربت الوقف' end,
      'افتح المنصة للتفاصيل', 'app.html#record', 'sig' || new.id, 'sig_close');
  elsif (new.sl, new.tp1, new.tp2, new.tp3, new.entry) is distinct from (old.sl, old.tp1, old.tp2, old.tp3, old.entry) then
    perform public.push_enqueue('members', null, '✏️ تعديل على توصية ' || nm, 'شوف التعديل وسببه بالمنصة', 'app.html#trades', 'sig' || new.id, 'sig_upd');
  end if;
  return new;
end $$;
CREATE OR REPLACE TRIGGER "signal_push" AFTER INSERT OR UPDATE OF "tg_sent", "status", "sl", "tp1", "tp2", "tp3", "entry" ON "public"."signals" FOR EACH ROW EXECUTE FUNCTION "public"."on_signal_push"();
CREATE OR REPLACE TRIGGER "signals_audit" AFTER INSERT OR UPDATE ON "public"."signals" FOR EACH ROW EXECUTE FUNCTION "public"."signal_audit"();
CREATE OR REPLACE TRIGGER "signals_nodelete" BEFORE DELETE ON "public"."signals" FOR EACH ROW EXECUTE FUNCTION "public"."signal_audit"();
