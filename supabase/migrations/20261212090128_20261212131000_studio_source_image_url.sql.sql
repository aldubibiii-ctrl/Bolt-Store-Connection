/*
# Add source_image_url to studio_images

1. Modified Tables
- `studio_images`: add `source_image_url` (text, nullable) — the original remote image URL from an imported
  product (CSV/Excel). Used to download and process supplier images through the AI provider while keeping
  the original reference intact.

2. Security
- No policy changes; the table keeps its admin-only RLS.

3. Notes
- Nullable column, so existing rows keep working unchanged.
*/

ALTER TABLE studio_images ADD COLUMN IF NOT EXISTS source_image_url text;