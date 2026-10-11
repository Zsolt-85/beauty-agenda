# UX Upgrade (Top-Rated Patterns) — Design Spec
Date: 2026-10-11 (iteration 2, approach A trust-first)
Parent spec: `docs/superpowers/specs/2026-10-11-restorebymaya-design.md` (still binding for brand/copy/prices)

## 1. Research basis (read, not guessed)
- Apexure CRO breakdown of top massage-booking page: personal trust first (therapist face/story), session photography as virtual tour, outcome testimonials, live-calendar CTA within one click, mobile impulse-booking, WebP+lazy performance.
- MassageBook 10-site roundup: single strategic color, therapist-at-work photos, CTAs to book/gift always visible, popular services with cost+duration, embedded on-page reviews, next-available opening shown, soothing palette, exact pricing listed (frictionless booking).
- Devora Thai Grace case: video-led hero (NOT adopted — no video asset), scannable treatment menu, WhatsApp CTAs that feel natural, mobile-first calm.
- Spa Fusion case: practitioner story prominence, reviews woven through, gift vouchers section, clear booking pathway.
- Zarla 9-site + SiteBuilderReport 24-site galleries: trust in first seconds, ONE obvious action per screen, fast on mobile, named rituals over techniques (already true via Relax&Glow/Relief), membership explained concretely (already true via Abonamente tab).
- ui-ux-pro-max `--design-system` ("beauty spa wellness booking"): Hero + Testimonials + CTA pattern (social proof before CTA, accessible carousel rules), Soft UI, Lora/Raleway mood calm. DB pink/lavender palette REJECTED — brief sage/cream wins. Carousel a11y rules ADOPTED.
- Vercel web-interface-guidelines (fetched fresh): applied §6 technical items below.

## 2. Scope (approach A only; B booking-wizard deferred to phase 2)
New sections: Testimoniale slider, Vouchere cadou panel. Upgraded: Despre→Maya person-block, per-service CTAs, FAQ +2 entries. Technical: anchors/CLS/a11y/SEO. No palette/font/nav changes. No invented people/copy — all new human content is marked TBD slots.

## 3. Components
### 3.0 Gallery before/after (extends existing `#galerie`, same section)
- Append a before/after pair: two labeled placeholder tiles (`assets/before-tbd.jpg`, `assets/after-tbd.jpg`) with `ÎNAINTE` / `DUPĂ` labels and a caption "Rezultate reale — fotografii în curând (TBD)". Graceful missing-asset handling: tiles render as styled placeholder blocks (sage-tinted, centered label) when files are absent — no broken images. Consent note in code comment: publish only client-consented photos.
### 3.1 Testimoniale (`#testimoniale`, after `#preturi`, before `#despre`)
- Accessible slider: 3 slides (`REVIEW-TBD-1..3`), each quote + name/initial + service tag. Styled as MESSAGE cards (chat-bubble look à la WhatsApp/Messenger: cream bubble, sender name header, time-ago line) so real message screenshots/texts drop in 1:1 later. Prev/next `<button type="button" aria-label>`, keyboard operable, pause on hover/focus, no autorotation by default (motion restraint; rotation only if user enables — default static with manual dots? DECISION: manual prev/next + dots, NO autoplay — calmest, avoids pause-control complexity). `aria-live="polite"` announces slide position ("Recenzia 2 din 3"). `aria-roledescription="carousel"`.
- No-JS fallback: all 3 quotes visible stacked (slider enhances only).
- Placeholder copy explicitly marked: `TBD — înlocuiește cu recenzie reală` (structure-first per user).
### 3.2 Maya person-block (replaces `#despre` inner, same id/anchor)
- Left: `<img src="assets/maya.jpg" alt="Maya — terapeut Restore by Maya">` with `onerror` fallback hiding img + showing logo tile (no broken UI when photo not yet added). Width/height set.
- Right: heading "Maya" (keep `Despre Maya`? DECISION: keep visible heading "Despre Maya" — anchor + nav unchanged), story paragraphs TBD slots, credential list TBD (e.g. curs certificat 2025), "De ce fac asta" line TBD. Zero invented biography.
### 3.3 Vouchere cadou (`#vouchere`, small sage panel after testimonials or before contact — DECISION: directly before `#contact`)
- "Oferă o ședință cadou" + one-liner + WhatsApp CTA with `text=...voucher cadou...` + terms line TBD (valoare/valabilitate/personalizzare). Gift-buyer capture per LoDo insight.
### 3.4 Per-service CTAs
- Each of the 6 service rows: link text `Rezervă <nume ritual>` (e.g. "Rezervă masaj terapeutic"), href wa.me with `text=Buna Maya! Vreau < ritual + durata >. Cod RESTORE10` URL-encoded per service. data-rbm kept; app.js updater extended with per-link `data-msg` override (CONFIG defaults stay).
### 3.5 FAQ additions (append, native details)
- "Cum anulez sau reprogramez?" — TBD terms slot. "Ce trebuie să aduc?" — "Nimic — prosoape, uleiuri și ceaiul sunt din partea casei" (verify with Maya at content pass; marked TBD-verify).
### 3.6 Technical (guidelines Items)
- `scroll-margin-top: 84px` on all `section[id]` (sticky header overlap fix).
- All `<img>`: explicit width/height (CLS), `loading="lazy"` + `decoding="async"` below fold; hero img `fetchpriority="high"`.
- Skip link "Sari la conținut" → `#top` (visually hidden until focus).
- `.price { font-variant-numeric: tabular-nums; }` on price rows.
- `text-wrap: balance` on h1/h2.
- `touch-action: manipulation` on body; `-webkit-tap-highlight-color` set to sage 30%.
- JSON-LD `HealthAndBeautyBusiness`: name Restore by Maya, telephone +40723770233, priceRange "30-140 RON", url facebook TBD-site, address TBD slot (omit until known — schema without address is valid).
- Keep: no `transition: all` (already explicit), reduced-motion (already), focus-visible (already), single h1 (already).

## 4. Data flow
- Booking still backendless: per-service wa.me links (prefill includes ritual+duration), voucher link, sticky bar unchanged. app.js: read optional `data-msg` per anchor to override default text; else CONFIG default. No URL state sync (static page; tabs/lightbox need no deep-linking — guideline deep-link rule judged N/A for marketing page).

## 5. Testing
- Serve + 6-point checklist from plan Task 5 repeated, plus: slider prev/next/dots/keyboard + aria-live announcement; no-JS shows all quotes; missing maya.jpg shows logo fallback (test by renaming); anchors land below header (scroll-margin); Lighthouse-ish manual: hero renders first, gallery lazy.
- No automated tests (static page, consistent with parent plan).

## 6. Self-review
- Placeholders: only human-content TBD slots (reviews, photo, story, credentials, voucher terms, policy terms) — each labeled in-code `TBD`. No code TODOs.
- Consistency: ids `tab-*`/`panel-*`/anchors unchanged; app.js extension backward-compatible (data-msg optional).
- Scope: single static page, one implementation plan. Phase-B wizard explicitly out.
- Ambiguity resolved inline: no autoplay (calm), vouchere placement before contact, heading kept.
