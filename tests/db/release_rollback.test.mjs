// VEXORA · مراجعة الإصدار (بدون الناسخ): نسخ احتياطي ← 01 ← 02 ← نشاط ← تراجع 01 ← استرجاع البيانات
// الناسخ مستثنى: نتأكد إن دواله الحية ما تتغير حرف، ونوثّق أي أثر غير مباشر لتغييرات المحرك عليه.
// ونقارن الكتالوج (الدوال، المشغّلات، الفهارس، السياسات، RLS، الجداول) والبيانات قبل وبعد. PGlite معزول.
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import assert from "node:assert/strict";
const here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(here, "..", ".."), M = f => fs.readFileSync(path.join(ROOT, "supabase/migrations_pending", f), "utf8");
const LIVE = JSON.parse(fs.readFileSync(path.join(here, "fixtures/copier_live_defs.json"), "utf8"));
const SIG = process.env.VX_SIGNALS_FULL, MC = process.env.VX_MARKET_CACHE;
let n = 0; const t = async (name, f) => { await f(); n++; console.log("✓", name); };
const db = new PGlite(), q = async (s, p) => (await db.query(s, p)).rows;
await db.exec(fs.readFileSync(path.join(here, "fixtures/signals_base.sql"), "utf8"));
await db.exec(`create schema if not exists cron; create function cron.schedule(a text, b text, c text) returns bigint language sql as 'select 1::bigint';
  create table public.signal_rejections (id bigserial primary key, at timestamptz default now(), signal_id text, sym text, side text, tf text, reasons text[] default '{}');
  create function public.cfg(k text) returns text language sql stable as $$ select coalesce((select value from public.config where key = k), '') $$;
  create table public.copier_accounts (user_id uuid primary key, account text not null unique, server text not null default '', holder text not null default '', status text not null default 'pending',
    reason text not null default '', token text unique, active boolean not null default false, settings jsonb not null default '{}', cmd text not null default '', cmd_at timestamptz,
    balance numeric, equity numeric, currency text not null default '', is_demo boolean, ea_version text not null default '', last_seen timestamptz, day_start date, day_bal numeric,
    created_at timestamptz not null default now(), updated_at timestamptz not null default now());
  create table public.copier_events (id bigserial primary key, user_id uuid not null, account text not null, signal_id text, kind text not null, sym text not null default '', side text not null default '',
    lot numeric, price numeric, pnl numeric, ticket text not null default '', reason text not null default '', at timestamptz not null default now());
  create unique index copier_events_once on public.copier_events (account, signal_id, kind) where kind in ('open','skip') and signal_id is not null;
  alter table public.signals enable row level security; alter table public.copier_events enable row level security;`);
for (const k of ["cp_num", "cp_defaults", "cp_limits", "cp_clean", "cp_today", "copier_pull", "copier_pull_txt", "copier_report"]) await db.exec(LIVE[k]);
for (const [k, v] of Object.entries({ copier_on: "1", copier_live: "1", copier_src: "all", qf_max_age_bars: "3", qf_spread: '{"BTC/USD":25,"XAU/USD":0.27,"EUR/USD":0.00012,"GBP/USD":0.00016,"USD/JPY":0.016}' }))
  await db.query(`insert into public.config (key, value) values ($1, $2)`, [k, v]);
const TOK = "tok_0123456789abcdef0123", ACC = "70001234";
await db.query(`insert into public.copier_accounts (user_id, account, status, token, active, settings) values ('00000000-0000-0000-0000-0000000000b2', $1, 'approved', $2, true, '{"syms":["XAU/USD","BTC/USD"]}')`, [ACC, TOK]);
if (SIG && fs.existsSync(SIG)) {   // بيانات الإنتاج المصدّرة (محلياً فقط)
  for (const m of JSON.parse(fs.readFileSync(MC, "utf8"))) await db.query(`insert into public.market_cache (sym, tf, data, updated_at) values ($1,$2,$3,$4)`, [m.sym, m.tf, JSON.stringify(m.data), m.updated_at]);
  await db.exec(`alter table public.signals disable trigger user`);
  for (const s of JSON.parse(fs.readFileSync(SIG, "utf8"))) await db.query(`insert into public.signals (id,sym,tf,side,sig_time,pct,entry,lo,hi,sl,tp1,tp2,tp3,order_type,dec,status,status_label,pips,best,tg_sent,created_at,updated_at,qscore)
    values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23)`, [s.id, s.sym, s.tf, s.side, s.sig_time, s.pct, s.entry, s.lo, s.hi, s.sl, s.tp1, s.tp2, s.tp3, s.order_type, s.dec, s.status, s.status_label, s.pips, s.best, s.tg_sent, s.created_at, s.updated_at, s.qscore]);
  await db.exec(`alter table public.signals enable trigger user; insert into public.signal_events (signal_id, kind, changes) select id, 'created', jsonb_build_object('entry', entry, 'sl', sl, 'tp1', tp1, 'tp2', tp2, 'tp3', tp3, 'side', side, 'tg_sent', tg_sent) from public.signals`);
}
const catalog = async () => ({
  funcs: await q(`select p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' f, md5(pg_get_functiondef(p.oid)) h from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prokind = 'f' order by 1`),
  triggers: await q(`select c.relname || '.' || tg.tgname t, md5(pg_get_triggerdef(tg.oid)) h, tg.tgenabled e from pg_trigger tg join pg_class c on c.oid = tg.tgrelid join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and not tg.tgisinternal order by 1`),
  indexes: await q(`select indexname, md5(indexdef) h from pg_indexes where schemaname = 'public' order by 1`),
  rls: await q(`select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' order by 1`),
  policies: await q(`select tablename, policyname from pg_policies where schemaname = 'public' order by 1, 2`),
  columns: await q(`select table_name || '.' || column_name c from information_schema.columns where table_schema = 'public' order by 1`),
});
const dataHash = async () => (await q(`select md5(coalesce(string_agg(x::text, '|' order by x::text), '')) h from (select id, status, status_label, entry, sl, tp1, tp2, tp3, best, pips, tg_sent from public.signals) x`))[0].h;
const evCount = async () => (await q(`select count(*)::int c from public.signal_events`))[0].c;
const S0 = await catalog(), D0 = await dataHash(), E0 = await evCount(), N0 = (await q(`select count(*)::int c from public.signals`))[0].c;

await t("00 النسخة الاحتياطية", async () => { const r = (await q(M("20261215_00_backup.sql").includes("backup_20261215") ? `select 1` : `select 0`)); await db.exec(M("20261215_00_backup.sql")); assert.equal((await q(`select count(*)::int c from backup_20261215.signals`))[0].c, N0); });
const copierDefs = async () => await q(`select p.proname, md5(pg_get_functiondef(p.oid)) h from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and (p.proname like 'copier%' or p.proname like 'cp\\_%') order by 1`);
const C0 = await copierDefs();
await t("01 + 02 تنطبق بالترتيب بدون أخطاء، و 03 (الناسخ) مو موجود بالإصدار", async () => {
  assert.equal(fs.existsSync(path.join(ROOT, "supabase/migrations_pending/20261215_03_copier_guard.sql")), false);
  await db.exec(M("20261215_01_signal_integrity.sql")); await db.exec(M("20261215_02_backfill_and_schedule.sql")); });
await t("دوال الناسخ الحية ما تغيرت حرف بعد الإصدار", async () => { assert.deepEqual(await copierDefs(), C0); assert.equal((await q(`select to_regclass('public.copier_deliveries') r`))[0].r, null); });
await t("النسخة الاحتياطية ما بيها جداول الناسخ، و 02 يرجّع المتابع احتياط (stale_only) حتى ما يعالج ويه المحرك", async () => {
  assert.deepEqual((await q(`select table_name from information_schema.tables where table_schema = 'backup_20261215' order by 1`)).map(r => r.table_name), ["config", "signal_events", "signals"]);
  assert.equal((await q(`select value from public.config where key = 'tracker_mode'`))[0].value, "stale_only");
});
await t("بعد النشر: 02 رجّع مشغّل الإشعارات مفعّل، وما انحذف ولا صف", async () => {
  assert.equal((await q(`select tgenabled from pg_trigger where tgname = 'signal_push'`))[0].tgenabled, "O");
  assert.equal((await q(`select count(*)::int c from public.signals`))[0].c, N0);
  assert.ok((await evCount()) >= E0);
});
await t("نشاط بعد النشر: توصية M5 منشورة توصل للناسخ الحالي مثل قبل، والمستويات مقفولة، وإدارة المفتوحة مستمرة", async () => {
  await db.query(`insert into public.signals (id, sym, tf, side, sig_time, entry, lo, hi, sl, tp1, tp2, tp3, order_type, status, tg_sent, pct, published_at) values
    ('NEW|1','XAU/USD','M5','buy', now() - interval '6 minutes', 4000, 4000, 4000, 3990, 4010, 4020, 4030, 'market', 'pending', 1, 80, now())`);
  assert.match((await q(`select public.copier_pull_txt($1,$2,'{"server":"INFINOX","balance":1000,"demo":true}') r`, [TOK, ACC]))[0].r, /SIG\|NEW~1\|/);
  await db.query(`update public.signals set sl = 3995 where id = 'NEW|1'`);
  assert.equal((await q(`select sl from public.signals where id = 'NEW|1'`))[0].sl, 3990);
  await db.query(`select public.copier_report($1,$2,'[{"kind":"open","signal_id":"NEW~1","ticket":"1","sym":"XAUUSD","side":"buy","lot":0.01}]')`, [TOK, ACC]);
  await db.query(`update public.copier_accounts set cmd = 'close_all'`);
  assert.match((await q(`select public.copier_pull_txt($1,$2,'{"server":"INFINOX","balance":1000,"demo":true}') r`, [TOK, ACC]))[0].r, /^OK\|1\|-\|close_all\|/);
  await db.query(`select public.copier_report($1,$2,'[{"kind":"close","ticket":"1","pnl":-1,"reason":"close_all"}]')`, [TOK, ACC]);
  assert.equal((await q(`select count(*)::int c from public.copier_events where kind in ('open','close')`))[0].c, 2);
});
await t("أثر غير مباشر موثّق: توصية H1 تنتشر بعد إغلاق شمعتها فما توصل للناسخ الحالي (شرطه sig_time > now() - 30 دقيقة)", async () => {
  await db.query(`insert into public.signals (id, sym, tf, side, sig_time, entry, lo, hi, sl, tp1, tp2, tp3, order_type, status, tg_sent, pct, published_at) values
    ('BTC/USD|H1|X','BTC/USD','H1','buy', now() - interval '61 minutes', 90000, 90000, 90000, 89000, 91000, 92000, 93000, 'market', 'pending', 1, 80, now())`);
  assert.doesNotMatch((await q(`select public.copier_pull_txt($1,$2,'{"server":"INFINOX","balance":1000,"demo":true}') r`, [TOK, ACC]))[0].r, /BTC\/USD~H1~X/);
});
await t("تراجع 01: الكتالوج يرجع مطابق (عدا أعمدة signals الجديدة الموثّقة)", async () => {
  await db.exec(M("20261215_01_signal_integrity.rollback.sql"));
  const S1 = await catalog();
  for (const k of ["funcs", "triggers", "indexes", "rls", "policies"]) { const a = JSON.stringify(S1[k]), b = JSON.stringify(S0[k]);
    if (a !== b) console.log("DIFF", k, JSON.stringify(S1[k].filter(x => !S0[k].some(y => JSON.stringify(y) === JSON.stringify(x)))), "MISSING", JSON.stringify(S0[k].filter(x => !S1[k].some(y => JSON.stringify(y) === JSON.stringify(x)))));
    assert.deepEqual(S1[k], S0[k], k); }
  const extra = S1.columns.map(x => x.c).filter(c => !S0.columns.some(y => y.c === c));
  assert.deepEqual(extra.sort(), ["signals.closed_at", "signals.mgmt", "signals.published_at", "signals.r_net", "signals.r_open", "signals.track_tf", "signals.track_ver"]);
});
await t("بعد التراجع السلوك القديم رجع فعلاً (تعديل بعد النشر يمر، والناسخ القديم يسلّم غير المنشورة)", async () => {
  await db.query(`update public.signals set sl = 3995 where id = 'NEW|1'`);
  assert.equal((await q(`select sl from public.signals where id = 'NEW|1'`))[0].sl, 3995);
  await db.query(`insert into public.signals (id, sym, tf, side, sig_time, entry, sl, tp1, tp2, tp3, status, tg_sent, pct) values ('U|1','XAU/USD','M5','buy', now() - interval '5 minutes', 4000, 3990, 4010, 4020, 4030, 'pending', 0, 80)`);
  assert.match((await q(`select public.copier_pull_txt($1,$2,'{"server":"INFINOX","balance":1000,"demo":true}') r`, [TOK, ACC]))[0].r, /SIG\|U~1\|/);
});
await t("الاسترجاع الطارئ من النسخة الاحتياطية يرجّع البيانات مطابقة حرفياً", async () => {
  await db.exec(`update public.config set value = 'changed-after-backup' where key = 'copier_live'; insert into public.config (key, value) values ('copier_new_after_backup', 'x')`);
  const cp0 = await q(`select key, value from public.config where key like 'copier%' or key like 'cp\\_%' order by 1`);
  await db.exec(M("20261215_99_restore_from_backup.sql"));
  assert.deepEqual(await q(`select key, value from public.config where key like 'copier%' or key like 'cp\\_%' order by 1`), cp0);   // إعدادات الناسخ ما تنلمس
  assert.equal(await dataHash(), D0); assert.equal(await evCount(), E0);
  assert.equal((await q(`select count(*)::int c from public.signals`))[0].c, N0);
  assert.equal((await q(`select count(*)::int c from public.config where key = 'tracker_mode'`))[0].c, 0);
  assert.equal((await q(`select tgenabled from pg_trigger where tgname = 'signals_audit'`))[0].tgenabled, "O");
});
console.log(n + " passed" + (SIG ? " (with exported production data: " + N0 + " signals)" : ""));
process.exit(0);
