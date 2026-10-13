# Cinematic Preview (Phase 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build standalone `preview.html` + `preview.css` demonstrating the cinematic redesign without touching any live file.

**Architecture:** Two new files only. `preview.html` holds all markup (RO copy verbatim from live site) + inline `<script>` for GSAP motion guarded by `window.gsap` presence; `preview.css` holds all styles. GSAP 3.12.5 + ScrollTrigger via jsDelivr CDN with `defer`. Zero edits to `index.html`/`styles.css`/`app.js`/`booking.js`/`i18n.js`.

**Tech Stack:** HTML5, vanilla CSS, GSAP 3 + ScrollTrigger (CDN, optional enhancement), Google Fonts (Cormorant Garamond + Jost, same as live).

**Spec:** `docs/superpowers/specs/2026-10-11-cinematic-design.md`

## Global Constraints

- Phase 1 creates ONLY `preview.html` + `preview.css` — live files untouched (verify with `git status` showing no modifications).
- Copy is live RO strings verbatim; phone `0040 770 441 923` / `tel:+40770441923`; WhatsApp `https://wa.me/40770441923`.
- Palette sage `#6B8A7D`/deep `#4E665C`/cream `#F7F3EA`/ink `#2B3330`/gold `#C9A86A`; no new hues.
- Assets used: `assets/table-real.jpg`, `assets/cupping.jpg`, `assets/facial.jpg`, `assets/logo-main.png` — existing files only.
- Motion: transform/opacity only, 500–700ms expo.out, scrub for parallax; global reduced-motion kill; parallax off under 768px; no-JS fully readable.
- Zero `href="#"`; no autoplay; single h1.

---

### Task 1: Preview skeleton + hero + header

**Files:**
- Create: `C:\Projects\RestoreByMaya\preview.html` (head + header + hero)
- Create: `C:\Projects\RestoreByMaya\preview.css` (tokens + header + hero styles)

**Interfaces:**
- Consumes: existing assets (paths only). Produces: `.pv-hero`, `#pv-top` ids + header markup consumed by Task 3 motion.

- [ ] **Step 1: Create `preview.css` tokens + base**

```css
:root{--sage:#6B8A7D;--sage-deep:#4E665C;--cream:#F7F3EA;--ink:#2B3330;--gold:#C9A86A}
*{box-sizing:border-box;margin:0;padding:0}
html{scroll-behavior:smooth}
body{font-family:'Jost',system-ui,sans-serif;background:var(--cream);color:var(--ink)}
.font-serif-d{font-family:'Cormorant Garamond',Georgia,serif}
.pv-wrap{max-width:72rem;margin:0 auto;padding:0 1rem}
.pv-header{position:fixed;top:0;left:0;right:0;z-index:50;transition:background .3s ease,box-shadow .3s ease}
.pv-header.solid{background:rgba(247,243,234,.94);box-shadow:0 1px 12px rgba(43,51,48,.12)}
.pv-header-inner{max-width:72rem;margin:0 auto;display:flex;align-items:center;justify-content:space-between;padding:.8rem 1rem}
.pv-header a.pv-cta{background:var(--sage);color:#fff;border-radius:9999px;padding:.6rem 1.3rem;font-size:.9rem;font-weight:500;text-decoration:none}
.pv-hero{position:relative;min-height:100svh;display:flex;align-items:center;justify-content:center;overflow:hidden;background:var(--sage-deep)}
.pv-hero img.pv-hero-bg{position:absolute;inset:-10% 0;width:100%;height:120%;object-fit:cover;will-change:transform}
.pv-hero .veil{position:absolute;inset:0;background:linear-gradient(180deg,rgba(43,51,48,.45),rgba(43,51,48,.25) 45%,rgba(43,51,48,.55))}
.pv-hero-inner{position:relative;text-align:center;color:#F7F3EA;padding:6rem 1rem 4rem;max-width:56rem}
.pv-hero h1{font-size:clamp(2.6rem,7vw,4.8rem);line-height:1.08;text-wrap:balance}
.pv-hero .kicker{opacity:.85;margin-bottom:1rem}
.pv-hero .sub{margin-top:1rem;font-size:1.15rem;opacity:.9}
.pv-hero .cta-row{margin-top:2rem;display:flex;gap:1rem;justify-content:center;flex-wrap:wrap}
.pv-hero .cta-main{background:var(--cream);color:var(--ink);border-radius:9999px;padding:.9rem 2rem;font-weight:500;text-decoration:none}
.pv-hero .cta-quiet{color:#F7F3EA;text-decoration:underline;text-underline-offset:4px;padding:.9rem .5rem}
a:focus-visible,button:focus-visible{outline:2px solid var(--gold);outline-offset:2px}
@media (prefers-reduced-motion: reduce){html{scroll-behavior:auto}}
```

- [ ] **Step 2: Create `preview.html` head + header + hero**

```html
<!DOCTYPE html>
<html lang="ro">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Restore by Maya — Previziune design cinematic</title>
<meta name="robots" content="noindex">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600;700&family=Jost:wght@300;400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="preview.css">
<script defer src="https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js"></script>
<script defer src="https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/ScrollTrigger.min.js"></script>
</head>
<body>
<header class="pv-header" id="pv-header"><div class="pv-header-inner">
<a href="#pv-top" style="display:flex;align-items:center;gap:.6rem;text-decoration:none;color:inherit"><img src="assets/logo-main.png" alt="Restore by Maya" width="44" height="44" style="border-radius:9999px;object-fit:cover"><span class="font-serif-d" style="letter-spacing:.22em;font-size:1.05rem">RESTORE</span></a>
<a class="pv-cta" href="https://wa.me/40770441923?text=Buna%20Maya!%20Vreau%20o%20programare%20Restore%20by%20Maya.%20Cod%20RESTORE10" target="_blank">Programează-te</a>
</div></header>
<section class="pv-hero" id="pv-top">
<img class="pv-hero-bg" src="assets/table-real.jpg" alt="Masa de masaj Restore by Maya" fetchpriority="high" width="1200" height="900">
<div class="veil" aria-hidden="true"></div>
<div class="pv-hero-inner">
<p class="kicker">Masaj, reechilibrare și reîncărcare</p>
<h1 class="font-serif-d" id="pv-h1">Lasă grijile la ușă.<br>Redescoperă liniștea.</h1>
<p class="sub">Masaje personalizate pentru relaxare, refacere și echilibru.</p>
<div class="cta-row">
<a class="cta-main" href="https://wa.me/40770441923?text=Buna%20Maya!%20Vreau%20o%20programare%20Restore%20by%20Maya.%20Cod%20RESTORE10" target="_blank">Rezervă pe WhatsApp</a>
<a class="cta-quiet" href="index.html#rezerva">Rezervă online</a>
</div>
</div>
</section>
<!-- TASKS 2-3 APPEND BELOW (bands+marquee+footer before motion script) -->
</body>
</html>
```

- [ ] **Step 3: Verify Task 1**

Serve, open `/preview.html`: full-viewport hero photo, centered headline, CTA row, fixed slim header. `git status` shows ONLY untracked preview files. Stop server.

---

### Task 2: Ritual bands + marquee + footer finale

**Files:**
- Modify: `C:\Projects\RestoreByMaya\preview.html` (replace marker with bands+marquee+footer)
- Modify: `C:\Projects\RestoreByMaya\preview.css` (append band/marquee/footer styles)

**Interfaces:**
- Consumes: `.pv-wrap`, tokens from Task 1. Produces: `.pv-band`, `.pv-marquee`, `.pv-finale` hooks for Task 3 motion.

- [ ] **Step 1: Insert bands + marquee + finale (replace marker line)**

```html
<section class="pv-band"><img src="assets/table-real.jpg" alt="Masaj de relaxare" loading="lazy" decoding="async" width="1200" height="800"><div class="veil" aria-hidden="true"></div><div class="pv-band-inner"><h2 class="font-serif-d">Masaj de relaxare</h2><p>50 min • 100 lei</p><a href="https://wa.me/40770441923?text=Buna%20Maya!%20Vreau%20Masaj%20de%20relaxare%2050%20min.%20Cod%20RESTORE10" target="_blank">Rezervă masaj de relaxare</a></div></section>
<section class="pv-band"><img src="assets/cupping.jpg" alt="Masaj terapeutic" loading="lazy" decoding="async" width="600" height="400"><div class="veil" aria-hidden="true"></div><div class="pv-band-inner"><h2 class="font-serif-d">Masaj terapeutic</h2><p>50 min • 140 lei</p><a href="https://wa.me/40770441923?text=Buna%20Maya!%20Vreau%20Masaj%20terapeutic%2050%20min.%20Cod%20RESTORE10" target="_blank">Rezervă masaj terapeutic</a></div></section>
<section class="pv-band"><img src="assets/facial.jpg" alt="Masaj facial japonez" loading="lazy" decoding="async" width="600" height="400"><div class="veil" aria-hidden="true"></div><div class="pv-band-inner"><h2 class="font-serif-d">Masaj facial japonez</h2><p>50 min • 110 lei</p><a href="https://wa.me/40770441923?text=Buna%20Maya!%20Vreau%20Masaj%20facial%20japonez.%20Cod%20RESTORE10" target="_blank">Rezervă facial japonez</a></div></section>
<div class="pv-marquee" aria-label="Reducere prima ședință"><div class="pv-marquee-track"><span>Menționează RESTORE10 — −10% la prima ședință&nbsp;&nbsp;•&nbsp;&nbsp;</span><span aria-hidden="true">Menționează RESTORE10 — −10% la prima ședință&nbsp;&nbsp;•&nbsp;&nbsp;</span></div></div>
<footer class="pv-finale"><h2 class="font-serif-d">Gata de liniște?</h2><p>Scrie-ne și găsim împreună ritualul potrivit.</p><div class="cta-row"><a class="cta-main" href="https://wa.me/40770441923?text=Buna%20Maya!%20Vreau%20o%20programare%20Restore%20by%20Maya.%20Cod%20RESTORE10" target="_blank">Rezervă pe WhatsApp</a><a class="cta-quiet" href="tel:+40770441923">0040 770 441 923</a></div><p class="pv-fine">© 2026 Restore by Maya • <a href="index.html#servicii">Servicii</a> • <a href="index.html#preturi">Prețuri</a> • <a href="index.html#contact">Contact</a></p></footer>
<script defer src="preview-motion-inline"></script>
```

NOTE: the last `<script>` line above is a PLACEHOLDER MARKER for Task 3 — Task 2 implementer writes it literally as `<script>/*PV-MOTION*/</script>` instead (empty inline script tag marking where motion code goes). Task 3 replaces that marker with the real motion script.

- [ ] **Step 2: Append CSS**

```css
.pv-band{position:relative;min-height:70svh;display:flex;align-items:flex-end;overflow:hidden;background:var(--sage-deep)}
.pv-band img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.pv-band .veil{position:absolute;inset:0;background:linear-gradient(180deg,rgba(43,51,48,.15),rgba(43,51,48,.62))}
.pv-band-inner{position:relative;color:#F7F3EA;padding:4rem 1rem;max-width:72rem;margin:0 auto;width:100%}
.pv-band-inner h2{font-size:clamp(2rem,5vw,3.2rem)}
.pv-band-inner p{opacity:.85;margin:.4rem 0 1rem}
.pv-band-inner a{color:#F7F3EA;text-decoration:underline;text-underline-offset:4px}
.pv-marquee{background:var(--sage-deep);color:#F7F3EA;overflow:hidden;padding:.7rem 0;white-space:nowrap}
.pv-marquee-track{display:inline-block;animation:pv-scroll 22s linear infinite}
@keyframes pv-scroll{to{transform:translateX(-50%)}}
.pv-finale{background:var(--sage-deep);color:#F7F3EA;text-align:center;padding:5rem 1rem 3rem}
.pv-finale h2{font-size:clamp(2.2rem,6vw,3.6rem);text-wrap:balance}
.pv-finale .cta-row{margin-top:1.8rem;display:flex;gap:1rem;justify-content:center;flex-wrap:wrap}
.pv-finale .cta-main{background:var(--cream);color:var(--ink);border-radius:9999px;padding:.9rem 2rem;font-weight:500;text-decoration:none}
.pv-finale .cta-quiet{color:#F7F3EA}
.pv-fine{margin-top:2.5rem;font-size:.8rem;opacity:.65}
.pv-fine a{color:inherit}
@media (prefers-reduced-motion: reduce){.pv-marquee-track{animation:none}}
```

- [ ] **Step 3: Verify Task 2**

Serve: 3 bands full-width with veil+text, marquee scrolling, finale. Static, no motion yet. Stop server.

---

### Task 3: GSAP motion + verification + screenshots

**Files:**
- Modify: `C:\Projects\RestoreByMaya\preview.html` (replace `<script>/*PV-MOTION*/</script>` marker with inline motion script)

**Interfaces:**
- Consumes: `.pv-hero-bg`, `#pv-h1`, `.pv-band`, `.pv-header`, `.pv-marquee-track` from Tasks 1–2. Produces: finished preview.

- [ ] **Step 1: Insert motion script (replace marker)**

```html
<script>
(function(){
  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var narrow = window.matchMedia("(max-width: 767px)").matches;
  if (reduced) return;
  var h1 = document.getElementById("pv-h1");
  if (h1) {
    var lines = h1.innerHTML.split("<br>");
    h1.innerHTML = lines.map(function(ln){ return '<span style="display:block;overflow:hidden"><span class="pv-line" style="display:block">' + ln + "</span></span>"; }).join("");
    gsap.from("#pv-h1 .pv-line", { yPercent: 110, duration: 0.9, stagger: 0.12, ease: "expo.out", delay: 0.15 });
  }
  gsap.from(".pv-hero-inner .kicker, .pv-hero-inner .sub, .pv-hero-inner .cta-row", { opacity: 0, y: 24, duration: 0.7, stagger: 0.1, ease: "expo.out", delay: 0.5 });
  if (!narrow) {
    gsap.to(".pv-hero-bg", { yPercent: 10, ease: "none", scrollTrigger: { trigger: ".pv-hero", start: "top top", end: "bottom top", scrub: true } });
  }
  gsap.utils.toArray(".pv-band").forEach(function(band){
    var img = band.querySelector("img");
    gsap.fromTo(band.querySelector(".pv-band-inner"), { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.7, ease: "expo.out", scrollTrigger: { trigger: band, start: "top 75%" } });
    if (img && !narrow) gsap.fromTo(img, { scale: 1.06 }, { scale: 1.0, ease: "none", scrollTrigger: { trigger: band, start: "top bottom", end: "bottom top", scrub: true } });
  });
  ScrollTrigger.create({ start: 40, onUpdate: function(self){ document.getElementById("pv-header").classList.toggle("solid", self.scroll() > 40); } });
})();
</script>
```

- [ ] **Step 2: Full verification**

Serve. Checks: HTTP 200 `/preview.html`; hero/bands/marquee/finale present; `git status` shows ONLY untracked `preview.html`/`preview.css` (zero modifications to live files); block CDN (or offline) → page fully readable static; `prefers-reduced-motion` → no motion; screenshots at hero/mid/footer via agent-browser for user review; stop server. JS has no build step — validate by loading (no console errors).

## Self-Review

- Spec §4.1–4.6 → Tasks 1–2 (hero, bands with exact 3 assets, marquee with aria-hidden duplicate + reduced-motion pause, finale, header solidify in Task 3). §5 motion rules → Task 3 (guards, expo.out 500–900ms, scrub-only parallax, mobile disable, no-JS readable). §2 phase order → Task 3 git-status gate. §6 non-goals honored (no booking/i18n/video, RO-only).
- No placeholders: all copy/hrefs/sizes verbatim.
- Consistency: `pv-*` namespace only; phone/wa.me match live site; asset paths exact.
