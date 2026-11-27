-- 0004_brochure_content.sql
--
-- Carries Maya's pre-platform brochure copy into her provider profile so the
-- marketplace can show it without the old static site. The payload is a single
-- optional JSONB column on `profiles`; it is provider-authored marketing copy
-- plus clearly labelled legacy client messages, never platform reviews and
-- never card, fee or payment data.
--
-- No new table and no new policy: the existing `profiles_read` policy exposes
-- the column to anonymous visitors only while the profile is `active`, and
-- profile writes already require the service role / an authorized owner.

alter table public.profiles
  add column if not exists brochure jsonb;

comment on column public.profiles.brochure is
  'Optional provider-authored brochure copy: hero, about and pre-platform client messages (never reviews, payments or card data).';
