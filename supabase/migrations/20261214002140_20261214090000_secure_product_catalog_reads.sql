/*
# Secure product catalog reads and admin product access

1. Purpose
- Close the wholesale-price exposure caused by direct SELECT access to the products table.
- Return only published products to the public catalog and reveal wholesale fields only to approved merchants or administrators.
- Provide an administrator-only reader so product management continues without broad wholesale access.

2. Modified table
- `products`: browser SELECT privileges are narrowed to non-sensitive product columns.
- Wholesale columns (`wholesale_price`, `carton_price`, `dozen_price`, `bulk_price`, `moq`, `sale_unit`, `bulk_tiers`) are no longer directly selectable by `anon` or `authenticated`.
- Existing rows, columns, and write policies are preserved.

3. Functions
- `get_products_for_catalog`: public reader for published products with server-side price masking.
- `get_admin_products`: administrator-only reader returning complete product records.

4. Security
- Public and signed-in browsers cannot read wholesale columns through a crafted table query.
- Wholesale fields are returned only by a function that evaluates the current session.
- The admin reader rejects non-admin callers.

5. Compatibility
- Idempotent and additive. No product data is deleted or changed.
*/

DROP FUNCTION IF EXISTS public.get_products_for_catalog(uuid, uuid, text, integer, integer);

CREATE OR REPLACE FUNCTION public.get_products_for_catalog(
  p_category_id uuid DEFAULT NULL,
  p_subcategory_id uuid DEFAULT NULL,
  p_search text DEFAULT NULL,
  p_limit integer DEFAULT 60,
  p_offset integer DEFAULT 0
)
RETURNS TABLE (
  id uuid, sku text, slug text, name_ar text, name_en text,
  desc_ar text, desc_en text, category_id uuid, subcategory_id uuid,
  price numeric, compare_at_price numeric, fixed_currency text, fixed_price numeric,
  stock integer, is_available boolean, brand text, manufacturer text,
  compatible_models text, specs jsonb, images jsonb, source_url text,
  vehicle_make text, vehicle_model text, vehicle_year text, status text,
  is_sample boolean, sales_count integer, created_at timestamptz, updated_at timestamptz,
  wholesale_price numeric, carton_price numeric, dozen_price numeric, bulk_price numeric,
  moq integer, sale_unit text, bulk_tiers jsonb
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
    p.source_url, p.vehicle_make, p.vehicle_model, p.vehicle_year,
    p.status, p.is_sample, p.sales_count, p.created_at, p.updated_at,
    CASE WHEN public.can_see_wholesale() THEN p.wholesale_price END,
    CASE WHEN public.can_see_wholesale() THEN p.carton_price END,
    CASE WHEN public.can_see_wholesale() THEN p.dozen_price END,
    CASE WHEN public.can_see_wholesale() THEN p.bulk_price END,
    CASE WHEN public.can_see_wholesale() THEN p.moq END,
    CASE WHEN public.can_see_wholesale() THEN p.sale_unit ELSE 'piece' END,
    CASE WHEN public.can_see_wholesale() THEN p.bulk_tiers ELSE '[]'::jsonb END
  FROM public.products p
  WHERE p.status = 'published'
    AND (p_category_id IS NULL OR p.category_id = p_category_id)
    AND (p_subcategory_id IS NULL OR p.subcategory_id = p_subcategory_id)
    AND (p_search IS NULL OR p_search = ''
      OR p.name_ar ILIKE '%' || p_search || '%'
      OR p.name_en ILIKE '%' || p_search || '%'
      OR p.sku ILIKE '%' || p_search || '%')
  ORDER BY p.created_at DESC
  LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 60), 200))
  OFFSET GREATEST(0, COALESCE(p_offset, 0));
$$;

CREATE OR REPLACE FUNCTION public.get_admin_products(
  p_limit integer DEFAULT 500,
  p_offset integer DEFAULT 0
)
RETURNS TABLE (
  id uuid, sku text, slug text, name_ar text, name_en text,
  desc_ar text, desc_en text, category_id uuid, subcategory_id uuid,
  price numeric, compare_at_price numeric, fixed_currency text, fixed_price numeric,
  stock integer, is_available boolean, brand text, manufacturer text,
  compatible_models text, specs jsonb, images jsonb, source_url text,
  vehicle_make text, vehicle_model text, vehicle_year text, status text,
  is_sample boolean, sales_count integer, created_at timestamptz, updated_at timestamptz,
  wholesale_price numeric, carton_price numeric, dozen_price numeric, bulk_price numeric,
  moq integer, sale_unit text, bulk_tiers jsonb
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  RETURN QUERY
  SELECT
    p.id, p.sku, p.slug, p.name_ar, p.name_en, p.desc_ar, p.desc_en,
    p.category_id, p.subcategory_id, p.price, p.compare_at_price,
    p.fixed_currency, p.fixed_price, p.stock, p.is_available,
    p.brand, p.manufacturer, p.compatible_models, p.specs, p.images,
    p.source_url, p.vehicle_make, p.vehicle_model, p.vehicle_year,
    p.status, p.is_sample, p.sales_count, p.created_at, p.updated_at,
    p.wholesale_price, p.carton_price, p.dozen_price, p.bulk_price,
    p.moq, p.sale_unit, p.bulk_tiers
  FROM public.products p
  ORDER BY p.created_at DESC
  LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 500), 1000))
  OFFSET GREATEST(0, COALESCE(p_offset, 0));
END;
$$;

REVOKE SELECT ON public.products FROM anon, authenticated;
GRANT SELECT (
  id, sku, slug, name_ar, name_en, desc_ar, desc_en,
  category_id, subcategory_id, price, compare_at_price,
  fixed_currency, fixed_price, stock, is_available, brand,
  manufacturer, compatible_models, specs, images, source_url,
  vehicle_make, vehicle_model, vehicle_year, status, is_sample,
  sales_count, created_at, updated_at
) ON public.products TO anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.get_products_for_catalog(uuid, uuid, text, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_products_for_catalog(uuid, uuid, text, integer, integer) TO anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.get_admin_products(integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_products(integer, integer) TO authenticated;
