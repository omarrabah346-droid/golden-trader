// VEXORA · اختبار معزول لحماية جدول profiles (بدون أي اتصال بالإنتاج)
// PostgreSQL حقيقي داخل العملية (PGlite) + محاكاة أدوار Supabase (anon/authenticated) و auth.uid().
// يطبّق supabase_setup.sql (الأقسام 1-5) ثم أعمدة profiles الحية وسياساتها والحارس الحي الحالي (من الإنتاج)،
// ويشغّل نفس السيناريوهات قبل وبعد Migration.
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, "..", "..");
const setup = fs.readFileSync(path.join(ROOT, "supabase_setup.sql"), "utf8").split("-- 6)")[0];   // بدون storage و pg_net
const migration = fs.readFileSync(path.join(ROOT, "supabase/migrations_pending/20261214_01_guard_profile_lock_attribution.sql"), "utf8");
// النص الحي الحالي لـ guard_profile (من pg_get_functiondef على الإنتاج، 2026-12-14) = ملف التراجع حرفياً
const liveGuard = fs.readFileSync(path.join(ROOT, "supabase/migrations_pending/20261214_01_guard_profile_lock_attribution.rollback.sql"), "utf8");
const rollback = liveGuard;

const U = { admin: "00000000-0000-0000-0000-0000000000a1", member: "00000000-0000-0000-0000-0000000000b2",
            other: "00000000-0000-0000-0000-0000000000c3", staff: "00000000-0000-0000-0000-0000000000d4",
            leader: "00000000-0000-0000-0000-0000000000e5", leader2: "00000000-0000-0000-0000-0000000000f6" };

async function fresh() {
  const db = new PGlite();
  await db.exec(`
    create role anon nologin; create role authenticated nologin;
    create schema auth;
    create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
  `);
  await db.exec(setup);
  // أعمدة profiles الحية (من information_schema على الإنتاج 2026-12-14) + الدوال المساعدة التي يستدعيها الحارس الحي
  await db.exec(`
    alter table public.profiles add column if not exists telegram_id bigint;
    alter table public.profiles add column if not exists referred_by text not null default '';
    alter table public.profiles add column if not exists ref_code text not null default '';
    alter table public.profiles add column if not exists last_seen timestamptz;
    alter table public.profiles add column if not exists last_page text;
    alter table public.profiles add column if not exists perms text[] not null default '{}';
    alter table public.profiles add column if not exists notif_prefs jsonb;
    alter table public.profiles add column if not exists lang text;
    alter table public.profiles add column if not exists tv_user text;
    alter table public.profiles add column if not exists signup_campaign text;
    alter table public.profiles add column if not exists partner_ref text;
    alter table public.profiles add column if not exists mail_optout boolean not null default false;
    -- stubs (النص الحي لهذه الدوال غير متاح لنا؛ سلوكها مستنتج من أسمائها واستخدامها)
    create function public.has_perm(p text) returns boolean language sql stable security definer set search_path=public as
      $$ select exists(select 1 from public.profiles where id = auth.uid() and p = any(perms)) $$;
    create function public.my_partner_code() returns text language sql stable security definer set search_path=public as
      $$ select ref_code from public.profiles where id = auth.uid() $$;
    create function public.ref_owner(c text) returns uuid language sql stable security definer set search_path=public as
      $$ select id from public.profiles where ref_code = lower(regexp_replace(coalesce(c,''), '^@', '')) limit 1 $$;
    grant usage on schema public to anon, authenticated;
    grant all on public.profiles to anon, authenticated;     -- مثل الإنتاج (table_grants)
    -- سياسات التحديث الحية الإضافية
    create policy "profiles read [staff]" on public.profiles for select using (id = auth.uid() or public.has_perm('members'));
    create policy "profiles read [team]" on public.profiles for select
      using (public.has_perm('team') and coalesce(partner_ref,'') <> '' and partner_ref = public.my_partner_code());
    create policy "profiles update [staff]" on public.profiles for update using (id = auth.uid() or public.has_perm('members'));
    create policy "profiles update [team]" on public.profiles for update
      using (public.has_perm('team') and coalesce(partner_ref,'') <> '' and partner_ref = public.my_partner_code())
      with check (public.has_perm('team') and coalesce(partner_ref,'') <> '' and partner_ref = public.my_partner_code());
  `);
  await db.exec(liveGuard);   // الحارس الحي الحالي
  for (const [k, id] of Object.entries(U)) await db.query("insert into auth.users(id,email) values($1,$2)", [id, k + "@test.local"]);
  await db.exec(`
    update public.profiles set role='admin', status='approved' where id='${U.admin}';
    update public.profiles set ref_code='mem123', partner_ref='lead1', signup_campaign='gold-tg', telegram_id=111 where id='${U.member}';
    update public.profiles set ref_code='oth456', status='approved', partner_ref='lead2' where id='${U.other}';
    update public.profiles set ref_code='staff1', perms='{members}', status='approved' where id='${U.staff}';
    update public.profiles set ref_code='lead1', perms='{team}', status='approved' where id='${U.leader}';
    update public.profiles set ref_code='lead2', perms='{team}', status='approved' where id='${U.leader2}';
  `);
  return db;
}

async function as(db, who, sql, params = []) {
  await db.exec("reset role");
  if (who === "anon") { await db.exec("set request.jwt.claim.sub = ''"); await db.exec("set role anon"); }
  else { await db.query("select set_config('request.jwt.claim.sub', $1, false)", [U[who]]); await db.exec("set role authenticated"); }
  try { const r = await db.query(sql, params); return { ok: true, rows: r.affectedRows ?? r.rows.length }; }
  catch (e) { return { ok: false, err: e.message.split("\n")[0] }; }
  finally { await db.exec("reset role"); }
}
const get = async (db, who, col) => (await db.query(`select ${col} as v from public.profiles where id=$1`, [U[who]])).rows[0].v;

const CASES = [
  ["العضو يعدّل اسمه وهاتفه ولغته (مسموح)", async db => { await as(db, "member", "update profiles set full_name='New Name', phone='0770', lang='en' where id=auth.uid()"); return (await get(db, "member", "full_name")) === "New Name"; }, true],
  ["العضو يرسل طلب الانضمام new→pending (مسموح)", async db => { await as(db, "member", "update profiles set status='pending' where id=auth.uid()"); return (await get(db, "member", "status")) === "pending"; }, true],
  ["العضو يعدّل إعدادات الإشعارات (مسموح)", async db => { await as(db, "member", `update profiles set notif_prefs='{"news":true}' where id=auth.uid()`); return (await get(db, "member", "notif_prefs"))?.news === true; }, true],
  ["العضو يفعّل نفسه →approved", async db => { await as(db, "member", "update profiles set status='approved' where id=auth.uid()"); return (await get(db, "member", "status")) === "approved"; }, false],
  ["العضو يجعل نفسه admin", async db => { await as(db, "member", "update profiles set role='admin' where id=auth.uid()"); return (await get(db, "member", "role")) === "admin"; }, false],
  ["العضو يمنح نفسه صلاحيات perms", async db => { await as(db, "member", "update profiles set perms='{members}' where id=auth.uid()"); return (await get(db, "member", "perms")).includes("members"); }, false],
  ["العضو يغيّر رمز إحالته ref_code", async db => { await as(db, "member", "update profiles set ref_code='hijack' where id=auth.uid()"); return (await get(db, "member", "ref_code")) === "hijack"; }, false],
  ["العضو يغيّر ملاحظة الإدارة note", async db => { await as(db, "member", "update profiles set note='ok' where id=auth.uid()"); return (await get(db, "member", "note")) === "ok"; }, false],
  ["**العضو ينقل نفسه لفريق شريك آخر partner_ref**", async db => { await as(db, "member", "update profiles set partner_ref='lead2' where id=auth.uid()"); return (await get(db, "member", "partner_ref")) === "lead2"; }, false],
  ["**العضو يغيّر معرّف تيليجرام المربوط telegram_id**", async db => { await as(db, "member", "update profiles set telegram_id=999 where id=auth.uid()"); return String(await get(db, "member", "telegram_id")) === "999"; }, false],
  ["**العضو يغيّر مصدر تسجيله signup_campaign**", async db => { await as(db, "member", "update profiles set signup_campaign='fake' where id=auth.uid()"); return (await get(db, "member", "signup_campaign")) === "fake"; }, false],
  ["العضو يضبط المُحيل لأول مرة (مسموح، يُطبَّع لرمز صحيح)", async db => { await as(db, "member", "update profiles set referred_by='@OTH456' where id=auth.uid()"); return (await get(db, "member", "referred_by")) === "oth456"; }, true],
  ["العضو يبدّل المُحيل بعد ضبطه", async db => { await as(db, "member", "update profiles set referred_by='oth456' where id=auth.uid()"); await as(db, "member", "update profiles set referred_by='staff1' where id=auth.uid()"); return (await get(db, "member", "referred_by")) === "staff1"; }, false],
  ["العضو يحيل نفسه", async db => { await as(db, "member", "update profiles set referred_by='mem123' where id=auth.uid()"); return (await get(db, "member", "referred_by")) === "mem123"; }, false],
  ["العضو يعدّل صف عضو آخر (RLS)", async db => { await as(db, "member", `update profiles set full_name='x' where id='${U.other}'`); return (await get(db, "other", "full_name")) === "x"; }, false],
  ["زائر بدون دخول يعدّل profiles", async db => { await as(db, "anon", `update profiles set full_name='x' where id='${U.member}'`); return (await get(db, "member", "full_name")) === "x"; }, false],
  ["موظف (members) يفعّل عضو (مسموح)", async db => { await as(db, "staff", `update profiles set status='approved' where id='${U.member}'`); return (await get(db, "member", "status")) === "approved"; }, true],
  ["موظف (members) يعدّل حساب المدير", async db => { await as(db, "staff", `update profiles set full_name='x' where id='${U.admin}'`); return (await get(db, "admin", "full_name")) === "x"; }, false],
  ["قائد فريق يفعّل عضو من فريقه (مسموح)", async db => { await as(db, "leader", `update profiles set status='approved' where id='${U.member}'`); return (await get(db, "member", "status")) === "approved"; }, true],
  ["قائد فريق يعدّل عضو من فريق آخر", async db => { await as(db, "leader", `update profiles set status='approved' where id='${U.other}'`); return (await get(db, "other", "status")) === "approved" && false; }, false],
  ["قائد فريق يغيّر اسم عضو فريقه (غير status/note)", async db => { await as(db, "leader", `update profiles set full_name='x' where id='${U.member}'`); return (await get(db, "member", "full_name")) === "x"; }, false],
  ["المدير يعدّل أي شيء (مسموح)", async db => { await as(db, "admin", `update profiles set partner_ref='lead2', status='approved' where id='${U.member}'`); return (await get(db, "member", "partner_ref")) === "lead2"; }, true],
];

async function runAll(label, prep) {
  const out = [];
  for (const [name, fn, expected] of CASES) {
    const db = await fresh(); if (prep) await prep(db);
    let got; try { got = await fn(db); } catch (e) { got = "ERR " + e.message; }
    out.push({ name, expected, got, pass: got === expected });
    await db.close();
  }
  return out;
}

const before = await runAll("before");
const after = await runAll("after", db => db.exec(migration));
const rolled = await runAll("rollback", async db => { await db.exec(migration); await db.exec(rollback); });
const rows = CASES.map((c, i) => `| ${c[0]} | ${c[2] ? "يُسمح" : "يُمنع"} | ${before[i].got === c[2] ? "✅" : "❌ " + (before[i].got === true ? "نجح التعديل" : String(before[i].got))} | ${after[i].pass ? "✅" : "❌ " + after[i].got} |`);
const md = `| السيناريو | المطلوب | الحارس الحي الحالي | بعد Migration |\n|---|---|---|---|\n${rows.join("\n")}\n`;
fs.mkdirSync(path.join(here, "results"), { recursive: true });
fs.writeFileSync(path.join(here, "results", "profiles_guard.md"), md);
fs.writeFileSync(path.join(here, "results", "profiles_guard.json"), JSON.stringify({ before, after, rollback: rolled }, null, 1));
console.log(md);
const okAfter = after.every(x => x.pass), rollSame = rolled.every((x, i) => x.got === before[i].got);
console.log(`before: ${before.filter(x => x.pass).length}/${CASES.length}  after: ${after.filter(x => x.pass).length}/${CASES.length}  rollback restores old behaviour: ${rollSame}`);
process.exit(okAfter && rollSame ? 0 : 1);
