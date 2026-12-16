// VEXORA · صلاحيات النسخة الاحتياطية (PGlite معزول): الزوار (anon) والأعضاء (authenticated) ما يوصلون لـ backup_20261215
// ولا لـ public.vx_migration_backup، حتى بأسوأ حالة (صلاحيات افتراضية مفتوحة مثل public بـ Supabase).
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import assert from "node:assert/strict";
const here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(here, "..", ".."), M = f => fs.readFileSync(path.join(ROOT, "supabase/migrations_pending", f), "utf8");
let n = 0; const t = async (name, f) => { await f(); n++; console.log("✓", name); };
const db = new PGlite(), q = async (s, p) => (await db.query(s, p)).rows;

await db.exec(fs.readFileSync(path.join(here, "fixtures/signals_base.sql"), "utf8"));
// أسوأ حالة: كل جدول جديد ينفتح تلقائياً للكل، والـ schema كانت موجودة ومفتوحة من قبل
await db.exec(`alter default privileges grant all on tables to anon, authenticated;
  grant usage on schema public to anon, authenticated; grant select on all tables in schema public to anon, authenticated;
  create schema backup_20261215; grant usage on schema backup_20261215 to anon, authenticated, public;
  alter default privileges in schema backup_20261215 grant all on tables to anon, authenticated;`);
const denied = async (role, sql) => { await db.exec(`set role ${role}`); try { await db.query(sql); return false } catch (e) { return /permission denied/.test(e.message) } finally { await db.exec(`reset role`) } };
await t("00 تنطبق وتنسخ signals و signal_events و config بس (بدون جداول الناسخ ورموزها)", async () => {
  await db.exec(M("20261215_00_backup.sql"));
  const tb = (await q(`select table_name from information_schema.tables where table_schema = 'backup_20261215' order by 1`)).map(r => r.table_name);
  assert.deepEqual(tb, ["config", "signal_events", "signals"]);
  assert.doesNotMatch(M("20261215_00_backup.sql").replace(/^--.*$/gm, ""), /copier/);
});
for (const role of ["anon", "authenticated"]) {
  await t(`${role}: ما يقرأ ولا يكتب بالنسخة الاحتياطية`, async () => {
    assert.ok(await denied(role, `select * from backup_20261215.signals limit 1`));
    assert.ok(await denied(role, `insert into backup_20261215.config (key, value) values ('x','y')`));
    assert.ok(await denied(role, `delete from backup_20261215.signal_events`));
    assert.equal((await q(`select has_schema_privilege($1,'backup_20261215','USAGE') u`, [role]))[0].u, false);
  });
}
await t("RLS مفعّل على كل جداول النسخة (طبقة ثانية لو انفتحت بالغلط)", async () => {
  const r = await q(`select c.relname, c.relrowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'backup_20261215' and c.relkind = 'r'`);
  assert.equal(r.length, 3); assert.ok(r.every(x => x.relrowsecurity));
});
await t("الملف يفشل ويتراجع إذا بقت صلاحية مفتوحة", async () => {
  const d2 = new PGlite();
  await d2.exec(fs.readFileSync(path.join(here, "fixtures/signals_base.sql"), "utf8"));
  const sabotaged = M("20261215_00_backup.sql").replace("do $$", () => "grant select on backup_20261215.signals to anon;\ngrant usage on schema backup_20261215 to anon;\ndo $$");
  await assert.rejects(d2.exec(sabotaged), /مفتوحة للزوار/); await d2.exec("rollback");
  assert.equal((await d2.query(`select to_regnamespace('backup_20261215') s`)).rows[0].s, null);   // تراجع كامل
});
await t("01: public.vx_migration_backup (تعريفات للتراجع) مقفول على الزوار والأعضاء", async () => {
  await db.exec(M("20261215_01_signal_integrity.sql"));
  for (const role of ["anon", "authenticated"]) {
    assert.ok(await denied(role, `select * from public.vx_migration_backup`));
    assert.ok(await denied(role, `insert into public.vx_migration_backup (mig, obj, def) values ('x','y','z')`));
  }
});
console.log(n + " passed");
