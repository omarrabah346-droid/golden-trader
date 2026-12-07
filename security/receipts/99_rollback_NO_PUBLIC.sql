-- تراجع آمن: لا يُعيد الـbucket عاماً أبداً (حتى لا تنكشف إيصالات العملاء).
-- يزيل فقط السياسات الجديدة ليرجع السلوك السابق للقراءة عبر الـAPI، ويبقى الـbucket خاصاً.
-- تحذير: حذف سياسة الرفع الجديدة دون إعادة سياسة رفع قديمة يوقف رفع الإيصالات.
-- بعده: الإيصالات تُعرض من لوحة Supabase (Storage ← receipts)، أو تعاد الواجهة السابقة من git.
-- لإعادة السياسات القديمة نفسها: أعد إنشاءها من النتائج التي حفظتها في الخطوة 2.
begin;
drop policy if exists "receipts_guard"            on storage.objects;
drop policy if exists "receipts_owner_admin_read" on storage.objects;
drop policy if exists "receipts_owner_insert"     on storage.objects;
commit;
-- حالة طوارئ حقيقية فقط (تعطّل كل شيء ولا حل آخر): اطلب مني حلاً مؤقتاً بسياسة قراءة للأدمن فقط،
-- ولا تُرجع الـbucket عاماً.
