# Beauty Agenda — Frontend Design Spec

Date: 2026-11-28 (name confirmed 2026-11-30)
Status: draft for partner approval (builder check completed)
Public product name: **Beauty Agenda** · domain target: `beautyagenda.ro` · internal design-language codename: **Wellness Time / Atelier**
Implements the logic of `docs/superpowers/plans/2026-11-27-marketplace-platform.md`; replaces its visual layer.

## 1. Intent and why

The platform works but has no visual design: every screen is browser-default HTML with one 15-line stylesheet in `layout.tsx`. The partner wants a competitive, modern, clean, distinctive interface — the same booking/discovery logic as MERO, Booksy and Fresha, but not their look. "Not blink blink": calm, well-structured, with nice shapes and exactly what this kind of platform needs.

The design direction chosen by the partner is **Direction A — Atelier**, named **Wellness Time**. It is a warm, editorial, human system: ivory ground, deep pine ink, restrained ochre accent, a characterful serif display paired with a clean UI sans. It is deliberately not pink/lavender, not terracotta-on-cream, not MERO blue, not Playfair+Inter.

**Naming decision (partner, 2026-11-30):** the public product is **Beauty Agenda** with `beautyagenda.ro` as the target domain. `beautyagenda.com` and `.app` are registered; `.ro` returned no registration record in RDAP, which must be confirmed at a registrar. "Agenda" reads naturally in Romanian as a planner/book. No public trademark result appeared in a quick search, but official EUIPO/OSIM/USPTO searches remain required before launch. "Wellness Time / Atelier" stays only as the internal name of the visual language. Full candidate research: `docs/audit/2026-11-28-name-candidates.md`.

## 2. Goals, non-goals, anti-goals

**Goals**
- A coherent token-based design system shared by all seven screens.
- Search-first discovery, photo-led cards, a sticky profile rail, and a short 3-step booking flow — the proven marketplace logic.
- Fix the concrete UX defects found in the audit: language switch drops signed tokens on `/my` and `/review`; phone input lacks `type="tel"`; admin has no loading/confirmation states; review is a numeric dropdown allowing empty text; no skip link; no visible focus system; no responsive rules.
- RO/HU/EN chrome; provider-authored content untouched.
- WCAG AA contrast, 44px touch targets, visible focus, reduced motion, 375→1440px responsive.

**Non-goals**
- No dark theme in v1. No new framework, no Tailwind, no component-library dependency — plain CSS with custom properties and CSS Modules/global stylesheet.
- No payments, card data, deposits, inventory, chat, native apps.
- No exact copy of MERO's palette, imagery style or marketing claims.

**Anti-goals**
- The SaaS card kit: identical rounded cards, identical soft-grey shadows, one radius everywhere.
- Decorative eyebrows, gradient washes, all-caps labels, numbered markers on non-sequences, `→` appended to every link.
- Motion for its own sake; a single quiet interaction response is enough.

## 3. Constraints

- Next.js 15 App Router, React 19, TypeScript, Supabase; server components where possible. Locale travels in `?locale=` and must be preserved by every navigation, including signed tokens and `?booking=`.
- Existing `t(locale, key)` in `src/lib/i18n/messages.ts` is the only translation source; new keys are added there, never inline.
- Existing `data-testid` hooks must remain so the e2e suite keeps passing.
- Brand assets exist at repo root (`assets/logo-main.png`, `assets/table-real.jpg`, `assets/facial.jpg`, `assets/cupping.jpg`, `assets/reflex.jpg`) but not under `platform/public/`. They must be optimized to WebP and copied there.

## 4. Approaches considered

| Direction | Description | Trade-off | Verdict |
|---|---|---|---|
| **A — Wellness Time / Atelier** | Ivory `#F6F3EC`, white surfaces, pine ink `#1D2A26`, pine primary `#1F4D43`, ochre accent `#C08A2E`; Fraunces display + DM Sans UI; 16px cards, 999px pills, hairline borders, one quiet shadow | Distinct, warm, premium; slightly more editorial than a pure utility tool | **Chosen** — matches "modern, clean, cool, not blink blink" and is not a MERO lookalike |
| B — Quiet Utility | White/grey, graphite, teal, Manrope, 10px radii, no shadows | Extremely scannable, but reads as generic SaaS | Rejected |
| C — Familiar marketplace | White, indigo, pill-heavy, Poppins/Inter | Recognisable to Romanian users, but visually close to MERO | Rejected |

## 5. Design tokens (binding values)

```
--color-paper: #F6F3EC
--color-surface: #FFFFFF
--color-ink: #1D2A26
--color-primary: #1F4D43
--color-accent: #C08A2E
--color-muted: #69756F
--color-line: #DED9CE
--color-success: #2F7D5B
--color-danger: #B23A2E
--radius-card: 16px
--radius-input: 10px
--radius-pill: 999px
--radius-chip: 8px
--shadow-card: 0 6px 18px rgba(29,42,38,.06)
--shadow-modal: 0 20px 50px rgba(0,0,0,.18)
--font-display: "Fraunces", Georgia, serif
--font-ui: "DM Sans", system-ui, sans-serif
--space: 4, 8, 12, 16, 24, 32, 48, 64
--motion: 180–240ms ease, transform/opacity only
```

Type scale: 12 / 14 / 16 / 20 / 26 / 38 / 48 px. Display weights 600–700, line-height 1.08; body 400–500, line-height 1.5; measure under 70 characters. Accent ochre is used only for ratings, the single hero mark and small highlights — never for large text on light backgrounds (insufficient contrast). Focus ring: 2px `--color-primary`, offset 2px. No raw hex values in components — tokens only.

Icons: inline SVG in a 20×20 stroke style (search, pin, calendar, star, heart, clock, chevron, check, close). No emoji in production UI.

## 6. Screen specifications

### 6.1 Shell and layout
Replace the inline `<style>` in `layout.tsx` with `globals.css` (tokens, reset, focus, skip link, utility classes) plus focused CSS Modules per screen. Set `<html lang>` server-side from `?locale=`; remove the inline language script. Every page passes its full param set to `SiteHeader` — this is the fix for token loss.

Desktop header: wordmark "beauty / AGENDA" left (Fraunces for "beauty", DM Sans tracked-out uppercase for "AGENDA"), two text nav links center, RO·HU·EN pill right. Mobile: compact header plus a fixed **3-item** bottom tab bar (Catalog, Caută, Rezervări), 44px targets, safe-area padding. There is no account system, so no "Cont" tab — Rezervări opens `/my`, which shows an honest "you need your booking link" state when no token is present.

### 6.2 Catalog `/`
ASCII concept:

```
┌───────────────────────────────────────────────┐
│ restore MARKETPLACE        Caută  Devino   RO │
├───────────────────────────────────────────────┤
│ Îngrijirea potrivită,        ┌───────────────┐│
│ aproape de tine.             │  photo field  ││
│ [ Caută | Oraș ]  [Caută]     └───────────────┘│
│ (Toate)(Masaj)(Manichiură)...                  │
│ 2 furnizori                                   │
│ ┌────────┐ ┌────────┐ ┌────────┐              │
│ │ photos │ │ photos │ │ photos │              │
│ │ name   │ │ name   │ │ name   │              │
│ │ ★ 4,9  │ │ ★ 4,8  │ │ ★ 4,7  │              │
│ │ 3 svc  │ │ 2 svc  │ │ 4 svc  │              │
│ └────────┘ └────────┘ └────────┘              │
└───────────────────────────────────────────────┘
```
Hero: serif headline (≤16ch per line), one line of support copy, one pill search field with two segments (service, city) and one primary button. Category chips below. Results: 3-column card grid (2 at ≤1024, 1 at ≤640). Card: 3-image mosaic (real optimized photos), name, star + rating + review count, city, up to 3 services with display-only prices, "Vezi profilul" link. Empty/no-results states explain the next action. Honest errors, no broken grid.

### 6.3 Provider profile `/p/[slug]`
Two-column 8/4 layout. Left: photo mosaic, breadcrumb, name (serif), rating, city/category, description, "Alege un serviciu" list — each row has name, duration, display-only price and a quiet outline "Rezervă" button. Then verified reviews (star + text + author/date), the separate labelled legacy block (no stars), and complementary suggestions framed as this provider's recommendation. Right rail (sticky ≥1024px): map placeholder with a real "directions" link built from the address, address, open/closed status computed in Europe/Bucharest, weekly hours, and the primary booking CTA. Mobile: rail collapses below services with a sticky bottom booking bar.

### 6.4 Booking `/book/[profileId]`
Use a 560px modal with dimmed backdrop, not a long form page. Step 1: summary of provider, service, duration, display-only price, "Adaugă încă un serviciu", primary "Alege când te programezi". Step 2: 7-day horizontal strip (selected day = pine circle), timezone label, time rows showing time + display price + chevron, disabled past days, and an explicit "next available day" action when empty. Step 3: name + phone (`type="tel"`, `inputmode="tel"`, Romanian hint) + optional email; submit. Confirmation: service, provider, date/time, signed "vezi programarea" link, WhatsApp link with a copy-link control, and a clear " Plătești direct specialistului" note. Focus moves into the confirmation and `aria-live` announces it.

### 6.5 Registration `/register`
Include `SiteHeader`. Translate all copy via `t()`. Explain the proof URL with a concrete example ("link către profilul tău de Instagram sau Facebook"), add expected approval time and what happens next. Success state names the next step instead of only "pending". Category list stays explicit but is translated.

### 6.6 Client portal `/my`
Upcoming/past sections, localized status labels, provider + service + formatted date/time with timezone, review link when eligible, cancel with a confirmation step, reschedule using the same day strip as booking. Pass `token` and `booking` through language links. Empty states invite the user to find a provider. No raw UUIDs shown.

### 6.7 Review `/review/[token]`
Show which appointment is being reviewed. Replace the numeric dropdown with a 1–5 star radio group, no default selection, keyboard operable. Require a message of at least 10 characters with a live counter. Map eligibility reasons to translated keys instead of showing raw domain text. Preserve `?booking=` and the path token on language switch. Success state thanks the client and links back to the profile.

### 6.8 Admin `/admin`
Internal tool, kept in English for v1. Add a left icon rail (Overview, Providers, Bookings, Services, Credits, Audit), section headings, table captions, horizontal-scroll wrappers, formatted dates and names instead of UUIDs, loading/disabled state on every action, confirmation before Pause/Activate/Mark completed, and a capped audit list. Metrics panel uses the same card and typography tokens.

### 6.9 Shared components
`Button`, `TextField`, `SelectField`, `Card`, `Badge`, `Rating`, `EmptyState`, `Alert`, `Modal`, `Tabs`. Each owns its styles via CSS Module, uses tokens only, and has hover/active/focus/disabled states. One `formatDateTime(date, locale)` helper replaces the three duplicated `en-GB` formatters.

## 7. Accessibility, performance and motion

- Skip link, semantic landmarks, labelled inputs, `aria-current` on active language, `aria-live` on async results, focus moved into modals and restored on close, `aria-modal` and focus trap.
- Contrast: body text on paper ≥4.5:1; focus ring ≥3:1 against adjacent colors; ochre never used for small text on paper.
- 44×44px minimum touch targets; 8px minimum spacing between adjacent targets; inputs at least 44px high.
- Images: WebP, explicit width/height, `loading="lazy"` below the fold, `fetchpriority="high"` on the hero mosaic.
- Motion: 180–240ms transform/opacity only; `prefers-reduced-motion: reduce` disables all non-essential motion; no autoplay.
- Responsive checkpoints: 375, 768, 1024, 1440px; no horizontal scroll; admin tables scroll inside their container.

## 8. What is left to the builder

Implement the token file and global stylesheet, the shared component set, then the eight surfaces in section 6. Keep all existing `data-testid` hooks and the i18n contract. Copy and optimize the five brand photos into `platform/public/images/`. Add translated keys to `messages.ts` for all new chrome. Verify with the existing vitest/Playwright suites plus manual screenshots at the four breakpoints. No business-logic changes: booking, credits, reviews and privacy rules stay exactly as they are.

## 9. Builder-check resolutions (binding)

The builder reviewer raised eight ambiguities. Seven are settled here so no implementer has to guess:

1. **No street address exists** in the data model or seed. Do not add one. The profile rail shows the city and a "vezi pe hartă" link built from city + service category; label it as an area search, never as an address or door-to-door directions.
2. **No multi-service booking.** Remove the "Adaugă încă un serviciu" affordance from the design. One service per booking is the only supported flow; adding an inert control would be worse than omitting it.
3. **The booking route stays a standalone dialog-shaped page** at `/book/[profileId]` — no intercepting/parallel routes. Direct links and e2e tests keep working; "back" is an explicit link to the profile.
4. **Mobile bottom bar has three tabs**, not four — no account system exists. "Rezervări" links to `/my` and shows an honest link-required state when there is no token.
5. **The hero "service" segment is the existing category filter** — same `?category=` param, same `matchesFilters()` and testids. Only the labelling changes; no new free-text search.
6. **Approval copy makes no time promise.** Wording: "Înregistrarea este analizată manual; profilul devine vizibil după aprobare." No invented SLA, no "one business day".
7. **Provider photos are generic, illustrative wellness imagery** from the optimized shared assets, with an explicit note that they do not depict a specific professional. No per-provider photo field in v1.
8. **Review minimum is client-side only in this pass** (10 characters, live counter). Server-side enforcement is v2 hardening; the API is unchanged.

**Naming status (resolved):** public name **Beauty Agenda**, target domain `beautyagenda.ro` (RDAP returned no record; registrar confirmation needed). `.com` and `.app` are registered. Official EUIPO/OSIM/USPTO searches required before public use. Internal design codename remains "Wellness Time / Atelier".

## 10. Modularity — making changes cheap

The partner explicitly requires that renaming the product, changing copy, or adding a feature must not require editing many files. Binding rules:

1. **One brand config.** `src/lib/brand.ts` exports `productName`, `legalName`, `domain`, `tagline`, `contact`, and optional token overrides. No component contains the product name as a literal; every wordmark, title and meta tag reads from this module. A rename is one file edit plus translation keys.
2. **One source for words.** All UI chrome comes from `src/lib/i18n/messages.ts` via `t(locale, key)`. No inline English/Romanian strings in components. Adding a language adds one dictionary.
3. **One source for visual decisions.** `globals.css` defines every token from §5. Components use `var(--token)` exclusively; no raw hex, no per-component palette. Changing the look is a token edit, not a component edit.
4. **Data-driven content.** Provider names, services, prices, categories, cities, hours, reviews and credits come from the API/seed. No business content is hardcoded in JSX. Adding a service or provider is a data write.
5. **Small components, one job each.** `Brand`, `SiteHeader`, `BottomNav`, `SearchPanel`, `CategoryChips`, `ProviderCard`, `ProviderRail`, `ServiceList`, `ReviewList`, `ComplementaryList`, `BookingModal`, `DayStrip`, `SlotList`, `Field`, `Button`, `Badge`, `EmptyState`, `Alert`, `Modal`, `Tabs`. Each owns a CSS Module and a typed props interface. A new screen composes existing components; it does not duplicate markup.
6. **One date/format helper.** `formatDateTime(date, locale)` and `formatPrice(value, locale)` are shared; no local `en-GB` formatters.
7. **Images behind a manifest.** Generated Gemini imagery lives in `public/images/` with a `src/lib/images.ts` manifest of named keys. Components request an image by key, so swapping or regenerating an image never touches JSX. Per-provider images can be added later as an optional `imageKey` field with a deterministic fallback.
8. **Route-per-screen.** Each screen is one route file plus its CSS Module. Feature work adds a route/component; it never rewires the shell.

**Mockup intent:** the approved visual companion is built from the same principles — a single `BRAND` object at the top of the HTML, token variables on one container, and repeated components generated from data arrays. Changing the name in the mockup is one line.

## 11. Self-review of this plan

Direction A is specific to this brief: the warm/pine/ochre palette comes from a human, hands-on wellness service rather than a startup template; Fraunces+DM Sans is not the default spa pairing; the single ochre accent and one quiet shadow level avoid the SaaS card kit. The plan borrows only interaction logic from MERO/Booksy/Fresha. Naming risk is disclosed rather than assumed away.
