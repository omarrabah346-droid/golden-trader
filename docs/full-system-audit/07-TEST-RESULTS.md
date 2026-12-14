# 07 · نتائج الاختبارات

## الأداة
- **Playwright 1.63 (Python) + pytest 9**، على Chromium 158 (headless).
- الملف: `tests/e2e/test_vexora.py` (73 حالة).
- **عزل كامل:**
  - خادم محلي يقدّم ملفات المستودع.
  - كل طلبات `*.supabase.co` يرد عليها Mock محلي: الزائر يأخذ 401 على دوال البروكر مثل الإنتاج.
  - كل الخدمات الخارجية (Fonts وGabster وMeta وTradingView) محجوبة.
  - لا رسائل تيليجرام، ولا بريد، ولا معاملات.
- **وضع Demo:** حجب `vx-supabase.js` يشغّل الـ backend التجريبي المدمج في `app.js` (localStorage)، فنختبر الأدوار بدون قاعدة حقيقية.

## التشغيل
```bash
pip install pytest playwright && python -m playwright install chromium
python -m pytest tests/e2e -q
# متصفحات إضافية:
VX_BROWSERS=chromium,firefox,webkit python -m pytest tests/e2e -q
# تشغيل نفس الاختبارات على نسخة أخرى (مثلاً main) للمقارنة:
VX_ROOT=/path/to/main-checkout python -m pytest tests/e2e -q
```

## الملخص

| | قبل (`main` 85732c9) | بعد (الفرع) |
|---|---|---|
| ناجح | 50 | **73** |
| فاشل | **23** | **0** |
| المدة | 193 ثانية | 96 ثانية |

## التفاصيل

| الاختبار | الحالات | قبل (main) | بعد (الفرع) |
|---|---|---|---|
| `test_visitor_no_401_and_no_console_errors` | 1 | 0/1 ❌ | 1/1 ✅ |
| `test_app_standards_mode` | 1 | 0/1 ❌ | 1/1 ✅ |
| `test_heavy_studio_scripts_lazy` | 1 | 0/1 ❌ | 1/1 ✅ |
| `test_academy_redirect_keeps_query_and_hash` | 1 | 0/1 ❌ | 1/1 ✅ |
| `test_ref_survives_home_to_signup` | 1 | 0/1 ❌ | 1/1 ✅ |
| `test_signup_hash_keeps_query_and_shows_form` | 1 | 0/1 ❌ | 1/1 ✅ |
| `test_join_now_button_inside_app_opens_signup` | 1 | 0/1 ❌ | 1/1 ✅ |
| `test_signup_validation_and_no_double_submit` | 1 | 0/1 ❌ | 1/1 ✅ |
| `test_forgot_password_single_request` | 1 | 0/1 ❌ | 1/1 ✅ |
| `test_verify_initial_state_not_invalid` | 1 | 0/1 ❌ | 1/1 ✅ |
| `test_verify_bad_format` | 1 | 0/1 ❌ | 1/1 ✅ |
| `test_verify_valid_badge` | 1 | 1/1 ✅ | 1/1 ✅ |
| `test_verify_valid_cert_vx_and_ab` | 1 | 1/1 ✅ | 1/1 ✅ |
| `test_verify_not_found` | 1 | 1/1 ✅ | 1/1 ✅ |
| `test_verify_network_error` | 1 | 0/1 ❌ | 1/1 ✅ |
| `test_verify_revoked_and_expired` | 1 | 0/1 ❌ | 1/1 ✅ |
| `test_verify_holder_only_minimal_data` | 1 | 1/1 ✅ | 1/1 ✅ |
| `test_sponsors_respects_platform_arabic` | 1 | 0/1 ❌ | 1/1 ✅ |
| `test_sponsors_default_arabic_even_with_english_browser` | 1 | 0/1 ❌ | 1/1 ✅ |
| `test_consent_fits_small_phones` | 3 | 3/3 ✅ | 3/3 ✅ |
| `test_consent_reject_is_respected` | 1 | 1/1 ✅ | 1/1 ✅ |
| `test_clips_empty_list_no_crash` | 1 | 0/1 ❌ | 1/1 ✅ |
| `test_no_horizontal_scroll_and_no_js_errors` | 48 | 42/48 ❌ | 48/48 ✅ |
| `test_demo_signup_first_user_admin_then_member_pending` | 1 | 0/1 ❌ | 1/1 ✅ |

**الحالات الفاشلة قبل الإصلاح (23):**

- `test_visitor_no_401_and_no_console_errors[chromium]`
- `test_app_standards_mode[chromium]`
- `test_heavy_studio_scripts_lazy[chromium]`
- `test_academy_redirect_keeps_query_and_hash[chromium]`
- `test_ref_survives_home_to_signup[chromium]`
- `test_signup_hash_keeps_query_and_shows_form[chromium]`
- `test_join_now_button_inside_app_opens_signup[chromium]`
- `test_signup_validation_and_no_double_submit[chromium]`
- `test_forgot_password_single_request[chromium]`
- `test_verify_initial_state_not_invalid[chromium]`
- `test_verify_bad_format[chromium]`
- `test_verify_network_error[chromium]`
- `test_verify_revoked_and_expired[chromium]`
- `test_sponsors_respects_platform_arabic[chromium]`
- `test_sponsors_default_arabic_even_with_english_browser[chromium]`
- `test_clips_empty_list_no_crash[chromium]`
- `test_no_horizontal_scroll_and_no_js_errors[chromium-320-app.html]`
- `test_no_horizontal_scroll_and_no_js_errors[chromium-320-partners.html]`
- `test_no_horizontal_scroll_and_no_js_errors[chromium-390-app.html]`
- `test_no_horizontal_scroll_and_no_js_errors[chromium-390-partners.html]`
- `test_no_horizontal_scroll_and_no_js_errors[chromium-768-app.html]`
- `test_no_horizontal_scroll_and_no_js_errors[chromium-1440-app.html]`
- `test_demo_signup_first_user_admin_then_member_pending[chromium]`

> اختبار الأدوار في وضع Demo فشل على `main` لأن تبويب «حساب جديد» ما كان ينفتح عبر `#signup` بعد تسجيل الخروج وإعادة التحميل. نفس سبب VX-04.

## الأدوار المختبرة

| الدور | الحالة | الطريقة |
|---|---|---|
| زائر | ✅ | كل الصفحات العامة + app بدون جلسة |
| مستخدم جديد | ✅ | تسجيل فعلي في وضع Demo → بطاقة «المنصة مقفلة» |
| مالك/مدير | ✅ | أول حساب في Demo = admin، وفتح 42 قسماً منها growth/viral و marketing-ai و ops و bi و crm و compliance |
| مجاني / طالب / VIP / منتهي / مدى الحياة / شريك / موظف | 🔍 | تحتاج حسابات اختبار بقاعدة Supabase معزولة (Branch أو مشروع staging). الـ Demo ما يحاكي هذي الخطط |

## جولة الأقسام (وضع Demo، مالك)
- **42 قسماً على 1366px:** صفر أخطاء JS بعد إصلاح الشارت. قبل الإصلاح: `#chart` رمى `TradingView is not defined`.
- **42 قسماً على 390px:** صفر أخطاء، وبدون تمرير أفقي فعلي.
- النتائج الخام: `evidence/sweep/sweep_1366.json` و`sweep_390.json`.

## متصفحات
- Chromium ✅
- Firefox / WebKit 🔍: غير مثبتة في بيئة الفحص. الاختبارات جاهزة لها.

> **قاعدة متبعة:** ما اعتبرنا أي اختبار ناجحاً بدون ما يُنفَّذ فعلياً. ملفات JUnit الأصلية في `evidence/tests/`.
