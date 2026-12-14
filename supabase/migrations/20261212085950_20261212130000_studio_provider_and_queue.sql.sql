/*
# AI Studio: provider settings + processing queue tracking

1. New Tables
- `studio_provider`: single-row provider configuration for the AI image engine (Photoroom now, extensible later).
  - `provider` (text): engine identifier, e.g. 'photoroom'.
  - `label` (text): display name.
  - `api_key` (text): secret key, stored server-side only, never exposed to anon.
  - `mode` (text): 'sandbox' | 'production'.
  - `enabled` (boolean): master switch for external AI processing.
  - `monthly_limit`, `daily_limit` (int): usage ceilings; NULL = unlimited.
  - `used_month`, `used_day` (int): counters incremented per successful paid operation.
  - `period_month` (text): YYYY-MM the monthly counter applies to.
  - `period_day` (text): YYYY-MM-DD the daily counter applies to.
  - `last_success_at`, `last_error` (text/timestamptz): monitoring fields shown in the dashboard.
  - `updated_at` (timestamptz).

2. Modified Tables
- `studio_images`: add `attempts` (int, default 0), `mode` (text: 'local'|'sandbox'|'production'),
  `last_error` (text), `last_success_at` (timestamptz) for queue tracking, retries and monitoring.

3. Security
- RLS enabled on `studio_provider`; admin-only SELECT/UPDATE via is_admin(); no anon access.
- api_key is readable only by admins through RLS; edge functions use service_role server-side.
- Grants for authenticated and service_role.

4. Notes
- Counters reset automatically when the period (month/day) rolls over; the edge function owns the reset logic.
- Existing studio_images rows keep working: new columns are nullable/defaulted.
*/

CREATE TABLE IF NOT EXISTS studio_provider (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  provider text NOT NULL DEFAULT 'photoroom',
  label text NOT NULL DEFAULT 'Photoroom',
  api_key text NOT NULL DEFAULT '',
  mode text NOT NULL DEFAULT 'sandbox' CHECK (mode IN ('sandbox','production')),
  enabled boolean NOT NULL DEFAULT true,
  monthly_limit int,
  daily_limit int,
  used_month int NOT NULL DEFAULT 0,
  used_day int NOT NULL DEFAULT 0,
  period_month text NOT NULL DEFAULT to_char(now(), 'YYYY-MM'),
  period_day text NOT NULL DEFAULT to_char(now(), 'YYYY-MM-DD'),
  last_success_at timestamptz,
  last_error text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO studio_provider (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

ALTER TABLE studio_images ADD COLUMN IF NOT EXISTS attempts int NOT NULL DEFAULT 0;
ALTER TABLE studio_images ADD COLUMN IF NOT EXISTS mode text;
ALTER TABLE studio_images ADD COLUMN IF NOT EXISTS last_error text;
ALTER TABLE studio_images ADD COLUMN IF NOT EXISTS last_success_at timestamptz;

ALTER TABLE studio_provider ENABLE ROW LEVEL SECURITY;

GRANT SELECT, UPDATE ON studio_provider TO authenticated;
GRANT SELECT, UPDATE ON studio_provider TO service_role;

DROP POLICY IF EXISTS "studio_provider_admin_select" ON studio_provider;
CREATE POLICY "studio_provider_admin_select" ON studio_provider FOR SELECT
TO authenticated USING (is_admin());

DROP POLICY IF EXISTS "studio_provider_admin_update" ON studio_provider;
CREATE POLICY "studio_provider_admin_update" ON studio_provider FOR UPDATE
TO authenticated USING (is_admin()) WITH CHECK (is_admin());