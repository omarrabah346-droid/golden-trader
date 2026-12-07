# نسخة احتياطية آمنة لقاعدة بيانات VEXORA (مجانية)

**الفكرة:** نسخة كاملة من قاعدة Supabase (الأعضاء والاشتراكات والدروس…) تُحفظ **على جهازك فقط**.
لا ترفعها إلى GitHub أبداً: فيها بيانات عملاء. الملف `.gitignore` يمنع رفع `*.dump` و`*.7z` و`.env`.
الخطة المجانية في Supabase لا تحتفظ بنسخ احتياطية تلقائية، لذلك هذه النسخة هي حمايتك الأساسية.

## الخطوات (مرة واحدة)
1. **أدوات PostgreSQL (مجانية):** من https://www.postgresql.org/download/windows/ ثبّت **Command Line Tools فقط**
   (أثناء التثبيت ألغِ تحديد الخادم). أو في PowerShell: `winget install PostgreSQL.PostgreSQL.17` ثم اختر المكونات.
2. **رابط الاتصال:** Supabase ← زر **Connect** ← **Session pooler** ← انسخ الرابط (يبدأ بـ `postgresql://postgres.…`)
   وضع كلمة سر قاعدة البيانات مكان `[YOUR-PASSWORD]` (من Project Settings ← Database ← Reset database password إن نسيتها).
3. **احفظه على جهازك فقط** (لا ترسله لي ولا لأي أحد). في PowerShell:
   `setx VEXORA_DB_URL "الصق-الرابط-هنا"` ثم أغلق PowerShell وافتحه من جديد.
   (اختياري للتشفير: ثبّت 7-Zip وضع `setx VEXORA_BACKUP_PASS "كلمة-سر-قوية"`.)
4. **جرّب:** `powershell -ExecutionPolicy Bypass -File ops\backup\backup-db.ps1`
   يجب أن يظهر «تمت النسخة» وملف في `C:\Users\عمر\VEXORA-BACKUPS`. السكربت يتحقق أن الملف صالح ويسجّل بصمته.
5. **جدولة أسبوعية تلقائية** (الأحد 3 صباحاً):
   `schtasks /Create /SC WEEKLY /D SUN /ST 03:00 /TN "VEXORA DB Backup" /TR "powershell -ExecutionPolicy Bypass -File C:\Users\عمر\VEXORA-NEW\ops\backup\backup-db.ps1"`
   (عدّل المسار إلى مكان نسخة المستودع على جهازك. الجهاز يجب أن يكون شغّالاً وقت الجدولة.)

## ملاحظات
- **لا حذف تلقائي** للنسخ القديمة. إن أردت لاحقاً: `-KeepDays 60` يحذف الأقدم من 60 يوماً.
- **اختبر الاستعادة مرة** على قاعدة محلية قبل أن تحتاجها: `pg_restore --list ملف.dump` يعرض المحتوى.
- النسخة تشمل مخططات `public` (بياناتك) و`auth` (حسابات الأعضاء، فيها إيميلات وبصمات كلمات السر) و`storage` (قائمة الملفات فقط).
  **ملفات** Storage نفسها (حوالي 29MB) تُنزَّل يدوياً من لوحة Supabase عند الحاجة.
- خزّن نسخة ثانية على قرص خارجي أو OneDrive **مشفّرة** (ملف `.7z` بكلمة سر) إن أردت حماية من ضياع الجهاز.
- لم يُختبر هذا السكربت على قاعدتك الفعلية (بيئتي لا تصل إلى Supabase): اختبره بالخطوة 4 قبل الاعتماد عليه.
