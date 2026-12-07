# رسالة رسمية إلى Twelve Data — طلب ترخيص لمنصة تعليمية

**الغرض:** خطة Basic المجانية في Twelve Data مخصّصة للتقييم وغير مرخّصة للاستخدام التجاري. هذه الرسالة تطلب كتابياً ترخيصاً مجانياً أو إذناً خاصاً لمنصة تعليمية، وهي لا تستبدل الترخيص: ذكر المصدر وحده لا يعطي حق الاستخدام التجاري.

**كيف ترسلها:** من بريد الشركة الرسمي إلى بريد الدعم/المبيعات المذكور في صفحة التواصل على موقع Twelve Data
(راجع https://twelvedata.com/contact قبل الإرسال لأن العنوان قد يتغيّر). احتفظ بالرد كتابياً وبتاريخه.
املأ الأقواس `[ ]` ببياناتك الحقيقية فقط، ولا تضف أرقاماً لا تملك دليلاً عليها.

---

**Subject:** Licensing request: free or educational licence for VEXORA trading-education platform

Hello Twelve Data team,

I am the owner of VEXORA (https://albashafx.com), an Arabic-language trading-education and market-analysis platform for registered members. I am writing to ask for permission, or the right licence, to use your market data legally in our product.

**How we would use the data**
- Display of price charts and indicator calculations to logged-in members, for educational and analytical purposes.
- All requests go through our own server-side service, so the API key is never exposed to browsers.
- A shared cache and per-user rate limiting keep our usage within your published limits (currently the Basic plan: 8 requests per minute, 800 per day). We do not resell, redistribute or provide a bulk data feed.
- We would show attribution to Twelve Data wherever its data appears.

**Current situation (full disclosure)**
We have been evaluating the service on the free Basic plan. We understand that plan is not licensed for commercial use, and we want to make our use compliant before expanding. Our platform has paid memberships, so we want to be clear about this.

**What we are asking**
1. Is there a free, educational or startup licence that permits displaying your data to our members inside a subscription-based educational platform?
2. If not, what is the lowest-cost licence that covers this use, and what are the redistribution and display terms?
3. Please confirm in writing what attribution you require.

Platform details: [اسم الشركة/المالك القانوني], [الدولة], [عدد الأعضاء الفعلي إن رغبت بذكره], contact: [البريد الرسمي].

Thank you for your time. I would be glad to provide any further information about our architecture or usage.

Kind regards,
[الاسم]
Founder, VEXORA — https://albashafx.com

---

## بعد الرد
- **موافقة مكتوبة:** نفعّل فرع `security-td-proxy` (الخطوات في `security/DEPLOY_TD_PROXY.md`) ونضيف سطر ذكر المصدر.
- **رفض أو لا رد خلال 14 يوماً:** نتحوّل إلى مصدر مرخّص (راجع `security/DATA_SOURCES_LEGAL.md`) أو نقتصر على أدوات العرض المرخّصة. لا نغيّر شيئاً في الموقع قبل قرارك.
