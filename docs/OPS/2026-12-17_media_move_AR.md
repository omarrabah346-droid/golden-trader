# نقل صور البانر والمؤشر من Supabase Storage إلى GitHub Pages (2026-12-17)

**السبب:** المنظمة تجاوزت حصة Cached Egress بالشهر السابق (5.59 GB من 5 GB)، والآن بفترة سماح لحد 2027-01-03. فترة السماح ما تتكرر، فأي ملف ينحمّل لكل زائر لازم يطلع من Supabase.

**اللي تغيّر:**

| المكان | قبل | بعد |
|---|---|---|
| `announcements` (arena_new_era، بانر الصفحة الرئيسية) | `storage/.../campaign/VEXORA_ARENA_5000_1200.jpg` (220KB) | `albashafx.com/media/campaign-arena.webp` (145KB) |
| `news_articles` (نفس الصورة) | نفسه | نفسه |
| `site_info.vx_indicators` | `storage/.../media/ind/1794838809366-9aihma.jpg` و `…1795088106358-vum4rr.jpg` | `albashafx.com/media/ind-9aihma.webp` و `ind-vum4rr.webp` |

- الأصول بالتخزين **ما انحذفت**.
- القيم القديمة محفوظة بـ `public.vx_migration_backup` (mig = `20261217_media`، 3 صفوف).

**التحقق:**
- الصور الثلاث تفتح من الموقع (200، image/webp).
- ما بقى أي رابط Storage بالإعلانات أو الأخبار أو محتوى الموقع.
- ما في مشغّلات تعيد النشر بالتليجرام. الموجود بس سجل تدقيق على `site_info`.

**التراجع:**
```sql
update public.announcements a set img_url = (b.def::jsonb->>'img_url') from public.vx_migration_backup b where b.mig='20261217_media' and b.obj = 'announcements:' || a.slug;
update public.news_articles set image_url = 'https://rczvkpzxkwxzoivyiblo.supabase.co/storage/v1/object/public/campaign/VEXORA_ARENA_5000_1200.jpg' where image_url = 'https://albashafx.com/media/campaign-arena.webp';
update public.site_info s set value = b.def from public.vx_migration_backup b where b.mig='20261217_media' and b.obj = 'site_info:vx_indicators' and s.key = 'vx_indicators';
```

**الاستهلاك وقت التغيير:**
- الشهر الحالي (2026-12-09 → 2027-01-09): Cached Egress ‏0.011 GB من 5، والباقي كله تحت 40%.
- المتابعة أسبوعية لحد 2027-01-09.
