# Marketplace platform — launch & billing runbook

Next.js 15 + Supabase (EU) implementation of the two-provider marketplace in
`../docs/superpowers/specs/2026-11-27-marketplace-platform-design.md`.

**This repository is build output, not a live deployment.** The implementer
prepared the configuration and verified everything locally. Creating the hosted
project, provisioning secrets, deploying, publishing the redirect and collecting
money are the partner's actions. No credentials or card data belong in this repo.

Provider pages: `/p/restore-by-maya` and `/p/nails-by-andreea`.
Public catalog: `/`. Admin console: `/admin` (requires `ADMIN_SECRET`).

---

## 1. What exists

- Next.js App Router pages: catalog, provider profile, booking, client portal
  (`/my`), verified reviews (`/review/[token]`), registration and admin console.
- Server-only API routes for registration/admin actions, booking creation and
  changes, reviews, and the completion cron. All privileged writes use the
  service-role key; none of the secrets reach the browser.
- Five SQL migrations and a two-provider seed:
  - `0001_init.sql` — ten tables, RLS, integrity triggers and indexes. Clients
    have no anon INSERT policy; every write goes through the service-role RPC.
  - `0002_create_booking.sql` — atomic client upsert + booking insert/reschedule.
  - `0003_complete_booking.sql` — atomic claim + credit posting with advisory
    lock; the credit row is stamped with the completion instant so a whole cron
    sweep cannot post two credits for one (client, origin) pair.
  - `0004_brochure_content.sql` — optional `profiles.brochure` JSONB column for
    Maya's ported brochure copy and labelled legacy client messages.
  - `0005_lock_client_writes.sql` — drops the legacy anon `clients_register`
    INSERT policy on databases where 0001 was already applied.
- UI chrome in RO/HU/EN. Provider-authored text and legacy messages are never
  translated or rewritten.
- 93 unit/schema tests and 28 Playwright e2e tests, including the full launch
  happy path in `test/e2e/happy-path.spec.ts`.

### Content provenance

Maya's hero, services and about copy and the three real client messages were
ported from the main checkout at `C:\Projects\RestoreByMaya` (`index.html`,
`content/data.json`, `content/testimonials.json`) into `supabase/seed.sql`.
The messages appear on `/p/restore-by-maya` in a clearly labelled legacy block:
they are **not** platform reviews, carry no star rating and are excluded from
review totals. Internal marketing/finance files from that checkout were **not**
copied. Unfinished "TBD" about-section copy was not published; the partner can
supply the final biography later in `profiles.brochure`. Service durations were
normalized to the slot grid (the platform books the generated slot, not a
display-only duration). The first seeded massage service keeps the platform's
existing 180 lei display price rather than the old brochure's 100 lei; the
partner should confirm final prices before launch.

---

## 2. Local development and checks

```bash
cd platform
npm ci
cp .env.example .env.local          # fill in locally; never commit it
supabase start
supabase db reset                   # applies 0001–0005 + seed.sql
npm run dev
```

Checks (all green locally before handoff):

```bash
npx vitest run          # 93 unit/schema tests
npx tsc --noEmit        # see typegen note below on a clean checkout
npx playwright test     # 28 e2e tests; uses a local in-memory Supabase stub
npm run build
```

There is no Supabase CLI/Docker in the build environment, so the e2e harness
(`test/e2e/harness.mjs`) substitutes a PostgREST-shaped in-memory stub on port
54321. It exercises real Next routes, real HTTP and real browser flows, and
mirrors `seed.sql`, **but it is not real Postgres and does not prove hosted RLS
or advisory-lock behaviour**. Those checks are listed in §3.

On a clean clone, `.next/types` does not exist yet, so bare `tsc --noEmit` can
report missing Next route types. Generate them first with `npx next typegen`
(or by starting `npm run dev` once), then re-run `npx tsc --noEmit`.

---

## 3. Deployment steps left to the partner (not performed here)

1. **Supabase project in an EU region.** Create the project, then apply the
   migrations **in order**: `0001_init.sql`, `0002_create_booking.sql`,
   `0003_complete_booking.sql`, `0004_brochure_content.sql`,
   `0005_lock_client_writes.sql` (`supabase db push`
   after linking, or paste/run them with `psql "$DATABASE_URL"`). Load
   `supabase/seed.sql` for the two founding providers and the complementarity
   map, replacing placeholder phone numbers with the real ones. The seed upserts
   the known seed IDs, so re-running it on a reused database restores
   brochure/services/rules instead of skipping them.
2. **Real database verification.** Run `supabase db reset` locally against real
   Postgres and re-run the booking race and credit-cap e2e cases there. Confirm
   RLS denies anonymous reads **and inserts** of `clients` (the anon
   `clients_register` INSERT policy is gone), plus reads of `bookings` and
   non-active profiles, and that two completions inside one cron sweep post at
   most one active credit. **Launch-content check:** after loading the seed, run
   `select id from public.profiles where id = 'a0000000-0000-4000-8000-000000000001' and brochure is not null;`
   — it must return Maya's row; otherwise re-run the seed (see the check at the
   end of `supabase/seed.sql`). The in-memory harness cannot prove RLS or
   advisory-lock behaviour.
3. **Secrets.** Set every entry from `.env.example` in the hosting provider's
   environment (server-side only):
   `DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
   `SUPABASE_SERVICE_ROLE_KEY`, `LINK_SECRET`, `CRON_SECRET`, `ADMIN_SECRET`.
   The anon key is public by design; the service-role key, `LINK_SECRET`,
   `CRON_SECRET` and `ADMIN_SECRET` must never be prefixed `NEXT_PUBLIC_` or
   exposed in client code. Rotate any value that was ever committed.
4. **Hosting.** Deploy `platform/` to Vercel or Netlify with Node 20+. Set the
   project root to `platform/` (not the repository root) and use the standard
   Next.js build (`npm run build`). No custom rewrites are required.
   For **Netlify**, `netlify.toml` at the repository root sets `base = "platform"`;
   the OpenNext adapter handles the App Router, SSR, route handlers and middleware.
   Use a **separate free Netlify team** from any live landing page so credit
   exhaustion cannot pause both sites.
5. **Type generation on the clean checkout.** Run `npm ci`, then
   `npx next typegen` (or start the dev server once), then `npx tsc --noEmit`
   and `npx vitest run` before publishing the build.
6. **Hourly completion cron.** Schedule `GET /api/cron/complete` once per hour
   with header `x-cron-secret: <CRON_SECRET>` (e.g. Vercel Cron or an external
   scheduler). On **Netlify**, `netlify/functions/complete-bookings.mjs` is a
   scheduled function (`@hourly`) that calls this route with `CRON_SECRET`; no
   business logic or service-role key is duplicated in the function.
   Confirm a wrong secret returns 401 and a valid call returns
   `{"completed": n}`.
7. **Verify live, then redirect the old site.** Run the same happy-path e2e
   against the deployed URL (point Playwright's `use.baseURL` in
   `playwright.config.ts` at the deployment and disable its local `webServer`,
   or supply a deployment-specific config; set the test secrets for that
   environment). Do **not** run destructive admin fixtures against real
   customer data without a clean test project. Check
   `/p/restore-by-maya` shows the real legacy messages and no card fields, the
   signed-link flow works, and the admin metrics load. Only then switch
   `restorebymaya.netlify.app` from the banner to a full redirect to the
   platform profile.
8. **Old-site banner reconciliation (important).** This worktree's root
   `index.html` is the committed, richer version; the live uncommitted version
   in the main checkout is the simplified one. Do **not** overwrite the live
   file with this worktree's copy. Manually add the small `#platform-banner`
   block from this worktree's `index.html` to the live file, replace both
   `https://YOUR-PLATFORM-URL.example` placeholders with the deployed URL, and
   keep the live file's existing content. Remove the banner only when the full
   redirect is switched on.

No deploy, push, merge, remote service creation or publication was performed by
the implementer.

---

## 4. Manual fee collection (no payment processing)

The platform **never** handles service payments, card details or deposits.
Prices are display strings; the client pays the provider in person. The only
money-like object is the $5 referral-credit discount ledger.

- **Trial:** a provider is listed and bookable immediately after admin approval,
  with no card and no review gate. `trial_ends_at` is stamped 30 days ahead at
  approval. Re-activating a paused provider does **not** restart the clock.
- **Fee:** $20/month per business starts after the 30 days. Collection is manual:
  bank transfer or cash, recorded by the admin in an offline billing sheet with
  the provider name, month, amount and date. Write an `admin_actions` audit row
  for each manual billing adjustment.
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
