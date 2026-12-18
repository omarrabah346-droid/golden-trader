// VEXORA · قناة الأخبار (05): النهاية المعتمدة + زر مشاركة + حارس الصفقات، وقنوات التوصيات ما تتغير (PGlite، بدون أي اتصال بالإنتاج)
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import assert from "node:assert/strict";
const here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(here, "..", ".."), P = f => fs.readFileSync(path.join(ROOT, "supabase/migrations_pending", f), "utf8");
const M5 = P("20261218_news_05.sql"), RB5 = P("20261218_news_05_rollback.sql");
const M4 = P("20261218_radar_04.sql"), RB4 = P("20261218_radar_04_rollback.sql"), RB1 = P("20261217_radar_01_rollback.sql");
const M1 = P("20261217_radar_01.sql"), M2 = P("20261217_radar_02.sql"), RB2 = P("20261217_radar_02_rollback.sql"), M3 = P("20261217_radar_03_tg_joins.sql"), RB3 = P("20261217_radar_03_tg_joins_rollback.sql");
const STUBS = `create table public.config (key text primary key, value text, members boolean default false);
insert into public.config values ('tg_token','secret',false),('tg_offset','0',false),('site_url','https://albashafx.com',false),('ib_link','x',false);
create or replace function public.cfg(k text) returns text language sql stable as $$ select coalesce((select value from public.config where key = k), '') $$;
create or replace function public.is_admin() returns boolean language sql stable as $$ select coalesce(current_setting('vx.admin', true), '0') = '1' $$;
create or replace function public.is_member() returns boolean language sql stable as $$ select true $$;
create or replace function public.has_perm(p text) returns boolean language sql stable as $$ select public.is_admin() $$;
create table public.admin_log (what text, kind text, meta jsonb);
create or replace function public.log_admin(a text, b text, c jsonb) returns void language sql as $$ insert into public.admin_log values (a, b, c) $$;
create schema if not exists auth; create or replace function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
create schema if not exists cron; create table if not exists cron.job (jobname text); create or replace function cron.unschedule(text) returns boolean language sql as $$ select true $$;
do $$ begin create role authenticated; exception when others then null; end $$; do $$ begin create role anon; exception when others then null; end $$;
create table public.campaigns (id bigserial primary key, name text not null, goal text not null default 'signup', code text not null, comp_id bigint, channel text not null default '', starts_at timestamptz not null default now(), ends_at timestamptz, active boolean not null default true, created_at timestamptz not null default now());
create table public.camp_visits (id bigserial, code text, anon_id text, day date default current_date, path text, created_at timestamptz default now());
create table public.profiles (id uuid primary key default gen_random_uuid(), full_name text, status text, telegram text, telegram_id bigint, signup_campaign text, created_at timestamptz default now());
create schema if not exists net; create table net._http_response (id bigint primary key, status_code int, content text);
create table public.tg_requests (request_id bigint primary key, created_at timestamptz default now());
create or replace function public.tg_signal_chats() returns text[] language sql as $$ select array['-100vip'] $$;
create table public.tg_calls (m text, p jsonb); create or replace function public.tg_call(m text, p jsonb) returns void language sql as $$ insert into public.tg_calls values (m, p) $$;
create or replace function public.pay_callback(e jsonb) returns void language sql as $$ select null::void $$;
create or replace function public.news_tg_link(u jsonb) returns boolean language sql as $$ select false $$;
create or replace function public.h(t text) returns text language sql as $$ select t $$;
create or replace function public.tg_norm(t text) returns text language sql as $$ select lower(replace(coalesce(t,''),'@','')) $$;`;
const NEWS = `create table public.news_outbox (id bigserial primary key, kind text, target text, chat text, body text, kb jsonb, photo text, status text default 'queued', req_id bigint, created_at timestamptz default now(), sent_at timestamptz, err text, event_ids bigint[], reply_to bigint, ev_key text);
create table public.news_events (id bigserial primary key, status text, outbox_id bigint, tg_message_id bigint);
create table public.econ_updates (event_id bigint, kind text, changes jsonb); create table public.econ_events (id bigint primary key);
create table public.news_tg (chat_id bigint, active boolean);
create or replace function public.tg_call(m text, p jsonb) returns bigint language plpgsql as $$ begin insert into public.tg_calls values (m, p); return (select count(*) from public.tg_calls); end $$;
insert into public.config values ('news_chat','-1004469224865',false),('tg_chat','-1004360763118,-1003969352837',false) on conflict (key) do update set value = excluded.value;
create or replace function public.tg_signal_chats() returns text[] language sql as $$ select array['-1004360763118','-1003969352837'] $$;
create or replace function public.news_send() returns integer language plpgsql as $$ begin return 0; end $$;`;
let n = 0; const t = async (name, f) => { await f(); n++; console.log("✓", name); };
const q = async (db, sql, p) => (await db.query(sql, p)).rows;
async function fresh() { const db = new PGlite(); await db.exec(STUBS.replace("create table public.tg_calls (m text, p jsonb); create or replace function public.tg_call(m text, p jsonb) returns void language sql as $$ insert into public.tg_calls values (m, p) $$;", "create table public.tg_calls (m text, p jsonb);"));
  await db.exec(NEWS); await db.exec(M1); await db.exec(M2); await db.exec(M3); await db.exec(M4); await db.exec(M5); return db; }
const END = "\u200F📡 تابع رادار السوق\nhttps://t.me/vexoranews123\n\n\u200F🌐 اكتشف منصة VEXORA\nhttps://albashafx.com";
const put = (db, chat, body, kind = "r30", kb = null) => q(db, `insert into public.news_outbox (kind, target, chat, body, kb) values ($1, 'channel', $2, $3, $4) returning id`, [kind, chat, body, kb]);
await t("رسالة لقناة الأخبار: تنزل بالنهاية المعتمدة وزر مشاركة، والأزرار القديمة تبقى", async () => {
  const db = await fresh(); await put(db, "-1004469224865", "<b>⏰ بعد 30 دقيقة</b>", "r30", { inline_keyboard: [[{ text: "⏱ العداد", url: "https://albashafx.com/x" }]] });
  await db.exec(`select public.news_send()`);
  const c = (await q(db, `select p from public.tg_calls`))[0].p; assert.ok(c.text.endsWith(END)); const kb = JSON.stringify(c.reply_markup);
  assert.match(kb, /العداد/); assert.match(kb, /t\.me\/share\/url/); assert.match(kb, /تابع رادار السوق/);
});
await t("مرة ثانية ما يتكرر التذييل ولا زر المشاركة", async () => {
  const db = await fresh(); await put(db, "-1004469224865", "خبر\n\n" + END, "v13", { inline_keyboard: [[{ text: "📤 شارك المنشور", url: "https://t.me/share/url?url=x" }]] });
  await db.exec(`select public.news_send()`); const c = (await q(db, `select p from public.tg_calls`))[0].p;
  assert.equal(c.text.split("تابع رادار السوق").length, 2); assert.equal(JSON.stringify(c.reply_markup).split("t.me/share/url").length, 2);
});
await t("حارس الصفقات: رسالة صفقة/نتائج موجهة لقناة الأخبار ما تنرسل", async () => {
  const db = await fresh(); await put(db, "-1004469224865", "🟢 شراء الذهب\nنقطة الدخول: 3650.20\nالهدف 1: 3656.20"); await put(db, "-1004469224865", "📊 نتائج صفقات الأسبوع");
  await db.exec(`select public.news_send()`); assert.equal((await q(db, `select count(*)::int n from public.tg_calls`))[0].n, 0);
  assert.equal((await q(db, `select count(*)::int n from public.news_outbox where status = 'failed' and err like 'حارس الفصل%'`))[0].n, 2);
});
await t("قنوات التوصيات ورسائل المستخدمين ما تتغير (حتى لو news_chat فاضي والرسالة راحت لقناة توصيات)", async () => {
  const db = await fresh(); await put(db, "-1004360763118", "⏰ تذكير خبر"); await db.query(`insert into public.news_outbox (kind, target, chat, body) values ('r30','user-1','555','تذكير خاص')`);
  await db.exec(`select public.news_send()`); const cs = (await q(db, `select p from public.tg_calls order by 1`)).map(r => r.p.text);
  assert.deepEqual(cs.sort(), ["تذكير خاص", "⏰ تذكير خبر"].sort());
});
await t("التراجع يرجع news_send الأصلية ويشيل الدوال المساعدة", async () => {
  const db = await fresh(); await db.exec(RB5);
  assert.equal((await q(db, `select count(*)::int n from pg_proc where proname in ('news_footer','news_with_footer','news_share_kb','news_is_news_chat')`))[0].n, 0);
  await put(db, "-1004469224865", "خبر"); await db.exec(`select public.news_send()`); assert.equal((await q(db, `select p from public.tg_calls`))[0].p.text, "خبر");
});
console.log(`${n} passed`);
