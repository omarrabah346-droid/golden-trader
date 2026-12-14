-- =====================================================================
-- VEXORA · Migration للمراجعة (لم تُطبَّق على الإنتاج)
-- 20261214_01_harden_profiles_guard.sql
--
-- المشكلة (VX-18): التطبيق يحدّث جدول profiles مباشرة من المتصفح (REST).
-- الحارس الحالي guard_profile يعيد فقط role/note/email/created_at/status لقيمها القديمة،
-- فأي عمود يُضاف لاحقاً (اشتراك، انتهاء، مدى الحياة، رمز إحالة، الشريك المُحيل…) يقدر العضو يعدّله لنفسه.
-- ثبتنا هذا في قاعدة PostgreSQL معزولة (PGlite) — راجع tests/db/profiles_guard.test.mjs.
--
-- الإصلاح: قائمة سماح (allowlist) بدل قائمة منع:
--   * العضو (اتصال مباشر من المتصفح: current_user = authenticated) يقدر يعدّل فقط:
--       full_name, telegram, phone, country, broker_account, avatar_url, notif_prefs
--   * status: فقط new/rejected -> pending (نفس القاعدة القديمة)
--   * referred_by: مرة واحدة فقط (من فارغ إلى قيمة)، وليس رمزه هو. لا يمكن تبديل الشريك بعدها.
--   * كل الأعمدة الأخرى (الحالية والمستقبلية) ترجع لقيمتها القديمة تلقائياً.
--   * المدير (is_admin) ومحرر SQL (auth.uid() is null) بدون قيود، كما كان.
--   * دوال الخادم SECURITY DEFINER (مثل منح الاشتراك والهدايا) لا تتأثر: داخلها current_user هو مالك الدالة
--     وليس authenticated. لذلك أصبحت دالة الحارس SECURITY INVOKER حتى نقرأ current_user الحقيقي.
--
-- لا يغيّر RLS ولا GRANT ولا أي بيانات. آمن للتشغيل أكثر من مرة.
-- قبل التطبيق: شغّل docs/full-system-audit/sql/01_diagnostics_READONLY.sql (البند 5) وتأكد أن الأعمدة
-- التي يكتبها التطبيق للعضو موجودة في القائمة أدناه.
-- التراجع: 20261214_01_harden_profiles_guard.rollback.sql
-- =====================================================================

create or replace function public.guard_profile() returns trigger
language plpgsql security invoker set search_path = public as $$
declare
  member_cols constant text[] := array['full_name','telegram','phone','country','broker_account','avatar_url','notif_prefs'];
  n jsonb := to_jsonb(new);
  o jsonb := to_jsonb(old);
  keep jsonb;
begin
  new.updated_at := now();
  -- محرر SQL / الخدمات / المدير / دوال الخادم (SECURITY DEFINER): بدون قيود
  if auth.uid() is null or public.is_admin() or current_user not in ('authenticated','anon') then
    return new;
  end if;

  -- نبدأ من الصف القديم وننسخ فقط الأعمدة المسموحة
  select coalesce(jsonb_object_agg(k, n->k), '{}'::jsonb) into keep
    from unnest(member_cols) as k where n ? k;
  new := jsonb_populate_record(old, keep);
  new.updated_at := now();

  -- إرسال طلب الانضمام فقط
  if (n->>'status') = 'pending' and (o->>'status') in ('new','rejected') then
    new.status := 'pending';
  end if;

  -- الشريك المُحيل: يُضبط مرة واحدة، ولا يكون العضو نفسه
  if (n ? 'referred_by') and coalesce(o->>'referred_by','') = '' and coalesce(n->>'referred_by','') <> ''
     and lower(n->>'referred_by') <> lower(coalesce(o->>'ref_code', '')) then
    new := jsonb_populate_record(new, jsonb_build_object('referred_by', n->'referred_by'));
  end if;

  return new;
end $$;

-- الـ trigger نفسه موجود مسبقاً (profiles_guard, before update). نعيد إنشاءه للتأكيد فقط.
drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard
  before update on public.profiles
  for each row execute function public.guard_profile();
