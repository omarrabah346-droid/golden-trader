// VEXORA · اختبار معزول لـ Migration 20261216_01 (PGlite، بدون أي اتصال بالإنتاج)
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import assert from "node:assert/strict";
const here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(here, "..", "..");
const C = await import(path.join(ROOT, "engine-core/vx-signal-core.mjs"));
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

await t("الـ Migration تنطبق فوق 20261215_01 وتحفظ التعريف القديم", async () => {
  const db = await fresh(); assert.equal((await q(db, `select count(*)::int c from public.vx_migration_backup where mig = '20261216_01' and obj = 'vx_track'`))[0].c, 1);
  assert.equal((await q(db, `select value from public.config where key = 'tg_be_on'`))[0].value, "0");
  assert.equal((await q(db, `select value from public.config where key = 'tg_watch'`))[0].value, "0");
});
// تطابق SQL مع engine-core بعشوائية: بدون be_at وبه
function rnd(seed) { let x = seed; return () => (x = (x * 1103515245 + 12345) % 2147483648) / 2147483648; }
await t("vx_track (SQL) = C.track (JS): 400 سيناريو عشوائي، بدون وبه تأمين مبكر", async () => {
  const db = await fresh(); const R = rnd(7); let cnt = 0;
  for (let k = 0; k < 400; k++) {
    const side = R() < 0.5 ? "buy" : "sell", d = side === "buy" ? 1 : -1, e = 4000, risk = 5 + R() * 10;
    const s = { ...base, id: "R" + k, side, entry: e, sl: e - d * risk, tp1: e + d * risk, tp2: e + d * 2 * risk, tp3: e + d * 3 * risk };
    const t0 = Date.parse(s.sig_time) / 1000 + 900; let px = e; const bars = [];
    for (let j = 0; j < 120; j++) { const o = px, c = o + (R() - 0.5) * risk * 0.6; bars.push([t0 + j * 900, o, Math.max(o, c) + R() * risk * 0.3, Math.min(o, c) - R() * risk * 0.3, c]); px = c; }
    const beAt = R() < 0.6 ? t0 + Math.floor(R() * 20) * 900 + 300 : null;
    await ins(db, { ...s, published_at: new Date((t0 - 60) * 1000).toISOString() });
    if (beAt) await db.query(`update public.signals set be_at = to_timestamp($2) where id = $1`, [s.id, beAt]);
    const sq = (await q(db, `select public.vx_track(g, $2::jsonb, 900, 0.27, 12, false, null, 900) r from public.signals g where id = $1`, [s.id, JSON.stringify(bars)]))[0].r;
    const js = C.track({ side, order_type: "market", entry: s.entry, sl: s.sl, tp1: s.tp1, tp2: s.tp2, tp3: s.tp3, sig_time: t0 - 900, tfSec: 900 }, bars.map(b => ({ time: b[0], open: b[1], high: b[2], low: b[3], close: b[4] })), { spread: 0.27, beAt });
    assert.equal(sq.state, js.state, s.id); assert.equal(sq.best, js.best, s.id); assert.equal(sq.reason, js.reason, s.id);
    if (js.r != null) assert.ok(Math.abs(Number(sq.r) - js.r) < 0.002, `${s.id} ${sq.r} vs ${js.r}`); else assert.equal(sq.r, null);
    if (beAt && js.reason === "be" && js.best === 0) cnt++;
  }
  assert.ok(cnt > 10, "سيناريوهات خروج تأمين مبكر قليلة: " + cnt);
});
await t("be_at: مرة وحدة، ما يسبق النشر، ما ينكتب لغير المنشورة، وينسجّل حدث", async () => {
  const db = await fresh(); await ins(db, base); await ins(db, { ...base, id: "U", tg_sent: 0 });
  await db.query(`update public.signals set be_at = '2026-12-01T10:30:00Z' where id = 'S1'`);
  await assert.rejects(db.query(`update public.signals set be_at = '2026-12-01T11:00:00Z' where id = 'S1'`), /BE_AT_LOCKED/);
  await assert.rejects(db.query(`update public.signals set be_at = null where id = 'S1'`), /BE_AT_LOCKED/);
  await assert.rejects(db.query(`update public.signals set be_at = '2026-12-01T10:30:00Z' where id = 'U'`), /BE_AT_UNPUBLISHED/);
  await ins(db, { ...base, id: "S2" });
  await assert.rejects(db.query(`update public.signals set be_at = '2026-12-01T10:00:00Z' where id = 'S2'`), /BE_AT_BEFORE_PUBLISH/);
  assert.equal((await q(db, `select count(*)::int c from public.signal_events where signal_id = 'S1' and kind = 'be_alert'`))[0].c, 1);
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
await t("التراجع يرجّع vx_track حرفياً ويطفي الإعدادات بدون حذف بيانات", async () => {
  const db = await fresh(); await ins(db, base); await db.query(`update public.signals set be_at = '2026-12-01T10:30:00Z'`);
  const before = (await q(db, `select def from public.vx_migration_backup where mig = '20261216_01'`))[0].def;
  await db.exec(RB);
  const now = (await q(db, `select pg_get_functiondef('public.vx_track(public.signals, jsonb, int, double precision, int, boolean, bigint, int)'::regprocedure) d`))[0].d;
  assert.equal(now.trim(), before.trim());
  assert.equal((await q(db, `select count(*)::int c from public.signals where be_at is not null`))[0].c, 1);
});
console.log(`${n} passed`);
