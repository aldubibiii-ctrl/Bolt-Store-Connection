/*
# Studio intelligence columns (AI Product Photography & Intelligence Studio)

1. Modified tables
- `studio_images` — adds 5 columns, all nullable/additive, no existing data touched:
  - `is_screenshot` (boolean, default false): heuristic flag — the source image looks like an app screenshot (e.g. WhatsApp photo with status-bar / input-bar strips).
  - `multi_product` (boolean, default false): heuristic flag — more than one distinct product region was detected in the source image.
  - `crop_region` (jsonb, nullable): the crop box used for processing, in natural-image pixel coordinates ({x,y,w,h}). NULL = full image.
  - `detection` (jsonb, nullable): analysis snapshot stored with the row (dimensions, format, warnings, number of candidate regions).
  - `output_size` (text, default '1200x1200'): the requested output size template for this image.
2. Security
- No RLS or grant changes: `ALTER TABLE ... ADD COLUMN` inherits the table's existing grants and policies (admin-only via is_admin()).
- Columns are additive only; no data is dropped or modified.
*/

ALTER TABLE studio_images ADD COLUMN IF NOT EXISTS is_screenshot boolean NOT NULL DEFAULT false;
ALTER TABLE studio_images ADD COLUMN IF NOT EXISTS multi_product boolean NOT NULL DEFAULT false;
ALTER TABLE studio_images ADD COLUMN IF NOT EXISTS crop_region jsonb;
ALTER TABLE studio_images ADD COLUMN IF NOT EXISTS detection jsonb;
ALTER TABLE studio_images ADD COLUMN IF NOT EXISTS output_size text DEFAULT '1200x1200';