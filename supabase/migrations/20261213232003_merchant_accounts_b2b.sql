/*
# المرحلة 3: حسابات التجار (Merchant accounts)

1. الغرض
- إنشاء نظام تجار B2B: طلبات انضمام (merchant_applications) وملفات التجار المعتمدين (merchant_profiles)
  عبر مصادقة Supabase (بريد إلكتروني/كلمة مرور) — بلا اعتماد تلقائي.

2. الجداول الجديدة
- `merchant_applications`: طلبات الانضمام.
  - id (uuid, pk), user_id (uuid, not null, default auth.uid(), FK auth.users cascade)
  - shop_name, owner_name, phone, city (not null), shop_address
  - activity_type (check: accessories|upholstery|distributor|wholesaler) نوع النشاط: زينة/تنجيد/موزع/تاجر
  - whatsapp, notes, status (pending|approved|rejected, default pending)
  - reviewed_at, review_notes, created_at, updated_at
- `merchant_profiles`: ملف التاجر المعتمد (يُنشأ تلقائياً عند الاعتماد).
  - نفس بيانات الطلب + status (approved|suspended) + approved_at، و user_id UNIQUE.

3. الدوال الأمنية (SECURITY DEFINER)
- `is_approved_merchant()`: true إن كان المستخدم الحالي تاجراً معتمداً.
- `get_merchant_status()`: يعيد none|pending|approved|suspended|rejected|admin.
- `approve_merchant_application(p_application_id, p_approve, p_review_notes)`: للإدارة فقط —
  يعتمد/يرفض الطلب وينشئ/يحدّث merchant_profile تلقائياً عند الاعتماد.

4. الأمان
- RLS مفعّل على الجدولين. المالك يرى طلبه فقط عبر auth.uid()؛ الإدارة (has_any_admin) ترى الجميع.
- INSERT مسموح للمالك فقط وبحالة pending إجبارية (لا اعتماد ذاتي).
- UPDATE للمالك فقط طالما الطلب pending (تعديل بياناته قبل المراجعة).
- merchant_profiles: SELECT للمالك والإدارة فقط — لا كتابة مباشرة من العميل.
- منح دقيقة GRANT لكل دور، REVOKE EXECUTE FROM PUBLIC/anon على الدوال غير العامة.
- الهجرة idempotent بالكامل (IF NOT EXISTS / DROP POLICY IF EXISTS).
*/

-- ============ 1) merchant_applications ============
CREATE TABLE IF NOT EXISTS merchant_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  shop_name text NOT NULL,
  owner_name text NOT NULL,
  phone text NOT NULL,
  city text NOT NULL,
  shop_address text,
  activity_type text NOT NULL DEFAULT 'wholesaler'
    CHECK (activity_type IN ('accessories','upholstery','distributor','wholesaler')),
  whatsapp text,
  notes text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  reviewed_at timestamptz,
  review_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE merchant_applications ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_merchant_applications_user ON merchant_applications (user_id);
CREATE INDEX IF NOT EXISTS idx_merchant_applications_status ON merchant_applications (status);

GRANT SELECT, INSERT, UPDATE ON merchant_applications TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON merchant_applications TO service_role;

DROP POLICY IF EXISTS "merchant_applications_select_own" ON merchant_applications;
CREATE POLICY "merchant_applications_select_own"
ON merchant_applications FOR SELECT
TO authenticated
USING (auth.uid() = user_id OR has_any_admin());

DROP POLICY IF EXISTS "merchant_applications_insert_own" ON merchant_applications;
CREATE POLICY "merchant_applications_insert_own"
ON merchant_applications FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id AND status = 'pending');

DROP POLICY IF EXISTS "merchant_applications_update_own" ON merchant_applications;
CREATE POLICY "merchant_applications_update_own"
ON merchant_applications FOR UPDATE
TO authenticated
USING (auth.uid() = user_id AND status = 'pending')
WITH CHECK (auth.uid() = user_id AND status = 'pending');

-- ============ 2) merchant_profiles ============
CREATE TABLE IF NOT EXISTS merchant_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  shop_name text NOT NULL,
  owner_name text NOT NULL,
  phone text NOT NULL,
  city text NOT NULL,
  shop_address text,
  activity_type text NOT NULL DEFAULT 'wholesaler'
    CHECK (activity_type IN ('accessories','upholstery','distributor','wholesaler')),
  whatsapp text,
  status text NOT NULL DEFAULT 'approved' CHECK (status IN ('approved','suspended')),
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT merchant_profiles_user_unique UNIQUE (user_id)
);

ALTER TABLE merchant_profiles ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_merchant_profiles_user ON merchant_profiles (user_id);

GRANT SELECT ON merchant_profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON merchant_profiles TO service_role;

DROP POLICY IF EXISTS "merchant_profiles_select_own" ON merchant_profiles;
CREATE POLICY "merchant_profiles_select_own"
ON merchant_profiles FOR SELECT
TO authenticated
USING (auth.uid() = user_id OR has_any_admin());

-- ============ 3) الدوال الأمنية ============
CREATE OR REPLACE FUNCTION is_approved_merchant()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM merchant_profiles
    WHERE merchant_profiles.user_id = auth.uid()
      AND merchant_profiles.status = 'approved'
  );
$$;

CREATE OR REPLACE FUNCTION get_merchant_status()
RETURNS text
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT CASE
    WHEN has_any_admin() THEN 'admin'
    WHEN EXISTS (SELECT 1 FROM merchant_profiles
                 WHERE merchant_profiles.user_id = auth.uid()
                   AND merchant_profiles.status = 'approved') THEN 'approved'
    WHEN EXISTS (SELECT 1 FROM merchant_profiles
                 WHERE merchant_profiles.user_id = auth.uid()
                   AND merchant_profiles.status = 'suspended') THEN 'suspended'
    WHEN EXISTS (SELECT 1 FROM merchant_applications
                 WHERE merchant_applications.user_id = auth.uid()
                   AND merchant_applications.status = 'pending') THEN 'pending'
    WHEN EXISTS (SELECT 1 FROM merchant_applications
                 WHERE merchant_applications.user_id = auth.uid()
                   AND merchant_applications.status = 'rejected') THEN 'rejected'
    ELSE 'none'
  END;
$$;

CREATE OR REPLACE FUNCTION approve_merchant_application(
  p_application_id uuid,
  p_approve boolean,
  p_review_notes text DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_application merchant_applications%ROWTYPE;
BEGIN
  IF NOT has_any_admin() THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT * INTO v_application
  FROM merchant_applications
  WHERE id = p_application_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Application not found';
  END IF;

  IF p_approve THEN
    UPDATE merchant_applications
    SET status = 'approved', reviewed_at = now(), review_notes = p_review_notes,
        updated_at = now()
    WHERE id = p_application_id;

    INSERT INTO merchant_profiles (
      user_id, shop_name, owner_name, phone, city, shop_address,
      activity_type, whatsapp, status, approved_at
    ) VALUES (
      v_application.user_id, v_application.shop_name, v_application.owner_name,
      v_application.phone, v_application.city, v_application.shop_address,
      v_application.activity_type, v_application.whatsapp, 'approved', now()
    )
    ON CONFLICT (user_id) DO UPDATE
    SET shop_name = EXCLUDED.shop_name,
        owner_name = EXCLUDED.owner_name,
        phone = EXCLUDED.phone,
        city = EXCLUDED.city,
        shop_address = EXCLUDED.shop_address,
        activity_type = EXCLUDED.activity_type,
        whatsapp = EXCLUDED.whatsapp,
        status = 'approved',
        approved_at = now(),
        updated_at = now();

    RETURN 'approved';
  ELSE
    UPDATE merchant_applications
    SET status = 'rejected', reviewed_at = now(), review_notes = p_review_notes,
        updated_at = now()
    WHERE id = p_application_id;
    RETURN 'rejected';
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION approve_merchant_application(uuid, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION approve_merchant_application(uuid, boolean, text) TO authenticated;

REVOKE EXECUTE ON FUNCTION get_merchant_status() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION get_merchant_status() TO authenticated;

REVOKE EXECUTE ON FUNCTION is_approved_merchant() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION is_approved_merchant() TO authenticated;