# تشغيل نسخة Preview محلية

```powershell
cd C:\Users\عمر\VEXORA-NEW
git checkout fix/vexora-full-system-audit
python tools\preview\serve.py
```
افتح `http://localhost:8080/app.html`

- **وضع Demo (الافتراضي):** معزول تماماً. كل البيانات تنحفظ في متصفحك فقط. أول حساب تسجّله يصير المالك، وبعده كل حساب يصير عضو جديد.
- جرّب: `http://localhost:8080/academy.html?ref=<رمز المالك>` ← سجّل الآن ← حساب جديد ← أكمل البيانات ← ادخل بحساب المالك ← `#admin` ← قبول ← 🎁 إهداء VIP.
- للرجوع لحالة نظيفة: من أدوات المطور امسح localStorage للموقع.
- `python tools\preview\serve.py --live`: يستخدم Supabase الحقيقي، **يعني بيانات الإنتاج**. لا تستخدمه إلا بحساب تجريبي.

الاختبارات:
```powershell
pip install pytest playwright ; python -m playwright install chromium
python -m pytest tests\e2e -q                 # 82 اختبار
cd tests\db ; npm install ; node profiles_guard.test.mjs   # حماية الاشتراكات (PostgreSQL معزول)
```
