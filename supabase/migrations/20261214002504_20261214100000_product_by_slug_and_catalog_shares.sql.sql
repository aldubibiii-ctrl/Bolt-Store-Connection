/*
# Product detail RPC and secure shareable catalog links

- Adds a public-safe product detail RPC by slug or UUID.
- Adds token-scoped access to a single shared catalog; public callers never receive
  unrestricted access to catalog_shares rows or other share tokens.
- Restricts catalog-share table access and mutations to administrators.
- Fixes wholesale visibility: has_any_admin() only indicates that an owner account
  exists and MUST NOT be used to authorize wholesale-price disclosure.
*/

-- Correct the authorization predicate used by both catalog product RPCs.
-- has_any_admin() is a setup-state check, not a current-user authorization check.
CREATE OR REPLACE FUNCTION public.can_see_wholesale()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT public.is_admin() OR public.is_approved_merchant();
$$;

REVOKE EXECUTE ON FUNCTION public.can_see_wholesale() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_see_wholesale() TO authenticated;

-- Share rows must never be readable as a public table.
CREATE TABLE IF NOT EXISTS public.catalog_shares (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token text NOT NULL UNIQUE,
  title text,
  product_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  user_id uuid DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz
);

ALTER TABLE public.catalog_shares ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "catalog_shares_read_by_token" ON public.catalog_shares;
DROP POLICY IF EXISTS "catalog_shares_admin_select" ON public.catalog_shares;
DROP POLICY IF EXISTS "catalog_shares_insert_admin" ON public.catalog_shares;
DROP POLICY IF EXISTS "catalog_shares_update_admin" ON public.catalog_shares;
DROP POLICY IF EXISTS "catalog_shares_delete_admin" ON public.catalog_shares;

CREATE POLICY "catalog_shares_admin_select" ON public.catalog_shares
FOR SELECT TO authenticated
USING (public.is_admin());

CREATE POLICY "catalog_shares_insert_admin" ON public.catalog_shares
FOR INSERT TO authenticated
WITH CHECK (public.is_admin());

CREATE POLICY "catalog_shares_update_admin" ON public.catalog_shares
FOR UPDATE TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "catalog_shares_delete_admin" ON public.catalog_shares
FOR DELETE TO authenticated
USING (public.is_admin());

REVOKE ALL ON public.catalog_shares FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.catalog_shares TO authenticated;

-- A caller can retrieve only the share matching the supplied high-entropy token.
-- Expired links and malformed tokens return no rows.
DROP FUNCTION IF EXISTS public.get_catalog_share_by_token(text);

CREATE OR REPLACE FUNCTION public.get_catalog_share_by_token(p_token text)
RETURNS TABLE (
  title text,
  product_ids jsonb,
  expires_at timestamptz
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT s.title, s.product_ids, s.expires_at
  FROM public.catalog_shares AS s
  WHERE p_token IS NOT NULL
    AND length(p_token) BETWEEN 32 AND 128
    AND p_token ~ '^[A-Za-z0-9_-]+$'
    AND s.token = p_token
    AND (s.expires_at IS NULL OR s.expires_at > now())
  LIMIT 1;
$$;

REVOKE EXECUTE ON FUNCTION public.get_catalog_share_by_token(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_catalog_share_by_token(text) TO anon, authenticated;

-- Return one published product by slug or UUID, with wholesale fields masked
-- unless the current caller is an administrator or approved merchant.
DROP FUNCTION IF EXISTS public.get_product_by_slug(text);

CREATE OR REPLACE FUNCTION public.get_product_by_slug(p_slug text)
RETURNS TABLE (
  id uuid, sku text, slug text, name_ar text, name_en text,
  desc_ar text, desc_en text,
  category_id uuid, subcategory_id uuid,
  price numeric, compare_at_price numeric,
  fixed_currency text, fixed_price numeric,
  stock integer, is_available boolean,
  brand text, manufacturer text, compatible_models text,
  specs jsonb, images jsonb,
  source_url text, vehicle_make text, vehicle_model text, vehicle_year text,
  status text, is_sample boolean, sales_count integer,
  created_at timestamptz, updated_at timestamptz,
  wholesale_price numeric, carton_price numeric, dozen_price numeric, bulk_price numeric,
  moq integer, sale_unit text, bulk_tiers jsonb
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT
    p.id, p.sku, p.slug, p.name_ar, p.name_en,
    p.desc_ar, p.desc_en,
    p.category_id, p.subcategory_id,
    p.price, p.compare_at_price,
    p.fixed_currency, p.fixed_price,
    p.stock, p.is_available,
    p.brand, p.manufacturer, p.compatible_models,
    p.specs, p.images,
    p.source_url, p.vehicle_make, p.vehicle_model, p.vehicle_year,
    p.status, p.is_sample, p.sales_count,
    p.created_at, p.updated_at,
    CASE WHEN public.can_see_wholesale() THEN p.wholesale_price END,
    CASE WHEN public.can_see_wholesale() THEN p.carton_price END,
    CASE WHEN public.can_see_wholesale() THEN p.dozen_price END,
    CASE WHEN public.can_see_wholesale() THEN p.bulk_price END,
    CASE WHEN public.can_see_wholesale() THEN p.moq END,
    CASE WHEN public.can_see_wholesale() THEN p.sale_unit ELSE 'piece' END,
    CASE WHEN public.can_see_wholesale() THEN p.bulk_tiers ELSE '[]'::jsonb END
  FROM public.products AS p
  WHERE p_slug IS NOT NULL
    AND length(p_slug) BETWEEN 1 AND 200
    AND p.status = 'published'
    AND (p.slug = p_slug OR p.id::text = p_slug)
  LIMIT 1;
$$;

REVOKE EXECUTE ON FUNCTION public.get_product_by_slug(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_product_by_slug(text) TO anon, authenticated;
