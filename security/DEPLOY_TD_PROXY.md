# نشر وسيط Twelve Data الآمن (td-proxy) — خطوات من لوحة Supabase

> لا تكلفة: Edge Functions في الخطة المجانية = 500,000 طلب/شهر، و2 ثانية CPU للطلب. الدالة خفيفة (قراءة كاش + طلب واحد أحياناً).
> لا ترسل لي أي مفتاح في المحادثة: تلصقه أنت مباشرة في لوحة Supabase.

## قبل أي شيء
- النسخة الاحتياطية: الفرع `backup-before-security-20261207` على GitHub.
- الكود جاهز في الفرع `security-td-proxy` (غير منشور على الموقع). الموقع الحالي يعمل كما هو حتى تفعّل الخطوة 5.

## الخطوات
1. **الجداول والدوال:** Supabase → SQL Editor → New query → الصق محتوى `security/td_proxy.sql` → Run.
   (ينشئ td_cache وtd_rate وtd_budget مقفلة بالكامل عن المتصفح، ودالتين لا ينفّذهما إلا service_role.)
2. **السر:** Project Settings → Edge Functions → Secrets (أو Edge Functions → Secrets) → Add new secret
   - Name: `TWELVE_DATA_KEY`  ·  Value: **مفتاح Twelve Data الجديد** (انظر خطة التدوير) → Save.
   (متغيرات SUPABASE_URL وSUPABASE_ANON_KEY وSUPABASE_SERVICE_ROLE_KEY موجودة تلقائياً، لا تضفها.)
3. **الدالة:** Edge Functions → Deploy a new function → Via Editor → الاسم بالضبط `td-proxy`
   → الصق محتوى `supabase/functions/td-proxy/index.ts` → Deploy.
   اترك "Verify JWT" مفعّلاً (الدالة تتحقق من الجلسة بنفسها أيضاً).
4. **اختبار قبل التفعيل (لا يمسّ الأعضاء):** Edge Functions → td-proxy → Test:
   - بدون Authorization → يجب 401.
   - مع جلسة عضو غير مفعّل → 403.
   - مع جلسة عضو مفعّل وجسم `{"symbol":"XAU/USD","interval":"1h"}` → 200 وفيها `values`، والطلب الثاني مباشرة `cached:true`.
   - `{"symbol":"AAPL","interval":"1h"}` → 400 (خارج القائمة البيضاء).
   - أكثر من 20 طلباً في الدقيقة → 429.
   - ابحث في الرد كله عن مفتاحك: يجب ألا يظهر أبداً.
5. **تفعيل الوسيط (بعد موافقتي ونشر تعديل app.js):** SQL Editor:
   `insert into public.config(key,value,members) values ('td_proxy','1',true) on conflict (key) do update set value='1', members=true;`
   (للتراجع الفوري: `update public.config set value='0' where key='td_proxy';`)
6. **إزالة المفتاح من المتصفح (بعد التأكد أن التحليل يعمل للأعضاء):**
   `update public.config set value='', members=false where key='twelve_key';`

## خطة تدوير المفتاح القديم (Twelve Data)
المفتاح القديم قرأه أعضاء مفعّلون سابقاً، فاعتبره مكشوفاً:
1. من لوحة Twelve Data أنشئ/ولّد مفتاحاً جديداً (Regenerate API key) — مجاني.
2. ضعه في السر `TWELVE_DATA_KEY` (الخطوة 2). لا تضعه في جدول config ولا في المتصفح.
3. بعد الخطوتين 5 و6 وتأكدك أن كل شيء يعمل، المفتاح القديم يتوقف تلقائياً عند إعادة التوليد.
4. المدير: بعد الانتقال، مفتاح المدير في إعدادات التطبيق لم يعد ضرورياً للأعضاء؛ أبقِه فارغاً.

## حدود يجب معرفتها
- خطة Twelve Data المجانية (Basic): 8 طلبات/دقيقة و800/يوم، والدالة تحجز حداً أقل (7 و760) وتخدم الأعضاء من الكاش المشترك.
- الخطة المجانية لـ Twelve Data مخصصة للتقييم وغير مرخّصة للاستخدام التجاري بحسب صفحتهم؛ راجع الترخيص إن كان الموقع تجارياً.
- المنصة تستعمل أصلاً الشموع المشتركة من الخادم أولاً (DB.candles)، والوسيط هو الاحتياط فقط.

## التراجع الكامل
`update public.config set value='0' where key='td_proxy';` ثم أعد المفتاح إلى `twelve_key` إن لزم. حذف الدالة اختياري.
