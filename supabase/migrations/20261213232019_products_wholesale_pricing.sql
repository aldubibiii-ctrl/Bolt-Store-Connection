/*
# المرحلة 4: أسعار الجملة على المنتجات + دالة كتالوج محمية

1. الغرض
- إضافة أعمدة أسعار الجملة المرنة لكل منتج (مخزّنة بالدولار أساساً):
  wholesale_price (القطعة), carton_price (الكرتون), dozen_price (الدستة), bulk_price (الكمية الكبيرة),
  moq (الحد الأدنى للطلب), sale_unit (وحدة البيع), bulk_tiers (نطاقات خصم الكميات JSONB).
- إضافة دالة أمنية `get_products_for_catalog` تعيد المنتجات مع أعمدة أسعار الجملة
  فقط للتاجر المعتمد أو الإدارة — حماية أسعار التجار من التسرب للزوار من طرف الخادم،
  وليس مجرد إخفاء في الواجهة.

2. أعمدة جديدة على `products` (إضافة فقط — لا حذف ولا تغيير أنواع)
- wholesale_price numeric(12,2) — سعر الجملة للقطعة بالدولار
- carton_price numeric(12,2) — سعر الكرتون بالدولار
- dozen_price numeric(12,2) — سعر الدستة بالدولار
- bulk_price numeric(12,2) — سعر الكمية الكبيرة بالدولار
- moq integer — الحد الأدنى للطلب
- sale_unit text not null default 'piece' — وحدة البيع (piece|carton|dozen|bulk)
- bulk_tiers jsonb not null default '[]' — نطاقات خصم [{min_qty, unit_price}]

ملاحظة عن مخطط products القائم: أعمدة الوصف هي desc_ar/desc_en (ليست description_ar/description_en)
وهناك عمود status بدل is_published، و images jsonb بدل image_url. الدوال أدناه تستخدم المخطط الفعلي.

3. الدوال الجديدة
- `can_see_wholesale()`: SECURITY DEFINER — true للتاجر المعتمد أو الإدارة.
- `get_products_for_catalog(p_category_id, p_subcategory_id, p_search, p_limit, p_offset)`:
  SECURITY DEFINER — كتالوج محمي؛ أعمدة أسعار الجملة تُعاد NULL/[] لغير المعتمد.

4. الأمان
- لا سياسات جديدة على products (سياستها القائمة كما هي).
- الدالة get_products_for_catalog تُمنح EXECUTE لـ anon وauthenticated (مستخدمة في الواجهة العامة)
  لكن أعمدة الجملة مشروطة بـ is_approved_merchant()/has_any_admin() داخل الدالة نفسها.
- الدوال idempotent (CREATE OR REPLACE) — الهجرة آمنة لإعادة التشغيل.
*/

-- ============ 1) أعمدة أسعار الجملة ============
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema='public' AND table_name='products' AND column_name='wholesale_price') THEN
    ALTER TABLE products ADD COLUMN wholesale_price numeric(12,2);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema='public' AND table_name='products' AND column_name='carton_price') THEN
    ALTER TABLE products ADD COLUMN carton_price numeric(12,2);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema='public' AND table_name='products' AND column_name='dozen_price') THEN
    ALTER TABLE products ADD COLUMN dozen_price numeric(12,2);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema='public' AND table_name='products' AND column_name='bulk_price') THEN
    ALTER TABLE products ADD COLUMN bulk_price numeric(12,2);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema='public' AND table_name='products' AND column_name='moq') THEN
    ALTER TABLE products ADD COLUMN moq integer;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema='public' AND table_name='products' AND column_name='sale_unit') THEN
    ALTER TABLE products ADD COLUMN sale_unit text NOT NULL DEFAULT 'piece';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema='public' AND table_name='products' AND column_name='bulk_tiers') THEN
    ALTER TABLE products ADD COLUMN bulk_tiers jsonb NOT NULL DEFAULT '[]'::jsonb;
  END IF;
END $$;

-- ============ 2) can_see_wholesale ============
CREATE OR REPLACE FUNCTION can_see_wholesale()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT has_any_admin() OR is_approved_merchant();
$$;

REVOKE EXECUTE ON FUNCTION can_see_wholesale() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION can_see_wholesale() TO authenticated;

-- ============ 3) كتالوج محمي ============
CREATE OR REPLACE FUNCTION get_products_for_catalog(
  p_category_id uuid DEFAULT NULL,
  p_subcategory_id uuid DEFAULT NULL,
  p_search text DEFAULT NULL,
  p_limit integer DEFAULT 60,
  p_offset integer DEFAULT 0
)
RETURNS TABLE (
  id uuid,
  sku text,
  slug text,
  name_ar text,
  name_en text,
  desc_ar text,
  desc_en text,
  category_id uuid,
  subcategory_id uuid,
  price numeric,
  compare_at_price numeric,
  fixed_currency text,
  fixed_price numeric,
  stock integer,
  is_available boolean,
  brand text,
  manufacturer text,
  compatible_models text,
  specs jsonb,
  images jsonb,
  status text,
  sales_count integer,
  created_at timestamptz,
  wholesale_price numeric,
  carton_price numeric,
  dozen_price numeric,
  bulk_price numeric,
  moq integer,
  sale_unit text,
  bulk_tiers jsonb
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT
    p.id, p.sku, p.slug, p.name_ar, p.name_en, p.desc_ar, p.desc_en,
    p.category_id, p.subcategory_id, p.price, p.compare_at_price,
    p.fixed_currency, p.fixed_price, p.stock, p.is_available,
    p.brand, p.manufacturer, p.compatible_models, p.specs, p.images,
    p.status, p.sales_count, p.created_at,
    CASE WHEN can_see_wholesale() THEN p.wholesale_price END,
    CASE WHEN can_see_wholesale() THEN p.carton_price END,
    CASE WHEN can_see_wholesale() THEN p.dozen_price END,
    CASE WHEN can_see_wholesale() THEN p.bulk_price END,
    CASE WHEN can_see_wholesale() THEN p.moq END,
    CASE WHEN can_see_wholesale() THEN p.sale_unit ELSE 'piece' END,
    CASE WHEN can_see_wholesale() THEN p.bulk_tiers ELSE '[]'::jsonb END
  FROM products p
  WHERE p.status = 'published'
    AND (p_category_id IS NULL OR p.category_id = p_category_id)
    AND (p_subcategory_id IS NULL OR p.subcategory_id = p_subcategory_id)
    AND (p_search IS NULL OR p_search = ''
         OR p.name_ar ILIKE '%' || p_search || '%'
         OR p.name_en ILIKE '%' || p_search || '%'
         OR p.sku ILIKE '%' || p_search || '%')
  ORDER BY p.created_at DESC
  LIMIT GREATEST(1, LEAST(p_limit, 200))
  OFFSET GREATEST(0, p_offset)
$$;

REVOKE EXECUTE ON FUNCTION get_products_for_catalog(uuid, uuid, text, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION get_products_for_catalog(uuid, uuid, text, integer, integer) TO anon, authenticated;