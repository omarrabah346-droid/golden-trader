-- VEXORA · تحويل صور المسابقات إلى WebP — اختياري، ما ينطبق إلا بموافقة المالك وبعد نشر الموقع (حتى تكون ملفات .webp موجودة على albashafx.com)
-- الحالة اليوم (قراءة 2026-12-15):
--   • الأصول PNG الأربعة بالتخزين media/comp/… (1.6–1.9MB لكل وحدة) تبقى مثل ما هي، ما تنحذف.
--   • نسخ JPG بالمستودع media/comp-*.jpg (214–311KB) تبقى مثل ما هي.
--   • الجديد: media/comp-*.webp (123–209KB) بنفس الأبعاد. ينبنون بـ tools/media/comp_to_webp.py.
--   • بس مسابقة وحدة منشورة تستخدم صورة: events.id = 1 ← https://albashafx.com/media/comp-8itxaj.jpg (من GitHub Pages، مو من Supabase،
--     فما تستهلك Cached Egress). التحويل يوفّر ~33% من حجم التحميل للزوار بس.

-- قبل (قراءة فقط):
select id, status, image_url, popup_url from public.events where image_url like '%/media/comp-%' or popup_url like '%/media/comp-%';

-- التطبيق (بعد الموافقة):
-- update public.events set image_url = regexp_replace(image_url, '/media/(comp-[a-z0-9]+)\.jpg$', '/media/\1.webp')
--   where image_url ~ '^https://albashafx\.com/media/comp-[a-z0-9]+\.jpg$';

-- التراجع:
-- update public.events set image_url = regexp_replace(image_url, '/media/(comp-[a-z0-9]+)\.webp$', '/media/\1.jpg')
--   where image_url ~ '^https://albashafx\.com/media/comp-[a-z0-9]+\.webp$';
