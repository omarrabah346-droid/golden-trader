-- التراجع عن 20261214_01: يعيد الحارس كما هو في supabase_setup.sql (قائمة المنع القديمة).
-- ⚠️ إذا كانت النسخة الحية من guard_profile مختلفة عن supabase_setup.sql، احفظ نصها أولاً:
--    select pg_get_functiondef('public.guard_profile'::regproc);   ثم استخدمه هنا بدلاً من النص أدناه.
create or replace function public.guard_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;
  new.role       := old.role;
  new.note       := old.note;
  new.email      := old.email;
  new.created_at := old.created_at;
  if new.status is distinct from old.status
     and not (new.status = 'pending' and old.status in ('new','rejected')) then
    new.status := old.status;
  end if;
  return new;
end $$;
