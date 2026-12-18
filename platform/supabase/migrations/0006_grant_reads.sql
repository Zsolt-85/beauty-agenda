-- 0006_grant_reads.sql
--
-- The public catalog and the booking pages read through the anon server client.
-- RLS decides which rows are visible; the role also needs the table-level
-- SELECT privilege. Supabase grants it by default for tables created through
-- the SQL editor, but a database rebuilt from migrations with the CLI can end
-- up without it, which makes every public read fail with 42501.
--
-- This grants reads only. No INSERT/UPDATE/DELETE is granted here, and the
-- privileged RPCs stay revoked from anon/authenticated (0002, 0003).

grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon, authenticated;
alter default privileges in schema public
  grant select on tables to anon, authenticated;

-- The service-role client bypasses RLS but still needs table privileges. A
-- database rebuilt from migrations also loses Supabase's default grants for
-- that role, which makes every privileged write fail with 42501.
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
