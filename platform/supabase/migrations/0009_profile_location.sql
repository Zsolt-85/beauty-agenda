-- 0009_profile_location.sql
--
-- Editable salon location and optional registered business name.
-- address is shown on the public profile when filled in; legal_name stays in
-- Pro/admin records only. No home-visit or service-location concept here.

alter table public.profiles
  add column if not exists address text,
  add column if not exists legal_name text;
