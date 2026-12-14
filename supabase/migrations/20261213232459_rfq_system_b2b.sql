/*
# المرحلة 5: نظام طلبات عروض الأسعار RFQ

1. الغرض
- تمكين التجار (والزوار) من طلب عرض سعر رسمي للكميات: يحدد التاجر المنتجات والكميات،
  وتراجع الإدارة الطلب وترد بسعر رسمي، مع إمكانية إرسال الطلب عبر واتساب مباشرة.

2. الجداول الجديدة
- `rfq_quotes`: طلب عرض السعر.
  - id (uuid, pk), reference (text, not null, unique) رقم مرجعي مثل RFQ-XXXXXX
  - user_id (uuid, NULLABLE, default auth.uid() عند تسجيل الدخول) — الزوار غير المسجلين يمكنهم الطلب
  - contact_name, contact_phone (not null) بيانات التواصل (تُعبأ يدوياً للزوار)
  - city, notes, status (open|quoted|accepted|closed, default open)
  - quoted_total numeric(12,2) بالدولار — يملأه الإدارة عند الرد
  - created_at, updated_at
- `rfq_items`: بنود الطلب.
  - id, rfq_id (FK rfq_quotes cascade), product_id (FK products set null)
  - name_ar, name_en (snapshot اسم المنتج), sku
  - quantity integer not null (>0), target_price numeric(12,2) السعر المستهدف إن أراد التاجر

3. الأمان
- RLS مفعّل على الجدولين.
- rfq_quotes: المالك (auth.uid() = user_id) يرى طلباته؛ الإدارة ترى الجميع وتحدّث الحالة والسعر.
  INSERT: مسموح لـ anon + authenticated (طلبات الزوار) — لكن user_id يأتي من DEFAULT auth.uid()
  فلا يستطيع الزائر انتحال مستخدم آخر (anon لا يوجد له uid).
- rfq_items: تعتمد على ملكية الطلب الأب عبر EXISTS، أو الإدارة.
- منح دقيقة: anon + authenticated يضيفون (INSERT) فقط على الأعمدة الآمنة؛
  الإدارة عبر سياسة has_any_admin للتحديث.
- REVOKE EXECUTE الدوال غير العامة.

4. ملاحظات
- المرجع RFQ-XXXXXX يولّد في الواجهة (6 أحرف عشوائية) والـ UNIQUE يمنع التعارض.
- حماية كميات الخادم: CHECK quantity >= 1.
- الهجرة idempotent.
*/

-- ============ 1) rfq_quotes ============
CREATE TABLE IF NOT EXISTS rfq_quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text NOT NULL UNIQUE,
  user_id uuid DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL,
  contact_name text NOT NULL,
  contact_phone text NOT NULL,
  city text,
  notes text,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','quoted','accepted','closed')),
  quoted_total numeric(12,2),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE rfq_quotes ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_rfq_quotes_user ON rfq_quotes (user_id);
CREATE INDEX IF NOT EXISTS idx_rfq_quotes_status ON rfq_quotes (status);

GRANT SELECT ON rfq_quotes TO anon, authenticated;
GRANT SELECT, UPDATE ON rfq_quotes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON rfq_quotes TO service_role;

DROP POLICY IF EXISTS "rfq_quotes_select_own_or_admin" ON rfq_quotes;
CREATE POLICY "rfq_quotes_select_own_or_admin"
ON rfq_quotes FOR SELECT
TO anon, authenticated
USING (auth.uid() IS NOT NULL AND auth.uid() = user_id OR has_any_admin());

DROP POLICY IF EXISTS "rfq_quotes_insert_any" ON rfq_quotes;
DROP POLICY IF EXISTS "rfq_items_insert_any" ON rfq_items;

-- Browser clients must submit the header and all items through the atomic RPC below.
-- This prevents guest users from attaching items to someone else's RFQ.

DROP POLICY IF EXISTS "rfq_quotes_update_admin" ON rfq_quotes;
CREATE POLICY "rfq_quotes_update_admin"
ON rfq_quotes FOR UPDATE
TO authenticated
USING (has_any_admin())
WITH CHECK (has_any_admin());

-- ============ 2) rfq_items ============
CREATE TABLE IF NOT EXISTS rfq_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rfq_id uuid NOT NULL REFERENCES rfq_quotes(id) ON DELETE CASCADE,
  product_id uuid REFERENCES products(id) ON DELETE SET NULL,
  name_ar text NOT NULL,
  name_en text,
  sku text,
  quantity integer NOT NULL CHECK (quantity >= 1),
  target_price numeric(12,2),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE rfq_items ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_rfq_items_rfq ON rfq_items (rfq_id);

GRANT SELECT ON rfq_items TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON rfq_items TO service_role;

DROP POLICY IF EXISTS "rfq_items_select_own_or_admin" ON rfq_items;
CREATE POLICY "rfq_items_select_own_or_admin"
ON rfq_items FOR SELECT
TO anon, authenticated
USING (
  has_any_admin()
  OR EXISTS (
    SELECT 1 FROM rfq_quotes q
    WHERE q.id = rfq_items.rfq_id
      AND q.user_id IS NOT NULL
      AND q.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "rfq_items_insert_any" ON rfq_items;

CREATE OR REPLACE FUNCTION public.submit_rfq_quote(
  p_contact_name text,
  p_contact_phone text,
  p_city text DEFAULT NULL,
  p_notes text DEFAULT NULL,
  p_items jsonb DEFAULT '[]'::jsonb
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $
DECLARE
  v_quote_id uuid;
  v_reference text;
  v_item jsonb;
  v_quantity integer;
  v_product_id uuid;
BEGIN
  IF length(trim(coalesce(p_contact_name, ''))) = 0
     OR length(trim(coalesce(p_contact_phone, ''))) = 0 THEN
    RAISE EXCEPTION 'Contact name and phone are required';
  END IF;

  IF jsonb_typeof(p_items) <> 'array'
     OR jsonb_array_length(p_items) < 1
     OR jsonb_array_length(p_items) > 100 THEN
    RAISE EXCEPTION 'RFQ must contain between 1 and 100 items';
  END IF;

  v_reference := 'RFQ-' || upper(substr(encode(gen_random_bytes(8), 'hex'), 1, 6));

  INSERT INTO rfq_quotes (
    reference, user_id, contact_name, contact_phone, city, notes
  ) VALUES (
    v_reference, auth.uid(), trim(p_contact_name), trim(p_contact_phone),
    nullif(trim(coalesce(p_city, '')), ''),
    nullif(trim(coalesce(p_notes, '')), '')
  ) RETURNING id INTO v_quote_id;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items)
  LOOP
    v_quantity := (v_item->>'quantity')::integer;
    IF v_quantity < 1 OR v_quantity > 100000 THEN
      RAISE EXCEPTION 'Invalid item quantity';
    END IF;

    v_product_id := nullif(v_item->>'product_id', '')::uuid;

    IF length(trim(coalesce(v_item->>'name_ar', ''))) = 0 THEN
      RAISE EXCEPTION 'Arabic product name is required';
    END IF;

    INSERT INTO rfq_items (
      rfq_id, product_id, name_ar, name_en, sku, quantity, target_price
    ) VALUES (
      v_quote_id,
      v_product_id,
      trim(v_item->>'name_ar'),
      nullif(trim(coalesce(v_item->>'name_en', '')), ''),
      nullif(trim(coalesce(v_item->>'sku', '')), ''),
      v_quantity,
      CASE
        WHEN nullif(v_item->>'target_price', '') IS NULL THEN NULL
        ELSE greatest(0, (v_item->>'target_price')::numeric)
      END
    );
  END LOOP;

  RETURN v_reference;
END;
$;

REVOKE EXECUTE ON FUNCTION public.submit_rfq_quote(text, text, text, text, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_rfq_quote(text, text, text, text, jsonb) TO anon, authenticated;
