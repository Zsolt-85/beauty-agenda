# Booking Marketplace Platform — Design Spec

Date: 2026-11-27
Status: draft for partner approval (reviewer check pending)
Companion audit: `docs/audit/2026-11-27-mero-comparison.md`
Working name: **RBM Marketplace** (placeholder — final brand name is the partner's call before launch)

---

## 1. Intent and the why

The partner's experience with MERO: a sales call made it clear that a professional pays €35/month (plus €10 per extra specialist) and is still not guaranteed a visible listing — reviews are effectively the entry toll. That feels like paying for a chance, not a service. The business idea is a similar marketplace with honest, immediate value:

> A professional pays a modest **operating fee ($20/month)** and is **listed, discoverable and bookable immediately**. No review gate. Every client who arrives is visible as a potential customer to the other registered providers, with a rating/review system built on real bookings. As more professionals join, every existing provider gains discovery surface — a shared, compounding win.

Personal branding (the current RestoreByMaya brochure site) is not the goal. The goal is a **platform with network effects that can be monetized** through the operating fee.

---

## 2. Goals, non-goals, anti-goals

### Goals
1. A working marketplace where a business can register, be verified, and go live as a bookable provider in minutes.
2. Clients can book a real slot with any provider, see their bookings, and leave a verified review.
3. After a booking, clients are shown **complementary** providers — the mechanism that makes every arrival valuable to the whole directory.
4. The originating provider is **credited** when their client books someone else, so cross-discovery is a win, not a loss.
5. $20/month per business is the revenue line; collection is manual in v1.
6. Seed with Maya, then her colleagues/friends at the salon (nail artist first), in parallel with the build.

### Non-goals (explicitly out of v1)
- **No payments for services, no card data, no financial liability.** The client pays the professional in person, as in a shop. The platform never sees money for services.
- No deposits, no payment processing, no invoices, no cash register, no stock/inventory.
- No SMS gateway, no native mobile apps, no chat, no client subscriptions, no marketing automation.
- No multi-country expansion; no broad "all beauty services in Romania" positioning.

### Anti-goals (what would make this a failure even if it works technically)
- A paid **directory** where clients leave to WhatsApp. Without on-platform booking there is no verified review, no cross-discovery moment and no proof of value to the provider.
- A marketplace that is **empty on day one**. A single provider has no discovery to sell.
- **Competing** providers cannibalizing each other: if a massage client is offered ten other massage therapists, the originating provider loses. Discovery must be complementary.
- A **review gate** like MERO's. Paying must mean being live, not being *eligible* to apply.

---

## 3. Constraints and decisions already made

**Decided with the partner:**
- Path A: managed backend, thin slice, built to validate the flywheel before adding infrastructure.
- Operating fee: **$20/month per business**, collected manually (bank transfer/cash) in v1. Service payments stay offline with the provider.
- Onboarding verification replaces the review gate: a business is listed immediately after a light identity/service check.
- Reviews are verified: one per completed booking, from the client who made it.
- Start narrow: one vertical cluster (massage/bodywork + complementary beauty services), one region (Bihor/Oradea), RO primary with HU and EN.
- First providers: Maya, then the nail artist colleague/friends at her salon, on a **founding-provider plan** (free for 3 months, then $20) so willingness to pay is tested.
- Build and seed in parallel; "ready" means two providers live and one client booked across them.
- I build the platform; the partner owns supply, pricing and business development.

**My calls, recorded so the builder doesn't have to guess:**
- **Stack:** React/Next.js frontend, Supabase (Postgres + Auth + Storage, EU region) for the backend, deployed on Netlify or Vercel. Custom booking logic; no third-party booking engine.
- **Client identity:** phone number is the primary identity. No mandatory password/app. Access to "my bookings" via a signed confirmation link (email) with view/cancel; exact mechanism is a builder detail, but must work without installing anything.
- **Reminders:** email in v1 (free) plus a WhatsApp link in the confirmation. SMS is a v2 paid add-on — do not add a gateway now.
- **Completion signal:** provider taps "mark completed"; if they don't, the booking auto-completes after 24 hours. This triggers the review request. No money changes hands, so there is nothing to dispute.
- **Discovery logic:** curated complementarity map (admin-editable), not ML. Example: massage → facial, reflexology, physio, nails; nails → massage, facial, brows. Filter by city and actual availability.
- **Referral credit:** a verified cross-booking earns the originating provider a **$5 credit** on their next operating-fee invoice, tracked in the admin view. (Manual billing makes this simple.)
- **Verification at onboarding:** admin manually approves business name, owner name, phone, service category and one proof link (social profile or credential photo). No automated document parsing.
- **Data minimization:** store name, phone, email, service, time, review, credit ledger. Nothing financial. GDPR: EU region, export and delete on request, logged admin actions.
- **Old site:** port Maya's content into her platform profile and redirect `restorebymaya.netlify.app` to it (builder decides redirect mechanics). Keep the existing static site as the fallback until the platform is live.

**Settled by the reviewer pass (my calls, so the builder doesn't have to guess):**
- **Client identity:** E.164-normalized phone is the canonical `clients` key. Email is optional but requested; the "my bookings" and review links go by email when provided, otherwise via a signed WhatsApp link in the confirmation. Cross-booking metrics are computed from distinct providers per `client_id` — a persistent client record is required, not per-booking signed links alone.
- **Referral credit:** posts only on a **completed** cross-booking; attributed to the provider whose suggestion was used at booking time; 30-day attribution window; capped at one credit per (client, originating provider) pair per 12 months; chains pay only the first hop; cancellation before completion voids the credit. "Cross-booking rate" = percentage of clients with completed bookings at two or more distinct providers.
- **Localization scope:** UI chrome in RO/HU/EN only. Provider-authored service text and reviews stay as written by the provider. Store `clients.locale` at booking time so transactional templates can be localized in v2; v1 system messages are RO with localized UI strings where a translation already exists.
- **Maya's three existing testimonials:** kept on her profile in a separate "Ce spun clientele" block, explicitly labelled as pre-existing client messages. They are **not** imported as platform reviews, carry no star rating, and do not count toward review totals — every platform review still comes from a verified completed booking.

**Left to the builder:** database schema and RLS policies, component structure, scheduling algorithm, exact UI, test strategy, migration mechanics, translation string inventory, deployment pipeline. Final brand name and domain remain the partner's decision before launch.

**Resolved with the partner (2026-11-27): origin attribution + open discovery.**
The client who was brought in by a provider is **attributed to that provider** — their relationship, credit and retention belong to the originator. At the same time the client can see **all other providers on the platform**. This is neither a lead handoff (providers never receive client contact data) nor closed discovery. Consequences for the build:
- `clients.origin_profile_id` is set on first registration and is immutable; it drives the referral credit and the originator's retained-client count.
- Client-facing "my providers" starts with the originating provider; the marketplace/browse surface shows all verified providers.
- The originator is credited when their client books someone else (see credit rules above).
- No provider can see another provider's client list. No lead entity is created. This is the GDPR-safe version and directly answers MERO's promise that imported clients never receive other offers.

**Resolved for v1 (partner decision, 2026-11-27): one open catalog — everyone sees everyone.**
Keep it simple. Every verified provider is browsable and bookable by every client, in every category. Retention is not engineered in v1: a satisfied client returns to their therapist on their own, and if a provider doesn't offer a needed service, the client finding someone else is a fair outcome. "You get what you pay for" — the professional pays for real visibility and a real booking engine, not for a wall around their clients.

Consequences for the build:
- No per-client catalog filtering, no exclusivity state machine. One browse query for everyone.
- `clients.origin_profile_id` is still recorded (immutable) because it drives the referral credit and the originator's metrics — but it does not restrict what the client can see.
- The originator leads the client's "my providers" view and drives rebooking reminders; discovery suggestions are framed around their recommendation. No provider ever receives another provider's client data or lead list.
- The referral credit still pays the originator when their client books someone else — this is the v1 retention incentive.

**Parked for v2 — do not build now:** bounded category exclusivity ("the clients you bring are yours while the relationship is active": hide same-category competitors for 12 months, release on 6-month dormancy or explicit client choice). The partner explicitly deferred this to a later patch after v1 behaviour is observed.

**Resolved: no pay-to-play, no lock-in.** Listing is immediate and free for the first 30 days with no card and no contract; $20/month starts after the provider has seen the platform work. Mid-v1 status is admin-managed (a soft pause, never silent deletion), not an automatic subscription state machine. This is the direct answer to MERO's "commit to pay before you can try it": *you get what you pay for, and you only pay once you've seen it.*

**Monetization promise to publish:** listed and bookable immediately, 30 days free, no card, cancel anytime, no review gate, no hidden placement fee.

---

## 4. Approaches considered

| Approach | What it is | Trade-off | Verdict |
|---|---|---|---|
| **A — Managed backend, thin slice** | React/Next + Supabase (EU) + Netlify/Vercel; custom booking logic; no payments | Fast to a working two-provider marketplace; vendor dependence and future scaling limits | **Chosen.** The question is whether the flywheel exists, not whether we own a database engine |
| **B — Full custom stack** | Own Postgres, Stripe, notification service, full control | Months of work and cost before validating demand | Parked. Revisit if A proves the model and hits real limits |
| **C — White-label booking engine + discovery layer** | Faster to a calendar | Inherits a foreign data model and UX; cross-provider discovery and referral credit become hard | Ruled out — those two features *are* the product |

---

## 5. The product: v1 scope

1. **Business registration and verification.** Public sign-up collects business/owner/phone/service category/proof link; admin approves. On approval the profile is live and bookable immediately. $20/month plan recorded; founding-provider credits applied manually.
2. **Provider profile.** Slug URL, services with duration and price (display only), real availability, gallery, ratings and reviews, city/area, contact details. Prices are shown on the platform; the client pays the provider in person.
3. **Real availability and booking.** Weekly recurring slots plus date exceptions; client picks service and free slot; instant confirmation; no double-booking; client can cancel/reschedule before a cutoff; provider can block time.
4. **Client identity and "my bookings".** Phone/email, signed confirmation link, list of upcoming/past bookings, cancel/reschedule, review prompts.
5. **Verified reviews.** Rating 1–5 plus text, only from a client with a completed booking with that provider; one per booking; no provider deletion; admin can hide abusive content with a logged reason.
6. **Marketplace discovery.** Browse/filter by service and city; provider ordering uses availability and rating, never payment; "complementary services" suggestions after a booking and on profile pages.
7. **Referral credit.** Cross-bookings attributed to the originating provider and recorded in the credit ledger; admin view shows credits and next invoice amount.
8. **Admin console.** Approve/reject providers, edit the complementarity map, see bookings/reviews/credits, and a minimal metrics view: providers live, active clients, bookings, cross-booking rate.

### Explicitly out of scope for v1
Payments of any kind for services; card details; deposits; SMS gateway; native apps; chat; client subscriptions; marketing campaigns; stock/inventory; multi-city marketing; advanced analytics; automated credential verification.

---

## 6. Data and trust model

- **Entities:** `profiles` (provider), `services`, `availability_rules`, `availability_exceptions`, `clients`, `bookings`, `reviews`, `referral_credits`, `admin_actions`.
- **RLS:** clients can read public provider data and only their own bookings/reviews; providers can read/manage only their own services, availability and bookings; admins see everything with every change logged.
- **Review integrity:** `reviews.booking_id` is unique and must reference a booking with `status = completed` whose `client_id` matches the reviewer. No anonymous reviews.
- **No financial data:** prices are display strings; no amounts are charged or stored as transactions. The only money-like object is the referral credit ledger, which is a discount, not a payment.
- **Privacy:** EU-hosted; data export and deletion on request; no third-party trackers beyond self-hosted or privacy-friendly analytics; cookie banner only if analytics require it.

---

## 7. Failure modes and honesty rules

- **Never show a slot that isn't real.** Availability comes from the provider's own calendar; no "we'll confirm later" placeholders presented as availability. If a provider goes inactive, their slots disappear.
- **Never gate visibility on reviews.** A verified provider is live from approval; reviews accumulate afterwards.
- **Never sell placement.** Ordering is by relevance (service match, city, availability, rating) — paying $20 does not buy a better position. A separate, clearly labelled "boost" feature may be considered in v2, never in v1.
- **No money claims.** The site must never imply it processes, secures or guarantees payments.
- **Cold-start honesty:** until a second provider is live, the "discover other professionals" surface should say so plainly rather than showing an empty grid.

---

## 8. Success criteria (first 6–8 weeks)

- Two providers live (Maya + nail artist) with real availability and at least one completed booking each.
- At least one client has booked **two different providers** through the platform — the flywheel has fired once.
- Time from sign-up to live listing under 10 minutes after admin approval.
- Zero double-bookings; every completed booking produces at most one review request.
- Partner can see, in the admin view, providers / active clients / bookings / cross-booking rate.
- Willingness to pay tested: founding-provider period ends and the $20 fee is actually accepted (or an honest "no" recorded).

---

## 9. Risks and how we're handling them

| Risk | Handling |
|---|---|
| Empty marketplace | Seed in parallel; found with Maya + salon colleagues; keep discovery honest until density exists |
| Cannibalization | Complementary-only discovery + referral credit |
| Fake listings | Manual verification at onboarding; no payment-gated self-listing |
| Fake reviews | Verified-booking-only, unique per booking, admin hide with log |
| No-shows without deposits | Email/WhatsApp reminders; late-cancel flag; accept the residual loss in v1 |
| Scope explosion | Section 5 is the whole v1; payments and inventory are explicitly parked |
| GDPR / data handling | EU region, minimization, export/delete, logged admin actions |

---

## 10. Builder's handoff notes

The builder should plan the implementation in small, verifiable tasks, starting with the data model and the two-provider happy path, then discovery and reviews. Do not add features from Section 5's "out of scope" list without a new partner decision. Where this document says "builder decides", decide and record the choice in the implementation plan rather than asking the partner. The partner should only be asked about: final brand name/domain, actual onboarding proof requirements for each profession, and the exact amount/timing of the founding-provider conversion.
