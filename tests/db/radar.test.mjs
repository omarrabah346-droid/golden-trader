// VEXORA · اختبار معزول لترحيل رادار السوق 20261217_radar_01 (PGlite، بدون أي اتصال بالإنتاج)
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import assert from "node:assert/strict";
const here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(here, "..", "..");
const M = fs.readFileSync(path.join(ROOT, "supabase/migrations_pending/20261217_radar_01.sql"), "utf8");
const RB = fs.readFileSync(path.join(ROOT, "supabase/migrations_pending/20261217_radar_01_rollback.sql"), "utf8");
const STUBS = `create table public.config (key text primary key, value text, members boolean default false);
insert into public.config values ('news_chat','-100x',false),('tg_token','secret',false);
create or replace function public.cfg(k text) returns text language sql stable as $$ select value from public.config where key = k $$;
create or replace function public.is_admin() returns boolean language sql stable as $$ select coalesce(current_setting('vx.admin', true), '0') = '1' $$;
create or replace function public.is_member() returns boolean language sql stable as $$ select coalesce(current_setting('vx.member', true), '0') = '1' $$;
create or replace function public.has_perm(p text) returns boolean language sql stable as $$ select public.is_admin() $$;
create table public.admin_log (what text, kind text, meta jsonb);
create or replace function public.log_admin(a text, b text, c jsonb) returns void language sql as $$ insert into public.admin_log values (a, b, c) $$;
create schema if not exists auth; create or replace function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
create schema if not exists cron; create table if not exists cron.job (jobname text); create or replace function cron.unschedule(text) returns boolean language sql as $$ select true $$;
do $$ begin create role authenticated; exception when others then null; end $$; do $$ begin create role anon; exception when others then null; end $$;`;
let n = 0; const t = async (name, f) => { await f(); n++; console.log("✓", name); };
const q = async (db, sql, p) => (await db.query(sql, p)).rows;
async function fresh() { const db = new PGlite(); await db.exec(STUBS); await db.exec(M); return db; }
const as = (db, role) => db.exec(`select set_config('vx.admin', '${role === "admin" ? 1 : 0}', false), set_config('vx.member', '${role === "member" || role === "admin" ? 1 : 0}', false)`);

await t("الترحيل ينطبق، وكل المفاتيح مطفية (ما يجلب، ما ينشر، ما يترجم)", async () => {
  const db = await fresh(); const c = Object.fromEntries((await q(db, `select key, value from public.config where key like 'radar_%'`)).map(r => [r.key, r.value]));
  assert.equal(c.radar_on, "0"); assert.equal(c.radar_publish, "0"); assert.equal(c.radar_tr_on, "0"); assert.equal(c.radar_chat, "");
  assert.equal((await q(db, `select count(*)::int n from public.radar_sources where enabled`))[0].n, 0);
  assert.ok((await q(db, `select count(*)::int n from public.radar_sources`))[0].n >= 25);
});
await t("ينطبق مرتين بدون خطأ (idempotent) وما يرجّع الإعدادات اللي غيّرها المالك", async () => {
  const db = await fresh(); await db.exec(`update public.config set value = '1' where key = 'radar_on'`); await db.exec(M);
  assert.equal((await q(db, `select value from public.config where key = 'radar_on'`))[0].value, "1");
});
await t("نظام الأخبار الحالي ما يتأثر: مفاتيح news_* و tg_token على حالها", async () => {
  const db = await fresh(); assert.equal((await q(db, `select value from public.config where key = 'news_chat'`))[0].value, "-100x");
});
await t("توقعات المحللين: الأصل ما يتعدّل ولا ينحذف، بس النتيجة تنضاف", async () => {
  const db = await fresh();
  await db.exec(`insert into public.radar_calls (hash, analyst, source, asset, dir, entry, targets, stop, at) values ('h1','A','tg_x','XAU/USD','up',3650,'{3680}',3635,'2026-12-17T10:00Z')`);
  await assert.rejects(db.exec(`update public.radar_calls set stop = 3640 where hash = 'h1'`), /IMMUTABLE/);
  await assert.rejects(db.exec(`delete from public.radar_calls where hash = 'h1'`), /APPEND_ONLY/);
  await db.exec(`update public.radar_calls set outcome = '{"status":"win","r":2}', evaluated_at = now() where hash = 'h1'`);
  await db.exec(`insert into public.radar_calls (hash, revision_of, analyst, source, asset, dir, entry, targets, stop, at) values ('h2','h1','A','tg_x','XAU/USD','up',3650,'{3680}',3640,'2026-12-17T11:00Z')`);
  assert.equal((await q(db, `select count(*)::int n from public.radar_calls`))[0].n, 2);
});
await t("قراءة الأخبار: الزائر ما يشوف شي، العضو يشوف الجاهزة بس (بدون الوصف الخام)", async () => {
  const db = await fresh();
  await db.exec(`insert into public.radar_items (guid, source, link, title, title_ar, status, tab, date, descr) values ('g1','ecb','https://x','ECB','المركزي الأوروبي','ready','central_banks', now(), 'RAW'), ('g2','ecb','https://y','old','قديم','rejected','world', now(), 'RAW')`);
  await as(db, "none"); assert.deepEqual((await q(db, `select public.radar_feed(null, 10) j`))[0].j, []);
  await as(db, "member"); const j = (await q(db, `select public.radar_feed(null, 10) j`))[0].j; assert.equal(j.length, 1); assert.equal(j[0].title, "المركزي الأوروبي"); assert.ok(!("descr" in j[0]));
});
await t("لوحة المالك: غير المالك مرفوض، والمصدر المحجوب ما يتفعّل", async () => {
  const db = await fresh(); await as(db, "member");
  await assert.rejects(db.query(`select public.admin_radar('{"a":"status"}')`), /FORBIDDEN/);
  await as(db, "admin");
  await assert.rejects(db.query(`select public.admin_radar('{"a":"source","key":"truth","enabled":true}')`), /BAD_SOURCE/);
  await db.query(`select public.admin_radar('{"a":"source","key":"ecb","enabled":true}')`);
  assert.equal((await q(db, `select enabled from public.radar_sources where key='ecb'`))[0].enabled, true);
});
await t("الإعدادات: مفاتيح الرادار بس، وأي مفتاح ثاني (مثل tg_token) مرفوض", async () => {
  const db = await fresh(); await as(db, "admin");
  await assert.rejects(db.query(`select public.admin_radar('{"a":"cfg","cfg":{"tg_token":"x"}}')`), /BAD_KEY/);
  await db.query(`select public.admin_radar('{"a":"cfg","cfg":{"radar_daily_max":"8"}}')`);
  assert.equal((await q(db, `select value from public.config where key='radar_daily_max'`))[0].value, "8");
  assert.equal((await q(db, `select value from public.config where key='tg_token'`))[0].value, "secret");
});
await t("زر الإيقاف الفوري: يطفي النشر ويرجّع الموافق عليها لمسودة", async () => {
  const db = await fresh(); await as(db, "admin");
  await db.exec(`update public.config set value='1' where key='radar_publish'; insert into public.radar_posts (kind, body_html, status) values ('manual','x','approved')`);
  await db.query(`select public.admin_radar('{"a":"stop"}')`);
  assert.equal((await q(db, `select value from public.config where key='radar_publish'`))[0].value, "0");
  assert.equal((await q(db, `select status from public.radar_posts`))[0].status, "draft");
});
await t("الجداول مقفولة على anon و authenticated (RLS + بدون صلاحيات مباشرة)", async () => {
  const db = await fresh();
  const r = await q(db, `select c.relname, c.relrowsecurity from pg_class c where c.relname like 'radar_%' and c.relkind = 'r'`);
  assert.ok(r.length === 5 && r.every(x => x.relrowsecurity));
  const g = await q(db, `select count(*)::int n from information_schema.role_table_grants where table_name like 'radar_%' and grantee in ('anon','authenticated')`);
  assert.equal(g[0].n, 0);
});
await t("الرجوع يشيل كل شي ويخلي باقي الإعدادات", async () => {
  const db = await fresh(); await db.exec(RB);
  assert.equal((await q(db, `select count(*)::int n from pg_class where relname like 'radar_%' and relkind = 'r'`))[0].n, 0);
  assert.equal((await q(db, `select count(*)::int n from public.config where key like 'radar_%'`))[0].n, 0);
  assert.equal((await q(db, `select value from public.config where key='tg_token'`))[0].value, "secret");
});
console.log(`${n} passed`);
