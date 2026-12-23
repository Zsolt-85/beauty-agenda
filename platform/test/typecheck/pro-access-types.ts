import type { Profile, ProviderAccessCode } from "../../src/lib/db/types";

const profile: Profile = {
  id: "p1",
  slug: "restore-by-maya",
  owner_name: "Maya",
  business_name: "Restore by Maya",
  phone_e164: "+40770441923",
  category: "massage",
  city: "Oradea",
  description: null,
  proof_url: null,
  status: "active",
  trial_ends_at: null,
  pro_access_until: "2026-12-26T00:00:00.000Z",
  address: "Str. Mihai Viteazu 12",
  legal_name: "Maya Wellness SRL",
  contact: {
    phoneDisplay: "0040 770 441 923",
    whatsapp: "https://wa.me/40770441923",
    facebook: "https://facebook.com/example",
  },
  created_at: "2026-11-01T00:00:00.000Z",
};

const code: ProviderAccessCode = {
  id: "c1",
  code: "BA-30-7K4P",
  profile_id: profile.id,
  duration_days: 30,
  created_at: "2026-12-19T00:00:00.000Z",
  redeemed_at: null,
};

void [profile, code];
