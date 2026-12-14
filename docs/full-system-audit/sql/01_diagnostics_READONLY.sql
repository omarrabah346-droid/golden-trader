-- =====================================================================
-- VEXORA · فحص صلاحيات قاعدة البيانات — قراءة فقط (READ-ONLY)
-- لا يغيّر أي شيء. شغّله في Supabase → SQL Editor وأرسل النتائج للمراجعة.
-- الهدف: التحقق من نقاط ما قدرنا نتحقق منها من الكود وحده (راجع 05-DATABASE-REVIEW.md).
-- =====================================================================

-- 1) صلاحيات دوال البروكر (سبب 401 للزائر): من يقدر ينفذها؟
select p.proname, r.rolname, has_function_privilege(r.oid, p.oid, 'EXECUTE') as can_execute
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
cross join (select oid, rolname from pg_roles where rolname in ('anon','authenticated')) r
where n.nspname = 'public' and p.proname in ('broker_list_public','my_broker_accounts','my_ib','member_join_via_broker')
order by 1, 2;

-- 2) جداول public بدون RLS
select c.relname as table_without_rls
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
order by 1;

-- 3) سياسات تسمح لـ anon أو public (للمراجعة اليدوية)
select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_policies
where schemaname in ('public','storage') and (roles && array['anon','public']::name[])
order by 1, 2, 3;

-- 4) دوال SECURITY DEFINER بدون search_path ثابت (خطر search_path hijack)
select p.proname
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prosecdef
  and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')
order by 1;

-- 5) أعمدة جدول profiles: هل فيها أعمدة اشتراك/صلاحيات يقدر العضو يعدّلها مباشرة؟
--    التطبيق يحدّث profiles مباشرة من المتصفح (saveProfile). الحارس guard_profile يجب أن يعيد
--    كل عمود حساس (role, status, plan, vip..., expires..., lifetime..., gift..., ref_code, referred_by...) لقيمته القديمة.
select column_name, data_type from information_schema.columns
where table_schema = 'public' and table_name = 'profiles' order by ordinal_position;

-- 6) نص دالة الحارس الحالية للمقارنة مع أعمدة البند 5
select pg_get_functiondef('public.guard_profile'::regproc);

-- 7) صلاحيات الأعمدة على profiles لدور authenticated (لو مقيدة بالأعمدة)
select grantee, privilege_type, column_name
from information_schema.column_privileges
where table_schema = 'public' and table_name = 'profiles' and grantee in ('anon','authenticated')
order by 1, 2, 3;

-- 8) حاويات التخزين العامة (الإيصالات والفيديو يجب أن تكون خاصة)
select id, name, public from storage.buckets order by 1;
