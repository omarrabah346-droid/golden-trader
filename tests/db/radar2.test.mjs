// VEXORA · اختبار معزول لترحيل رادار السوق المرحلة 2 و 3 (PGlite، بدون أي اتصال بالإنتاج)
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import assert from "node:assert/strict";
const here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(here, "..", ".."), P = f => fs.readFileSync(path.join(ROOT, "supabase/migrations_pending", f), "utf8");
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
async function fresh() { const db = new PGlite(); await db.exec(STUBS); await db.exec(M1); await db.exec(M2); return db; }

await t("المرحلة 2 تنطبق فوق 1 وتنطبق مرتين بدون خطأ، والترجمة المدفوعة تبقى مطفية", async () => {
  const db = await fresh(); await db.exec(M2);
  const c = Object.fromEntries((await q(db, `select key, value from public.config where key like 'radar_%'`)).map(r => [r.key, r.value]));
  assert.equal(c.radar_tr_on, "0"); assert.equal(c.radar_slots_on, "0"); assert.equal(c.radar_polls_on, "0"); assert.equal(c.radar_publish, "0");
  assert.equal((await q(db, `select count(*)::int n from public.campaigns where code like 'radar-%'`))[0].n, 7);
});
await t("ميزانية الترجمة تعدّ الأخبار الفعلية (مو الدفعات) وترفض إذا يتجاوز السقف اليومي", async () => {
  const db = await fresh(); await db.exec(`update public.config set value = '10' where key = 'radar_ai_daily'`);
  const a = (await q(db, `select public.radar_tr_reserve(6, 0.006) id`))[0].id; assert.ok(a);
  assert.equal((await q(db, `select public.radar_tr_reserve(5, 0.005) id`))[0].id, null, "6 + 5 > 10");
  assert.ok((await q(db, `select public.radar_tr_reserve(4, 0.004) id`))[0].id, "6 + 4 = 10 مسموح");
  assert.equal((await q(db, `select public.radar_tr_reserve(1, 0.001) id`))[0].id, null);
});
await t("الفشل يرجّع الحصة: التسوية بنجاح=لا تحسب الأخبار ولا الكلفة", async () => {
  const db = await fresh(); await db.exec(`update public.config set value = '5' where key = 'radar_ai_daily'`);
  const a = (await q(db, `select public.radar_tr_reserve(5, 0.005) id`))[0].id;
  await q(db, `select public.radar_tr_settle($1, false, 5, 0, 0, 0, 900, 'Anthropic 529')`, [a]);
  assert.ok((await q(db, `select public.radar_tr_reserve(5, 0.005) id`))[0].id, "الحصة رجعت");
  const r = await q(db, `select translated, cost_usd::float c, reserved, err from public.radar_runs where id = $1`, [a]); assert.deepEqual([r[0].translated, r[0].c, r[0].reserved, r[0].err], [0, 0, false, "Anthropic 529"]);
});
await t("سقف الكلفة الشهري يمنع الحجز", async () => {
  const db = await fresh(); await db.exec(`update public.config set value = '0.01' where key = 'radar_ai_month_usd'`);
  assert.ok((await q(db, `select public.radar_tr_reserve(1, 0.008) id`))[0].id); assert.equal((await q(db, `select public.radar_tr_reserve(1, 0.008) id`))[0].id, null);
});
await t("يوم بغداد: ترجمة صارت 20:30 UTC (23:30 بغداد) ما تنحسب على اليوم الجديد بعد منتصف ليل بغداد", async () => {
  const db = await fresh();
  const s = (await q(db, `select public.radar_bgd_day_start('2026-12-17T21:30:00Z'::timestamptz) d`))[0].d.toISOString(); assert.equal(s, "2026-12-17T21:00:00.000Z");
  const s2 = (await q(db, `select public.radar_bgd_day_start('2026-12-17T20:30:00Z'::timestamptz) d`))[0].d.toISOString(); assert.equal(s2, "2026-12-16T21:00:00.000Z");
});
await t("النمو: زيارات وتسجيلات حملات الرادار والمنضمين لكل رابط، وما يعرض أرقام غير متوفرة", async () => {
  const db = await fresh(); await db.exec(`select set_config('vx.admin','1',false);
    insert into public.camp_visits (code, anon_id) values ('radar-gold','a1'),('radar-gold','a2'),('radar-news','a3'),('other','z');
    insert into public.profiles (full_name, status, signup_campaign) values ('x','approved','radar-gold');
    insert into public.radar_invites (name, chat, link) values ('radar-story-dec','-100n','https://t.me/+abc');
    insert into public.radar_joins (chat, invite_name, user_hash, status) values ('-100n','radar-story-dec','h1','joined'),('-100n','radar-story-dec','h2','joined'),('-100n',null,'h3','left');`);
  const g = (await q(db, `select public.radar_growth(30) g`))[0].g;
  const gold = g.campaigns.find(c => c.code === "radar-gold"); assert.deepEqual([gold.visits, gold.signups], [2, 1]);
  assert.equal(g.invites[0].joined, 2); assert.equal(g.left, 1); assert.ok(g.unavailable.includes("مشاهدات كل منشور"));
  await db.exec(`select set_config('vx.admin','0',false)`); await assert.rejects(db.query(`select public.radar_growth(30)`), /FORBIDDEN/);
});
await t("لوحة المالك تقبل المفاتيح الجديدة وترفض غيرها، واسم رابط الدعوة لازم يبدي radar-", async () => {
  const db = await fresh(); await db.exec(`select set_config('vx.admin','1',false)`);
  await db.query(`select public.admin_radar('{"a":"cfg","cfg":{"radar_min_gap_min":"30","radar_tr_provider":"cloudflare"}}')`);
  await assert.rejects(db.query(`select public.admin_radar('{"a":"cfg","cfg":{"engine_secret":"x"}}')`), /BAD_KEY/);
  await assert.rejects(db.query(`select public.admin_radar('{"a":"invite","name":"bad name"}')`));
  await db.query(`select public.admin_radar('{"a":"invite","name":"radar-gold-dec"}')`);
});
await t("الرجوع للمرحلة 2 يشيل جداولها ويخلي المرحلة 1", async () => {
  const db = await fresh(); await db.exec(RB2);
  assert.equal((await q(db, `select to_regclass('public.radar_polls') is null x`))[0].x, true); assert.equal((await q(db, `select to_regclass('public.radar_items') is null x`))[0].x, false);
});
// ===== tg_process: الانضمام والمغادرة =====
const upd = (id, newSt, oldSt, inv) => ({ update_id: id, chat_member: { chat: { id: -100555 }, from: { id: 9 }, new_chat_member: { status: newSt, user: { id: 777, username: "sam" } }, old_chat_member: { status: oldSt, user: { id: 777 } }, ...(inv ? { invite_link: { name: inv, invite_link: "https://t.me/+x" } } : {}) } });
await t("tg_process: انضمام عبر رابط حملة ينسجّل باسم الرابط، والمغادرة تنسجّل، ورقم المستخدم ما ينحفظ", async () => {
  const db = await fresh(); await db.exec(M3);
  await db.query(`insert into net._http_response values (1, 200, $1)`, [JSON.stringify({ ok: true, result: [upd(10, "member", "left", "radar-gold-dec"), upd(11, "left", "member")] })]);
  await db.exec(`insert into public.tg_requests (request_id) values (1)`);
  await db.exec(`select public.tg_process()`);
  const j = await q(db, `select invite_name, status, user_hash from public.radar_joins order by id`);
  assert.deepEqual(j.map(x => [x.invite_name, x.status]), [["radar-gold-dec", "joined"], [null, "left"]]);
  assert.ok(j.every(x => /^[0-9a-f]{32}$/.test(x.user_hash) && !x.user_hash.includes("777")));
  assert.equal((await q(db, `select value from public.config where key='tg_offset'`))[0].value, "12", "الـ offset يتقدم مثل قبل");
});
await t("tg_process بعد الإضافة: طلب الانضمام لقناة التوصيات يشتغل بالضبط مثل قبل", async () => {
  for (const sql of [M3, RB3]) {
    const db = await fresh(); await db.exec(sql);
    await db.exec(`insert into public.profiles (full_name, status, telegram) values ('Ali','approved','@ali')`);
    await db.query(`insert into net._http_response values (2, 200, $1)`, [JSON.stringify({ ok: true, result: [{ update_id: 5, chat_join_request: { chat: { id: "-100vip" }, from: { id: 42, username: "ali" } } }] })]);
    await db.exec(`insert into public.tg_requests (request_id) values (2)`); await db.exec(`select public.tg_process()`);
    const calls = await q(db, `select m from public.tg_calls`); assert.deepEqual(calls.map(c => c.m), ["approveChatJoinRequest", "sendMessage"]);
    assert.equal((await q(db, `select telegram_id::int t from public.profiles`))[0].t, 42);
  }
});
await t("نص الرجوع = نفس النص الأصلي (بدون الإضافة) والدالة تشتغل بدون جدول radar_joins", async () => {
  const db = new PGlite(); await db.exec(STUBS); await db.exec(M3);   // بدون المرحلة 1 و 2: الجدول مو موجود
  await db.query(`insert into net._http_response values (3, 200, $1)`, [JSON.stringify({ ok: true, result: [upd(20, "member", "left", "radar-x")] })]);
  await db.exec(`insert into public.tg_requests (request_id) values (3)`); await db.exec(`select public.tg_process()`);
  assert.equal((await q(db, `select value from public.config where key='tg_offset'`))[0].value, "21");
  assert.ok(!RB3.includes("radar_joins (chat")); assert.ok(M3.includes("radar_joins (chat"));
});
console.log(`${n} passed`);
