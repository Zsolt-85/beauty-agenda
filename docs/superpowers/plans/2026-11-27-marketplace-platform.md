# Booking Marketplace Platform Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a working two-provider booking marketplace where a business is listed and bookable immediately, clients book real slots and leave verified reviews, and complementary discovery pays the originating provider a referral credit.

**Architecture:** A new `platform/` Next.js app lives beside the existing static site, backed by Supabase Postgres/Auth/Storage in an EU region. Domain rules (phone identity, slot generation, credit eligibility, review eligibility) are pure TypeScript functions with unit tests; the database enforces uniqueness so two clients can never take the same slot. The old site stays untouched until the new platform is live, then Maya's URL redirects to her profile.

**Tech Stack:** Next.js 15 (App Router), TypeScript, Supabase JS v2, Tailwind CSS, Vitest (unit), Playwright (e2e), Supabase CLI + `psql` (migration assertions), Node 20+.

**Spec:** `docs/superpowers/specs/2026-11-27-marketplace-platform-design.md`
**Evidence:** `docs/audit/2026-11-27-mero-console-findings.md`

**Scope note:** The spec's parked v2 item (bounded category exclusivity) is deliberately excluded. The v1 subsystems below are one vertical slice — each depends on the previous task's interfaces — so they belong in one plan, not separate plans.

## Global Constraints

- Operating fee: **$20/month**, first **30 days free**, no card, no contract, cancel anytime. No review gate.
- **No payments for services, no card data, no deposits, no invoices, no cash register, no stock/inventory.** Provider collects in person.
- Non-payment = admin-managed **soft pause**, never silent deletion; no subscription state machine.
- UI chrome in **RO/HU/EN**; provider-authored service text and reviews stay as written, in whatever language the provider used.
- Client identity: **E.164 phone** is the canonical key (`clients.phone_e164`), e.g. `+40770441923`. Email is optional.
- **One open catalog**: every verified provider is visible to every client in every category. No per-client filtering, no category lock.
- Reviews: **one per completed booking**, reviewer must match the booking's client, provider cannot delete. Maya's three existing quotes are a separate labelled block, never platform reviews.
- Completion: provider taps "mark completed"; auto-complete **24 hours** after the slot starts if never tapped.
- Referral credit: **$5** on a **completed** cross-booking; **30-day** attribution window; capped at **one credit per (client, originating provider) pair per 12 months**; chains pay only the first hop; cancellation before completion voids the credit.
- "Cross-booking rate" = percentage of clients with completed bookings at **two or more distinct providers**.
- Privacy: EU region, no financial data, no lead handoff, no provider access to another provider's client list, export/delete on request.
- Launch field: one vertical cluster (massage/bodywork + complementary beauty), one region (Bihor/Oradea), first providers Maya + her nail-artist colleague.

## Review Focus

- **Double-booking race:** two clients submit the same slot at the same moment; exactly one booking succeeds and the other gets a clear "no longer available" response. Test: Task 6, concurrent booking test.
- **Stale availability:** a recurring rule and a date exception overlap after an admin edit; no slot in the excluded range is offered. Test: Task 2, exception-overrides-rule test.
- **Client with no email:** a phone-only client can still reach their bookings and submit a review via the signed link. Test: Task 7, phone-only client test.
- **Cancellation after credit:** a cross-booking is cancelled before completion; the credit is voided and review eligibility is revoked. Test: Task 3 + Task 8, cancellation test.
- **Empty catalog on first run:** with zero approved providers the browse page shows an honest empty state, not a broken grid. Test: Task 5, empty-catalog test.

---

## File Structure

```
platform/
  package.json, tsconfig.json, next.config.ts, .env.example, README.md
  supabase/
    migrations/0001_init.sql
    seed.sql                       # local dev only: Maya + nail artist
  src/
    app/
      layout.tsx, page.tsx                     # catalog
      p/[slug]/page.tsx                        # provider profile
      book/[profileId]/page.tsx                # booking flow
      my/page.tsx                              # client bookings via signed link
      review/[token]/page.tsx                  # review form
      admin/page.tsx                           # admin console
      api/bookings/route.ts, api/bookings/[id]/route.ts
      api/reviews/route.ts, api/admin/route.ts
      api/cron/complete/route.ts
    components/  provider-card.tsx, booking-form.tsx, review-form.tsx, shell.tsx
    lib/
      db/types.ts, supabase/client.ts, supabase/server.ts, config.ts
      phone.ts, availability.ts, credit.ts, reviews.ts, signed-links.ts, i18n/messages.ts
    test/  phone.test.ts, availability.test.ts, credit.test.ts, reviews.test.ts,
           signed-links.test.ts, e2e/happy-path.spec.ts
```

---

### Task 1: Project scaffold, database schema and Supabase clients

**Files:**
- Create: `platform/package.json`, `platform/tsconfig.json`, `platform/next.config.ts`, `platform/.env.example`, `platform/README.md`
- Create: `platform/supabase/migrations/0001_init.sql`, `platform/supabase/seed.sql`
- Create: `platform/src/lib/db/types.ts`, `platform/src/lib/supabase/client.ts`, `platform/src/lib/supabase/server.ts`, `platform/src/lib/config.ts`
- Test: `platform/test/schema.test.ts`

**Interfaces:**
- Consumes: nothing (first task).
- Produces: TypeScript types `Profile`, `Service`, `AvailabilityRule`, `AvailabilityException`, `Client`, `Booking`, `Review`, `ReferralCredit`, `AdminAction`; `BUSINESS` config object with `feeMonthlyUsd: 20`, `trialDays: 30`, `creditUsd: 5`, `attributionDays: 30`, `creditPairMonths: 12`, `completionHours: 24`; `getSupabaseClient()` and `getSupabaseServerClient()`.

- [ ] **Step 1: Write the failing schema assertion test**

`platform/test/schema.test.ts` must assert the migration file contains: tables `profiles`, `services`, `availability_rules`, `availability_exceptions`, `clients`, `bookings`, `reviews`, `referral_credits`, `admin_actions`, `complementary_services`; a partial unique index on `bookings(profile_id, start_at)` where `status <> 'cancelled'`; a unique index on `reviews.booking_id`; a check constraint `reviews.rating between 1 and 5`; and RLS enabled on all ten tables.

- [ ] **Step 2: Run the test to verify it fails**

Run: `cd platform && npx vitest run test/schema.test.ts`
Expected: FAIL — migration file does not exist.

- [ ] **Step 3: Write `0001_init.sql` and the scaffold**

Columns required (names are binding for later tasks):
- `profiles(id uuid pk, slug text unique, owner_name text, business_name text, phone_e164 text, category text, city text, description text, proof_url text, status text check in ('pending','active','paused'), trial_ends_at timestamptz, created_at timestamptz)`
- `services(id uuid pk, profile_id uuid fk, name text, description text, duration_min int, price_display text, active bool)` — price is display-only text, never charged.
- `availability_rules(id uuid pk, profile_id uuid fk, weekday int check 0..6, start_time time, end_time time, slot_minutes int)`
- `availability_exceptions(id uuid pk, profile_id uuid fk, date date, start_time time, end_time time, reason text)`
- `clients(id uuid pk, phone_e164 text unique, email text, locale text default 'ro', origin_profile_id uuid fk, attributed_at timestamptz, created_at timestamptz)`
- `bookings(id uuid pk, client_id uuid fk, profile_id uuid fk, service_id uuid fk, start_at timestamptz, end_at timestamptz, status text check in ('confirmed','completed','cancelled'), completed_at timestamptz, created_at timestamptz)`
- `reviews(id uuid pk, booking_id uuid unique fk, client_id uuid fk, profile_id uuid fk, rating int check 1..5, text text, created_at timestamptz)`
- `referral_credits(id uuid pk, client_id uuid fk, origin_profile_id uuid fk, booked_profile_id uuid fk, booking_id uuid fk, amount_usd numeric, created_at timestamptz, voided bool default false)`
- `admin_actions(id uuid pk, actor text, action text, target text, created_at timestamptz)`
- `complementary_services(id uuid pk, category text, suggested_category text, unique(category, suggested_category))` — admin-editable suggestion map; seed defaults massage→facial/reflexology/physiotherapy/nails and nails→massage/facial/brows.

RLS: public read on `profiles` where `status='active'`, on active `services`, `availability_rules`, `availability_exceptions`, `complementary_services`, and on `reviews`; clients may read only their own `bookings`/`reviews`; providers may read/write only rows where `profile_id` matches their JWT claim; admin policies via a `is_admin()` helper. Do not grant clients access to `clients.phone_e164` of others. Add `seed.sql` with two active profiles (Maya massage, colleague nails), one service each, one weekday rule each.

- [ ] **Step 4: Run the test to verify it passes**

Run: `cd platform && npx vitest run test/schema.test.ts && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Apply the migration locally and verify it is valid SQL**

Run: `cd platform && supabase db reset && supabase db push`
Expected: migration applies with no error. Then run `psql "$DATABASE_URL" -c "\dt"` and confirm the ten tables.

- [ ] **Step 6: Commit**

```bash
git add platform
git commit -m "feat(platform): scaffold Next.js app and marketplace schema"
```

---

### Task 2: Phone identity and availability logic

**Files:**
- Create: `platform/src/lib/phone.ts`, `platform/src/lib/availability.ts`
- Test: `platform/test/phone.test.ts`, `platform/test/availability.test.ts`

**Interfaces:**
- Consumes: `BUSINESS` from Task 1.
- Produces: `normalizePhone(input: string): string | null`; `generateSlots(rules: AvailabilityRule[], exceptions: AvailabilityException[], from: Date, days: number, now: Date): Slot[]`; `isSlotBookable(slot: Slot, bookings: Booking[]): boolean`; type `Slot = { start: string; end: string }` with ISO strings.

- [ ] **Step 1: Write failing tests for phone normalization**

`platform/test/phone.test.ts` asserts: `normalizePhone("0770 441 923") === "+40770441923"`; `normalizePhone("+40 770 441 923") === "+40770441923"`; `normalizePhone("0040 770 441 923") === "+40770441923"`; `normalizePhone("123") === null`; `normalizePhone("") === null`.

- [ ] **Step 2: Run to verify failure** — `npx vitest run test/phone.test.ts`, expect FAIL (module missing).

- [ ] **Step 3: Implement `normalizePhone` in `platform/src/lib/phone.ts`**

Strip spaces/dashes/dots/parentheses; accept `07xxxxxxxx` (10 digits), `+407...`, `00407...`; return E.164 or null. No external library.

- [ ] **Step 4: Run to verify pass** — expect PASS.

- [ ] **Step 5: Write failing slot tests**

`platform/test/availability.test.ts` asserts: a Monday 10:00–12:00 rule with 50-minute slots yields `10:00` and `10:50` only — the 11:40 candidate is excluded because its 50-minute end would overrun the 12:00 rule end; Sunday with no rule yields no slots; a date exception 10:00–11:00 on that Monday removes **both** `10:00` and `10:50`, because the exception interval overlaps both slot intervals; an exception 11:00–12:00 removes `10:50` only, because `10:00–10:50` ends at the exception start and does not overlap; slots before `now` are excluded; `isSlotBookable(slot, [confirmedBooking]) === false` for a booking whose interval overlaps the slot even when the start differs, `true` for a cancelled booking and for a non-overlapping booking.

- [ ] **Step 6: Run to verify failure** — `npx vitest run test/availability.test.ts`, expect FAIL.

- [ ] **Step 7: Implement `generateSlots` and `isSlotBookable` in `platform/src/lib/availability.ts`**

Generate per-day candidate slots from recurring rules, subtract exception windows, drop past slots; compare on ISO start strings. Keep the function pure — no Supabase calls.

- [ ] **Step 8: Run to verify pass** — `npx vitest run test/phone.test.ts test/availability.test.ts`, expect PASS.

- [ ] **Step 9: Commit**

```bash
git add platform/src/lib/phone.ts platform/src/lib/availability.ts platform/test
git commit -m "feat(platform): phone identity and availability rules"
```

---

### Task 3: Credit and review eligibility rules

**Files:**
- Create: `platform/src/lib/credit.ts`, `platform/src/lib/reviews.ts`
- Test: `platform/test/credit.test.ts`, `platform/test/reviews.test.ts`

**Interfaces:**
- Consumes: `BUSINESS` (Task 1), `Booking`/`Review` types (Task 1).
- Produces: `creditEligibility(input: { clientId: string; originProfileId: string; bookedProfileId: string; completedAt: Date | null; priorCredits: Array<{ originProfileId: string; createdAt: Date; voided: boolean }>; clientAttributedAt: Date | null }): { eligible: boolean; reason: string }`; `reviewEligibility(booking: Booking, reviewerId: string, existingReviews: Review[]): { eligible: boolean; reason: string }`; `crossBookingRate(clients: Array<{ id: string; providerIds: string[] }>): number`.

- [ ] **Step 1: Write failing credit tests**

`platform/test/credit.test.ts` asserts: eligible when origin ≠ booked, booking completed, origin attribution within 30 days, and no prior non-voided credit for the same pair in 12 months; ineligible for same-profile booking; ineligible when uncompleted; ineligible outside 30 days; ineligible when a prior credit for the same pair exists within 12 months; eligible again when the prior credit is voided; reason strings are non-empty on every ineligible result.

- [ ] **Step 2: Run to verify failure** — expect FAIL.

- [ ] **Step 3: Implement `creditEligibility` and `crossBookingRate` in `platform/src/lib/credit.ts`**

Use `BUSINESS.creditUsd`, `attributionDays`, `creditPairMonths`. `crossBookingRate` returns a fraction 0–1 (count clients with ≥2 distinct provider ids ÷ total clients, 0 when empty).

- [ ] **Step 4: Run to verify pass** — expect PASS.

- [ ] **Step 5: Write failing review tests**

`platform/test/reviews.test.ts` asserts: eligible when booking.status is `completed`; ineligible for `confirmed` and `cancelled`; ineligible when a review already exists for that booking; ineligible when `reviewerId !== booking.clientId`. All calls use the exact three-argument signature `reviewEligibility(booking, reviewerId, existingReviews)`.

- [ ] **Step 6: Run to verify failure** — expect FAIL.

- [ ] **Step 7: Implement `reviewEligibility(booking, reviewerId, existingReviews)` in `platform/src/lib/reviews.ts`** with the exact three-argument signature used by the tests.

- [ ] **Step 8: Run to verify pass** — `npx vitest run test/credit.test.ts test/reviews.test.ts`, expect PASS.

- [ ] **Step 9: Commit**

```bash
git add platform/src/lib/credit.ts platform/src/lib/reviews.ts platform/test
git commit -m "feat(platform): referral credit and review eligibility rules"
```

---

### Task 4: Provider registration, approval and profile editing

**Files:**
- Create: `platform/src/app/admin/page.tsx`, `platform/src/app/api/admin/route.ts`, `platform/src/components/provider-form.tsx`
- Modify: `platform/src/lib/db/types.ts` (add `RegisterProviderInput`)
- Test: `platform/test/e2e/provider-onboarding.spec.ts`

**Interfaces:**
- Consumes: `normalizePhone` (Task 2), `getSupabaseServerClient` (Task 1).
- Produces: `registerProvider(input: RegisterProviderInput): Promise<{ profileId: string; status: "pending" }>` exported from `src/app/api/admin/route.ts`; admin actions `approveProfile(id)`, `pauseProfile(id)`, `activateProfile(id)`; a profile is public only when `status='active'`.

- [ ] **Step 1: Write the failing e2e test**

Test: submit the registration form with business name, owner name, phone `0770 441 923`, category `massage`, city `Oradea`, proof URL; assert the row is `status='pending'` and the profile is **not** in the public catalog. Then as admin, click approve; assert `status='active'`, `trial_ends_at` is 30 days from now, and the profile appears in the catalog.

- [ ] **Step 2: Run to verify failure** — `npx playwright test e2e/provider-onboarding.spec.ts`, expect FAIL (no route/form).

- [ ] **Step 3: Implement the registration API and form**

`POST /api/admin` with action `register`; validates via `normalizePhone`, inserts a `pending` profile with `trial_ends_at = now + BUSINESS.trialDays`, never accepts card or fee data. Admin page lists pending profiles with approve/pause/activate buttons; each action inserts an `admin_actions` row. No automated credential parsing.

- [ ] **Step 4: Implement provider profile editing**

On the admin page, an approved provider can add services (`name`, `description`, `duration_min`, `price_display`) and availability rules/exceptions. Prices are free text and never used in a payment.

- [ ] **Step 5: Run to verify pass** — e2e test PASS.

- [ ] **Step 6: Commit**

```bash
git add platform/src/app platform/src/components platform/src/lib/db/types.ts
git commit -m "feat(platform): provider registration and admin approval"
```

---

### Task 5: Public catalog and provider profile pages

**Files:**
- Create: `platform/src/app/layout.tsx`, `platform/src/app/page.tsx`, `platform/src/app/p/[slug]/page.tsx`, `platform/src/components/provider-card.tsx`, `platform/src/lib/i18n/messages.ts`
- Modify: `platform/src/app/admin/page.tsx` (add the complementarity-map editor; this file is owned by Task 4 and later extended by Task 8)
- Test: `platform/test/e2e/catalog.spec.ts`

**Interfaces:**
- Consumes: active `profiles` and their services/reviews (Task 1), `getSupabaseClient` (Task 1).
- Produces: `t(locale: "ro"|"hu"|"en", key: string): string` from `messages.ts`, covering the UI strings used by the catalog/profile/booking/review screens; `ProviderCard` component accepting `{ profile: Profile; services: Service[]; rating: number | null }`.

- [ ] **Step 1: Write failing catalog tests**

Test 1 (empty state): with no active profiles, the home page shows a meaningful "no providers yet" message and no empty grid. Test 2: with two active profiles via `seed.sql`, both appear with category/city filters; clicking one opens `/p/<slug>` showing services, display-only prices, availability preview and reviews. Test 3: switching UI language RO→HU→EN changes chrome labels but leaves provider-authored service names byte-identical. Test 4: Maya's massage profile shows a "complementary services" suggestion containing the nails provider, not a same-category competitor (that competitor stays visible in the full catalog, which is open to everyone).

- [ ] **Step 2: Run to verify failure** — expect FAIL.

- [ ] **Step 3: Implement the catalog and profile pages**

Server components reading active profiles only. Ordering by relevance (category match, city match, availability, rating) — never by payment. No per-client filtering. Render Maya's three legacy testimonials on her profile in a separate labelled block with no star rating. Implement the admin-editable complementarity map (default pairs: massage → facial, reflexology, physiotherapy, nails; nails → massage, facial, brows) and render "complementary services" suggestions on provider profiles and on the booking confirmation screen, framed as the originating provider's recommendation.

- [ ] **Step 4: Implement `t()` and the language switcher**

UI chrome only: nav, buttons, form labels, empty states. Provider text is never passed through `t()`.

- [ ] **Step 5: Run to verify pass** — all three e2e tests PASS.

- [ ] **Step 6: Commit**

```bash
git add platform/src/app platform/src/components platform/src/lib/i18n
git commit -m "feat(platform): public catalog and provider profiles"
```

---

### Task 6: Booking flow with no double-booking

**Files:**
- Create: `platform/src/app/book/[profileId]/page.tsx`, `platform/src/components/booking-form.tsx`, `platform/src/app/api/bookings/route.ts`, `platform/src/app/api/bookings/[id]/route.ts`
- Test: `platform/test/e2e/booking.spec.ts`

**Interfaces:**
- Consumes: `generateSlots`, `isSlotBookable` (Task 2), `normalizePhone` (Task 2), `t` (Task 5).
- Produces: `POST /api/bookings` body `{ profileId, serviceId, startAt, name, phone, email?, locale }` returning `{ bookingId, signedLink }`; `PATCH /api/bookings/[id]` for cancel/reschedule via signed token; `deleteExpired` not here (Task 8).

- [ ] **Step 1: Write failing booking tests**

Test: choose a service and a generated slot, submit name/phone `0770 441 923`, assert booking row `status='confirmed'` and a signed link is returned. Test (Review Focus): fire two concurrent POSTs for the same `profileId`/`startAt`; assert exactly one 201 and one 409 with a "no longer available" message. Test: submit a phone that fails `normalizePhone`; assert 422 and no row.

- [ ] **Step 2: Run to verify failure** — expect FAIL.

- [ ] **Step 3: Implement booking creation**

Upsert `clients` by `phone_e164` (set `origin_profile_id` only if the client is new); insert booking inside a transaction; rely on the partial unique index from Task 1 plus the conflict handler for the race. Create `platform/src/lib/signed-links.ts` now with the exact Task 7 signatures `signClientToken(clientId, purpose, expiresAt)` and `verifyClientToken(token)`, implemented with HMAC-SHA256 and `process.env.LINK_SECRET` — no stub, no temporary implementation. Task 7 adds the tests and consumers. Return the signed link in the booking response and in the WhatsApp text (use it when email is absent).

- [ ] **Step 4: Implement cancel/reschedule**

`PATCH` accepts a signed token; cancellation sets `status='cancelled'` but keeps the row for audit. A cancelled booking frees the slot for `isSlotBookable`.

- [ ] **Step 5: Run to verify pass** — all booking e2e tests PASS.

- [ ] **Step 6: Commit**

```bash
git add platform/src/app/book platform/src/app/api/bookings platform/src/components/booking-form.tsx
git commit -m "feat(platform): booking flow with race-safe slots"
```

---

### Task 7: Client bookings, signed links and verified reviews

**Files:**
- Create: `platform/src/lib/signed-links.ts`, `platform/src/app/my/page.tsx`, `platform/src/app/review/[token]/page.tsx`, `platform/src/app/api/reviews/route.ts`
- Test: `platform/test/signed-links.test.ts`, `platform/test/e2e/review.spec.ts`

**Interfaces:**
- Consumes: `reviewEligibility` (Task 3), `getSupabaseServerClient` (Task 1), `t` (Task 5).
- Produces: `signClientToken(clientId: string, purpose: "bookings"|"review", expiresAt: Date): string`; `verifyClientToken(token: string): { clientId: string; purpose: string; expiresAt: Date } | null`; `POST /api/reviews` body `{ token, rating, text }`.

- [ ] **Step 1: Write failing signed-link tests**

`platform/test/signed-links.test.ts` asserts: a signed token verifies to the original payload; a tampered token returns null; an expired token returns null; a token with `purpose: "review"` is rejected by the `/my` page (test the verifier's purpose check directly).

- [ ] **Step 2: Run to verify failure** — expect FAIL.

- [ ] **Step 3: Verify and harden Task 6's `signed-links.ts`**

Task 6 already created the file with HMAC-SHA256 and `LINK_SECRET`, base64url payload `{clientId,purpose,expiresAt}`, and constant-time comparison. Confirm the purpose check is enforced by consumers; add anything missing without rewriting the file. No third-party auth library.

- [ ] **Step 4: Run signed-link tests to verify pass** — expect PASS.

- [ ] **Step 5: Write failing review e2e tests**

Test: a client with a completed booking opens the review link, submits rating 5 and text, and the review appears on the provider profile. Test: a client with only a `confirmed` booking cannot submit a review (eligibility blocks it). Test (Review Focus): a **phone-only client with no email** still receives a WhatsApp signed link in the booking response and can submit a review with it.

- [ ] **Step 6: Run to verify failure** — expect FAIL.

- [ ] **Step 7: Implement the client page, review form and API**

`/my` reads the verified token and lists that client's upcoming/past bookings with cancel/reschedule controls. `/review/[token]` renders rating + text form only when `reviewEligibility` passes. `POST /api/reviews` re-checks eligibility server-side and inserts one review per booking; the booking response from Task 6 includes the signed link in the WhatsApp text when email is absent.

- [ ] **Step 8: Run to verify pass** — expect PASS.

- [ ] **Step 9: Commit**

```bash
git add platform/src/lib/signed-links.ts platform/src/app/my platform/src/app/review platform/src/app/api/reviews
git commit -m "feat(platform): client bookings and verified reviews"
```

---

### Task 8: Completion, referral credits and admin metrics

**Files:**
- Create: `platform/src/app/api/cron/complete/route.ts`, `platform/src/lib/completion.ts`, `platform/src/app/admin/metrics.tsx`
- Modify: `platform/src/app/admin/page.tsx`, `platform/src/app/api/admin/route.ts`
- Test: `platform/test/e2e/credits.spec.ts`, `platform/test/completion.test.ts`

**Interfaces:**
- Consumes: `creditEligibility` (Task 3), `crossBookingRate` (Task 3), `BUSINESS` (Task 1).
- Produces: `completeBooking(bookingId: string, now: Date): Promise<void>` and `autoCompleteExpired(now: Date): Promise<number>` in `completion.ts`; a cron route invoking `autoCompleteExpired(new Date())`; admin metrics `providersLive`, `activeClients`, `bookings`, `crossBookingRate`, `credits`.

- [ ] **Step 1: Write failing completion tests**

`platform/test/completion.test.ts` asserts: `completeBooking` sets `status='completed'` and `completed_at`; calling it twice does not duplicate effects; `autoCompleteExpired(new Date("2026-12-01T12:00:00Z"))` completes only confirmed bookings whose `start_at` is more than 24h earlier.

- [ ] **Step 2: Run to verify failure** — expect FAIL.

- [ ] **Step 3: Implement `completion.ts` and the cron route**

Provider "mark completed" calls `completeBooking`; the cron route calls `autoCompleteExpired` and is protected by a secret header. Completion is what triggers the review request — no payment signal exists.

- [ ] **Step 4: Run completion tests to verify pass** — expect PASS.

- [ ] **Step 5: Write failing credit/metrics e2e tests**

Test: Maya brings client C; C books nails (complementary), the nails booking completes; assert a `$5` credit row exists for Maya with `voided=false`, and the admin metrics show one cross-booking. Test (Review Focus): the same cross-booking is cancelled before completion; assert no credit exists and no review is eligible.

- [ ] **Step 6: Run to verify failure** — expect FAIL.

- [ ] **Step 7: Implement credit posting and the admin metrics panel**

On booking completion call `creditEligibility`; if eligible insert a `referral_credits` row with `amount_usd = 5`. Void the credit when a booking is cancelled before completion. Admin metrics compute `crossBookingRate` from clients' distinct completed provider ids. Fee status is an admin-editable soft pause; no automatic de-listing.

- [ ] **Step 8: Run to verify pass** — expect PASS.

- [ ] **Step 9: Commit**

```bash
git add platform/src/app/api/cron platform/src/lib/completion.ts platform/src/app/admin
git commit -m "feat(platform): completion, referral credits and metrics"
```

---

### Task 9: Brand launch, Maya migration and deployment

**Files:**
- Create: `platform/README.md` (deployment + fee-collection runbook), `platform/.env.example` (all required secrets)
- Modify: root `index.html` (temporary redirect banner only), `platform/src/app/p/[slug]/page.tsx`
- Test: `platform/test/e2e/happy-path.spec.ts`

**Interfaces:**
- Consumes: all of the above.
- Produces: a deployed URL, Maya's profile at `/p/restore-by-maya`, and a documented manual billing process.

- [ ] **Step 1: Write the failing end-to-end happy path**

Test: two seeded providers are live; a client arrives, books massage with Maya, marks completed, reviews it, then discovers and books nails, completes it, and Maya's credit appears in admin. Assert no card field exists anywhere in the flow and no provider can see another provider's client list.

- [ ] **Step 2: Run to verify failure** — expect FAIL until deployed seed data and redirect are in place.

- [ ] **Step 3: Port Maya's content into her profile**

Move the existing hero/services/about copy and the three labelled legacy testimonials into `seed.sql` for `/p/restore-by-maya`. Do not import them as platform reviews. Add the nail-artist profile as the second provider.

- [ ] **Step 4: Configure deployment and secrets**

Set Supabase EU region; configure `LINK_SECRET`, `CRON_SECRET`, Supabase URL/anon/service keys; deploy to Vercel or Netlify; add the cron schedule for `/api/cron/complete` (hourly). Add a root banner linking to the new platform; switch the old site to a full redirect only after the platform is verified live.

- [ ] **Step 5: Document manual billing**

README: 30-day trial, $20/month thereafter, bank transfer or cash recorded by admin, founding-provider handling, no automatic de-listing, how to export/delete client data on request.

- [ ] **Step 6: Run to verify pass** — full happy path PASS against the deployed URL, `npx vitest run` and `npx playwright test` both green.

- [ ] **Step 7: Commit**

```bash
git add platform index.html
git commit -m "feat(platform): launch two-provider marketplace"
```

---

## Self-Review Notes

- Every spec v1 goal is covered: registration/verification (T4), profiles (T5), real booking (T2/T6), client identity (T2/T6/T7), verified reviews (T3/T7), discovery (T5), credit (T3/T8), admin (T4/T8), fee promise (T1/T9), privacy (T1/T7/T9).
- Parked v2 exclusivity has no task, per the partner's explicit decision.
- All five Review Focus inputs have named tests: double-booking (T6), stale availability (T2), phone-only client (T7), cancellation after credit (T8), empty catalog (T5).
- Signature consistency: `reviewEligibility(booking, reviewerId, existingReviews)` is three-argument everywhere (Task 3 defines it, Task 7 consumes it); `signClientToken` is stubbed in Task 6 and replaced in Task 7.
