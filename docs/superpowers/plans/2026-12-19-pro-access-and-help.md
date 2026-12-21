# Pro Access, Self-Service Desk and Help System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give every professional a 7-day free Pro desk with MERO-like statistics and self-service editing, then metered 30-day access via admin-issued codes, with a designed help system and corrected wording in all locales — at $0 cost.

**Architecture:** Signed provider links replace accounts; a new `profiles.pro_access_until` field and a one-time `provider_access_codes` table drive the countdown. A server-only `/api/provider` route derives the profile from the verified token and performs service-role writes; admin issues codes and links from a new console section. Reusable help components live in `src/components/help/` and read tri-lingual copy from the existing dictionary.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, Supabase Postgres/RLS, Netlify Functions, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-19-pro-access-and-help-design.md`

## Global Constraints

- Keep total platform cost at **$0**: no payment gateway, no card fields, no email/SMS sender, no new hosted service.
- No provider passwords/accounts; the `provider` token purpose is distinct from `bookings` and `review`.
- All privileged writes use `getSupabaseAdminClient()` in server modules; never widen RLS.
- Admin console stays English-only; public site and Pro desk are RO/HU/EN with identical key sets.
- Existing `data-testid`s, token names and locale parity tests must remain green.
- The Netlify badge owns the bottom 72px on mobile; no new floating control may enter that strip.
- Commit frequently **locally**, but push to `origin/main` **once** at the end to conserve Netlify credits (15 per deploy).
- Exact extend-card copy is fixed in the spec; do not invent bank details or payment references.

## Review Focus

- A `bookings` or `review` signed token used on `/pro` must be rejected — task 4 test `provider token purpose is enforced`.
- A redeemed code must be single-use, profile-bound and stack correctly — task 2 tests `code is single use` and `codes stack from current expiry`.
- A provider must never edit another provider's rows, even if the body claims a different `profileId` — task 4 test `profile is taken from token, not body`.
- Expired Pro access must lock only the desk, never the public catalog listing — task 5 test `expired access keeps catalog profile live`.
- Help and countdown UI must stay clear of the Netlify badge on 375px — task 7 test `help control stays out of badge strip` plus the existing mobile-badge suite.
- All RO/HU/EN dictionaries must keep identical keys and placeholders — task 8 test `locale parity`.

---

### Task 1: Database schema for Pro access

**Files:**
- Create: `platform/supabase/migrations/0007_pro_access.sql`
- Modify: `platform/src/lib/db/types.ts`

**Interfaces:**
- Produces: `Profile.pro_access_until: string | null`, `Profile.contact: { phoneDisplay?: string; whatsapp?: string; facebook?: string }`, `ProviderAccessCode` type with fields `id, code, profile_id, created_at, redeemed_at, duration_days`.

- [ ] **Step 1: Write the migration**

```sql
alter table public.profiles
  add column if not exists pro_access_until timestamptz,
  add column if not exists contact jsonb not null default '{}'::jsonb;

create table if not exists public.provider_access_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  duration_days int not null default 30 check (duration_days > 0),
  created_at timestamptz not null default now(),
  redeemed_at timestamptz
);

create index provider_access_codes_profile_idx
  on public.provider_access_codes (profile_id);

-- Existing active providers get a fresh 7 days so nobody starts locked.
update public.profiles
  set pro_access_until = now() + interval '7 days'
  where status = 'active' and pro_access_until is null;
```

RLS stays enabled with no new policies; `0006` already grants `service_role` on new tables.

- [ ] **Step 2: Apply the migration to the remote database**

Run: `npx supabase@latest db query --remote="postgresql://postgres:<DB_PASSWORD>@db.imdvrlndwnrtjzjbuqnt.supabase.co:5432/postgres" --yes "<one statement at a time>"`
Expected: `ALTER TABLE`, `CREATE TABLE`, `CREATE INDEX`, `UPDATE n` — the CLI cannot run multiple statements in one call.

- [ ] **Step 3: Add the TypeScript types**

Add `pro_access_until`, `contact` and the `ProviderAccessCode` interface in `platform/src/lib/db/types.ts`.

- [ ] **Step 4: Run the type check**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 5: Commit**

`git add platform/supabase/migrations/0007_pro_access.sql platform/src/lib/db/types.ts && git commit -m "feat(db): add Pro access fields and one-time codes"`

---

### Task 2: Provider token and access-code logic

**Files:**
- Modify: `platform/src/lib/signed-links.ts`, `platform/test/signed-links.test.ts`
- Create: `platform/src/lib/pro-access.ts`, `platform/test/pro-access.test.ts`

**Interfaces:**
- Consumes: `LINK_SECRET`, `Profile`, `ProviderAccessCode`.
- Produces:
  - `signProviderToken(profileId: string, expiresAt: Date): string`
  - `verifyProviderToken(token: string): { profileId: string; purpose: string; expiresAt: Date } | null`
  - `generateAccessCode(): string` — `BA-30-XXXX`, Uppercase A–Z/2–9, no ambiguous characters.
  - `redeemAccessCode(code: string, profileId: string, now?: Date): Promise<{ accessUntil: string }>` — throws `RouteError` on missing/used/wrong-profile codes; sets `greatest(now(), pro_access_until) + 30 days`.
  - `grantTrial(profileId: string, now?: Date): Promise<void>` — sets 7 days; called by admin approval.

- [ ] **Step 1: Write failing token tests**

In `platform/test/signed-links.test.ts`, assert: a `provider` token verifies with the same `profileId`; a `bookings` token passed to `verifyProviderToken` returns `null`; a tampered token returns `null`.

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run test/signed-links.test.ts`
Expected: FAIL — `signProviderToken` not exported.

- [ ] **Step 3: Implement the token functions**

Extend `ClientTokenPurpose` to include `"provider"` with a `profileId` variant; keep the existing HMAC and constant-time comparison. Do not weaken purpose checks.

- [ ] **Step 4: Run token tests**

Run: `npx vitest run test/signed-links.test.ts`
Expected: PASS.

- [ ] **Step 5: Write failing access-code tests**

In `platform/test/pro-access.test.ts` assert: `generateAccessCode()` matches `/^BA-30-[A-Z2-9]{4}$/`; redeeming an unused code adds exactly 30 days; a second redemption returns a 409-style `RouteError`; a code for another profile is rejected; `grantTrial` sets `now + 7 days` without lowering an existing later expiry. Use a mocked Supabase admin client in the test style already used by `test/credit.test.ts`.

- [ ] **Step 6: Run them to verify they fail**

Run: `npx vitest run test/pro-access.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 7: Implement `pro-access.ts`**

Use `getSupabaseAdminClient()`, compare codes case-insensitively, mark `redeemed_at` atomically with the profile update in a single RPC or guarded update; treat a concurrent second redemption as an error rather than a double grant.

- [ ] **Step 8: Run unit tests and commit**

Run: `npx vitest run test/pro-access.test.ts test/signed-links.test.ts`
Expected: PASS.
`git add platform/src/lib platform/test && git commit -m "feat(pro): signed provider links and one-time access codes"`

---

### Task 3: Provider statistics

**Files:**
- Create: `platform/src/lib/pro-stats.ts`, `platform/test/pro-stats.test.ts`

**Interfaces:**
- Consumes: `Booking[]`, `Client[]`, `Review[]`, `ReferralCredit[]`, `AvailabilityRule[]`, `AvailabilityException[]`, `profileId: string`, `now: Date`.
- Produces: `ProviderStats` with `bookings`, `newClients`, `returningClients`, `cancellations`, `occupancyPercent`, `rating`, `crossBookings`, `creditsEarned`, all computed over the last 30 days except `rating` (all time).

- [ ] **Step 1: Write failing tests with fixed fixtures**

Assert: a client's first-ever booking counts as new; a second booking in the window counts as returning; a cancelled booking increments `cancellations` and is excluded from occupancy minutes; exceptions subtract available minutes; a review from another provider's client does not affect this profile's rating; a credit with `origin_profile_id = profileId` counts as earned.

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run test/pro-stats.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement the pure function**

Signature: `computeProviderStats(input: ProviderStatsInput): ProviderStats`. Occupancy = `bookedMinutes / availableMinutes * 100`, rounded to whole percent, `0` when no availability. Window = `[now - 30 days, now]`.

- [ ] **Step 4: Run tests and commit**

Run: `npx vitest run test/pro-stats.test.ts`
Expected: PASS.
`git add platform/src/lib/pro-stats.ts platform/test/pro-stats.test.ts && git commit -m "feat(pro): MERO-style provider statistics"`

---

### Task 4: Provider API and server actions

**Files:**
- Create: `platform/src/app/api/provider/route.ts`, `platform/src/lib/provider.ts`
- Modify: `platform/src/app/api/admin/route.ts`, `platform/src/lib/admin.ts`, `platform/test/e2e/pro-access.spec.ts`

**Interfaces:**
- Consumes: `verifyProviderToken`, `redeemAccessCode`, `computeProviderStats`, admin add-service/rule helpers.
- Produces: `GET /api/provider` → `{ profile, services, rules, exceptions, accessUntil, stats }`; `POST /api/provider` with `x-provider-token` header and body `{ action: "redeem"|"addService"|"updateService"|"setServiceActive"|"addRule"|"deleteRule"|"addException"|"deleteException"|"saveProfile", code?, input? }`. Admin actions: `make_access_code`, `make_pro_link`.

- [ ] **Step 1: Write failing e2e tests**

In `platform/test/e2e/pro-access.spec.ts`: a `bookings` token gets 401; an invalid/used code returns 422 and changes nothing; a body claiming another `profileId` cannot edit that provider's service; admin can create a code and a pro link; a valid token GETs stats.

- [ ] **Step 2: Run to verify they fail**

Run: `npx playwright test test/e2e/pro-access.spec.ts --reporter=list`
Expected: FAIL — 404 on `/api/provider`.

- [ ] **Step 3: Implement the route and lib**

Derive `profileId` only from the verified token; check `purpose === "provider"`; wrap errors as `RouteError` with friendly JSON. Log every write in `admin_actions` with `actor = provider:<profileId>`. Extend `grantTrial` into `approveProfile` so approval starts the 7-day clock.

- [ ] **Step 4: Run the e2e tests and commit**

Run: `npx playwright test test/e2e/pro-access.spec.ts --reporter=list`
Expected: PASS.
`git add platform/src/app/api platform/src/lib && git commit -m "feat(pro): server-only provider API and admin code issuance"`

---

### Task 5: Pro desk UI

**Files:**
- Create: `platform/src/app/pro/page.tsx`, `platform/src/app/pro/pro.module.css`, `platform/src/app/pro/sections.tsx`
- Modify: `platform/src/components/site-header.tsx`, `platform/src/lib/i18n/messages.ts`
- Test: `platform/test/e2e/pro-desk.spec.ts`

**Interfaces:**
- Consumes: `GET/POST /api/provider`, `pro.*` dictionary keys, `HelpButton` from task 7 (add a no-op stub import if task 7 is not yet merged, then replace).
- Produces: `/pro?token=…` page with `data-testid="pro-desk"`, `pro-countdown`, `pro-extend-card`, `pro-stats`, `pro-services`, `pro-hours`, `pro-profile`, `pro-help`.

- [ ] **Step 1: Write failing e2e tests**

Assert: a fresh provider sees `7 zile` countdown and active desk; an expired `pro_access_until` shows the exact extend card copy and keeps `/p/restore-by-maya` reachable; adding a service through the desk appears in the public profile after refresh; the extend card contains no input whose name or type suggests a card/payment field.

- [ ] **Step 2: Run to verify they fail**

Run: `npx playwright test test/e2e/pro-desk.spec.ts --reporter=list`
Expected: FAIL — no `/pro` page.

- [ ] **Step 3: Implement the page and sections**

Client page moves the token to `sessionStorage` and strips the query string; stat cards include a "last 30 days" label; countdown badge green > 7 days, amber ≤ 7, locked at 0; the extend card uses the exact spec copy in RO/HU/EN and the three numbered steps; no red scare styling.

- [ ] **Step 4: Run tests and commit**

Run: `npx playwright test test/e2e/pro-desk.spec.ts --reporter=list`
Expected: PASS.
`git add platform/src/app/pro platform/src/components platform/src/lib/i18n && git commit -m "feat(pro): self-service desk with countdown and extend card"`

---

### Task 6: Admin Pro access section

**Files:**
- Create: `platform/src/app/admin/pro-access-section.tsx`
- Modify: `platform/src/app/admin/page.tsx`, `platform/src/lib/i18n/messages.ts`
- Test: `platform/test/e2e/pro-access.spec.ts` (extend)

**Interfaces:**
- Consumes: admin actions `make_access_code`, `make_pro_link`.
- Produces: a seventh admin rail item **Pro access** with per-provider `Copy pro link`, `Make access code`, and a compact code list showing created/redeemed dates.

- [ ] **Step 1: Write a failing e2e assertion**

With the admin secret, click **Pro access**, choose Maya, create a code, and assert a `BA-30-` value appears and is copied to the clipboard (or shown in a selectable input); assert an audit row is added.

- [ ] **Step 2: Run to verify it fails**

Run: `npx playwright test test/e2e/pro-access.spec.ts --reporter=list`
Expected: FAIL — no Pro access section.

- [ ] **Step 3: Implement the section**

Follow `admin/services-section.tsx` patterns; no new endpoint shape; all actions keep the confirmation + audit conventions.

- [ ] **Step 4: Run tests and commit**

Run: `npx playwright test test/e2e/pro-access.spec.ts --reporter=list`
Expected: PASS.
`git add platform/src/app/admin platform/src/lib/i18n && git commit -m "feat(admin): issue pro links and access codes"`

---

### Task 7: Help system

**Files:**
- Create: `platform/src/components/help/HelpButton.tsx`, `HelpPanel.tsx`, `InfoTip.tsx`, `help.module.css`, `platform/src/lib/help-content.ts`, `platform/test/e2e/help.spec.ts`
- Modify: `platform/src/components/site-header.tsx`, `platform/src/app/admin/page.tsx`, `platform/src/app/pro/page.tsx`, catalog/profile/booking/my/review/register pages where contextual tips belong.

**Interfaces:**
- Consumes: `help.*` keys from `messages.ts`, `Locale`.
- Produces: `<HelpButton page="catalog"|"profile"|"booking"|"my"|"review"|"register"|"admin"|"pro" />` opening an accessible dialog with 3–5 steps; `<InfoTip textKey="..." />` rendering a small `?` balloon.

- [ ] **Step 1: Write failing e2e tests**

Assert: the header help button opens a panel on catalog, profile, booking and pro; the panel has a heading, numbered steps and a `Got it` close; Escape closes it; `document.elementFromPoint` at the Netlify badge rectangle never returns a help control at 375px.

- [ ] **Step 2: Run to verify they fail**

Run: `npx playwright test test/e2e/help.spec.ts --reporter=list`
Expected: FAIL — no help button.

- [ ] **Step 3: Implement components and wire pages**

Use the existing `Modal` component and `t()` dictionary; place the header button beside the language switcher, never bottom-right; add `InfoTip` beside catalog filters, booking slot picker and the pro countdown/stats. Help copy is short, plain and translated; admin help is English-only.

- [ ] **Step 4: Run help + mobile-badge tests and commit**

Run: `npx playwright test test/e2e/help.spec.ts test/e2e/mobile-badge.spec.ts --reporter=list`
Expected: PASS.
`git add platform/src/components platform/src/lib && git commit -m "feat(help): contextual how-to across all views"`

---

### Task 8: Wording corrections and contact fallback

**Files:**
- Modify: `platform/src/lib/i18n/messages.ts`, `platform/src/app/layout.tsx`, `platform/src/components/LandingExtras.tsx`, `platform/src/app/p/[slug]/page.tsx`, `platform/test/i18n.test.ts`, `platform/test/e2e/landing-content.spec.ts`

**Interfaces:**
- Consumes: `Profile.contact`, global `BRAND` as fallback.
- Produces: `providerContact(profile: Profile)` returning `{ phoneDisplay, phoneHref, whatsapp, facebook }` with per-provider values when set, else `BRAND`.

- [ ] **Step 1: Write failing tests**

In `test/i18n.test.ts` assert the exact corrected strings from the spec for RO/HU/EN and that key/placeholder parity still holds. In `landing-content.spec.ts` assert a profile with `contact` set uses its own WhatsApp URL and a profile without it still shows the global one.

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run test/i18n.test.ts && npx playwright test test/e2e/landing-content.spec.ts --reporter=list`
Expected: FAIL — old wording and no contact override.

- [ ] **Step 3: Apply the exact replacements, metadata title and contact fallback**

Use the spec's verbatim strings. Do not rewrite legacy client messages. Pass `profile` into `LandingExtras`.

- [ ] **Step 4: Run tests and commit**

Run: `npx vitest run test/i18n.test.ts && npx playwright test test/e2e/landing-content.spec.ts --reporter=list`
Expected: PASS.
`git add platform/src platform/test && git commit -m "fix(i18n): correct wording, title and per-provider contacts"`

---

### Task 9: Full verification and single deploy

**Files:** none (verification only).

- [ ] **Step 1: Run the complete local suite**

Run: `npx vitest run && npx playwright test --reporter=list && npm run build`
Expected: unit tests pass, all e2e tests pass (including the original 56 plus new ones), build succeeds.

- [ ] **Step 2: Push once**

Run: `git push origin HEAD:main`
Expected: one new production deploy.

- [ ] **Step 3: Verify live**

Open `https://beauty-agenda.netlify.app/pro` with an issued token, redeem a code, confirm countdown and stats; open `/p/restore-by-maya` and confirm contact links and help panel; check the admin Pro access section; confirm the hourly cron still returns `{"completed":0}` with its secret.

- [ ] **Step 4: Confirm cost**

Expected: one deploy consumed, Free team credits reduced by 15 only.
