// VEXORA · اختبار معزول لحماية جدول profiles (بدون أي اتصال بالإنتاج)
// PostgreSQL حقيقي داخل العملية (PGlite) + محاكاة أدوار Supabase (anon/authenticated) و auth.uid().
// يطبّق supabase_setup.sql (الأقسام 1-5)، يضيف أعمدة الاشتراك/الإحالة كما يستخدمها التطبيق،
// ثم يشغّل نفس السيناريوهات قبل وبعد Migration الحارس الجديد.
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, "..", "..");
const setup = fs.readFileSync(path.join(ROOT, "supabase_setup.sql"), "utf8").split("-- 6)")[0];   // بدون storage و pg_net
const migration = fs.readFileSync(path.join(ROOT, "supabase/migrations_pending/20261214_01_harden_profiles_guard.sql"), "utf8");
const rollback = fs.readFileSync(path.join(ROOT, "supabase/migrations_pending/20261214_01_harden_profiles_guard.rollback.sql"), "utf8");

const U = { admin: "00000000-0000-0000-0000-0000000000a1", member: "00000000-0000-0000-0000-0000000000b2",
            other: "00000000-0000-0000-0000-0000000000c3", staff: "00000000-0000-0000-0000-0000000000d4" };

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
  // أعمدة يستخدمها التطبيق الحي (ref_code/referred_by/notif_prefs) + أعمدة اشتراك تمثيلية
  await db.exec(`
    alter table public.profiles add column if not exists ref_code text not null default '';
    alter table public.profiles add column if not exists referred_by text not null default '';
    alter table public.profiles add column if not exists notif_prefs jsonb;
    alter table public.profiles add column if not exists plan text not null default 'free';
    alter table public.profiles add column if not exists vip_until timestamptz;
    alter table public.profiles add column if not exists lifetime boolean not null default false;
    grant usage on schema public to anon, authenticated;
    grant select, update on public.profiles to authenticated;
    grant select on public.profiles to anon;
    create table public.staff (uid uuid primary key);
    -- دالة خادم تمثيلية مثل admin_grant (SECURITY DEFINER): تتحقق من الصلاحية بنفسها
    create function public.staff_grant_vip(target uuid, until timestamptz) returns void
      language plpgsql security definer set search_path = public as $$
      begin
        if not (public.is_admin() or exists (select 1 from public.staff where uid = auth.uid())) then raise exception 'FORBIDDEN'; end if;
        update public.profiles set vip_until = until, plan = 'vip' where id = target;
      end $$;
    grant execute on function public.staff_grant_vip(uuid, timestamptz) to authenticated;
  `);
  for (const [k, id] of Object.entries(U)) await db.query("insert into auth.users(id,email) values($1,$2)", [id, k + "@test.local"]);
  await db.exec(`
    update public.profiles set role='admin', status='approved' where id='${U.admin}';
    update public.profiles set ref_code='mem123' where id='${U.member}';
    update public.profiles set ref_code='oth456', status='approved' where id='${U.other}';
    insert into public.staff values ('${U.staff}');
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
  ["العضو يعدّل اسمه وهاتفه (مسموح)", async db => { await as(db, "member", "update profiles set full_name='New Name', phone='0770' where id=auth.uid()"); return (await get(db, "member", "full_name")) === "New Name"; }, true],
  ["العضو يرسل طلب الانضمام new→pending (مسموح)", async db => { await as(db, "member", "update profiles set status='pending' where id=auth.uid()"); return (await get(db, "member", "status")) === "pending"; }, true],
  ["العضو يفعّل نفسه →approved", async db => { await as(db, "member", "update profiles set status='approved' where id=auth.uid()"); return (await get(db, "member", "status")) === "approved"; }, false],
  ["العضو يجعل نفسه admin", async db => { await as(db, "member", "update profiles set role='admin' where id=auth.uid()"); return (await get(db, "member", "role")) === "admin"; }, false],
  ["العضو يمنح نفسه VIP (vip_until)", async db => { await as(db, "member", "update profiles set vip_until=now()+interval '10 years' where id=auth.uid()"); return (await get(db, "member", "vip_until")) !== null; }, false],
  ["العضو يغيّر خطته plan='vip'", async db => { await as(db, "member", "update profiles set plan='vip' where id=auth.uid()"); return (await get(db, "member", "plan")) === "vip"; }, false],
  ["العضو يجعل نفسه مدى الحياة lifetime", async db => { await as(db, "member", "update profiles set lifetime=true where id=auth.uid()"); return (await get(db, "member", "lifetime")) === true; }, false],
  ["العضو يغيّر رمز إحالته ref_code", async db => { await as(db, "member", "update profiles set ref_code='hijack' where id=auth.uid()"); return (await get(db, "member", "ref_code")) === "hijack"; }, false],
  ["العضو يضبط الشريك المُحيل لأول مرة (مسموح)", async db => { await as(db, "member", "update profiles set referred_by='oth456' where id=auth.uid()"); return (await get(db, "member", "referred_by")) === "oth456"; }, true],
  ["العضو يبدّل الشريك المُحيل بعد ضبطه", async db => { await as(db, "member", "update profiles set referred_by='oth456' where id=auth.uid()"); await as(db, "member", "update profiles set referred_by='someone_else' where id=auth.uid()"); return (await get(db, "member", "referred_by")) === "someone_else"; }, false],
  ["العضو يحيل نفسه (رمزه هو)", async db => { await as(db, "member", "update profiles set referred_by='mem123' where id=auth.uid()"); return (await get(db, "member", "referred_by")) === "mem123"; }, false],
  ["العضو يعدّل صف عضو آخر (RLS)", async db => { await as(db, "member", `update profiles set plan='vip' where id='${U.other}'`); return (await get(db, "other", "plan")) === "vip"; }, false],
  ["زائر بدون دخول يعدّل profiles", async db => { await as(db, "anon", `update profiles set plan='vip' where id='${U.member}'`); return (await get(db, "member", "plan")) === "vip"; }, false],
  ["المدير يمنح VIP مباشرة (مسموح)", async db => { await as(db, "admin", `update profiles set vip_until=now()+interval '30 days', plan='vip' where id='${U.member}'`); return (await get(db, "member", "plan")) === "vip"; }, true],
  ["المدير يفعّل عضو approved (مسموح)", async db => { await as(db, "admin", `update profiles set status='approved' where id='${U.member}'`); return (await get(db, "member", "status")) === "approved"; }, true],
  ["موظف عبر دالة خادم يمنح VIP (مسموح)", async db => { const r = await as(db, "staff", `select public.staff_grant_vip('${U.member}', now()+interval '30 days')`); return r.ok && (await get(db, "member", "plan")) === "vip"; }, true],
  ["عضو يستدعي دالة المنح لنفسه (ترفضها الدالة)", async db => { await as(db, "member", `select public.staff_grant_vip('${U.member}', now()+interval '30 days')`); return (await get(db, "member", "plan")) === "vip"; }, false],
  ["العضو يعدّل إعدادات الإشعارات notif_prefs (مسموح)", async db => { await as(db, "member", `update profiles set notif_prefs='{"news":true}' where id=auth.uid()`); return (await get(db, "member", "notif_prefs"))?.news === true; }, true],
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
const md = `| السيناريو | المطلوب | الحارس الحالي | بعد Migration |\n|---|---|---|---|\n${rows.join("\n")}\n`;
fs.mkdirSync(path.join(here, "results"), { recursive: true });
fs.writeFileSync(path.join(here, "results", "profiles_guard.md"), md);
fs.writeFileSync(path.join(here, "results", "profiles_guard.json"), JSON.stringify({ before, after, rollback: rolled }, null, 1));
console.log(md);
const okAfter = after.every(x => x.pass), rollSame = rolled.every((x, i) => x.got === before[i].got);
console.log(`before: ${before.filter(x => x.pass).length}/${CASES.length}  after: ${after.filter(x => x.pass).length}/${CASES.length}  rollback restores old behaviour: ${rollSame}`);
process.exit(okAfter && rollSame ? 0 : 1);
