-- الخطوة 7 — بعد نجاح اختبار الإيصال الوهمي وبعد نشر الواجهة الجديدة فقط.
update storage.buckets set public = false where id = 'receipts';
select id, public from storage.buckets where id = 'receipts';   -- يجب أن تظهر public = false
