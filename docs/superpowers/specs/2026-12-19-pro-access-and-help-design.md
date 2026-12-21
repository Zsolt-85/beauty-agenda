# Pro access cards, self-service desk and help system — design

Date: 2026-12-19. Partner approved the flow chart in the brainstorm companion
("this can work at least for beginning") and asked for a world-class, zero-cost
implementation, plus a clear "how to" affordance on every view.

## Intent and why

Professionals need a real reason to stay on Beauty Agenda beyond being listed.
MERO charges €35/month for a Pro OS that starts empty; our wedge is instant,
free listing plus a cheap, prepaid Pro desk with only the metrics we can honestly
compute. The partner wants pay-as-you-go access (LDCloud-style timed cards)
without turning the site into a payment processor.

## Goals

1. A provider can self-manage their services, availability rules, exceptions and
   basic profile/contact copy — without going through admin.
2. The provider sees their own MERO-like statistics: bookings, new vs returning
   clients, occupancy, cancellations, average rating, and cross-bookings/credits
   earned. No revenue, no payment methods, no card data.
3. Access is metered in 30-day blocks. An access code is issued by admin after
   offline payment, redeemed by the provider, and shown as a countdown.
4. Every view has a clearly designed "How to" affordance — a help button in the
   header plus contextual info balloons next to the sections that need them.
5. Fix the wording defects found in the RO/HU/EN audit.
6. Keep total platform cost at $0: no payment gateway, no email/SMS sender, no
   new hosted service, no paid tier.

## Non-goals / anti-goals

- No online checkout, card fields, deposits, invoices or payment data anywhere.
- No provider passwords or Supabase Auth accounts in this iteration.
- No client phone/email list exposure to providers beyond what a booking already
  requires; client references stay masked in the Pro desk.
- No team management, product inventory, gift cards, marketing tools or photo
  upload. No revenue/payment-method metrics.
- The countdown must never auto-de-list a provider. Listing status stays an
  explicit admin decision (soft pause), as today.

## Constraints

- Existing stack: Next.js 15 App Router, Supabase (West EU), Netlify Free.
  Netlify credits are scarce (~150 left in the period; 15 per deploy), so all
  changes should land in as few pushes as possible.
- All privileged writes go through server routes with the service-role key.
  RLS is not widened. Signed links already exist (`src/lib/signed-links.ts`).
- Existing `data-testid`s, token names and locale parity must stay intact.
- Admin console remains English-only for v1; public chrome is RO/HU/EN.
- `.superpowers/` is already gitignored.

## Approaches considered

1. **Signed pro link + admin-issued access codes (chosen).** Admin generates a
   per-provider link and a one-time code; provider redeems the code in the Pro
   desk to add 30 days. No accounts, no payment rail, no messages sent by us.
   Trade-off: bearer link and shareable code; mitigated by 365-day link expiry,
   one-time codes, per-profile binding and audit rows.
2. **Real provider accounts via Supabase Auth.** Closer to MERO/Fresha/Booksy,
   but needs email capture and either paid SMS or an email sender, and much more
   auth plumbing. Rejected: breaks the $0 rule and the no-accounts constraint.
3. **Provider mode inside the existing admin secret UI.** Cheapest, but a single
   shared secret would expose all providers' data to any provider. Rejected on
   privacy grounds.

## How it will work

### Access model

- New signed-link purpose `provider`: payload `{ profileId, purpose, expiresAt }`,
  365-day expiry, same `LINK_SECRET` HMAC. Consumers check the purpose.
- Admin console gets a **Pro access** section: `Copy pro link`, `Make access
  code`, and a list of unredeemed/redeemed codes with dates. Both actions write
  an `admin_actions` audit row.
- New table `provider_access_codes` (`code`, `profile_id`, `created_at`,
  `redeemed_at`, `duration_days`) and new column `profiles.pro_access_until`.
- Redeeming a code sets `pro_access_until = greatest(now(), pro_access_until)
  + 30 days`. Codes are single-use, randomly generated, case-insensitive, and
  bound to one profile.
- The Pro desk is reachable at `/pro?token=…`. The client moves the token into
  `sessionStorage` and removes it from the URL. A `/api/provider` route verifies
  the token and resolves `profileId`; every write is scoped to that profile.
- **Every professional gets 7 days of Pro free.** `pro_access_until` is set to
  `now + 7 days` when the profile is approved (the moment the pro link is
  issued); registration alone creates a pending profile with no desk access.
  This is a builder call: starting the clock at registration could burn the
  whole trial while admin reviews the application. Existing active providers
  get a fresh 7 days in the deploy migration so nobody starts locked.
- When `pro_access_until` passes, the Pro desk shows a locked state with the
  "how to extend" card; the public catalog profile is unchanged.

### Pro desk screens

- **Overview:** big countdown badge (green > 7 days, amber ≤ 7, locked at 0),
  profile-completion checklist (services, hours, description, contact), and the
  stat cards above.
- **Bookings:** upcoming/completed/cancelled counts and a compact list with
  masked client refs; mark completed is allowed here with an audit row.
- **Services / Hours:** add, edit, deactivate and delete services, rules and
  exceptions — the missing counterpart to the admin-only editors today.
- **Profile:** business name (read-only), description, and contact fields
  (phone display, WhatsApp URL, Facebook URL) written to a new `profiles.contact`
  JSONB column. These feed `LandingExtras` so each provider shows their own
  contact links instead of the global brand ones.
- **Access:** countdown, "Extend" panel with offline payment instructions and a
  code field; never a card field.

### Help system

- A `HelpButton` in the shared site header (next to the language switcher),
  opening a polished `HelpPanel` dialog: three to five short steps for the
  current page, written from the approved wording rules, plus a "Got it" close.
- Contextual `?` balloons (`InfoTip`) beside complex fields and section
  headings: catalog filters, booking slot picker, signed-link "why no account",
  admin secrets/audit, pro countdown and stats definitions.
- Help copy lives in the same i18n dictionary under `help.*` keys in RO/HU/EN,
  so the locale parity test keeps working. Admin help stays English-only.
- No bottom-right floating button: the Netlify badge owns that strip.

### Wording corrections (exact replacements)

- RO `register.form.proofUrl`: `Link dovezie` → `Link către dovadă`.
- RO `my.review`: `Recenzează` → `Lasă o recenzie`.
- RO `review.notEligible` / `review.reason.notCompleted` / `review.reason.notOwner`:
  `recenza` → `lăsa o recenzie` / `poți lăsa o recenzie` / `poate lăsa o recenzie`.
- HU `booking.error.phone`: → `A telefonszámnak román mobil számnak kell lennie.`
- HU `register.category.nails`: `Körömlakk` → `Körömápolás`.
- HU `catalog.hero.subtitle`: `látod a szabad időt` → `látod a szabad időpontokat`.
- EN `catalog.hero.subtitle`: `see a real free slot` → `see real availability`.
- EN `profile.service.reserve`: `Reserve` → `Book`.
- Metadata title: `${wordmark()} — ${BRAND.domain}` → `${wordmark()} — booking pentru specialiști` (do not advertise an unowned domain).

## Security and privacy

- Token purpose is checked separately from signature; a bookings token cannot
  unlock the Pro desk.
- Access codes are random, one-time, profile-bound and audited; a wrong or used
  code returns a friendly error and changes nothing.
- All provider routes derive `profileId` from the verified token, never from the
  request body.
- Client identity stays masked in the Pro desk. No new public client data.
- No new secrets; `LINK_SECRET`, `ADMIN_SECRET` and service-role key stay server-only.

## Testing and rollout

- Unit tests: code generation/redemption (single use, stacking, expiry),
  provider stats computation, token purpose handling, help key parity.
- E2E: admin issues a code and pro link; provider redeems; countdown appears;
  provider edits a service and hours; expired/locked state; help button and
  balloons open on catalog/booking/pro; mobile badge test still passes.
- Keep the existing 112 unit + 56 e2e tests green; add to them, never replace.
- Verify on the live site after one batched deploy; confirm no extra Netlify
  credits are consumed by accidental no-op deploys.

## Decisions made by the builder

- **Stats window:** last 30 days for the headline cards, with an explicit
  "last 30 days" label. "New client" = first booking ever with this provider;
  "returning" = two or more bookings with this provider in the window.
  Occupancy = booked minutes ÷ published available minutes in the window,
  excluding cancelled bookings and subtracting exception windows. Cross-bookings
  = completed bookings where the client's `origin_profile_id` is this provider
  but the booked provider is another; credits earned = active
  `referral_credits` rows with this `origin_profile_id`.
- **Contact fallback:** until `profiles.contact` is set, `LandingExtras` keeps
  today's global `BRAND` links so no provider page loses its contact section.
  Each of the three contact fields is independently optional.
- **Localization:** the Pro desk and its help are RO/HU/EN, like the public
  site. Only the internal admin console stays English-only.
- Exact component file names, CSS module structure and button labels are
  implementation details following existing patterns. Help copy is short, plain
  and translated; no marketing language.

## Partner answers (locked in)

1. **7-day free Pro trial** at approval, for every professional. After it ends,
   the extend card appears and the provider asks for a plan to get a 30-day code.
2. **The extend card must feel transparent and trustworthy, never scammy.**
   No invented bank account or reference. It gives the exact steps, the price
   from the runbook, and directs the provider to our real WhatsApp/phone to
   arrange payment; the owner supplies the payment details personally.

### Extend card copy (to implement verbatim, in RO/HU/EN)

EN:

> **Continue with Pro**
> Your 7-day trial has ended. Pro lets you edit your services and opening hours
> and see your own numbers. It never touches your clients' payments.
> 1. Message us on WhatsApp or call the number below and ask for a 30-day Pro code.
> 2. We'll tell you how to pay: **$20 for 30 days**, by bank transfer or cash.
>    This website never asks for card details.
> 3. We send you a short code. Paste it below and your 30 days start immediately.
> No automatic renewal. No card stored. If you stop, your public profile stays
> online — only the Pro tools lock.
> Button: `Unlock 30 days`.

RO:

> **Continuă cu Pro**
> Cele 7 zile de probă s-au încheiat. Pro îți permite să editezi serviciile și
> orarul și să vezi propriile statistici. Nu atinge plățile clienților tăi.
> 1. Scrie-ne pe WhatsApp sau sună-ne și cere un cod Pro de 30 de zile.
> 2. Îți spunem cum să plătești: **20 $ pentru 30 de zile**, prin transfer
>    bancar sau numerar. Site-ul nu cere niciodată date de card.
> 3. Îți trimitem un cod scurt. Lipește-l mai jos și cele 30 de zile încep imediat.
> Fără reînnoire automată. Fără card stocat. Dacă nu continui, profilul tău
> public rămâne activ; se blochează doar instrumentele Pro.
> Buton: `Activează 30 de zile`.

HU:

> **Folytatás Pro-val**
> A 7 napos próbaidő lejárt. A Pro-val szerkesztheted a szolgáltatásaidat és a
> nyitvatartásodat, és láthatod a saját adataidat. Ez nem érinti a kliensek
> fizetését.
> 1. Írj nekünk WhatsAppen vagy hívj, és kérj 30 napos Pro kódot.
> 2. Elmondjuk, hogyan fizess: **20 $ 30 napra**, banki átutalással vagy
>    készpénzzel. A weboldal soha nem kér kártyaadatokat.
> 3. Rövid kódot kapsz. Illeszd be alább, és a 30 nap azonnal elkezdődik.
> Nincs automatikus megújítás. Nincs tárolt kártya. Ha nem folytatod, a
> nyilvános profilod elérhető marad; csak a Pro eszközök záródnak le.
> Gomb: `30 nap aktiválása`.

Visual treatment: calm ivory card, pine button, three numbered steps with small
separators, a quiet trust line at the bottom, and a `?` balloon explaining that
payment is arranged with the owner and never through the website. The only
warning colour is the amber countdown when fewer than 7 days remain — no red
scare tactics.
