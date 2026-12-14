/*
# Create AI Product Studio (استوديو الإمبراطور الذكي للصور)

1. New Tables
- `studio_images`: one row per uploaded product image job.
  - `product_id` (uuid, nullable FK -> products): product the image is attached to.
  - `category_slug` (text, nullable): category used for per-type styling.
  - `original_path` (text): path of the untouched original in the PRIVATE `studio-original` bucket (never deleted, never public).
  - `processed_path` (text, nullable): path of the processed result in the PUBLIC `studio` bucket.
  - `processed_url` (text, nullable): public URL of the processed result.
  - `status` (text): pending | processing | done | failed — the processing queue state.
  - `error` (text, nullable): failure reason.
  - `background`, `enhance_level`: processing settings chosen by the admin.
  - `watermark_size`, `watermark_opacity`, `watermark_position`: Emperor logo watermark settings.
  - `use_external_ai` (boolean): whether an external AI provider was requested.
  - `provider` (text, nullable): which engine actually processed it (local-canvas or remove.bg).
  - `quality_score` (int, nullable), `quality_flags` (jsonb): automatic quality evaluation result.
  - `processed_by` (text): email of the admin who processed/approved.
  - `approved_at` (timestamptz, nullable): set when the image was approved and linked to the product.

2. Storage
- New PRIVATE bucket `studio-original` for untouched originals (visitors can never reach it).
- New PUBLIC bucket `studio` for processed, watermarked store images.

3. Security
- RLS enabled on `studio_images`; admin-only CRUD via is_admin(), scoped TO authenticated (no anon access).
- Grants for authenticated + service_role on `studio_images`.
- Storage policies: admins (is_admin()) full access to both studio buckets; anon read-only on the public `studio` bucket.

4. Notes
- Originals are never overwritten or deleted by the app; every processed version is a separate object.
- `approved_at` plus `processed_by` form the audit trail; previous versions stay in the buckets.
*/

CREATE TABLE IF NOT EXISTS studio_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid REFERENCES products(id) ON DELETE SET NULL,
  category_slug text,
  original_path text NOT NULL,
  processed_path text,
  processed_url text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processing','done','failed')),
  error text,
  background text NOT NULL DEFAULT 'white',
  enhance_level text NOT NULL DEFAULT 'standard' CHECK (enhance_level IN ('none','standard','high')),
  watermark_size int NOT NULL DEFAULT 18,
  watermark_opacity numeric NOT NULL DEFAULT 0.35,
  watermark_position text NOT NULL DEFAULT 'bottom-left',
  use_external_ai boolean NOT NULL DEFAULT true,
  provider text,
  quality_score int,
  quality_flags jsonb NOT NULL DEFAULT '[]'::jsonb,
  processed_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  approved_at timestamptz
);

CREATE INDEX IF NOT EXISTS studio_images_status_idx ON studio_images (status, created_at);
CREATE INDEX IF NOT EXISTS studio_images_product_idx ON studio_images (product_id);

ALTER TABLE studio_images ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON studio_images TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON studio_images TO service_role;

DROP POLICY IF EXISTS "studio_images_admin_select" ON studio_images;
CREATE POLICY "studio_images_admin_select" ON studio_images FOR SELECT
TO authenticated USING (is_admin());

DROP POLICY IF EXISTS "studio_images_admin_insert" ON studio_images;
CREATE POLICY "studio_images_admin_insert" ON studio_images FOR INSERT
TO authenticated WITH CHECK (is_admin());

DROP POLICY IF EXISTS "studio_images_admin_update" ON studio_images;
CREATE POLICY "studio_images_admin_update" ON studio_images FOR UPDATE
TO authenticated USING (is_admin()) WITH CHECK (is_admin());

DROP POLICY IF EXISTS "studio_images_admin_delete" ON studio_images;
CREATE POLICY "studio_images_admin_delete" ON studio_images FOR DELETE
TO authenticated USING (is_admin());

INSERT INTO storage.buckets (id, name, public)
VALUES ('studio', 'studio', true), ('studio-original', 'studio-original', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "studio_public_read" ON storage.objects;
CREATE POLICY "studio_public_read" ON storage.objects FOR SELECT
TO anon, authenticated
USING (bucket_id = 'studio');

DROP POLICY IF EXISTS "studio_admin_select" ON storage.objects;
CREATE POLICY "studio_admin_select" ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id IN ('studio','studio-original') AND is_admin());

DROP POLICY IF EXISTS "studio_admin_insert" ON storage.objects;
CREATE POLICY "studio_admin_insert" ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id IN ('studio','studio-original') AND is_admin());

DROP POLICY IF EXISTS "studio_admin_update" ON storage.objects;
CREATE POLICY "studio_admin_update" ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id IN ('studio','studio-original') AND is_admin())
WITH CHECK (bucket_id IN ('studio','studio-original') AND is_admin());

DROP POLICY IF EXISTS "studio_admin_delete" ON storage.objects;
CREATE POLICY "studio_admin_delete" ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id IN ('studio','studio-original') AND is_admin());
