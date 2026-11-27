# Marketplace platform

Next.js 15 + Supabase implementation of the two-provider booking marketplace
described in `../docs/superpowers/specs/2026-11-27-marketplace-platform-design.md`.

The existing static salon site at the repository root is untouched; this app
lives entirely under `platform/`.

## What exists in this task

- Next.js/TypeScript scaffold (`package.json`, `tsconfig.json`, `next.config.ts`)
- Full v1 Postgres schema, integrity triggers and RLS
  (`supabase/migrations/0001_init.sql`)
- Local seed with two live providers and the default complementarity map
  (`supabase/seed.sql`)
- Database row types (`src/lib/db/types.ts`), business rules
  (`src/lib/config.ts`) and Supabase browser/server clients
- Schema assertion tests and business-rule tests

No UI, booking flow or admin console yet — those are later tasks.

## Prerequisites

- Node.js 20+
- Supabase CLI (with Docker) for the local database
- `psql` for manual inspection

## Setup

```bash
cd platform
npm install
cp .env.example .env.local   # fill in the values
supabase start               # local Postgres/Auth/Storage
supabase db reset            # applies 0001_init.sql and seed.sql
npm run dev
```

For a linked Supabase project (EU region):

```bash
supabase link --project-ref <ref>
supabase db push
psql "$DATABASE_URL" -c "\dt"
```

## Scripts

| Command             | Purpose                                  |
| ------------------- | ---------------------------------------- |
| `npm run dev`       | Next.js dev server                       |
| `npm run build`     | Production build                         |
| `npm test`          | Vitest unit/schema tests                 |
| `npm run typecheck` | `tsc --noEmit`                           |

## Schema

Ten tables, all with row level security enabled:

| Table                     | Purpose                                                        |
| ------------------------- | -------------------------------------------------------------- |
| `profiles`                | Provider business; public only while `status = 'active'`       |
| `services`                | Bookable services; `price_display` is free text, never charged |
| `availability_rules`      | Recurring weekly windows (`weekday` 0 = Sunday … 6 = Saturday) |
| `availability_exceptions` | Date overrides; both times null blocks the whole day           |
| `clients`                 | E.164-keyed client; `origin_profile_id` is immutable once set  |
| `bookings`                | Confirmed/completed/cancelled appointments                     |
| `reviews`                 | One verified review per completed booking, rating 1–5          |
| `referral_credits`        | $5 fee-discount ledger for completed cross-bookings            |
| `admin_actions`           | Append-only audit log                                          |
| `complementary_services`  | Admin-editable category suggestion map                         |

### Integrity rules enforced by the database

- A partial unique index on `bookings(profile_id, start_at)` where
  `status <> 'cancelled'` makes double-booking a database error; cancelling
  frees the slot.
- `reviews.booking_id` is unique, and a trigger rejects reviews unless the
  booking is `completed` with the same client and provider. Only the provider
  (or an admin/auto-complete job) can mark a booking completed, so a client
  cannot mint a review for themselves.
- `reviews.rating` is constrained to 1-5.
- Providers cannot change their own `profiles.status` or `trial_ends_at`; only
  an admin (or the service role) can approve, pause or extend a trial.
- A booking's `client_id`, `profile_id` and `service_id` are immutable for
  non-privileged callers, and a composite FK ties `(profile_id, service_id)` to
  `services` — a client cannot move a booking onto another provider's calendar.
- `clients.origin_profile_id` / `attributed_at` cannot change once set.
- There is no delete policy on providers/bookings: pause and cancel instead.

### RLS model

Identity comes from the Supabase JWT:

- provider: `profile_id` claim (custom claim on the Auth user)
- client: `client_id` claim (issued after verifying a signed link)
- admin: `app_metadata.role = 'admin'` (checked by `is_admin()`)
- anonymous: public catalog and registration only

v1 does not provision custom claims. Provider, admin and client writes will run
through server routes using the service-role key with explicit server-side
authorization (ADMIN_SECRET for admin routes, the HMAC token for client
routes); those routes are later tasks. The claim-based policies and integrity
triggers remain as defence in depth; do not widen public RLS to make a route
work.

Anonymous visitors can read active profiles, active services, availability of
active providers, reviews and the complementarity map; they can insert a
`pending` profile and a client row. Booking creation is a server-side flow with
the service role — the booking identity trigger rejects anonymous inserts.
Anonymous visitors cannot read another client's phone/email, bookings or
reviews. Providers see only rows for their own `profile_id` (plus the clients
who have booked them). Admins see everything and every admin write is expected
to be recorded in `admin_actions`.

**Trust boundary:** signed-link actions (a client reading "my bookings",
cancelling, or posting a review) are authorised by the HMAC token in the app,
which RLS cannot see. Those routes must verify the token and use a privileged
service-role client; never widen the policies to anonymous access to make them
work.

## Business rules

`BUSINESS` in `src/lib/config.ts` is the single source of truth:

- $20/month operating fee, 30-day free trial, no card
- $5 referral credit on a completed cross-booking
- 30-day attribution window
- one credit per (client, originating provider) pair per 12 months
- bookings auto-complete 24 hours after the slot starts

Prices are display strings only. The platform never processes, stores or
guarantees payments for services.
