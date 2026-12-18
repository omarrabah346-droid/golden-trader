// VEXORA · اختبار معزول لترحيل رادار السوق المرحلة 3 (04) + سلسلة الملفات كاملة والتراجع (PGlite، بدون أي اتصال بالإنتاج)
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import assert from "node:assert/strict";
const here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(here, "..", ".."), P = f => fs.readFileSync(path.join(ROOT, "supabase/migrations_pending", f), "utf8");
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
let n = 0; const t = async (name, f) => { await f(); n++; console.log("✓", name); };
const q = async (db, sql, p) => (await db.query(sql, p)).rows;
async function fresh() { const db = new PGlite(); await db.exec(STUBS); await db.exec(M1); await db.exec(M2); await db.exec(M3); await db.exec(M4); await db.exec(`select set_config('vx.admin','1',false)`); return db; }
const TRADE = "🟢 شراء الذهب\nنقطة الدخول: 3650.20\nالهدف 1: 3656.20\nوقف الخسارة: 3644.20";
const ins = (db, kind, body, status = "approved", tpl = null) => q(db, `insert into public.radar_posts (kind, template, body_html, status, data) values ($1, $2, $3, $4, '{}') returning status, reason`, [kind, tpl, body, status]);

await t("الملفات الأربعة بالترتيب (01→02→03→04) تنطبق، و04 تنطبق مرتين بدون خطأ", async () => { const db = await fresh(); await db.exec(M4); });
await t("حارس الوجهة بالقاعدة: قناة الرادار ما تنحفظ إذا هي قناة توصيات (بأي صيغة)، والعادية تنحفظ", async () => {
  const db = await fresh(); await db.exec(`insert into public.config values ('tg_chat','-1004360763118,@Vexora_Signals',false) on conflict (key) do update set value = excluded.value`);
  for (const c of ["-100vip", "@vexora_signals", "https://t.me/Vexora_Signals", "-1004360763118"]) await assert.rejects(db.query(`select public.admin_radar(jsonb_build_object('a','cfg','cfg',jsonb_build_object('radar_chat',$1::text)))`, [c]), /RADAR_DEST/, c);
  await assert.rejects(db.query(`update public.config set value = '-100vip' where key = 'radar_chat'`), /RADAR_DEST/, "حتى التعديل المباشر");
  await db.query(`select public.admin_radar('{"a":"cfg","cfg":{"radar_chat":"@vexoranews123"}}')`);
  assert.equal((await q(db, `select public.radar_dest_ok('@vexoranews123') ok`))[0].ok, true);
  assert.equal((await q(db, `select (public.admin_radar('{"a":"status"}')->>'dest_ok')::boolean ok`))[0].ok, true);
});
await t("إذا قنوات التوصيات ما تنقرا: الوجهة ترتفض (يفشل مغلقاً)", async () => {
  const db = await fresh(); await db.exec(`create or replace function public.tg_signal_chats() returns text[] language plpgsql as $$ begin raise exception 'boom'; end $$`);
  assert.equal((await q(db, `select public.radar_dest_ok('@vexoranews123') ok`))[0].ok, false);
});
await t("حارس المحتوى بالقاعدة: رسالة صفقة أو نوع/قالب صفقات ينقلب blocked حتى لو انكتب approved مباشرة", async () => {
  const db = await fresh();
  assert.equal((await ins(db, "news", TRADE))[0].status, "blocked");
  assert.equal((await ins(db, "results", "ملخص"))[0].status, "blocked");
  assert.equal((await ins(db, "news", "خبر", "approved", "results"))[0].status, "blocked");
  assert.equal((await ins(db, "news", "✅ تحقق الهدف الأول +1.20R"))[0].status, "blocked");
  assert.equal((await ins(db, "news", "📊 نتائج صفقات الأسبوع"))[0].status, "blocked");
  assert.equal((await ins(db, "news", "نسبة نجاح الاستراتيجية 72%"))[0].status, "blocked");
  assert.equal((await ins(db, "news", "انضم لقناة VIP"))[0].status, "blocked");
  const ok = await ins(db, "news", "البنك المركزي الأوروبي يرفع الفائدة · الذهب −13.76$ (−0.37%)"); assert.equal(ok[0].status, "approved");
  assert.equal((await ins(db, "quiz", "شنو وظيفة «وقف الخسارة»؟ يسكّر الصفقة عند حد خسارة محدد"))[0].status, "approved", "الأسئلة التعليمية مسموحة");
  const d = await ins(db, "news", TRADE, "draft"); assert.equal(d[0].status, "draft", "المسودة تبقى للمراجعة"); 
  await db.exec(`update public.radar_posts set status = 'approved' where status = 'draft'`); assert.equal((await q(db, `select count(*)::int n from public.radar_posts where status = 'approved' and body_html like '%نقطة الدخول%'`))[0].n, 0);
});
await t("لوحة المالك: تعديل النص قبل الإرسال (والحارس يفحصه)، تغيير القالب، والإيقاف الطارئ يطفي كلشي", async () => {
  const db = await fresh(); const id = (await q(db, `insert into public.radar_posts (kind, body_html, status, data) values ('news','نص قديم','draft','{}') returning id`))[0].id;
  await db.query(`select public.admin_radar(jsonb_build_object('a','post','do','edit','id',$1::bigint,'body','نص معدّل'))`, [id]);
  assert.equal((await q(db, `select body_html from public.radar_posts where id = $1`, [id]))[0].body_html, "نص معدّل");
  await assert.rejects(db.query(`select public.admin_radar(jsonb_build_object('a','post','do','edit','id',$1::bigint,'body',$2::text))`, [id, TRADE]), /RADAR_GUARD/);
  await assert.rejects(db.query(`select public.admin_radar(jsonb_build_object('a','post','do','template','id',$1::bigint,'template','results'))`, [id]), /RADAR_GUARD/);
  await db.query(`select public.admin_radar(jsonb_build_object('a','post','do','template','id',$1::bigint,'template','why_up'))`, [id]);
  await db.exec(`update public.config set value = '1' where key in ('radar_publish','radar_slots_on','radar_polls_on'); update public.config set value = '1' where key = 'radar_events_on'`);
  await db.query(`select public.admin_radar('{"a":"stop"}')`);
  const c = Object.fromEntries((await q(db, `select key, value from public.config where key in ('radar_publish','radar_slots_on','radar_polls_on','radar_events_on')`)).map(r => [r.key, r.value]));
  assert.deepEqual(Object.values(c), ["0", "0", "0", "0"]);
  await assert.rejects(db.query(`select public.admin_radar('{"a":"cfg","cfg":{"radar_daily_max":"20"}}')`), /BAD_VALUE/);
  await db.query(`select public.admin_radar('{"a":"cfg","cfg":{"radar_kinds_off":"[\\"world_map\\"]","radar_daily_max":"5"}}')`);
});
await t("إعدادات المرحلة 3 تبدأ آمنة: النشر/الجدولة/الاستطلاعات/الأحداث مطفية، الحد 6، والجدول الذكي", async () => {
  const db = await fresh(); const c = Object.fromEntries((await q(db, `select key, value from public.config where key like 'radar_%'`)).map(r => [r.key, r.value]));
  assert.deepEqual([c.radar_publish, c.radar_slots_on, c.radar_polls_on, c.radar_events_on, c.radar_tr_on, c.radar_daily_max], ["0", "0", "0", "0", "0", "6"]);
  assert.match(c.radar_schedule, /"morning"/);
});
await t("النمو v2: صافي، مصوتين، زيارات، تسجيلات، مقارنة، والأوقات المقترحة بس مع عينة كافية", async () => {
  const db = await fresh();
  await db.exec(`insert into public.radar_joins (chat, invite_name, user_hash, status) values ('-100n','radar-gold','h1','joined'),('-100n','radar-gold','h2','joined'),('-100n',null,'h3','left');
    insert into public.camp_visits (code, anon_id) values ('radar-gold','a'),('radar-gold','b'),('x','c');
    insert into public.profiles (full_name, status, signup_campaign) values ('x','approved','radar-gold');`);
  const pid = (await q(db, `insert into public.radar_posts (kind, body_html, status, sent_at, campaign, data) values ('challenge','تحدي','sent', now(), 'radar-gold','{}') returning id`))[0].id;
  for (let i = 0; i < 4; i++) await db.query(`insert into public.radar_polls (post_id, kind, question, options, closes_at, chat, total_voters, resolved_at, created_at) values ($1,'gold_challenge','q','["a","b"]', now(), '-100n', $2, now(), date_trunc('hour', now()))`, [pid, 10 + i]);
  let g = (await q(db, `select public.radar_growth(30) g`))[0].g;
  assert.deepEqual([g.joined, g.left, g.net, g.visits, g.signups, g.poll_voters], [2, 1, 1, 2, 1, 46]);
  assert.equal(g.best_hours.length, 0, "4 استطلاعات أقل من 5 = ما نقترح"); assert.ok(g.compare.this && g.compare.prev && g.week && g.month);
  assert.equal(g.best_kinds[0].kind, "challenge"); assert.ok(g.unavailable.includes("مشاهدات كل منشور"));
  await db.query(`insert into public.radar_polls (post_id, kind, question, options, closes_at, chat, total_voters, resolved_at, created_at) values ($1,'quiz','q','["a","b"]', now(), '-100n', 5, now(), date_trunc('hour', now()))`, [pid]);
  g = (await q(db, `select public.radar_growth(30) g`))[0].g; assert.equal(g.best_hours.length, 1);
});
await t("تراجع 04 يرجّع حالة 02/03 بالضبط (اللوحة القديمة، بدون triggers، والمحجوب يصير مرفوض)، وبعدين 04 تنطبق من جديد", async () => {
  const db = await fresh(); await ins(db, "news", TRADE);
  await db.exec(RB4);
  assert.equal((await q(db, `select count(*)::int n from pg_trigger where tgname in ('radar_post_guard','radar_config_guard')`))[0].n, 0);
  assert.equal((await q(db, `select count(*)::int n from public.radar_posts where status = 'blocked'`))[0].n, 0);
  assert.equal((await q(db, `select public.admin_radar('{"a":"status"}') ? 'send_log' x`))[0].x, false);
  assert.equal((await q(db, `select value from public.config where key = 'radar_daily_max'`))[0].value, "12");
  assert.equal((await q(db, `select to_regclass('public.radar_send_log') is null x`))[0].x, true);
  await db.exec(M4); assert.equal((await q(db, `select public.admin_radar('{"a":"status"}') ? 'send_log' x`))[0].x, true);
});
await t("سلسلة التراجع كاملة: 04 ← 03 ← 02 ← 01 بدون خطأ، وما يبقى أي جدول رادار", async () => {
  const db = await fresh(); await db.exec(RB4); await db.exec(RB3); await db.exec(RB2); await db.exec(RB1);
  assert.equal((await q(db, `select count(*)::int n from pg_tables where schemaname = 'public' and tablename like 'radar%'`))[0].n, 0);
  assert.equal((await q(db, `select count(*)::int n from public.config where key = 'tg_token'`))[0].n, 1, "مفاتيح المحرك ما تنلمس");
});
console.log(`${n} passed`);
