-- seed.sql — local development only.
-- Two active providers (Maya massage, Andreea nails) so the marketplace is not
-- empty on first run, plus the default complementarity map.
--
-- Deterministic UUIDs are used so later tasks and tests can reference the rows.
-- Maya's full brochure content is ported in Task 9; this is the minimal slice.

insert into public.profiles (
  id, slug, owner_name, business_name, phone_e164, category, city,
  description, proof_url, status, trial_ends_at
) values
  (
    'a0000000-0000-4000-8000-000000000001',
    'restore-by-maya',
    'Maya',
    'Restore by Maya',
    '+40770441923',
    'massage',
    'Oradea',
    'Masaj terapeutic și de relaxare, cu accent pe lucrul cu țesuturile profunde.',
    null,
    'active',
    now() + interval '30 days'
  ),
  (
    'a0000000-0000-4000-8000-000000000002',
    'nails-by-andreea',
    'Andreea',
    'Nails by Andreea',
    '+40740111222',
    'nails',
    'Oradea',
    'Manichiură și pedichiură cu gel, construcție și nail art.',
    null,
    'active',
    now() + interval '30 days'
  )
on conflict (id) do nothing;

insert into public.services (
  id, profile_id, name, description, duration_min, price_display, active
) values
  (
    'b0000000-0000-4000-8000-000000000001',
    'a0000000-0000-4000-8000-000000000001',
    'Masaj de relaxare',
    'Masaj complet de relaxare, 60 de minute.',
    60,
    '180 lei',
    true
  ),
  (
    'b0000000-0000-4000-8000-000000000002',
    'a0000000-0000-4000-8000-000000000002',
    'Manichiură cu gel',
    'Manichiură cu gel, inclusiv pregătirea unghiei.',
    90,
    '140 lei',
    true
  )
on conflict (id) do nothing;

insert into public.availability_rules (
  id, profile_id, weekday, start_time, end_time, slot_minutes
) values
  (
    'c0000000-0000-4000-8000-000000000001',
    'a0000000-0000-4000-8000-000000000001',
    1, -- Monday
    '10:00',
    '18:00',
    60
  ),
  (
    'c0000000-0000-4000-8000-000000000002',
    'a0000000-0000-4000-8000-000000000002',
    2, -- Tuesday
    '10:00',
    '18:00',
    90
  )
on conflict (id) do nothing;

insert into public.complementary_services (category, suggested_category) values
  ('massage', 'facial'),
  ('massage', 'reflexology'),
  ('massage', 'physiotherapy'),
  ('massage', 'nails'),
  ('nails', 'massage'),
  ('nails', 'facial'),
  ('nails', 'brows')
on conflict (category, suggested_category) do nothing;
