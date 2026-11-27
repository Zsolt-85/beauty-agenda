-- 0005_lock_client_writes.sql
--
-- 0001_init.sql originally carried `create policy clients_register on
-- public.clients for insert with check (true)`. Because the public anon key is
-- distributed with the site, anyone could pre-register a client row with an
-- arbitrary phone, origin_profile_id, attributed_at, email and locale. The
-- create_booking RPC (0002) treats an existing phone as an existing client and
-- never overwrites it, so such a row could redirect the $5 credit to an attacker
-- chosen provider and take over the victim's contact details.
--
-- All application writes already use the service-role create_booking function;
-- no direct insert policy is needed. Fresh databases no longer create the
-- policy (0001), and this migration removes it from databases where 0001 was
-- already applied. RLS on clients stays enabled, so anon inserts are denied.

drop policy if exists clients_register on public.clients;
