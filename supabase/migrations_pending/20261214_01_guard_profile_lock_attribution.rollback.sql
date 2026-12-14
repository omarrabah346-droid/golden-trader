-- التراجع: النص الحي لـ guard_profile كما قرأناه من الإنتاج في 2026-12-14 (بدون أي تعديل)
CREATE OR REPLACE FUNCTION public.guard_profile()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare st text; nt text;
begin
  new.updated_at := now();
  if new.referred_by is distinct from old.referred_by then
    new.referred_by := coalesce((select ref_code from public.profiles where id = public.ref_owner(new.referred_by) and id <> new.id), '');
  end if;
  if auth.uid() is null or public.is_admin() then return new; end if;
  new.role := old.role; new.perms := old.perms;
  if new.id <> auth.uid() and public.has_perm('members') then
    if old.role = 'admin' then raise exception 'ما تكدر تعدّل حساب المدير'; end if;
    new.email := old.email; new.created_at := old.created_at; new.ref_code := old.ref_code;
    return new;
  end if;
  if new.id <> auth.uid() and public.has_perm('team') then
    if old.role <> 'member' or coalesce(old.partner_ref,'') = '' or old.partner_ref is distinct from public.my_partner_code() then
      raise exception 'هذا العضو مو من فريقك';
    end if;
    st := case when new.status in ('approved','rejected','pending') then new.status else old.status end;
    nt := new.note;
    new := old; new.status := st; new.note := nt; new.updated_at := now();
    return new;
  end if;
  new.note := old.note; new.email := old.email; new.created_at := old.created_at; new.ref_code := old.ref_code;
  if old.referred_by <> '' then new.referred_by := old.referred_by; end if;
  if new.status is distinct from old.status and not (new.status = 'pending' and old.status in ('new','rejected')) then
    new.status := old.status;
  end if;
  return new;
end $function$;
