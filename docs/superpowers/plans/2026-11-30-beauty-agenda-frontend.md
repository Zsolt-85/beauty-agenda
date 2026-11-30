# Beauty Agenda Frontend Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the unstyled platform UI with the approved Beauty Agenda design system — modular, token-driven, data-driven, RO/HU/EN, accessible and responsive — without changing business logic.

**Architecture:** All visual decisions live in one token stylesheet and one brand config. All words live in the existing i18n dictionary. Content comes from the existing APIs/seed. Each screen is a route composing small components with their own CSS Modules; the existing `data-testid` hooks and server actions stay intact so current e2e coverage keeps passing.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, plain CSS with custom properties and CSS Modules, Vitest, Playwright. No Tailwind, no UI library, no new runtime dependency.

**Spec:** `docs/superpowers/specs/2026-11-28-wellness-time-design.md`
**Approved mockup:** `.superpowers/brainstorm/894-1796033332/content/beauty-agenda-mockup.html`
**Existing backend plan:** `docs/superpowers/plans/2026-11-27-marketplace-platform.md`

## Global Constraints

- Public product name: **Beauty Agenda**; internal codename "Wellness Time / Atelier". Domain target `beautyagenda.ro`.
- Palette tokens exactly: `--paper #F6F3EC`, `--surface #FFFFFF`, `--ink #1D2A26`, `--primary #1F4D43`, `--accent #C08A2E`, `--muted #69756F`, `--line #DED9CE`, `--success #2F7D5B`, `--danger #B23A2E`.
- Type: Fraunces display, DM Sans UI; radii 16px cards / 10px inputs / 999px pills / 8px chips; one card shadow `0 6px 18px rgba(29,42,38,.06)`.
- One brand config `src/lib/brand.ts`; no product name literal in any component. One copy source `src/lib/i18n/messages.ts`; no inline UI strings. One token source `src/styles/tokens.css`; no raw hex in components.
- One image manifest `src/lib/images.ts`; components request images by key. Generated images live in `platform/public/images/`.
- RO/HU/EN chrome, provider-authored text never translated. Locale in `?locale=` and **always preserved by every navigation**, including signed links on `/my` and `/review/[token]`.
- No payments, card data, deposits, invoices, inventory. Prices are display-only text. No dark theme. No new dependencies.
- Accessibility: skip link, visible focus 2px primary + 2px offset, 44px touch targets, reduced motion, `aria-live` on async confirmation, modal focus move/restore.
- All existing `data-testid` hooks must remain. All 93 unit tests and 28 e2e tests must still pass at the end.
- Business rules unchanged: one service per booking; booking end comes from the generated slot; no fake availability; city-only map link, no address field; review minimum client-side only; no approval-time promise.

## Review Focus

- **Renaming the product must be a one-file change** — test that the wordmark, metadata and copy all read from `brand.ts`.
- **Language switching on signed routes must keep `token` and `booking`** — e2e asserts the switched URL retains both params.
- **No card or payment field may appear on any screen** — e2e scans every input's name/placeholder/type on all visited pages.
- **Redesign must not break existing test hooks** — e2e asserts the full legacy `data-testid` set still exists.
- **Modal and keyboard behaviour must survive restyling** — e2e checks focus moves into the booking dialog and returns on close; `prefers-reduced-motion` disables transitions.

---

## File structure

```
platform/src/lib/brand.ts                  # BRAND config (single rename point)
platform/src/lib/images.ts                 # IMAGE manifest (key -> /images/*.webp)
platform/src/styles/tokens.css             # all design tokens
platform/src/app/globals.css               # reset, base, focus, utilities
platform/src/components/ui/{Button,Field,Badge,Rating,EmptyState,Alert,Modal}.tsx + .module.css
platform/src/components/{SiteHeader,BottomNav,ProviderCard,ProviderRail,ServiceList,ReviewList,ComplementaryList,DayStrip,SlotList,BookingForm,ProviderForm,ReviewForm,BookingControls}.tsx + .module.css
platform/src/app/{page,p/[slug]/page,book/[profileId]/page,register/page,my/page,review/[token]/page,admin/page}.tsx + .module.css
platform/src/lib/format.ts                 # formatDateTime/formatPrice shared helpers
platform/public/images/*.webp              # generated imagery, optimized
```

---

### Task 1: Foundation — brand, tokens, shell, primitives

**Files:**
- Create: `platform/src/lib/brand.ts`, `platform/src/lib/images.ts`, `platform/src/lib/format.ts`, `platform/src/styles/tokens.css`, `platform/src/app/globals.css`, `platform/src/components/ui/*.tsx`, `platform/src/components/ui/*.module.css`, `platform/src/components/BottomNav.tsx`, `platform/src/components/BottomNav.module.css`
- Modify: `platform/src/app/layout.tsx`, `platform/src/components/site-header.tsx` (+ new `site-header.module.css`), `platform/src/lib/i18n/messages.ts`
- Test: `platform/test/brand.test.ts`, `platform/test/e2e/shell.spec.ts`

**Interfaces:**
- Consumes: existing `t(locale, key)` and `LOCALES` from `messages.ts`.
- Produces: `BRAND` with `{first, last, productName, domain, tagline}`; `IMG` map with keys `hero`, `massage`, `nails`, `facial`; `formatDateTime(date: Date|string, locale: Locale, options?): string`; `UI` primitives with typed props; `SiteHeader({locale, pathname, params})` now spreads **all** params into every language link.

- [ ] **Step 1: Write failing brand/copy tests**

`platform/test/brand.test.ts` asserts: changing `BRAND.productName` changes the rendered wordmark helper `wordmark()`; no `.tsx` file under `src/app` or `src/components` contains the literal "Beauty Agenda"; `messages.ts` has identical key sets for ro/hu/en including all new chrome keys.

- [ ] **Step 2: Run to verify failure** — `cd platform && npx vitest run test/brand.test.ts`; expect FAIL.

- [ ] **Step 3: Create brand config, image manifest, format helpers and token/global CSS**

`brand.ts` holds the only product-name literal. `images.ts` maps keys to `/images/<key>.webp`. `tokens.css` pins §5 values exactly; `globals.css` provides reset, `:focus-visible`, skip link, reduced-motion and base type. Copy the four Gemini PNGs from the mockup content dir into `public/images/` and convert to WebP with an existing local tool (or keep PNG if no converter — record the choice).

- [ ] **Step 4: Build UI primitives and shell**

Create `Button`, `Field`, `Badge`, `Rating` (SVG star, not emoji), `EmptyState`, `Alert`, `Modal` (focus trap + `aria-modal`). Refactor `layout.tsx` to import `globals.css`, use server-side `<html lang>` derived from `searchParams.locale`, render skip link, and remove the inline `<style>`/`<script>`. Refactor `SiteHeader` to wordmark from `BRAND`, translated nav, and full param preservation; add `BottomNav` with three tabs hidden on desktop.

- [ ] **Step 5: Run tests to verify pass** — `npx vitest run test/brand.test.ts`, `npx playwright test test/e2e/shell.spec.ts`, `npx tsc --noEmit`; expect PASS, including the signed-token preservation assertion.

- [ ] **Step 6: Commit** — include the four design/audit docs that are currently untracked.

```bash
git add platform/src docs
git commit -m "feat(ui): brand config, tokens, shell and primitives"
```

---

### Task 2: Catalog and provider cards

**Files:**
- Create: `platform/src/components/ProviderCard.tsx`, `platform/src/components/ProviderCard.module.css`, `platform/src/components/CategoryChips.tsx`, `platform/src/components/CategoryChips.module.css`, `platform/src/app/page.module.css`
- Modify: `platform/src/app/page.tsx`, `platform/src/lib/i18n/messages.ts`
- Test: `platform/test/e2e/catalog.spec.ts` (extend, keep all existing cases)

**Interfaces:**
- Consumes: `loadCatalog()`, `matchesFilters()`, `sortByRelevance()` from `src/lib/catalog.ts`; `IMG` from Task 1; UI primitives.
- Produces: `ProviderCard({profile, services, rating, locale})` and `CategoryChips({values, selected, locale})`.

- [ ] **Step 1: Write failing e2e assertions for the designed catalog**

Extend `catalog.spec.ts`: hero headline visible; search has two labelled segments and one primary button; exactly three provider cards with images loaded from the manifest; all legacy `data-testid` hooks present; no `input` whose name/placeholder/type contains `card`, `payment` or `cvv`; 375px viewport has no horizontal scroll.

- [ ] **Step 2: Run to verify failure** — `npx playwright test test/e2e/catalog.spec.ts`; expect FAIL on new assertions.

- [ ] **Step 3: Implement catalog layout**

Server component keeps existing filter/search contract (`?category=`, `?city=`, `?locale=`). Hero: serif headline, two-segment pill search, image from `IMG.hero`. Category chips from distinct profile categories. Cards: image mosaic (up to 3 keys with deterministic fallback), name, SVG star + rating + review count, city, up to 3 services with display-only prices, profile link. Empty/no-results states use `EmptyState`. All styles from tokens/CSS Module.

- [ ] **Step 4: Run tests to verify pass** — focused e2e, full `npx vitest run`, `npx tsc --noEmit`.

- [ ] **Step 5: Commit**

```bash
git add platform/src
git commit -m "feat(ui): designerly catalog and provider cards"
```

---

### Task 3: Provider profile and rail

**Files:**
- Create: `platform/src/components/ProviderRail.tsx`, `platform/src/components/ProviderRail.module.css`, `platform/src/components/ServiceList.tsx`, `platform/src/components/ServiceList.module.css`, `platform/src/components/ReviewList.tsx`, `platform/src/components/ReviewList.module.css`, `platform/src/app/p/[slug]/page.module.css`
- Modify: `platform/src/app/p/[slug]/page.tsx`, `platform/src/components/complementary-services.tsx` (+ module CSS), `platform/src/lib/i18n/messages.ts`
- Test: `platform/test/e2e/catalog.spec.ts` (extend profile cases)

**Interfaces:**
- Consumes: profile `brochure` JSON shape from Task 1 seed, `loadCatalog()`, `IMG`, UI primitives.
- Produces: `ProviderRail({profile, services, locale})`, `ServiceList({services, locale})`, `ReviewList({reviews, legacy, locale})`.

- [ ] **Step 1: Write failing profile e2e assertions**

Assert: hero photo mosaic renders; services show duration + display price + one Rezervă control each; verified reviews section is separate from the legacy block; legacy block carries its "not verified, no stars" note and no star glyphs; rail shows city + area map link (never a street address), hours and open/closed status; language switch preserves slug and locale; no card fields.

- [ ] **Step 2: Run to verify failure** — expect FAIL.

- [ ] **Step 3: Implement profile screens**

Keep `data-testid` hooks (`legacy-testimonials`, `platform-review`, `complementary-suggestion`, `service-name`, `service-price`). Keep the brochure JSON parsing defensive. Use generic illustrative images from `IMG` with the explicit note that they do not depict a specific provider. The map link is built from city + category only. Complementary suggestions stay framed as the provider's recommendation and same-category competitors remain in the open catalog.

- [ ] **Step 4: Run tests to verify pass** — focused e2e, full unit suite, typecheck.

- [ ] **Step 5: Commit**

```bash
git add platform/src
git commit -m "feat(ui): provider profile and sticky rail"
```

---

### Task 4: Booking dialog redesign

**Files:**
- Create: `platform/src/components/DayStrip.tsx`, `platform/src/components/SlotList.tsx`, `platform/src/components/booking-modal.module.css`, `platform/src/app/book/[profileId]/page.module.css`
- Modify: `platform/src/app/book/[profileId]/page.tsx`, `platform/src/components/booking-form.tsx`, `platform/src/lib/i18n/messages.ts`
- Test: `platform/test/e2e/booking.spec.ts` (extend)

**Interfaces:**
- Consumes: `loadBookingPreview()` from `src/lib/bookings.ts`, `generateSlots`/`isSlotBookable`, `UI.Modal`, `IMG`, `formatDateTime`.
- Produces: `DayStrip({days, selected, onSelect})`, `SlotList({slots, onSelect})`.

- [ ] **Step 1: Write failing e2e assertions**

Assert: dialog-shaped page with dimmed backdrop and 560px modal; step 2 day strip with selected pine circle; slot rows show display price; timezone label present; phone input has `type="tel"` and `inputmode="tel"`; no card fields; focus is inside the dialog after opening; confirmation shows provider, service and formatted date/time plus pay-in-person note. Keep the concurrent double-booking test unchanged.

- [ ] **Step 2: Run to verify failure** — expect FAIL.

- [ ] **Step 3: Restyle booking flow**

Keep the route at `/book/[profileId]` (no intercepting routes) and every `data-testid`. Use `Modal` with focus move/restore and `aria-modal`. Localize date/time with `formatDateTime` instead of hardcoded `en-GB`. Remove the "add another service" control entirely. Confirmation gets `aria-live="polite"` and a copy-link control. No API or business-logic changes.

- [ ] **Step 4: Run tests to verify pass** — booking e2e, full unit suite, typecheck.

- [ ] **Step 5: Commit**

```bash
git add platform/src
git commit -m "feat(ui): booking dialog redesign"
```

---

### Task 5: Registration, client portal and review

**Files:**
- Create: `platform/src/app/register/page.module.css`, `platform/src/app/my/page.module.css`, `platform/src/app/review/[token]/page.module.css`, `platform/src/components/StarRating.tsx`, `platform/src/components/StarRating.module.css`
- Modify: `platform/src/app/register/page.tsx`, `platform/src/components/provider-form.tsx`, `platform/src/app/my/page.tsx`, `platform/src/components/booking-controls.tsx`, `platform/src/app/review/[token]/page.tsx`, `platform/src/components/review-form.tsx`, `platform/src/lib/i18n/messages.ts`
- Test: `platform/test/e2e/review.spec.ts`, `platform/test/e2e/provider-onboarding.spec.ts` (extend)

**Interfaces:**
- Consumes: registration API, signed tokens, `reviewEligibility`, UI primitives.
- Produces: `StarRating({value, onChange, locale})` with no default selection and keyboard support.

- [ ] **Step 1: Write failing e2e assertions**

Assert: `/register` has `SiteHeader` and translated copy; phone input uses `type="tel"`; proof URL has an explanatory example; success names the next step without a time promise. On `/my` and `/review`, switching language keeps `token` and `booking` and does not land on invalid-link. Review uses a 1–5 star radio group (not a numeric select), requires 10 characters with a live counter, and shows the appointment context. No card fields.

- [ ] **Step 2: Run to verify failure** — expect FAIL.

- [ ] **Step 3: Implement the three screens**

Pass full params to `SiteHeader` on both signed routes — this is the token-loss fix. Localize status labels through `t()`. Keep all `data-testid` hooks. Cancel gets a confirmation step; reschedule reuses `DayStrip`/`SlotList`. Review reasons map to translated keys. Client-only 10-character validation, no API change.

- [ ] **Step 4: Run tests to verify pass** — focused e2e, full unit suite, typecheck.

- [ ] **Step 5: Commit**

```bash
git add platform/src
git commit -m "feat(ui): registration, portal and review redesign"
```

---

### Task 6: Admin console restyle and final verification

**Files:**
- Create: `platform/src/app/admin/page.module.css`, `platform/src/app/admin/sections.tsx`
- Modify: `platform/src/app/admin/page.tsx`, `platform/src/app/admin/metrics.tsx`, `platform/src/lib/i18n/messages.ts`
- Test: `platform/test/e2e/credits.spec.ts` (extend), full suites

**Interfaces:**
- Consumes: existing admin API actions in `src/lib/admin.ts`; UI primitives and tokens.
- Produces: `AdminSection` component; no API changes.

- [ ] **Step 1: Write failing assertions**

Assert: admin has a left rail with six labelled sections; tables have captions and formatted dates (no raw UUIDs or ISO strings); every state-changing button is disabled while `busy` and asks for confirmation; audit list is capped; metrics panel uses token classes.

- [ ] **Step 2: Run to verify failure** — expect FAIL.

- [ ] **Step 3: Restyle admin without changing its API calls**

Split the 451-line page into sections using `AdminSection`; keep every existing POST action and secret check. Add loading/confirmation states as UI-only changes. Keep `data-testid="admin-metrics"`.

- [ ] **Step 4: Run full verification** — `npx vitest run`, `npx playwright test`, `npx tsc --noEmit`, `npm run build`; all green. Take screenshots at 375/768/1024/1440 and confirm no horizontal scroll.

- [ ] **Step 5: Commit**

```bash
git add platform/src
git commit -m "feat(ui): admin redesign and final verification"
```

---

## Self-review

- Spec coverage: §5 tokens → Task 1; §6.1 shell → T1; §6.2 catalog → T2; §6.3 profile → T3; §6.4 booking → T4; §6.5 register → T5; §6.6 my → T5; §6.7 review → T5; §6.8 admin → T6; §10 modularity → T1–T6 via brand config, tokens, i18n, manifest, components.
- Step scan: each step has one verifiable deliverable; no "handle edge cases" lines.
- Type consistency: `BRAND`, `IMG`, `formatDateTime`, `ProviderCard`, `ProviderRail`, `ServiceList`, `ReviewList`, `DayStrip`, `SlotList`, `StarRating`, `AdminSection` are defined once and used with the same names in later tasks.
- Review Focus: all five items have named tests in T1, T2, T4 and T5.
- Proportion: the plan is shorter than the implemented UI would be; no full component bodies are transcribed.
