-- 0008_enable_code_rls.sql
-- Corrective migration: 0007 was applied before its RLS statement was added.
-- Default-deny with no policies keeps issued codes readable only by the
-- service-role server; there is deliberately no anon/authenticated policy.

alter table public.provider_access_codes enable row level security;
