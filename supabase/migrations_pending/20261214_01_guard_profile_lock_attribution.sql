-- =====================================================================
-- VEXORA · Migration للمراجعة (لم تُطبَّق على الإنتاج)
-- 20261214_01_guard_profile_lock_attribution.sql
--
-- مبني على نص guard_profile الحي (pg_get_functiondef بتاريخ 2026-12-14). كل منطقه باقٍ كما هو:
--   تطبيع referred_by عبر ref_owner، حماية role/perms، فرع الموظف (has_perm 'members')،
--   فرع قائد الفريق (has_perm 'team')، قواعد status و referred_by للعضو.
-- التغيير الوحيد: في فرع «العضو يعدّل ملفه» نقفل 3 أعمدة إسناد يكتبها الخادم فقط
-- (لا يوجد أي كود في الواجهة يكتبها، تحققنا من app.js/academy.js/vx-*.js/partners/*.js):
--   partner_ref      : يحدد فريق الشريك (سياسة «profiles … [team]» وعمولات الفريق). كان العضو يقدر يغيّره بنفسه
--                      فينتقل لفريق شريك آخر أو يطلع من فريقه.
--   telegram_id      : ربط حساب تيليجرام (قناة VIP/البوت). كان العضو يقدر يكتب معرّف شخص آخر.
--   signup_campaign  : مصدر التسجيل (تقارير الحملات). كان قابلاً للتعديل من العضو.
-- لا يغيّر RLS ولا GRANT ولا أي بيانات. التراجع: الملف .rollback.sql (النص الحي الأصلي حرفياً).
-- =====================================================================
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
  -- جديد: أعمدة الإسناد يكتبها الخادم فقط
  new.partner_ref := old.partner_ref; new.telegram_id := old.telegram_id; new.signup_campaign := old.signup_campaign;
  if old.referred_by <> '' then new.referred_by := old.referred_by; end if;
  if new.status is distinct from old.status and not (new.status = 'pending' and old.status in ('new','rejected')) then
    new.status := old.status;
  end if;
  return new;
end $function$;
