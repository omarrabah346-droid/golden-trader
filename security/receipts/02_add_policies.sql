-- الخطوة 4 — سياسات الحماية. آمنة وهي ما زال الـbucket عاماً: لا تكسر شيئاً، وتغلق القراءة عبر واجهة Storage فوراً.
-- المفتاح: السياسة المقيِّدة (RESTRICTIVE) تُدمج بـ AND مع كل سياسة قديمة، فحتى لو بقيت سياسات سماح قديمة أو متداخلة
-- لا تستطيع كشف إيصالات الآخرين. (السياسات العادية تُدمج بـ OR، وهذا سبب الخطر في الوضع الحالي.)
begin;
drop policy if exists "receipts_owner_insert"   on storage.objects;
drop policy if exists "receipts_owner_admin_read" on storage.objects;
drop policy if exists "receipts_guard"          on storage.objects;

-- يسمح بالرفع لصاحب المجلد فقط: <uid>/اسم-الملف
create policy "receipts_owner_insert" on storage.objects for insert to authenticated
  with check (bucket_id='receipts' and (storage.foldername(name))[1] = auth.uid()::text);

-- يسمح بالقراءة لصاحب الملف أو للأدمن
create policy "receipts_owner_admin_read" on storage.objects for select to authenticated
  using (bucket_id='receipts' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- حارس مقيِّد: لا يغيّر شيئاً خارج receipts، وداخلها يمنع غير المالك/الأدمن مهما كانت السياسات الأخرى
create policy "receipts_guard" on storage.objects as restrictive for all to anon, authenticated
  using      (bucket_id <> 'receipts' or (storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  with check (bucket_id <> 'receipts' or (storage.foldername(name))[1] = auth.uid()::text);
commit;
