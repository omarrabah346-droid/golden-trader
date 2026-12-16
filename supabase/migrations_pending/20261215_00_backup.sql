-- VEXORA · نسخة احتياطية قبل الإصدار (تنسخ بيانات بس، ما تعدّل أي جدول أصلي). شغّلها أول شي.
-- تنسخ الجداول اللي يلمسها الإصدار بس: signals و signal_events و config.
-- جداول الناسخ (copier_*) ما تنسخ: الإصدار ما يلمسها، وبيها رموز دخول الحسابات (token) فما نكررها بمكان ثاني.
-- الحماية: schema خاص (مو ضمن الـ API)، بدون أي صلاحية للزوار (anon) أو الأعضاء (authenticated)، و RLS مفعّل بدون سياسات،
-- والملف يفشل ويتراجع كله إذا لقى أي صلاحية مفتوحة.
begin;
create schema if not exists backup_20261215;
revoke all on schema backup_20261215 from public, anon, authenticated;
alter default privileges in schema backup_20261215 revoke all on tables from public, anon, authenticated;
alter default privileges in schema backup_20261215 revoke all on sequences from public, anon, authenticated;
alter default privileges in schema backup_20261215 revoke all on functions from public, anon, authenticated;
create table backup_20261215.signals       as table public.signals;
create table backup_20261215.signal_events as table public.signal_events;
create table backup_20261215.config        as table public.config;
revoke all on all tables in schema backup_20261215 from public, anon, authenticated;
alter table backup_20261215.signals       enable row level security;
alter table backup_20261215.signal_events enable row level security;
alter table backup_20261215.config        enable row level security;
do $$
declare r record; bad text := '';
begin
  for r in select c.relname, x.rol from pg_class c join pg_namespace n on n.oid = c.relnamespace,
                  unnest(array['anon','authenticated']) x(rol)
           where n.nspname = 'backup_20261215' and c.relkind = 'r' and exists (select 1 from pg_roles where rolname = x.rol) loop
    if has_table_privilege(r.rol, 'backup_20261215.' || quote_ident(r.relname), 'SELECT,INSERT,UPDATE,DELETE') then bad := bad || r.rol || ':' || r.relname || ' '; end if;
  end loop;
  for r in select x.rol from unnest(array['anon','authenticated']) x(rol) where exists (select 1 from pg_roles where rolname = x.rol) loop
    if has_schema_privilege(r.rol, 'backup_20261215', 'USAGE') then bad := bad || r.rol || ':USAGE '; end if;
  end loop;
  if bad <> '' then raise exception 'backup_20261215 مفتوحة للزوار/الأعضاء: %', bad; end if;
end $$;
select (select count(*) from backup_20261215.signals) signals, (select count(*) from backup_20261215.signal_events) events,
       (select count(*) from backup_20261215.config) config;
commit;

-- فحص بعد التشغيل (قراءة فقط، لازم كلها false):
-- select has_schema_privilege('anon','backup_20261215','USAGE') anon_usage, has_schema_privilege('authenticated','backup_20261215','USAGE') auth_usage,
--        has_table_privilege('anon','backup_20261215.signals','SELECT') anon_sel, has_table_privilege('authenticated','backup_20261215.signals','SELECT') auth_sel;
-- وتأكد إن backup_20261215 مو مضافة بـ Project Settings → API → Exposed schemas (الافتراضي: public و graphql_public بس).
