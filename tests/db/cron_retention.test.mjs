// VEXORA · سياسة الاحتفاظ بسجلات cron (7 أيام) على نسخة PGlite معزولة بـ cron وهمي.
// يتأكد: يحذف سجلات التشغيل الأقدم من 7 أيام بس، على دفعات، وما يلمس التوصيات/المستخدمين/المدفوعات/التدقيق/النسخة الاحتياطية.
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import assert from "node:assert/strict";
const here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(here, "..", "..");
const SRC = fs.readFileSync(path.join(ROOT, "supabase/optional/cron_history_retention.sql"), "utf8");
const part = (a, b) => SRC.slice(SRC.indexOf(a), b ? SRC.indexOf(b) : undefined).split("\n").slice(1).join("\n");
const APPLY = part("═════ 2)", "═════ 3)").split("\n").filter(l => l.startsWith("-- ")).map(l => l.slice(3)).join("\n");
const PEEK = part("═════ 1)", "═════ 2)").split("\n").filter(l => !l.startsWith("--")).join("\n");
let n = 0; const t = async (name, f) => { await f(); n++; console.log("✓", name); };
const db = new PGlite(), q = async (s, p) => (await db.query(s, p)).rows;
await db.exec(`create schema cron;
  create table cron.job (jobid bigserial primary key, jobname text unique, schedule text, command text, active boolean default true);
  create table cron.job_run_details (runid bigserial primary key, jobid bigint, status text, return_message text, start_time timestamptz, end_time timestamptz);
  create function cron.schedule(n text, s text, c text) returns bigint language sql as $$ insert into cron.job (jobname, schedule, command) values (n, s, c) returning jobid $$;
  create function cron.unschedule(n text) returns boolean language sql as $$ delete from cron.job where jobname = n returning true $$;
  create table public.signals (id text primary key, at timestamptz); create table public.signal_events (id bigserial, at timestamptz);
  create table public.profiles (id int, created_at timestamptz); create table public.purchases (id int, created_at timestamptz);
  create table public.subscriptions (id int, created_at timestamptz); create table public.pay_events (id int, at timestamptz);
  create schema backup_20261215; create table backup_20261215.signals (id text, at timestamptz);
  insert into cron.job (jobname, schedule, command) values ('albasha-engine', '1-59/5 * * * *', 'select public.engine_call(false)');
  -- 20 يوم من السجلات، 6 صفوف بالساعة (أقدمها قبل 20 يوم)
  insert into cron.job_run_details (jobid, status, start_time, end_time)
    select 1, 'succeeded', now() - (g || ' minutes')::interval, now() - (g || ' minutes')::interval + interval '1 second' from generate_series(0, 20*24*60, 10) g;
  insert into cron.job_run_details (jobid, status, start_time, end_time) values (1, 'running', now() - interval '9 days', null);`);
for (const tb of ["public.signals", "public.signal_events", "public.profiles", "public.purchases", "public.subscriptions", "public.pay_events", "backup_20261215.signals"])
  await db.exec(`insert into ${tb} select ${tb.endsWith("signals") ? "'s'||g" : "g"}, now() - (g || ' days')::interval from generate_series(1, 30) g`);
const counts = async () => Object.fromEntries((await q(`select 'signals' k, count(*)::int c from public.signals union all select 'events', count(*) from public.signal_events
  union all select 'profiles', count(*) from public.profiles union all select 'purchases', count(*) from public.purchases union all select 'subs', count(*) from public.subscriptions
  union all select 'pay', count(*) from public.pay_events union all select 'backup', count(*) from backup_20261215.signals union all select 'jobs', count(*) from cron.job`)).map(r => [r.k, r.c]));
const before = await counts(), total0 = (await q(`select count(*)::int c from cron.job_run_details`))[0].c;
await t("نظرة قبل (قراءة فقط) تشتغل وما تغيّر شي", async () => {
  const r = (await q(PEEK))[0]; assert.equal(r.rows_total, total0); assert.ok(r.rows_older_than_7d > 1800);
  assert.equal((await q(`select count(*)::int c from cron.job_run_details`))[0].c, total0);
});
await t("الملف نفسه ما يطبّق شي إذا انشغّل مثل ما هو (قسم التطبيق كله تعليق)", async () => {
  assert.ok(!/^\s*(delete|select cron\.schedule|begin)/im.test(SRC.split("\n").filter(l => !l.trim().startsWith("--")).join("\n")));
});
await t("التطبيق: يجدول مهمة وحدة يومية 03:17 UTC والحارس يقبلها", async () => {
  await db.exec(APPLY);
  const j = await q(`select jobname, schedule, command from cron.job where jobname = 'vx-cron-history'`);
  assert.equal(j.length, 1); assert.equal(j[0].schedule, "17 3 * * *");
});
await t("تشغيل المهمة: يحذف الأقدم من 7 أيام بس، على دفعات، ويخلي اللي ما خلصت", async () => {
  const cmd = (await q(`select command from cron.job where jobname = 'vx-cron-history'`))[0].command;
  await db.exec(cmd);
  const r = (await q(`select count(*)::int c, count(*) filter (where end_time < now() - interval '7 days')::int old, count(*) filter (where end_time >= now() - interval '7 days')::int recent, count(*) filter (where end_time is null)::int running from cron.job_run_details`))[0];
  assert.equal(r.old, 0); assert.equal(r.running, 1);
  assert.equal(r.recent, (await q(`select count(*)::int c from generate_series(0, 20*24*60, 10) g where g <= 7*24*60`))[0].c);
});
await t("ولا جدول ثاني تغيّر: التوصيات، الأحداث، المستخدمين، المدفوعات، الاشتراكات، النسخة الاحتياطية", async () => {
  const after = await counts(); assert.deepEqual({ ...after, jobs: after.jobs - 1 }, before);
  assert.equal((await q(`select count(*)::int c from cron.job where jobname = 'albasha-engine'`))[0].c, 1);
});
await t("الحارس يرفض نسخة معدّلة تلمس جدول منصة", async () => {
  const bad = APPLY.replace("delete from cron.job_run_details\n", "delete from public.signals where at < now(); delete from cron.job_run_details\n");
  assert.notEqual(bad, APPLY);
  const d2 = new PGlite(); await d2.exec(`create schema cron; create table cron.job (jobid bigserial primary key, jobname text unique, schedule text, command text);
    create function cron.schedule(n text, s text, c text) returns bigint language sql as $$ insert into cron.job (jobname, schedule, command) values (n, s, c) returning jobid $$;
    create function cron.unschedule(n text) returns boolean language sql as $$ delete from cron.job where jobname = n returning true $$;`);
  await assert.rejects(d2.exec(bad), /تلمس شي غير/); await d2.exec("rollback");
  assert.equal((await d2.query(`select count(*)::int c from cron.job`)).rows[0].c, 0);
});
await t("إعادة التطبيق ما تكرر المهمة", async () => { await db.exec(APPLY); assert.equal((await q(`select count(*)::int c from cron.job where jobname = 'vx-cron-history'`))[0].c, 1); });
console.log(n + " passed");
