/*
# Fix administrator authorization checks

IMPORTANT:
- has_any_admin() answers whether the store has any administrator account.
- It does NOT establish that auth.uid() belongs to an administrator.
- All privileged row policies and merchant-approval operations must use is_admin().

This migration also repairs databases where earlier B2B migrations were already applied.
*/

-- Merchant application and profile visibility.
DROP POLICY IF EXISTS "merchant_applications_select_own" ON public.merchant_applications;
CREATE POLICY "merchant_applications_select_own"
ON public.merchant_applications FOR SELECT
TO authenticated
USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "merchant_profiles_select_own" ON public.merchant_profiles;
CREATE POLICY "merchant_profiles_select_own"
ON public.merchant_profiles FOR SELECT
TO authenticated
USING (auth.uid() = user_id OR public.is_admin());

-- The status endpoint must identify the current caller, not the existence of an owner.
CREATE OR REPLACE FUNCTION public.get_merchant_status()
RETURNS text
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT CASE
    WHEN public.is_admin() THEN 'admin'
    WHEN EXISTS (
      SELECT 1 FROM public.merchant_profiles
      WHERE merchant_profiles.user_id = auth.uid()
        AND merchant_profiles.status = 'approved'
    ) THEN 'approved'
    WHEN EXISTS (
      SELECT 1 FROM public.merchant_profiles
      WHERE merchant_profiles.user_id = auth.uid()
        AND merchant_profiles.status = 'suspended'
    ) THEN 'suspended'
    WHEN EXISTS (
      SELECT 1 FROM public.merchant_applications
      WHERE merchant_applications.user_id = auth.uid()
        AND merchant_applications.status = 'pending'
    ) THEN 'pending'
    WHEN EXISTS (
      SELECT 1 FROM public.merchant_applications
      WHERE merchant_applications.user_id = auth.uid()
        AND merchant_applications.status = 'rejected'
    ) THEN 'rejected'
    ELSE 'none'
  END;
$$;

-- Only a real administrator may approve or reject merchant applications.
CREATE OR REPLACE FUNCTION public.approve_merchant_application(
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
  v_application public.merchant_applications%ROWTYPE;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT * INTO v_application
  FROM public.merchant_applications
  WHERE id = p_application_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Application not found';
  END IF;

  IF p_approve THEN
    UPDATE public.merchant_applications
    SET status = 'approved',
        reviewed_at = now(),
        review_notes = p_review_notes,
        updated_at = now()
    WHERE id = p_application_id;

    INSERT INTO public.merchant_profiles (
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
    UPDATE public.merchant_applications
    SET status = 'rejected',
        reviewed_at = now(),
        review_notes = p_review_notes,
        updated_at = now()
    WHERE id = p_application_id;

    RETURN 'rejected';
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_merchant_status() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_merchant_status() TO authenticated;
REVOKE EXECUTE ON FUNCTION public.approve_merchant_application(uuid, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_merchant_application(uuid, boolean, text) TO authenticated;

-- RFQ records and items are visible only to their owner or a real administrator.
DROP POLICY IF EXISTS "rfq_quotes_select_own_or_admin" ON public.rfq_quotes;
CREATE POLICY "rfq_quotes_select_own_or_admin"
ON public.rfq_quotes FOR SELECT
TO anon, authenticated
USING (
  (auth.uid() IS NOT NULL AND auth.uid() = user_id)
  OR public.is_admin()
);

DROP POLICY IF EXISTS "rfq_quotes_update_admin" ON public.rfq_quotes;
CREATE POLICY "rfq_quotes_update_admin"
ON public.rfq_quotes FOR UPDATE
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "rfq_items_select_own_or_admin" ON public.rfq_items;
CREATE POLICY "rfq_items_select_own_or_admin"
ON public.rfq_items FOR SELECT
TO anon, authenticated
USING (
  public.is_admin()
  OR EXISTS (
    SELECT 1
    FROM public.rfq_quotes AS q
    WHERE q.id = rfq_items.rfq_id
      AND q.user_id IS NOT NULL
      AND q.user_id = auth.uid()
  )
);
