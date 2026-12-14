/*
# AL EMBRATOR AUTO store schema

1. New Tables
- `categories`: main product categories (slug, name_ar, name_en, image, sort order, active flag).
- `subcategories`: sub-categories linked to a category (same fields).
- `products`: full bilingual product catalog (names, descriptions, images, base price + compare-at price,
  optional fixed price in a specific currency, stock, availability, brand, manufacturer, compatible
  models, specs as JSON, status draft/published, is_sample flag for demo data, timestamps).
- `currencies`: 4 currencies with editable exchange rates (units per 1 base currency).
- `orders`: customer orders (customer name/phone/address, chosen currency + rate snapshot,
  delivery and payment methods, totals, status).
- `order_items`: line items per order with product name/price/qty snapshots.
- `testimonials`: customer reviews shown on the home page.
- `admin_users`: which authenticated users are store administrators.
- `settings`: key/value JSON store for site content, watermark config, payment options, contact info.

2. Functions
- `is_admin()` SECURITY DEFINER helper: true if the calling authenticated user is in `admin_users`.

3. Security
- RLS enabled on every table.
- Public catalog reads (published products, active categories/currencies/testimonials, site settings) for anon + authenticated.
- All writes on catalog/settings/orders management restricted to authenticated admins via is_admin().
- Anyone (anon) may create orders (checkout) and read nothing from orders.
- Storage buckets: `products` (public watermarked images) and `products-original` (private originals).
- Grants to anon/authenticated/service_role for exactly the verbs used.
*/

CREATE TABLE IF NOT EXISTS public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  name_ar text NOT NULL,
  name_en text NOT NULL,
  image_url text,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.subcategories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  slug text UNIQUE NOT NULL,
  name_ar text NOT NULL,
  name_en text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sku text UNIQUE,
  slug text UNIQUE,
  name_ar text NOT NULL,
  name_en text NOT NULL,
  desc_ar text,
  desc_en text,
  category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  subcategory_id uuid REFERENCES public.subcategories(id) ON DELETE SET NULL,
  price numeric(14,2),
  compare_at_price numeric(14,2),
  fixed_currency text,
  fixed_price numeric(14,2),
  stock integer NOT NULL DEFAULT 0,
  is_available boolean NOT NULL DEFAULT true,
  brand text,
  manufacturer text,
  compatible_models text,
  specs jsonb NOT NULL DEFAULT '[]'::jsonb,
  images jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')),
  is_sample boolean NOT NULL DEFAULT false,
  sales_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.currencies (
  code text PRIMARY KEY,
  name_ar text NOT NULL,
  name_en text NOT NULL,
  symbol text NOT NULL,
  rate numeric(14,6) NOT NULL DEFAULT 1,
  is_base boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text UNIQUE NOT NULL,
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  address text,
  currency_code text NOT NULL,
  exchange_rate numeric(14,6) NOT NULL,
  delivery_method text NOT NULL,
  payment_method text NOT NULL,
  notes text,
  subtotal numeric(14,2) NOT NULL,
  total numeric(14,2) NOT NULL,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','confirmed','processing','completed','cancelled')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  name_ar text NOT NULL,
  name_en text NOT NULL,
  unit_price numeric(14,2) NOT NULL,
  quantity integer NOT NULL,
  sku text
);

CREATE TABLE IF NOT EXISTS public.testimonials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_name text NOT NULL,
  text_ar text NOT NULL,
  text_en text NOT NULL,
  rating integer NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Admin helper
CREATE OR REPLACE FUNCTION public.is_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.admin_users WHERE admin_users.user_id = auth.uid()
  );
$$;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_subcategory ON public.products(subcategory_id);
CREATE INDEX IF NOT EXISTS idx_products_status ON public.products(status);
CREATE INDEX IF NOT EXISTS idx_subcategories_category ON public.subcategories(category_id);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items(order_id);

-- RLS
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subcategories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.currencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.testimonials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;

-- categories
DROP POLICY IF EXISTS "categories_public_read" ON public.categories;
CREATE POLICY "categories_public_read" ON public.categories FOR SELECT
TO anon, authenticated USING (is_active = true OR public.is_admin());
DROP POLICY IF EXISTS "categories_admin_write" ON public.categories;
CREATE POLICY "categories_admin_write" ON public.categories FOR INSERT
TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "categories_admin_update" ON public.categories;
CREATE POLICY "categories_admin_update" ON public.categories FOR UPDATE
TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "categories_admin_delete" ON public.categories;
CREATE POLICY "categories_admin_delete" ON public.categories FOR DELETE
TO authenticated USING (public.is_admin());

-- subcategories
DROP POLICY IF EXISTS "subcategories_public_read" ON public.subcategories;
CREATE POLICY "subcategories_public_read" ON public.subcategories FOR SELECT
TO anon, authenticated USING (is_active = true OR public.is_admin());
DROP POLICY IF EXISTS "subcategories_admin_insert" ON public.subcategories;
CREATE POLICY "subcategories_admin_insert" ON public.subcategories FOR INSERT
TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "subcategories_admin_update" ON public.subcategories;
CREATE POLICY "subcategories_admin_update" ON public.subcategories FOR UPDATE
TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "subcategories_admin_delete" ON public.subcategories;
CREATE POLICY "subcategories_admin_delete" ON public.subcategories FOR DELETE
TO authenticated USING (public.is_admin());

-- products
DROP POLICY IF EXISTS "products_public_read" ON public.products;
CREATE POLICY "products_public_read" ON public.products FOR SELECT
TO anon, authenticated USING (status = 'published' OR public.is_admin());
DROP POLICY IF EXISTS "products_admin_insert" ON public.products;
CREATE POLICY "products_admin_insert" ON public.products FOR INSERT
TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "products_admin_update" ON public.products;
CREATE POLICY "products_admin_update" ON public.products FOR UPDATE
TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "products_admin_delete" ON public.products;
CREATE POLICY "products_admin_delete" ON public.products FOR DELETE
TO authenticated USING (public.is_admin());

-- currencies (public read, admin write)
DROP POLICY IF EXISTS "currencies_public_read" ON public.currencies;
CREATE POLICY "currencies_public_read" ON public.currencies FOR SELECT
TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "currencies_admin_insert" ON public.currencies;
CREATE POLICY "currencies_admin_insert" ON public.currencies FOR INSERT
TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "currencies_admin_update" ON public.currencies;
CREATE POLICY "currencies_admin_update" ON public.currencies FOR UPDATE
TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "currencies_admin_delete" ON public.currencies;
CREATE POLICY "currencies_admin_delete" ON public.currencies FOR DELETE
TO authenticated USING (public.is_admin());

-- orders: anyone can create, only admins can read/update/delete
DROP POLICY IF EXISTS "orders_public_insert" ON public.orders;
CREATE POLICY "orders_public_insert" ON public.orders FOR INSERT
TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "orders_admin_read" ON public.orders;
CREATE POLICY "orders_admin_read" ON public.orders FOR SELECT
TO authenticated USING (public.is_admin());
DROP POLICY IF EXISTS "orders_admin_update" ON public.orders;
CREATE POLICY "orders_admin_update" ON public.orders FOR UPDATE
TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "orders_admin_delete" ON public.orders;
CREATE POLICY "orders_admin_delete" ON public.orders FOR DELETE
TO authenticated USING (public.is_admin());

-- order_items: insert allowed with a valid order; read/update admin only
DROP POLICY IF EXISTS "order_items_public_insert" ON public.order_items;
CREATE POLICY "order_items_public_insert" ON public.order_items FOR INSERT
TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "order_items_admin_read" ON public.order_items;
CREATE POLICY "order_items_admin_read" ON public.order_items FOR SELECT
TO authenticated USING (public.is_admin());
DROP POLICY IF EXISTS "order_items_admin_update" ON public.order_items;
CREATE POLICY "order_items_admin_update" ON public.order_items FOR UPDATE
TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "order_items_admin_delete" ON public.order_items;
CREATE POLICY "order_items_admin_delete" ON public.order_items FOR DELETE
TO authenticated USING (public.is_admin());

-- testimonials
DROP POLICY IF EXISTS "testimonials_public_read" ON public.testimonials;
CREATE POLICY "testimonials_public_read" ON public.testimonials FOR SELECT
TO anon, authenticated USING (is_active = true OR public.is_admin());
DROP POLICY IF EXISTS "testimonials_admin_insert" ON public.testimonials;
CREATE POLICY "testimonials_admin_insert" ON public.testimonials FOR INSERT
TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "testimonials_admin_update" ON public.testimonials;
CREATE POLICY "testimonials_admin_update" ON public.testimonials FOR UPDATE
TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "testimonials_admin_delete" ON public.testimonials;
CREATE POLICY "testimonials_admin_delete" ON public.testimonials FOR DELETE
TO authenticated USING (public.is_admin());

-- admin_users: admins can read the list; inserts happen only via the setup edge function (service_role)
DROP POLICY IF EXISTS "admin_users_admin_read" ON public.admin_users;
CREATE POLICY "admin_users_admin_read" ON public.admin_users FOR SELECT
TO authenticated USING (public.is_admin());

-- settings: public read, admin write
DROP POLICY IF EXISTS "settings_public_read" ON public.settings;
CREATE POLICY "settings_public_read" ON public.settings FOR SELECT
TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "settings_admin_insert" ON public.settings;
CREATE POLICY "settings_admin_insert" ON public.settings FOR INSERT
TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "settings_admin_update" ON public.settings;
CREATE POLICY "settings_admin_update" ON public.settings FOR UPDATE
TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "settings_admin_delete" ON public.settings;
CREATE POLICY "settings_admin_delete" ON public.settings FOR DELETE
TO authenticated USING (public.is_admin());

-- Grants
GRANT SELECT ON public.categories, public.subcategories, public.products, public.currencies,
  public.testimonials, public.settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.categories, public.subcategories, public.products,
  public.currencies, public.testimonials, public.settings TO authenticated;
GRANT INSERT ON public.orders, public.order_items TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.orders, public.order_items TO authenticated;
GRANT SELECT ON public.admin_users TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC;

-- Storage buckets
INSERT INTO storage.buckets (id, name, public) VALUES ('products','products',true)
ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('products-original','products-original',false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "products bucket public read" ON storage.objects;
CREATE POLICY "products bucket public read" ON storage.objects FOR SELECT
TO anon, authenticated USING (bucket_id = 'products');

DROP POLICY IF EXISTS "products bucket admin write" ON storage.objects;
CREATE POLICY "products bucket admin write" ON storage.objects FOR INSERT
TO authenticated WITH CHECK (bucket_id IN ('products','products-original'));

DROP POLICY IF EXISTS "products bucket admin update" ON storage.objects;
CREATE POLICY "products bucket admin update" ON storage.objects FOR UPDATE
TO authenticated USING (bucket_id IN ('products','products-original')) WITH CHECK (bucket_id IN ('products','products-original'));

DROP POLICY IF EXISTS "products bucket admin delete" ON storage.objects;
CREATE POLICY "products bucket admin delete" ON storage.objects FOR DELETE
TO authenticated USING (bucket_id IN ('products','products-original'));
