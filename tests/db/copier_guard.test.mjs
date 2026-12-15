// VEXORA · اختبار معزول لحماية ناسخ الصفقات (PGlite، بدون أي اتصال بالإنتاج أو بالبروكر، وما تنفتح ولا صفقة)
// الأساس: تعريفات copier_* الحية المقروءة من الإنتاج 2026-12-15 (fixtures/copier_live_defs.json، بصمات مطابقة)
// + جداول التوصيات + Migration 20261215_01، ثم نقارن قبل 20261215_03 وبعدها.
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import assert from "node:assert/strict";
const here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(here, "..", "..");
const LIVE = JSON.parse(fs.readFileSync(path.join(here, "fixtures/copier_live_defs.json"), "utf8"));
const M01 = fs.readFileSync(path.join(ROOT, "supabase/migrations_pending/20261215_01_signal_integrity.sql"), "utf8");
const M03 = fs.readFileSync(path.join(ROOT, "supabase/migrations_pending/20261215_03_copier_guard.sql"), "utf8");
const R03 = fs.readFileSync(path.join(ROOT, "supabase/migrations_pending/20261215_03_copier_guard.rollback.sql"), "utf8");
const TOK = "tok_0123456789abcdef0123", ACC = "70001234", UID = "00000000-0000-0000-0000-0000000000b2";
const INFO = { server: "INFINOX-Live", balance: 1000, equity: 1000, demo: true, ver: "test" };
let n = 0; const t = async (name, f) => { await f(); n++; console.log("✓", name); };

async function fresh(guard) {
  const db = new PGlite();
  await db.exec(fs.readFileSync(path.join(here, "fixtures/signals_base.sql"), "utf8"));
  await db.exec(`create table public.signal_rejections (id bigserial primary key, at timestamptz default now(), signal_id text, sym text, side text, tf text, reasons text[] default '{}');
    create function public.cfg(k text) returns text language sql stable as $$ select coalesce((select value from public.config where key = k), '') $$;
    create table public.copier_accounts (user_id uuid primary key, account text not null unique, server text not null default '', holder text not null default '', status text not null default 'pending',
      reason text not null default '', token text unique, active boolean not null default false, settings jsonb not null default '{}', cmd text not null default '', cmd_at timestamptz,
      balance numeric, equity numeric, currency text not null default '', is_demo boolean, ea_version text not null default '', last_seen timestamptz, day_start date, day_bal numeric,
      created_at timestamptz not null default now(), updated_at timestamptz not null default now());
    create table public.copier_events (id bigserial primary key, user_id uuid not null, account text not null, signal_id text, kind text not null check (kind in ('open','close','skip','error','cmd')),
      sym text not null default '', side text not null default '', lot numeric, price numeric, pnl numeric, ticket text not null default '', reason text not null default '', at timestamptz not null default now());
    create unique index copier_events_once on public.copier_events (account, signal_id, kind) where kind in ('open','skip') and signal_id is not null;`);
  await db.exec(M01);
  for (const k of ["cp_num", "cp_defaults", "cp_limits", "cp_clean", "cp_today", "copier_pull", "copier_pull_txt", "copier_report"]) await db.exec(LIVE[k]);
  for (const [k, v] of Object.entries({ copier_on: "1", copier_live: "1", copier_max_day: "5", copier_max_lot: "0.01", copier_max_open: "5", copier_max_risk: "3", copier_min_bal: "100", copier_min_pct: "70", copier_src: "all" }))
    await db.query(`insert into public.config (key, value) values ($1, $2)`, [k, v]);
  await db.query(`insert into public.copier_accounts (user_id, account, status, token, active, settings) values ($1, $2, 'approved', $3, true, '{"syms":["XAU/USD","BTC/USD"],"max_day":5,"max_open":3}')`, [UID, ACC, TOK]);
  if (guard) await db.exec(M03);
  return db;
}
const q = async (db, s, p) => (await db.query(s, p)).rows;
const sig = (db, o) => db.query(`insert into public.signals (id, sym, tf, side, sig_time, entry, lo, hi, sl, tp1, tp2, tp3, order_type, status, status_label, tg_sent, pct, best, published_at)
  values ($1, $2, $3, $4, now() - ($5 || ' minutes')::interval, $6, $6, $6, $7, $8, $9, $10, $11, $12, $13, $14, 80, $15, $16)`,
  [o.id, o.sym || "XAU/USD", o.tf || "M5", o.side || "buy", String(o.ageMin ?? 6), o.entry ?? 4000, o.sl ?? 3990, o.tp1 ?? 4010, o.tp2 ?? 4020, o.tp3 ?? 4030, o.type || "market",
   o.status || "pending", o.label || "", o.tg ?? 1, o.best ?? 0, o.pubMin == null ? null : new Date(Date.now() - o.pubMin * 60000).toISOString()]);
const pull = async (db, info = INFO) => (await q(db, `select public.copier_pull_txt($1, $2, $3) r`, [TOK, ACC, JSON.stringify(info)]))[0].r;
const ids = txt => txt.split("\n").filter(l => l.startsWith("SIG|")).map(l => l.split("|")[1].replace(/~/g, "|"));
const report = (db, evs) => q(db, `select public.copier_report($1, $2, $3) n`, [TOK, ACC, JSON.stringify(evs)]);

// ===== قبل الإصلاح: يثبت المشكلة =====
await t("قبل: الناسخ الحالي يسلّم توصية غير منشورة ومرفوضة", async () => {
  const db = await fresh(false);
  await sig(db, { id: "U1", tg: 0 });
  await db.query(`insert into public.signal_rejections (signal_id, reasons) values ('U1', '{"العائد للمخاطرة أقل من 1.5"}')`);
  assert.deepEqual(ids(await pull(db)), ["U1"]);
});
await t("قبل: توصية H1 تنتشر بعد إغلاق شمعتها (المحرك الجديد) ما توصل للناسخ أبداً", async () => {
  const db = await fresh(false);
  await sig(db, { id: "H", tf: "H1", ageMin: 65, pubMin: 1 });
  assert.deepEqual(ids(await pull(db)), []);
});

// ===== بعد الإصلاح =====
await t("نجاح: توصية منشورة طازجة توصل، وصيغة الرد للـ EA نفسها حرفياً", async () => {
  const a = await fresh(false), b = await fresh(true);
  for (const db of [a, b]) await sig(db, { id: "P1", ageMin: 6, pubMin: 1 });
  const before = await pull(a), after = await pull(b);
  assert.deepEqual(ids(after), ["P1"]);
  assert.equal(after.split("\n").find(l => l.startsWith("SIG|")), before.split("\n").find(l => l.startsWith("SIG|")));
  assert.equal(after.split("\n")[0], before.split("\n")[0]);
});
await t("رفض: غير منشورة / مرفوضة / منتهية / مسكّرة / تحقق هدفها / تعذّر التحقق / قديمة", async () => {
  const db = await fresh(true);
  await sig(db, { id: "U", tg: 0, pubMin: 1 });
  await sig(db, { id: "R", pubMin: 1 }); await db.query(`insert into public.signal_rejections (signal_id) values ('R')`);
  await sig(db, { id: "E", status: "expired", pubMin: 1 });
  await sig(db, { id: "L", status: "loss", pubMin: 1 });
  await sig(db, { id: "W", status: "win", label: "الهدف 1 ✓ مفتوحة", pubMin: 1 });
  await sig(db, { id: "B", status: "open", best: 1, label: "مفتوحة · تحقق الهدف 1", pubMin: 1 });
  await sig(db, { id: "X", status: "open", label: "تعذّر التحقق: ما تتوفر أسعار", pubMin: 1 });
  await sig(db, { id: "O", ageMin: 120, pubMin: 45 });
  await sig(db, { id: "OK", pubMin: 2 });
  assert.deepEqual(ids(await pull(db)), ["OK"]);
});
await t("توصية H1 منشورة بعد إغلاق الشمعة توصل (النافذة من لحظة النشر)", async () => {
  const db = await fresh(true); await sig(db, { id: "H", tf: "H1", ageMin: 65, pubMin: 1 });
  assert.deepEqual(ids(await pull(db)), ["H"]);
});
await t("المستويات المسلّمة = المنشورة، حتى لو حاول أحد يعدّلها بعدين", async () => {
  const db = await fresh(true); await sig(db, { id: "P", pubMin: 1 });
  await db.query(`update public.signals set sl = 3995, tp1 = 4050 where id = 'P'`);         // يرفضه signal_integrity
  const line = (await pull(db)).split("\n").find(l => l.startsWith("SIG|")).split("|");
  assert.equal(+line[8], 3990); assert.equal(+line[9], 4010);
});
await t("منع التكرار: سحبين ورا بعض ما يسلّمون نفس التوصية", async () => {
  const db = await fresh(true); await sig(db, { id: "P", pubMin: 1 });
  assert.deepEqual(ids(await pull(db)), ["P"]); assert.deepEqual(ids(await pull(db)), []); assert.deepEqual(ids(await pull(db)), []);
});
await t("ضياع تأكيد الاستلام: الـ EA فتح والتقرير ضاع، بعد إعادة الاتصال ما تنعاد (ما أكو تنفيذ مكرر)", async () => {
  const db = await fresh(true); await sig(db, { id: "P", pubMin: 1 });
  assert.deepEqual(ids(await pull(db)), ["P"]);                                  // تسلّمت، والـ EA فتح، بس التقرير ما وصل
  await db.exec(`update public.copier_deliveries set last_at = now() - interval '10 minutes', first_at = now() - interval '10 minutes'`);
  assert.deepEqual(ids(await pull(db)), []);                                     // إعادة الاتصال: ما تنعاد
  const ev = [{ kind: "open", signal_id: "P", ticket: "7001", sym: "XAUUSD", side: "buy", lot: 0.01, price: 4000 }];
  assert.equal((await report(db, ev))[0].n, 1); assert.equal((await report(db, ev))[0].n, 0);   // التقرير المتأخر ينسجل مرة وحدة
  assert.equal((await q(db, `select count(*)::int c from public.copier_events where kind = 'open'`))[0].c, 1);
});
await t("انقطاع قبل الاستلام + الـ EA بلّغ خطأ: تنعاد بعد الخطأ فقط، وبحد أقصى 3 مرات", async () => {
  const db = await fresh(true); await sig(db, { id: "P", pubMin: 1 });
  assert.deepEqual(ids(await pull(db)), ["P"]);
  assert.deepEqual(ids(await pull(db)), []);                                     // بدون خطأ: ما تنعاد
  for (let k = 2; k <= 3; k++) {
    await report(db, [{ kind: "error", signal_id: "P", reason: "انقطع الاتصال بالسيرفر " + k }]);
    assert.deepEqual(ids(await pull(db)), ["P"], "إعادة " + k);
  }
  await report(db, [{ kind: "error", signal_id: "P", reason: "خطأ رابع" }]);
  assert.deepEqual(ids(await pull(db)), []);
  assert.equal((await q(db, `select n from public.copier_deliveries`))[0].n, 3);
});
await t("انقطاع طويل: التوصية تغيّرت أثناء الانقطاع (تحقق هدف أو انسكرت أو قدمت) فما تنسلّم عند الرجوع", async () => {
  const db = await fresh(true);
  await sig(db, { id: "A", pubMin: 1, best: 1, status: "open" });
  await sig(db, { id: "B", pubMin: 1, status: "loss" });
  await sig(db, { id: "C", pubMin: 40 });
  await sig(db, { id: "D", pubMin: 3 });
  assert.deepEqual(ids(await pull(db)), ["D"]);
});
await t("بعد تأكيد الفتح ما تنعاد أبداً، وتكرار التقرير ما يكرر الحدث", async () => {
  const db = await fresh(true); await sig(db, { id: "P", pubMin: 1 });
  await pull(db);
  const ev = [{ kind: "open", signal_id: "XAU/USD~M5~x", ticket: "9001", sym: "XAUUSD", side: "buy", lot: 0.01, price: 4000 }];
  ev[0].signal_id = "P";
  assert.equal((await report(db, ev))[0].n, 1); assert.equal((await report(db, ev))[0].n, 0);
  await db.exec(`update public.copier_deliveries set last_at = now() - interval '3 minutes'`);
  assert.deepEqual(ids(await pull(db)), []);
  const close = [{ kind: "close", ticket: "9001", pnl: -10, reason: "SL" }];
  assert.equal((await report(db, close))[0].n, 1); assert.equal((await report(db, close))[0].n, 0);
});
await t("فشل الطلب (توكن غلط / سيرفر غير INFINOX): لا تسليم ولا تسجيل", async () => {
  const db = await fresh(true); await sig(db, { id: "P", pubMin: 1 });
  assert.equal((await q(db, `select public.copier_pull_txt('bad_token_xxxxxxxxxxxxxxx', $1, $2) r`, [ACC, JSON.stringify(INFO)]))[0].r, "ERR|BAD_TOKEN");
  assert.equal(await pull(db, { ...INFO, server: "Other-Live" }), "ERR|NOT_INFINOX");
  assert.equal((await q(db, `select count(*)::int c from public.copier_deliveries`))[0].c, 0);
  assert.deepEqual(ids(await pull(db)), ["P"]);
});
await t("خطأ أثناء السحب يرجّع كل شي (ما يتسجل تسليم ما وصل)", async () => {
  const db = await fresh(true); await sig(db, { id: "P", pubMin: 1 });
  await db.exec(`update public.copier_accounts set settings = '{"risk": 99}'`);        // cp_clean يرفع استثناء
  await assert.rejects(q(db, `select public.copier_pull_txt($1, $2, $3)`, [TOK, ACC, JSON.stringify(INFO)]));
  assert.equal((await q(db, `select count(*)::int c from public.copier_deliveries`))[0].c, 0);
});
await t("إدارة المفتوحة مستمرة: أمر close_all يوصل حتى لو الناسخ موقف أو الحساب حقيقي مقفول", async () => {
  const db = await fresh(true); await sig(db, { id: "P", pubMin: 1 });
  await db.exec(`update public.copier_accounts set cmd = 'close_all', active = false`);
  const r = await pull(db);
  assert.match(r.split("\n")[0], /^OK\|0\|USER_OFF\|close_all\|/); assert.deepEqual(ids(r), []);
  await db.exec(`update public.copier_accounts set cmd = 'close_all', active = true; update public.config set value = '0' where key = 'copier_live'`);
  const r2 = await pull(db, { ...INFO, demo: false });
  assert.match(r2.split("\n")[0], /^OK\|0\|LIVE_LOCKED\|close_all\|/); assert.deepEqual(ids(r2), []);
});
await t("التراجع يرجّع الدالة الحية حرفياً", async () => {
  const db = await fresh(true); await db.exec(R03);
  const def = (await q(db, `select pg_get_functiondef('public.copier_pull(text,text,jsonb)'::regprocedure) d`))[0].d;
  const live = await fresh(false), ref = (await q(live, `select pg_get_functiondef('public.copier_pull(text,text,jsonb)'::regprocedure) d`))[0].d;
  assert.equal(def, ref);
  assert.equal((await q(db, `select to_regclass('public.copier_deliveries') r`))[0].r, null);
});
console.log(n + " passed");
process.exit(0);
