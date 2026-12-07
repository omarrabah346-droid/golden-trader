-- الخطوة 3 — حارس مقيِّد (RESTRICTIVE) فقط. لا يغيّر سياساتك الحالية (receipts insert / read / read [staff]) ولا يحذف شيئاً.
-- يُدمج بـ AND مع كل سياسة موجودة أو تُضاف مستقبلاً، فلا تقدر أي سياسة سماح قديمة/جديدة أن تكشف إيصالاً لغير:
--   صاحب المجلد، أو الأدمن، أو من يملك صلاحية payments (نفس شروط سياساتك الحالية بالضبط).
-- آمن والـbucket عام (القراءة عبر الـAPI تبقى كما هي لأصحابها المخوّلين).
begin;
drop policy if exists "receipts_guard" on storage.objects;
create policy "receipts_guard" on storage.objects as restrictive for all to anon, authenticated
  using      (bucket_id <> 'receipts' or (storage.foldername(name))[1] = auth.uid()::text or is_admin() or has_perm('payments'::text))
  with check (bucket_id <> 'receipts' or (storage.foldername(name))[1] = auth.uid()::text);
commit;
