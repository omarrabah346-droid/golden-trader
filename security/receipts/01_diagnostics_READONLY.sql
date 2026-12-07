-- الخطوة 2 — تشخيص فقط (لا يغيّر شيئاً). شغّله في Supabase ← SQL Editor، وانسخ النتائج (Export/لقطة شاشة) واحفظها: هي خطة التراجع.

-- أ) كل سياسات Storage التي تذكر receipts
select policyname, cmd, roles, permissive, qual, with_check
from pg_policies
where schemaname='storage' and tablename='objects'
  and (coalesce(qual,'')||' '||coalesce(with_check,'')) ilike '%receipts%'
order by policyname;

-- ب) سياسات واسعة لا تحدد bucket_id (تنطبق على كل الـbuckets ومنها receipts) — راجعها بعناية
select policyname, cmd, roles, permissive, qual, with_check
from pg_policies
where schemaname='storage' and tablename='objects'
  and coalesce(qual,'') not ilike '%bucket_id%' and cmd in ('SELECT','ALL')
order by policyname;

-- ج) حالة الـbuckets وعدد الملفات
select b.id, b.public, count(o.id) as files, max(o.created_at) as last_upload
from storage.buckets b left join storage.objects o on o.bucket_id=b.id
where b.id in ('receipts','vexora-v2-receipts','certs','sponsor-files')
group by b.id, b.public order by b.id;

-- د) الروابط المحفوظة في purchases
select count(*) as total_purchases,
       count(*) filter (where receipt_url like '%/storage/v1/object/public/receipts/%') as public_receipt_urls,
       count(*) filter (where receipt_url is not null and receipt_url not like '%/storage/v1/object/public/receipts/%') as other_urls,
       count(*) filter (where receipt_url is null) as no_receipt
from public.purchases;

-- هـ) هل كل مسار إيصال يبدأ بمجلد عضو حقيقي؟ (للتأكد أن سياسة المالك ستعمل)
select count(*) filter (where (storage.foldername(name))[1] in (select id::text from public.profiles)) as folder_is_member,
       count(*) filter (where (storage.foldername(name))[1] not in (select id::text from public.profiles)) as folder_unknown
from storage.objects where bucket_id='receipts';
