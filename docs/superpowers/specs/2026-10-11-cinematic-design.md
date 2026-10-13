# Cinematic Scroll Redesign — Design Spec
Date: 2026-10-11 (iteration 4)
Parents: `2026-10-11-restorebymaya-design.md`, `2026-10-11-ux-upgrade-design.md`, `2026-10-11-booking-assistant-design.md`
Benchmarks (seen in-browser): The NOW Massage (full-bleed hero, ritual image-columns, one CTA), Thai Grace (video-calm hero). Baseline screenshot: `Temp/opencode/ours-hero.png`.
Parked (separate track): new price list (segmentar 20 lei sanity + abonamente contradiction) — this redesign runs on CURRENT live prices; price swap applies after, touching only values.

## 1. Goal
WOAW cinematic look and scroll motion. Preview-first: NOTHING in `index.html` changes until the user approves a standalone `preview.html` in their own browser.

## 2. Two phases (binding order)
- **Phase 1 — preview:** new files `preview.html` + `preview.css` (+ GSAP CDN) demonstrating: full-bleed parallax hero, 3 ritual image bands, marquee promo strip, footer finale with CTA. RO copy only (mirrors live RO strings), NO booking assistant, NO i18n switcher, WhatsApp CTAs link to the real number. Reviewed by user IN BROWSER.
- **Phase 2 — apply (only after explicit preview approval):** port approved visuals/motion into `index.html`/`styles.css`/`app.js`, wire i18n keys + booking assistant + all 3 languages + gallery/testimonials/voucher/FAQ parity, delete preview files. Phase 2 gets its own plan; this spec covers both, implementation plan covers Phase 1 first.

## 3. Visual system (brief wins preserved)
- Palette sage `#6B8A7D`/deep `#4E665C`/cream `#F7F3EA`/ink `#2B3330`/gold `#C9A86A`; Cormorant Garamond display + Jost body + Pinyon script accent (logo lockup unchanged).
- One memorable element: full-bleed photography with slow motion. Everything else quiet. No generic SaaS cards; no all-caps eyebrows; no arrow glyphs on links.

## 4. Components (Phase 1 preview scope)
### 4.1 Hero — viewport-height (`100svh`), full-bleed `assets/table-real.jpg` with sage gradient veil (text legibility, brand), centered serif H1 (existing RO words), kicker + ONE primary CTA (Rezervă pe WhatsApp) + quiet "Rezervă online" text link. Char-stagger entrance on H1 only (≤8 words per line, SplitText-style; if GSAP SplitText unavailable use word-span fallback — no extra deps beyond gsap+ScrollTrigger CDN).
### 4.2 Parallax — hero image `yPercent` ±8 scrub tied to scroll; decorative layers only, never text/CTAs. `will-change: transform` on hero img only, cleared on settle.
### 4.3 Ritual bands — 3 full-width bands (Relaxare → table-real, Terapeutic → cupping, Facial → facial) each `~70svh`, background photo + deep-sage veil, serif ritual name + duration/price line + reserve link. Gentle scale 1.06→1.0 on scroll-entry. (Remaining rituals join in Phase 2 with reflex/spa imagery.)
### 4.4 Marquee promo — RESTORE10 strip, slow CSS translate loop, duplicated content, `aria-hidden` on the duplicate, paused under reduced-motion.
### 4.5 Footer finale — deep-sage close: big serif line ("Gata de liniște?" RO), WhatsApp CTA + phone link, mini nav, copyright. The last conversion moment.
### 4.6 Header (preview) — slim translucent bar: logo lockup + single "Programează-te" CTA; solidifies (background + shadow) after 40px scroll via ScrollTrigger toggleClass.

## 5. Motion system (binding rules)
- GSAP 3 + ScrollTrigger via CDN with `defer`; if CDN fails, page = static readable layout (all animation code guarded by `if (window.gsap)`).
- transform/opacity ONLY; durations 500–700ms `expo.out`; scrub for parallax only.
- ONE global kill: `gsap.matchMedia('(prefers-reduced-motion: reduce)')` → zero motion, final states rendered.
- No-JS: preview is fully readable static (hero, bands, marquee static, footer) — motion enhances only.
- Mobile: parallax disabled under 768px width (perf + motion-sickness), reveals kept subtle.

## 6. Non-goals
- No content changes (copy/prices/phone/FAQ identical to live RO). No booking assistant in preview. No i18n in preview. No video files (Ken Burns CSS pan on hero photo gives the video feel — Phase 2 option only if preview feedback asks).

## 7. Self-review
- Placeholders: none (all RO copy final, reused verbatim).
- Consistency: asset filenames exact (`assets/table-real.jpg|facial.jpg|cupping.jpg|logo-main.png`); phone `+40770441923` / wa.me `40770441923` consistent with live site.
- Scope: Phase 1 = 2 new files, zero edits to live files — overwriting impossible by construction. Phase 2 separate approval gate.
- Ambiguity resolved: 3 bands in preview (not 6 — enough to judge), RO-only, GSAP CDN with static fallback.
