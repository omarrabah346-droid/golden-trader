// VEXORA · اختبار معزول لـ Migration 20261216_01 (PGlite، بدون أي اتصال بالإنتاج)
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import assert from "node:assert/strict";
const here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(here, "..", "..");
const BASE = fs.readFileSync(path.join(here, "fixtures/signals_base.sql"), "utf8");
const M1 = fs.readFileSync(path.join(ROOT, "supabase/migrations_pending/20261215_01_signal_integrity.sql"), "utf8");
const M2 = fs.readFileSync(path.join(ROOT, "supabase/migrations_pending/20261216_01_telegram_smart.sql"), "utf8");
const RB = fs.readFileSync(path.join(ROOT, "supabase/migrations_pending/20261216_01_telegram_smart.rollback.sql"), "utf8");
// بدائل لما هو موجود أصلاً بالإنتاج وما موجود بالـ fixture
const STUBS = `alter table public.config add column if not exists members boolean default false;
create or replace function public.cfg(k text) returns text language sql stable as $$ select value from public.config where key = k $$;
create or replace function public.is_admin() returns boolean language sql stable as $$ select coalesce(current_setting('vx.admin', true), '0') = '1' $$;
create schema if not exists net; create table if not exists net.calls (id bigserial, url text, body jsonb, headers jsonb);
create or replace function net.http_post(url text, body jsonb, headers jsonb) returns bigint language sql as $$ insert into net.calls (url, body, headers) values (url, body, headers) returning id $$;
create schema if not exists cron; create table if not exists cron.job (jobname text); create or replace function cron.unschedule(text) returns boolean language sql as $$ select true $$;
do $$ begin create role authenticated; exception when others then null; end $$; do $$ begin create role anon; exception when others then null; end $$;`;
let n = 0; const t = async (name, f) => { await f(); n++; console.log("✓", name); };
async function fresh() { const db = new PGlite(); await db.exec(BASE); await db.exec(STUBS); await db.exec(M1); await db.exec(M2); return db; }
const q = async (db, sql, p) => (await db.query(sql, p)).rows;
const base = { id: "S1", sym: "XAU/USD", tf: "M15", side: "buy", sig_time: "2026-12-01T10:00:00Z", entry: 4000, sl: 3990, tp1: 4010, tp2: 4020, tp3: 4030, order_type: "market", tg_sent: 1 };
const ins = (db, s) => db.query(`insert into public.signals (id,sym,tf,side,sig_time,entry,sl,tp1,tp2,tp3,order_type,status,status_label,tg_sent,published_at) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'open','',$12,$13)`,
  [s.id, s.sym, s.tf, s.side, s.sig_time, s.entry, s.sl, s.tp1, s.tp2, s.tp3, s.order_type, s.tg_sent, s.published_at || "2026-12-01T10:15:00Z"]);

await t("الـ Migration تنطبق فوق 20261215_01 وما تغيّر vx_track (السجل الرسمي على حاله)", async () => {
  const db0 = new PGlite(); await db0.exec(BASE); await db0.exec(STUBS); await db0.exec(M1);
  const before = (await q(db0, `select pg_get_functiondef('public.vx_track(public.signals, jsonb, int, double precision, int, boolean, bigint, int)'::regprocedure) d`))[0].d;
  await db0.exec(M2);
  const after = (await q(db0, `select pg_get_functiondef('public.vx_track(public.signals, jsonb, int, double precision, int, boolean, bigint, int)'::regprocedure) d`))[0].d;
  assert.equal(after, before);
  for (const [k, v] of [["tg_be_on", "0"], ["tg_watch", "0"], ["tg_feed_on", "0"], ["tf_independent", "0"]]) assert.equal((await q(db0, `select value from public.config where key = $1`, [k]))[0].value, v, k);
});
await t("be_alert_at: تنبيه فقط — مرة وحدة، ما يسبق النشر، ما ينكتب لغير المنشورة، وحدثه منفصل (be_alert_sent)", async () => {
  const db = await fresh(); await ins(db, base); await ins(db, { ...base, id: "U", tg_sent: 0 });
  await db.query(`update public.signals set be_alert_at = '2026-12-01T10:30:00Z' where id = 'S1'`);
  await assert.rejects(db.query(`update public.signals set be_alert_at = '2026-12-01T11:00:00Z' where id = 'S1'`), /BE_ALERT_LOCKED/);
  await assert.rejects(db.query(`update public.signals set be_alert_at = null where id = 'S1'`), /BE_ALERT_LOCKED/);
  await assert.rejects(db.query(`update public.signals set be_alert_at = '2026-12-01T10:30:00Z' where id = 'U'`), /BE_ALERT_UNPUBLISHED/);
  await ins(db, { ...base, id: "S2" });
  await assert.rejects(db.query(`update public.signals set be_alert_at = '2026-12-01T10:00:00Z' where id = 'S2'`), /BE_ALERT_BEFORE_PUBLISH/);
  assert.equal((await q(db, `select count(*)::int c from public.signal_events where signal_id = 'S1' and kind = 'be_alert_sent'`))[0].c, 1);
  assert.equal((await q(db, `select count(*)::int c from public.be_executions`))[0].c, 0, "التنبيه ما ينشئ تأكيد تنفيذ");
});
await t("تأكيد التنفيذ الفعلي: منفصل، للمدير فقط، للمنشورة فقط، سجل ما يتعدّل ولا ينحذف", async () => {
  const db = await fresh(); await ins(db, base); await ins(db, { ...base, id: "U", tg_sent: 0 });
  await assert.rejects(db.query(`select public.admin_record_be_execution('S1', '2026-12-01T10:31:00Z', 'owner')`), /FORBIDDEN/);
  await db.exec(`set vx.admin = '1'`);
  await assert.rejects(db.query(`select public.admin_record_be_execution('U', '2026-12-01T10:31:00Z', 'owner')`), /NOT_PUBLISHED/);
  await assert.rejects(db.query(`select public.admin_record_be_execution('S1', now() + interval '1 hour', 'owner')`), /FUTURE/);
  await db.query(`select public.admin_record_be_execution('S1', '2026-12-01T10:31:00Z', 'member_report', 'عضو أكد')`);
  assert.equal((await q(db, `select count(*)::int c from public.signal_events where kind = 'be_executed'`))[0].c, 1);
  await assert.rejects(db.query(`update public.be_executions set note = 'x'`), /APPEND_ONLY/);
  await assert.rejects(db.query(`delete from public.be_executions`), /APPEND_ONLY/);
  assert.equal((await q(db, `select be_alert_at from public.signals where id = 'S1'`))[0].be_alert_at, null, "التأكيد ما يكتب تنبيه");
});
await t("tg_messages: الحجز فريد (ما في تكرار)، المرسل ما يتعدّل، والحذف ممنوع", async () => {
  const db = await fresh();
  await db.query(`insert into public.tg_messages (signal_id, kind, chat, status) values ('S1','tp1','@ch','claimed')`);
  const r = await q(db, `insert into public.tg_messages (signal_id, kind, chat, status) values ('S1','tp1','@ch','claimed') on conflict (signal_id, kind, chat) do nothing returning id`);
  assert.equal(r.length, 0);
  await db.query(`update public.tg_messages set status = 'sent', message_id = 55 where signal_id = 'S1'`);
  await assert.rejects(db.query(`update public.tg_messages set message_id = 56 where signal_id = 'S1'`), /TG_MESSAGE_LOCKED/);
  await assert.rejects(db.query(`delete from public.tg_messages`), /APPEND_ONLY/);
  await assert.rejects(db.query(`insert into public.tg_messages (signal_id, kind, chat, status) values ('S1','hello','@ch','claimed')`));
});
await t("admin_tg_test: للمدير فقط، ويحتاج قناة تجريبية، ويستدعي المحرك بوضع tgtest", async () => {
  const db = await fresh(); await db.exec(`insert into public.config (key, value) values ('engine_secret', 'x') on conflict (key) do update set value = 'x'`);
  await assert.rejects(db.query(`select public.admin_tg_test()`), /FORBIDDEN/);
  await db.exec(`set vx.admin = '1'`);
  await assert.rejects(db.query(`select public.admin_tg_test()`), /TEST_CHAT_MISSING/);
  await db.exec(`update public.config set value = '@vx_test' where key = 'tg_test_chat'`);
  await db.query(`select public.admin_tg_test()`);
  const c = await q(db, `select body from net.calls`); assert.equal(c.length, 1); assert.equal(c[0].body.tgtest, true);
});
await t("التراجع: يشيل الدوال والمشغّلات ويطفي الإعدادات بدون حذف بيانات", async () => {
  const db = await fresh(); await ins(db, base); await db.query(`update public.signals set be_alert_at = '2026-12-01T10:30:00Z'`);
  await db.exec(`update public.config set value = '1' where key in ('tg_watch','tg_feed_on')`); await db.exec(RB);
  assert.equal((await q(db, `select count(*)::int c from public.signals where be_alert_at is not null`))[0].c, 1);
  assert.equal((await q(db, `select count(*)::int c from public.config where key in ('tg_watch','tg_feed_on','tg_be_on','tf_independent') and value = '1'`))[0].c, 0);
  assert.equal((await q(db, `select count(*)::int c from pg_proc where proname in ('admin_tg_test','admin_record_be_execution','signal_be_guard')`))[0].c, 0);
});
console.log(`${n} passed`);
