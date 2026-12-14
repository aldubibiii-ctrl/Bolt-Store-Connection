/*
# Expand store: 10 categories, updated currencies (Sanaa/Aden rates), hero sliders, vehicle fitment

1. Schema Changes
- `currencies`: add `updated_at` timestamptz column (defaults to now).
- `products`: add `source_url` text (link to original catalog listing), `vehicle_make`,
  `vehicle_model`, `vehicle_year` text columns for the "choose your car" feature.
- New table `hero_sliders` (title_ar, title_en, subtitle_ar, subtitle_en, image_url, cta_label_ar,
  cta_label_en, link_url, sort_order, is_active) — content managed from admin.

2. Data Changes
- Add 5 categories (6th-10th): stickers & lines, entertainment & screens, safety & offroad,
  parts by brand/model, and accessories. Total: 10 categories including the 5 existing ones.
- Rename currency codes: YER_OLD → YER-S (Sanaa market, 533 YER-S/USD),
  YER_NEW → YER-A (Aden market, 1571 YER-A/USD).
- Exchange rates are stored as units per 1 USD. SAR is set to 533 / 140.2 = 3.801712,
  making 1 SAR equivalent to approximately 140.2 YER-S. Reference values dated 2026-12-05.

3. Security
- RLS on hero_sliders: public read for active rows, admin write (same model as categories).
*/

ALTER TABLE public.currencies ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS source_url text;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS vehicle_make text;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS vehicle_model text;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS vehicle_year text;

CREATE TABLE IF NOT EXISTS public.hero_sliders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title_ar text NOT NULL,
  title_en text NOT NULL,
  subtitle_ar text,
  subtitle_en text,
  image_url text NOT NULL,
  cta_label_ar text NOT NULL DEFAULT 'اكتشف المنتجات',
  cta_label_en text NOT NULL DEFAULT 'Discover Products',
  link_url text NOT NULL DEFAULT '/products',
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.hero_sliders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "hero_sliders_public_read" ON public.hero_sliders;
CREATE POLICY "hero_sliders_public_read" ON public.hero_sliders FOR SELECT
TO anon, authenticated USING (is_active = true OR public.is_admin());
DROP POLICY IF EXISTS "hero_sliders_admin_insert" ON public.hero_sliders;
CREATE POLICY "hero_sliders_admin_insert" ON public.hero_sliders FOR INSERT
TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "hero_sliders_admin_update" ON public.hero_sliders;
CREATE POLICY "hero_sliders_admin_update" ON public.hero_sliders FOR UPDATE
TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "hero_sliders_admin_delete" ON public.hero_sliders;
CREATE POLICY "hero_sliders_admin_delete" ON public.hero_sliders FOR DELETE
TO authenticated USING (public.is_admin());

GRANT SELECT ON public.hero_sliders TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.hero_sliders TO authenticated;

-- Add the five new categories as categories 6-10
INSERT INTO public.categories (slug, name_ar, name_en, image_url, sort_order) VALUES
('stickers', 'الخطوط والاستيكرات', 'Stickers & Lines', 'https://images.pexels.com/photos/39779122/pexels-photo-39779122.jpeg?auto=compress&cs=tinysrgb&w=1200', 6),
('entertainment', 'الترفيه والشاشات', 'Entertainment & Screens', 'https://images.pexels.com/photos/9703059/pexels-photo-9703059.jpeg?auto=compress&cs=tinysrgb&w=1200', 7),
('safety', 'الأمان ومستلزمات الرحلات', 'Safety & Trip Supplies', 'https://images.pexels.com/photos/17716167/pexels-photo-17716167.jpeg?auto=compress&cs=tinysrgb&w=1200', 8),
('parts-by-model', 'قطع حسب ماركة السيارة', 'Parts by Make & Model', 'https://images.pexels.com/photos/13010626/pexels-photo-13010626.jpeg?auto=compress&cs=tinysrgb&w=1200', 9),
('accessories', 'إكسسوارات السيارات', 'Car Accessories', 'https://images.pexels.com/photos/9513509/pexels-photo-9513509.jpeg?auto=compress&cs=tinysrgb&w=1200', 10)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.subcategories (category_id, slug, name_ar, name_en, sort_order)
SELECT c.id, v.slug, v.name_ar, v.name_en, v.sort_order
FROM public.categories c
JOIN (VALUES
  ('stickers','car-lines','خطوط السيارات','Car Lines',1),
  ('stickers','stickers-decals','الاستيكرات والملصقات','Stickers & Decals',2),
  ('stickers','thermal-printing','منتجات الطباعة الحرارية','Thermal Printing',3),
  ('entertainment','car-screens','شاشات السيارات','Car Screens',1),
  ('entertainment','audio-systems','أنظمة الصوت','Audio Systems',2),
  ('entertainment','electronics','الأنظمة الإلكترونية','Electronics',3),
  ('safety','safety-equipment','مستلزمات الأمان','Safety Equipment',1),
  ('safety','trip-supplies','مستلزمات الرحلات والبر','Trip & Desert Supplies',2),
  ('safety','dash-cams','كاميرات المراقبة','Dash Cams',3),
  ('parts-by-model','toyota-parts','قطع تويوتا','Toyota Parts',1),
  ('parts-by-model','nissan-parts','قطع نيسان','Nissan Parts',2),
  ('parts-by-model','hyundai-parts','قطع هيونداي','Hyundai Parts',3),
  ('parts-by-model','ford-parts','قطع فورد','Ford Parts',4),
  ('parts-by-model','chevrolet-parts','قطع شيفروليه','Chevrolet Parts',5)
) AS v(cat, slug, name_ar, name_en, sort_order) ON v.cat = c.slug
ON CONFLICT (slug) DO NOTHING;

-- Rename the existing currency codes and apply reference exchange rates.
-- The rates column stores units of each currency per 1 USD.
UPDATE public.currencies
SET code = 'YER-S'
WHERE code = 'YER_OLD';

UPDATE public.currencies
SET code = 'YER-A'
WHERE code = 'YER_NEW';

UPDATE public.currencies
SET rate = 533,
    name_ar = 'الريال اليمني القديم (سوق صنعاء)',
    name_en = 'Yemeni Rial - Old (Sanaa)',
    symbol = 'ر.ع ق',
    updated_at = now()
WHERE code = 'YER-S';

UPDATE public.currencies
SET rate = 1571,
    name_ar = 'الريال اليمني الجديد (سوق عدن)',
    name_en = 'Yemeni Rial - New (Aden)',
    symbol = 'ر.ع ج',
    updated_at = now()
WHERE code = 'YER-A';

UPDATE public.currencies
SET rate = 3.801712,
    updated_at = now()
WHERE code = 'SAR';
