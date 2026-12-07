-- VEXORA — جعل bucket الإيصالات خاصاً (receipts). لا يُنفَّذ قبل نشر نسخة الواجهة المتوافقة واختبارها.
-- قبل التنفيذ: افتح Storage → Policies وسجّل السياسات الحالية على receipts (لتتمكن من التراجع).
-- ملاحظة: بعد التنفيذ تتوقف الروابط العامة القديمة عن العمل، والواجهة الجديدة (academy.js) تولّد رابطاً موقّعاً
--         مدته 10 دقائق للأدمن فقط. روابط receipt_url المحفوظة في جدول purchases تبقى كما هي (نستخرج منها المسار).

begin;
update storage.buckets set public = false where id = 'receipts';

drop policy if exists "receipts insert own"      on storage.objects;
drop policy if exists "receipts select own admin" on storage.objects;

-- العضو يرفع فقط داخل مجلده: <uid>/<اسم الملف>
create policy "receipts insert own" on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text);

-- القراءة: صاحب الملف أو الأدمن فقط (ولا شيء للزائر anon)
create policy "receipts select own admin" on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
commit;

-- تراجع فوري:
--   update storage.buckets set public = true where id = 'receipts';
