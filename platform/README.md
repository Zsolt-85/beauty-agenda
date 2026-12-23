# Beauty Agenda — launch & billing runbook

Next.js 15 + Supabase (West EU / Ireland) implementation of the two-provider
marketplace. Public site: **https://beauty-agenda.netlify.app/** (the free
`*.netlify.app` address; the paid domain `beautyagenda.ro` is deliberately not
bought until the first paying customer). `beautyagenda.netlify.app` was already
taken by another Netlify site, so the readable hyphenated name was used.
The former `restorebymaya.netlify.app` address was retired on 2026-12-18 and
now returns Netlify's "Site not found" — do not share it with clients.

Provider pages: `/p/restore-by-maya` and `/p/nails-by-andreea`.
Public catalog: `/`. Admin console: `/admin` (requires `ADMIN_SECRET`).
Provider desk: `/pro?token=…` (the signed link issued from admin → Pro access).

**No credentials or card data belong in this repo.** The only committed
configuration is `netlify.toml`, `.env.example` and the SQL migrations/seed.

---

## 1. What exists

- Next.js App Router pages: catalog, provider profile, booking, client portal
  (`/my`), verified reviews (`/review/[token]`), registration, admin console and
  a self-service Pro desk (`/pro`) with a 7-day free trial and 30-day access codes.
  The Pro desk edits every profile field (required fields marked `*`), including
  salon name, owner name, phone, category, city, address and contact links;
  public profiles show the salon address with a free map-search link.
- Server-only API routes for registration/admin actions, booking creation and
  changes, reviews, and the completion cron. All privileged writes use the
  service-role key; none of the secrets reach the browser.
- Retired landing-page essentials were ported into the provider profile: direct
  WhatsApp / phone / Facebook links, the original FAQ and the real photo gallery
  (`src/lib/content.ts`, `src/components/LandingExtras.tsx`).
- Nine SQL migrations and a two-provider seed:
  - `0001_init.sql` — ten tables, RLS, integrity triggers and indexes. Clients
    have no anon INSERT policy; every write goes through the service-role RPC.
  - `0002_create_booking.sql` — atomic client upsert + booking insert/reschedule.
  - `0003_complete_booking.sql` — atomic claim + credit posting with advisory
    lock; a whole cron sweep cannot post two credits for one (client, origin) pair.
  - `0004_brochure_content.sql` — optional `profiles.brochure` JSONB column for
    Maya's ported brochure copy and labelled legacy client messages.
  - `0005_lock_client_writes.sql` — drops the legacy anon `clients_register`
    INSERT policy on databases where 0001 was already applied.
  - `0006_grant_reads.sql` — restores table-level SELECT for `anon`/`authenticated`
    and ALL for `service_role` after a migrations-only database rebuild. RLS is
    unchanged: this only gives the roles permission to be evaluated by RLS.
  - `0007_pro_access.sql` — `profiles.pro_access_until`, optional per-provider
    `profiles.contact`, and one-time `provider_access_codes`. Admin issues a code
    after offline payment; the provider redeems it for 30 more days.
  - `0008_enable_code_rls.sql` — corrective RLS enablement for the code table
    (0007 was applied before that statement was added); default-deny keeps codes
    away from the public anon key.
  - `0009_profile_location.sql` — optional `profiles.address` (public salon
    location) and `profiles.legal_name` (registered name, Pro/admin records only).
- UI chrome in RO/HU/EN. Provider-authored text and legacy messages are never
  translated or rewritten.
- Mobile layout reserves a 72px bottom strip for Netlify's free-plan badge
  (`--nl-badge-zone`): the scrollable area ends above it, fixed bottom bars and
  the booking modal are lifted above it, and an opaque dock fills the strip.
  The badge cannot cover a link, button or text on any mobile page.
- A header "How it works" help button and inline balloons explain every view
  in RO/HU/EN (`src/components/help/`); admin help is English-only.
- 125 unit/schema tests and 82 Playwright e2e tests, including the full launch
  happy path, ported content, the mobile badge-overlap guard, Pro access,
  the Pro desk and the help system.

### Content provenance

Maya's hero, services and about copy and the real client messages came from the
old static landing page (`index.html`, `content/data.json`,
`content/testimonials.json`) and now live in `supabase/seed.sql` and
`src/lib/content.ts`. The messages appear on `/p/restore-by-maya` in a clearly
labelled legacy block: they are **not** platform reviews, carry no star rating
and are excluded from review totals. Internal marketing/finance files from the
old checkout were **not** copied. Service durations were normalized to the slot
grid (the platform books the generated slot, not a display-only duration).
Confirm final display prices with the providers before charging anyone.

---

## 2. Local development and checks

```bash
cd platform
npm ci
cp .env.example .env.local          # fill in locally; never commit it
supabase start
supabase db reset                   # applies 0001–0006 + seed.sql
npm run dev
```

Checks (all green before each deploy):

```bash
npx vitest run          # 112 unit/schema tests
npx playwright test     # 51 e2e tests; uses a local in-memory Supabase stub
npm run build
```

The e2e harness (`test/e2e/harness.mjs`) substitutes a PostgREST-shaped
in-memory stub on port 54321. It exercises real Next routes, real HTTP and real
browser flows, and mirrors `seed.sql`, **but it is not real Postgres and does
not prove hosted RLS or advisory-lock behaviour**. The live deployment was
additionally smoke-tested against real Supabase (see §3).

On a clean clone, `.next/types` does not exist yet, so bare `tsc --noEmit` can
report missing Next route types. Generate them first with `npx next typegen`
(or by starting `npm run dev` once), then re-run `npx tsc --noEmit`.

---

## 3. Deployment (completed 2026-12-18)

The hosting is **one free Netlify project** (`beauty-agenda`, site ID
`e81681a0-4506-4a05-8c43-881f4288d8db`) in the `RestoreByMaya` Free team. The
old static landing deploy was first replaced in place, then the project was
renamed to `beauty-agenda`. Earlier deploys remain in the deploy history as a
rollback point, but a rollback does not restore the old `*.netlify.app` name.
A second free team is not available on this plan, so do not create one.

1. **Supabase project** `beauty-agenda` (ref `imdvrlndwnrtjzjbuqnt`, West EU /
   Ireland, Free). Migrations `0001`–`0005` and the seed were applied with the
   CLI; `0006` was applied after discovering that a migrations-only rebuild
   drops Supabase's default table grants. Current state: 2 active profiles,
   7 services, 2 availability rules, 7 complementarity pairs, RLS on 10 tables.
2. **Git**: public repo `https://github.com/Zsolt-85/beauty-agenda`, connected
   to the Netlify project via the Netlify GitHub App (installed with access to
   this repo only). `main` is the production branch; pushes auto-deploy.
3. **Build**: `netlify.toml` sets `base = "platform"`, `command = "npm run build"`,
   `publish = ".next"`, `functions = "netlify/functions"` and declares
   `[[plugins]] package = "@netlify/plugin-nextjs"`. The plugin declaration is
   **required** whenever the adapter is pinned in `package.json`; without it
   Netlify uploads `.next` as static files and every dynamic route 404s.
4. **Environment**: all six keys are stored in Netlify → Keys and secrets,
   scoped to Live app (and previews/branches): `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_SECRET`,
   `LINK_SECRET`, `CRON_SECRET`. The four sensitive ones are marked *Secret*.
   Values entered during the link-repository wizard are **not** persisted to the
   project; they must be imported through Keys and secrets.
5. **Cron**: `netlify/functions/complete-bookings.mjs` is a `@hourly` scheduled
   function that calls `/api/cron/complete` with `x-cron-secret: CRON_SECRET`.
   Verified with *Run now*: `[cron] completed bookings: 0`. A direct call with a
   wrong secret returns 401.
6. **Live verification (2026-12-18)**: catalog lists both providers in RO/HU/EN;
   the provider profile shows contact links, FAQ and four real gallery images;
   a generated-slot booking was created, viewed and cancelled through the signed
   `/my` link; the admin console loads live profiles, services, bookings and
   audit data. `npm run build` and all tests were green at deploy commit
   `d646793`.

### Credits and cost discipline

The Free team has a hard **300 credits/month**; each production deploy costs 15.
After the cutover, ~195 credits remained in the Dec 3 – Jan 2 period. Avoid
no-op deploys: batch config/docs changes, and do not create extra Netlify teams
or projects. There is no custom domain yet; buy `beautyagenda.ro` only after the
first paying customer, then add it in Netlify Domain management.

### Secrets lifecycle

Supabase legacy `anon`/`service_role` JWT keys retire in early 2027. The
dashboard now offers `sb_publishable_*` and `sb_secret_*` keys. Migrating the app
to those is a free, zero-cost task to schedule before the retirement date. Never
commit a key, and rotate anything that has appeared in a chat log or screenshot.

---

## 4. Manual fee collection (no payment processing)

The platform **never** handles service payments, card details or deposits.
Prices are display strings; the client pays the provider in person. The only
money-like object is the $5 referral-credit discount ledger.

- **Trial:** a provider is listed and bookable immediately after admin approval,
  with no card and no review gate. `trial_ends_at` is stamped 30 days ahead at
  approval. Re-activating a paused provider does **not** restart the clock.
- **Pro trial:** approval also grants **7 days of the Pro desk** from
  `pro_access_until`. The public listing is independent — expiry only locks the
  desk, never de-lists the provider.
- **Fee:** $20 per 30 days of Pro starts after the 7-day trial. Collection is
  manual: bank transfer or cash, recorded by the admin in an offline billing
  sheet. The admin then issues a one-time code in **Pro access** and sends it on
  WhatsApp; the provider redeems it in `/pro`. No card data or checkout exists.
  The extend card states the price and steps plainly and has no auto-renewal.
- **Founding providers (Maya and the nail artist):** per the agreed founding
  plan, the first three months are free and the $20 fee starts in month 4. The
  database only stores the 30-day trial stamp, so the admin must record the
  agreed three-month end date in the billing sheet and **must not** pause or
  bill during that period. No automatic subscription state machine exists.
- **Referral credits:** one active $5 credit per (client, originating provider)
  per 12 months, posted only on a completed cross-booking. Before billing, the
  admin reads active credits for that provider from `referral_credits`
  (`origin_profile_id = <provider>`, `voided = false`), subtracts up to $5 per
  qualifying client from that month's fee, records the redemption in the sheet
  and audit log, then marks the redeemed rows voided so they cannot be reused.
- **Non-payment:** admin-managed **soft pause** only (`pause` action in the
  console). There is no automatic de-listing, deletion or review-based demotion.
  `activate` restores visibility without resetting the trial. Cancel a booking
  rather than deleting it; audit rows are append-only.
- **No money claims in UI:** never add card, deposit, invoice or payment fields
  to registration, booking or admin flows.

### Data export / deletion on request (GDPR)

EU-hosted, minimal data: name, phone, optional email, services, bookings,
reviews and the credit ledger. On a verified request, an admin with service-role
access exports the client's rows from `clients`, `bookings`, `reviews` and
`referral_credits` (filter by `client_id`) as JSON and delivers them securely,
then deletes those rows in the same order (credits → reviews → bookings →
client) and logs the action in `admin_actions`. Provider and audit rows are kept
for integrity/accounting unless the request explicitly covers them. Never
perform this against production without the partner's authorization.

---

## 5. Known security debt / accepted risk

- **Phone as credential (v1 pilot).** A client link is an HMAC signed token tied
  to a phone-derived client ID, issued without out-of-band proof of ownership.
  Anyone who knows a client's phone number can obtain a client-scoped link and
  view or cancel that client's bookings. This is knowingly accepted for the
  local pilot because there is no SMS/mailer in v1. **v2 must verify phone
  ownership with a one-time code before issuing any manage-all client token.**
  Keep token expiry at 30 days, never mutate an existing client's email/locale
  from a booking request, and never expose `LINK_SECRET`.
- Admin and cron routes trust shared secrets (`ADMIN_SECRET`, `CRON_SECRET`);
  keep them long, random and server-only. RLS remains strict: do not widen
  public policies to make a route work.
- No provider can see another provider's client list: there is no lead entity,
  no provider-scoped client API, and anon keys cannot read or insert `clients`
  or read `bookings`. All client writes go through the service-role RPC.
- Provider self-service editing is admin-only in v1: the console can add
  services, rules, exceptions and complementarity pairs but cannot edit or
  delete existing ones. No photo upload, social links or website fields yet.
