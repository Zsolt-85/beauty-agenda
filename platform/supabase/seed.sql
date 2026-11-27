-- seed.sql — local development only.
-- Two active providers (Maya massage, Andreea nails) so the marketplace is not
-- empty on first run, plus the default complementarity map.
--
-- Deterministic UUIDs are used so tests and fixtures can reference the rows.
-- This seed is safe to re-run on a reused database: the known seed IDs are
-- upserted, so launch copy (brochure, services, rules) is restored rather than
-- silently skipped when the profile row already exists. See the deployment
-- check at the end of this file.
-- Maya's brochure copy and her three real, pre-platform client messages live in
-- `profiles.brochure` (migration 0004). The messages are legacy testimonials,
-- never platform reviews: no rating, no star count, no verified-review label.
-- Provenance: C:\Projects\RestoreByMaya\content\testimonials.json and index.html
-- in that checkout. The old site's internal marketing/finance files are not ported.
-- Service durations are normalized to the single 60/90-minute slot grid so the
-- displayed duration always equals the slot a client actually books.

insert into public.profiles (
  id, slug, owner_name, business_name, phone_e164, category, city,
  description, brochure, proof_url, status, trial_ends_at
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
    $${
      "hero": {
        "kicker": "Masaj, reechilibrare și reîncărcare",
        "heading": ["Lasă grijile la ușă.", "Redescoperă liniștea."],
        "sub": "Masaje personalizate pentru relaxare, refacere și echilibru. Fiecare ședință este adaptată stării tale de moment.",
        "chips": [
          "Pe bază de programare",
          "Ședințe individuale",
          "Tehnici adaptate momentului"
        ]
      },
      "about": {
        "title": "Despre Maya",
        "closing": "Atingeri conștiente, fără grabă — fiecare ședință pornește de la starea ta de moment."
      },
      "legacyNote": "Mesaje reale de la cliente",
      "legacyTestimonials": [
        {
          "author": "Clientă",
          "date": "20.10.2026",
          "service": "Masaj terapeutic",
          "text": "„Ma simt foarte bine, ma simt ca noua. Am venit cu dureri de spate care m-au lasat fara aer si nu puteam sa merg, iar cand am plecat dupa masajul terapeutic a fost exact ce aveam nevoie — ferm, profesionist, dar in acelasi timp foarte atent. Iti multumesc inca o data pt tot!”"
        },
        {
          "author": "Clientă",
          "date": "13.10.2026",
          "service": "Masaj facial japonez (Kobido)",
          "text": "„Bună, Maya! Perfect, am notat pentru marți la ora stabilită. Să știi că m-am simțit extraordinar data trecută! Chiar m-au complimentat cunoștințele că radiez după masajul tău. Abia aștept să revin! O zi frumoasă!”"
        },
        {
          "author": "Clientă",
          "date": "20.10.2026",
          "service": "Masaj terapeutic",
          "text": "„Itu multumesc inca o data — ai un dar rar. Maini minunate, simti exact unde e tensiunea si o alungi cu blandete.”"
        }
      ]
    }$$::jsonb,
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
    null,
    'active',
    now() + interval '30 days'
  )
-- Only the two known seed IDs can conflict here, so updating brochure on
-- conflict restores the launch copy without touching any admin-edited fields.
on conflict (id) do update
  set brochure = excluded.brochure;

insert into public.services (
  id, profile_id, name, description, duration_min, price_display, active
) values
  (
    'b0000000-0000-4000-8000-000000000001',
    'a0000000-0000-4000-8000-000000000001',
    'Masaj de relaxare',
    'Detensionare blândă, respirație, liniștire generală.',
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
  ),
  (
    'b0000000-0000-4000-8000-000000000003',
    'a0000000-0000-4000-8000-000000000001',
    'Masaj terapeutic',
    'Lucru profund pe spate, cervical, lombar, picioare.',
    60,
    '140 lei',
    true
  ),
  (
    'b0000000-0000-4000-8000-000000000004',
    'a0000000-0000-4000-8000-000000000001',
    'Reflexoterapie',
    'Stimularea punctelor din talpă pentru echilibru.',
    60,
    '100 lei',
    true
  ),
  (
    'b0000000-0000-4000-8000-000000000005',
    'a0000000-0000-4000-8000-000000000001',
    'Anticelulitic manual',
    'Tehnici manuale ferme pentru tonus și fermitate.',
    60,
    '120 lei',
    true
  ),
  (
    'b0000000-0000-4000-8000-000000000006',
    'a0000000-0000-4000-8000-000000000001',
    'Facial japonez',
    'Lifting natural, drenaj, glow.',
    60,
    '100 lei',
    true
  ),
  (
    'b0000000-0000-4000-8000-000000000007',
    'a0000000-0000-4000-8000-000000000002',
    'Nail art',
    'Design și nail art, conform preferințelor clientei.',
    90,
    'Se confirmă la programare',
    true
  )
on conflict (id) do update
  set profile_id = excluded.profile_id,
      name = excluded.name,
      description = excluded.description,
      duration_min = excluded.duration_min,
      price_display = excluded.price_display,
      active = excluded.active;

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
on conflict (id) do update
  set profile_id = excluded.profile_id,
      weekday = excluded.weekday,
      start_time = excluded.start_time,
      end_time = excluded.end_time,
      slot_minutes = excluded.slot_minutes;

insert into public.complementary_services (category, suggested_category) values
  ('massage', 'facial'),
  ('massage', 'reflexology'),
  ('massage', 'physiotherapy'),
  ('massage', 'nails'),
  ('nails', 'massage'),
  ('nails', 'facial'),
  ('nails', 'brows')
on conflict (category, suggested_category) do nothing;

-- Deployment check (mandatory on a reused database, see README §3 step 2):
--   select id from public.profiles
--    where id = 'a0000000-0000-4000-8000-000000000001'
--      and brochure is not null;
-- This must return Maya's row. An empty result means re-running this seed did
-- not restore the launch copy and the profile page will fall back to no
-- brochure content. Re-run the seed (the upserts above are idempotent) first.
