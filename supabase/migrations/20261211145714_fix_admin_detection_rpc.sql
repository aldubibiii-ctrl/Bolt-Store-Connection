/*
# Fix admin detection: add has_any_admin() RPC

1. New Function
- `public.has_any_admin()`: returns true if any row exists in `admin_users`.
- SECURITY DEFINER, STABLE, SQL language, search_path pinned to public.

2. Why
- The admin panel currently detects "no owner account yet" by counting rows in
  `admin_users` with the anon key. Row level security filters those rows for every
  non-admin, so the count is always 0 and the one-time "Create Owner Account" screen
  is shown forever, even after the owner account exists.
- A SECURITY DEFINER function bypasses RLS deliberately and exposes only a boolean.

3. Security
- EXECUTE granted to anon and authenticated (both need it: anon visitors see the
  setup screen, signed-in non-admins must be told to use the login form).
- Revoked from PUBLIC to keep the grant explicit.
*/

CREATE OR REPLACE FUNCTION public.has_any_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.admin_users);
$$;

REVOKE EXECUTE ON FUNCTION public.has_any_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_any_admin() TO anon, authenticated;
