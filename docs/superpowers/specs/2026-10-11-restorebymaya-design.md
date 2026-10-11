# RestoreByMaya Landing Page — Design Spec
Date: 2026-10-11
Path: architectural (new project, formatting-first, content TBD later)
Choice: Premium interactive static

## 1. Context / Source material reviewed
- Folder `C:/Projects/RestoreByMaya` — 30 entries reviewed.
- Brand: RESTORE BY MAYA, sage green (~#6B8A7D / #6F8B7F) + cream (#F5F1E8), minimalist leaf sprig, serif RESTORE + sans/script "by Maya". Two logo variants in `logo/`.
- Tagline (RO): "Masaje personalizate pentru relaxare, refacere si echilibru."
- Sub: "Lasa grijile la usa. Redescopera linistea prin atingeri constiente si tehnici menite sa refaca energia corpului tau. Fiecare sedinta este adaptata starii tale de moment!"
- Promo: `RESTORE10` -10% la prima sedinta (from flyer.jpg).
- Photos: real massage-table setup (grey towels, oils, candles) `WhatsApp Image 2025-11-28`, stock spa still-life (towels/oils/candles), cupping therapy, glowing facial mask, foot reflexology chart, muscular/nervous/skeletal system images.
- Facebook: https://www.facebook.com/profile.php?id=61584245977795 — tried www + m + direct fetch, all 400 (login wall). Web-search rate-limited. Status: UNREACHABLE anonymously. Proceeding from local marketing folder per user approval.
- Conflicts DEFERRED per user ("we will define it later only formatting first"):
  - Price list A (LISTA DE PRETURI.jpg, newer): relax 50min 100, terapeutic 50min 140, zona 20-25min 80, reflexo 40min 100, anticelulitic 50min 130, facial japonez 50min 110 / 40min 90 / express 15min 30; Abonamente relax 5x450/10x800, terapeutic 5x650/10x1200, reflexo 5x450/10x800, anticelulitic 5x600/10x1100, facial 5x550/10x1000, Relax&Glow (30+50) 150, ab 5x650/10x1200, Relax&Relief (50+20-25) 150, ab 5x700/10x1300.
  - Price list B (LISTA DE PRETURI MASAJ.jpg/pdf/pptx, older): relax 50min 100, relax+terapeutic segmentar 70min 140, terapeutic 40min 140, zona 20min 60, reflexo 40min 100, anticelulitic 50min 120, facial 50min 100; Abonamente relax/reflexo/facial 3x280/5x450/10x800, terapeutic 5x650/10x1200, anticelulitic 5x550/10x1000, Relax&Glow (50+50) 180.
  - Phones: flyer.jpg `0040 723 770 233` vs Bilet vizita.pptx `0040 770 441 923`.
  - Locations hinted: `flyer MAGNOLIA.pptx`, `flyer POSTA.pptx` (text not extractable, image-only). Address TBD.
  - XLSX `MASAJ.xlsx`, `KOLTSEGVETES.xlsx` are internal bookings/expenses — NOT for public site. Excluded.
  - DOCX `mesaj cu regulament magnolia.docx` is apartment house-rules, unrelated. Excluded.

## 2. Architecture
- Single static `index.html` + Tailwind CDN + minimal custom CSS/JS (`styles.css`, `app.js`), images in `assets/`.
- No build step, no backend. Deploy anywhere (Netlify/Vercel/GitHub Pages/file).
- Language: RO first (materials are RO). Structure ready for HU/EN later, no switcher in v1.
- All business content via clearly-marked `DATA-TBD` placeholders so prices/phones/address can be swapped in one pass later.

## 3. Visual system
- Colors: sage `#6B8A7D` (primary bg), deep sage `#4E665C` (footer/hover), cream `#F7F3EA` (light sections), ink `#2B3330` (text), gold accent `#C9A86A` (badges/RESTORE10 pill).
- Fonts: serif display (Cormorant Garamond / Playfair) for RESTORE/headings, clean sans (Inter/Jost) for body/prices, script accent (Pinyon/Parisienne) only for "by Maya".
- Rounded-3xl cards, soft shadows, generous whitespace, leaf divider motif from logo.
- Responsive mobile-first: 1-col -> md:2-col -> lg:3-4-col. Sticky mobile booking bar.

## 4. Components / Section order (9)
1. Top promo bar: `RESTORE10 — -10% la prima sedinta` (TBD confirm).
2. Header/nav (sticky, blur): logo, Servicii, Preturi, Despre, Galerie, Intrebari, Contact + CTA "Programeaza-te".
3. Hero: left headline + sub + 2 CTAs (WhatsApp/telefon, Vezi preturi) + trust chips (programare-only, sedinte individuale, tehnici adaptate); right layered image (real table photo + floating price/badge cards). Subtle fade-up on load.
4. Servicii (6 cards): Relaxare, Terapeutic (+segmentar), Reflexoterapie, Anticelulitic manual, Facial japonez, Relax&Glow / Relax&Relief combos. Each: icon, duration TBD, short benefit, "Rezerva" link. Scroll-reveal stagger.
5. Preturi: tabs [Sedinte individuale | Abonamente & Pachete] with tables from Price A as default, flagged TBD. Note "Preturile finale se confirma la programare".
6. Despre Maya / Ritual: photo + 3 pillars (atingere constienta, adaptat momentului, igiena), hygiene note.
7. Galerie: real table photo + spa still-life + facial + cupping + reflexology chart, lightbox on click.
8. Intrebari frecvente (accordion, 5-6): cum ma programez, cat dureaza, ce sa aduc, contraindicatii, vouchere/abonamente, anulari.
9. Contact/Booking + Footer: big CTA card (phone TBD x2, WhatsApp deep link `wa.me/407...` TBD, Facebook profile link, program/location TBD, "Pe baza de programare"), footer with logo, quick links, copyright.

## 5. Booking / Data flow
- No backend. CTA -> `tel:` + `https://wa.me/<NUMBER>?text=...RESTORE10...` (number TBD) + Facebook profile link in new tab.
- Sticky mobile bar: [Suna] [WhatsApp]. Smooth-scroll anchors, active nav highlight via IntersectionObserver.
- No form validation needed in v1 (no form). If form added later, separate spec.

## 6. Error handling / Fallbacks
- Images: `onerror` fallback + alt text; layout intact if CDN fonts/Tailwind slow (system-font fallback, critical inline CSS for hero).
- If WhatsApp number missing (TBD), buttons degrade to `tel:` + Facebook link; never dead buttons — verified at build.
- Romanian diacritics UTF-8 throughout.

## 7. Testing / Verification
- Manual: Chrome mobile 390px + desktop 1440px, no horizontal scroll, anchors work, lightbox/FAQ/tabs work with JS disabled gracefully (content still visible), contrast check sage/cream.
- `npx serve` or VS Code Live Server smoke test. No automated tests in v1.
- Content TBD checklist in code comments: PHONE_1, PHONE_2, PRICE_TABLE, ADDRESS, HOURS, FACEBOOK_URL.

## 8. Out of scope (v1)
- Online calendar/payments, multilingual switcher, CMS, SEO blog, reviews API. Facebook embed (login-walled) replaced by direct profile link + screenshot-style testimonial placeholders (TBD real reviews).

## 9. Self-review
- No TBD left ambiguous in structure — all TBDs isolated to data values, not layout.
- No contradiction: single price table rendered (A default), switch to B is one-data-file change.
- Scope fits single implementation plan (one static page). Internal bookings/finance files explicitly excluded from public assets.
