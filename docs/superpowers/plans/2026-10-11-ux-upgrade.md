# UX Upgrade (Top-Rated Patterns) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add trust-first UX (message-style testimonials, Maya person-block, voucher panel, per-service booking links, policy FAQ, before/after gallery slots) plus technical/SEO hardening to the existing Restore by Maya page.

**Architecture:** Append-only edits to `index.html` + `styles.css` + `app.js`. New sections reuse existing tokens (sage/cream/ink/gold, Cormorant/Jost/Pinyon). Booking stays backendless via per-service `wa.me` deep links; slider is vanilla JS with no-JS stacked fallback.

**Tech Stack:** HTML5, Tailwind CDN v3, vanilla CSS/JS, Google Fonts (existing). No new dependencies.

**Spec:** `docs/superpowers/specs/2026-10-11-ux-upgrade-design.md` (parent: `docs/superpowers/specs/2026-10-11-restorebymaya-design.md`)

## Global Constraints

- Visible copy is Romanian (UTF-8 diacritics).
- Brand sage `#6B8A7D`, deep sage `#4E665C`, cream `#F7F3EA`, ink `#2B3330`, gold `#C9A86A` — no new hues.
- Phone `tel:+40723770233`, WhatsApp base `https://wa.me/40723770233`, Facebook `https://www.facebook.com/profile.php?id=61584245977795`.
- Human-content slots are literal `TBD` strings written verbatim (user explicitly wants fill-later placeholders for reviews/photos/policy terms) — these are specified content, not gaps.
- No autoplay anywhere; `prefers-reduced-motion` already respected, keep it.
- All anchors keep working hrefs (zero `href="#"`); anchors/ids `tab-ind/tab-abo/panel-ind/panel-abo` unchanged.

---

### Task 1: Testimoniale slider (message-style)

**Files:**
- Modify: `C:\Projects\RestoreByMaya\index.html` (insert new `#testimoniale` section between `#preturi` close and `#despre` open)
- Modify: `C:\Projects\RestoreByMaya\app.js` (append slider logic)
- Modify: `C:\Projects\RestoreByMaya\styles.css` (append slider CSS)

**Interfaces:**
- Consumes: existing `.bg-sage`, `.font-serif-d` utilities; nothing from later tasks.
- Produces: `#testimoniale` anchor; slider controls `#tst-prev/#tst-next`, dots `[data-tst-dot]`, live region `#tst-live`, slides `[data-tst-slide]` (Task 4 smoke-tests these).

- [ ] **Step 1: Insert testimonials HTML after the `#preturi` section**

Insert this exact block between the end of the prices `</section>` and `<section id="despre"`:

```html
<section id="testimoniale" class="max-w-3xl mx-auto px-4 py-14">
  <h2 class="font-serif-d text-4xl text-center">Ce spun clientele</h2>
  <p class="text-center text-sm opacity-60 mt-2">Mesaje reale de la cliente — adaugă aici capturile tale.</p>
  <div class="mt-8" role="region" aria-roledescription="carousel" aria-label="Recenzii cliente">
    <div id="tst-track">
      <figure data-tst-slide class="tst-slide bg-white rounded-3xl rounded-tl-lg shadow p-6">
        <figcaption class="text-sm font-medium">Clientă TBD-1 <span class="opacity-60">• Masaj de relaxare</span></figcaption>
        <blockquote class="mt-2">TBD — aici vine primul mesaj real de la o clientă (ex. cum s-a simțit după ședință).</blockquote>
        <p class="text-xs opacity-50 mt-2">acum TBD</p>
      </figure>
      <figure data-tst-slide class="tst-slide bg-white rounded-3xl rounded-tl-lg shadow p-6" hidden>
        <figcaption class="text-sm font-medium">Clientă TBD-2 <span class="opacity-60">• Masaj terapeutic</span></figcaption>
        <blockquote class="mt-2">TBD — aici vine al doilea mesaj real de la o clientă.</blockquote>
        <p class="text-xs opacity-50 mt-2">acum TBD</p>
      </figure>
      <figure data-tst-slide class="tst-slide bg-white rounded-3xl rounded-tl-lg shadow p-6" hidden>
        <figcaption class="text-sm font-medium">Clientă TBD-3 <span class="opacity-60">• Masaj facial japonez</span></figcaption>
        <blockquote class="mt-2">TBD — aici vine al treilea mesaj real de la o clientă.</blockquote>
        <p class="text-xs opacity-50 mt-2">acum TBD</p>
      </figure>
    </div>
    <p id="tst-live" class="sr-only" aria-live="polite">Recenzia 1 din 3</p>
    <div class="flex items-center justify-center gap-4 mt-5">
      <button id="tst-prev" type="button" aria-label="Recenzia anterioară" class="rounded-full border px-4 py-2 text-sm">←</button>
      <div class="flex gap-2">
        <button type="button" data-tst-dot="0" aria-label="Recenzia 1" aria-selected="true" class="tst-dot rounded-full">•</button>
        <button type="button" data-tst-dot="1" aria-label="Recenzia 2" aria-selected="false" class="tst-dot rounded-full">•</button>
        <button type="button" data-tst-dot="2" aria-label="Recenzia 3" aria-selected="false" class="tst-dot rounded-full">•</button>
      </div>
      <button id="tst-next" type="button" aria-label="Recenzia următoare" class="rounded-full border px-4 py-2 text-sm">→</button>
    </div>
  </div>
</section>
```

- [ ] **Step 2: Append slider CSS to `styles.css`**

```css
.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
.tst-dot{width:2rem;height:2rem;line-height:1;color:var(--ink);opacity:.4}
.tst-dot[aria-selected="true"]{opacity:1;color:var(--sage-deep)}
```

- [ ] **Step 3: Append slider JS to `app.js`**

```js
(function(){const slides=Array.from(document.querySelectorAll('[data-tst-slide]'));if(!slides.length)return;const dots=Array.from(document.querySelectorAll('[data-tst-dot]'));const live=document.getElementById('tst-live');let i=0;function show(n){i=(n+slides.length)%slides.length;slides.forEach((s,k)=>{if(k===i){s.removeAttribute('hidden');}else{s.setAttribute('hidden','');}});dots.forEach((d,k)=>d.setAttribute('aria-selected',k===i?'true':'false'));if(live)live.textContent='Recenzia '+(i+1)+' din '+slides.length;}const prev=document.getElementById('tst-prev'),next=document.getElementById('tst-next');if(prev)prev.onclick=()=>show(i-1);if(next)next.onclick=()=>show(i+1);dots.forEach(d=>{d.onclick=()=>show(parseInt(d.getAttribute('data-tst-dot'),10));});const region=document.querySelector('[aria-roledescription="carousel"]');if(region)region.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')show(i-1);if(e.key==='ArrowRight')show(i+1);});})();
```

- [ ] **Step 4: Verify slider**

Run `python -m http.server 8000`, open `http://localhost:8000/#testimoniale`.
Expected: slide 1 visible, prev/next cycle 1→2→3→1, dots jump, live region text updates, keyboard arrows work when region focused. Disable JS (or `curl` the page): all 3 quotes visible stacked. Stop server.

---

### Task 2: Maya person-block + voucher panel + per-service CTAs + FAQ

**Files:**
- Modify: `C:\Projects\RestoreByMaya\index.html` (despre inner, service hrefs/texts, FAQ append, voucher insert before `#contact`)

**Interfaces:**
- Consumes: `window.RBM` defaults; slider from Task 1 untouched.
- Produces: `#vouchere` anchor; per-service wa.me hrefs (Task 4 verifies each).

- [ ] **Step 1: Replace `#despre` inner with person-block**

Replace the whole `<section id="despre" ...>...</section>` block with:

```html
<section id="despre" class="max-w-6xl mx-auto px-4 py-14 grid md:grid-cols-2 gap-10 items-center">
  <div>
    <img src="assets/maya.jpg" alt="Maya — terapeut Restore by Maya" width="800" height="1000" class="rounded-3xl shadow-xl w-full object-cover" onerror="this.style.display='none';document.getElementById('maya-fallback').style.display='flex'">
    <div id="maya-fallback" style="display:none" class="rounded-3xl shadow-xl w-full items-center justify-center bg-sage-deep p-14 text-center"><img src="assets/logo-main.png" alt="Restore by Maya" class="h-28 w-28 rounded-full object-cover"><p class="mt-4 text-sm" style="color:#F7F3EA">Fotografia Mayei vine aici — adaugă assets/maya.jpg</p></div>
  </div>
  <div><h2 class="font-serif-d text-4xl">Despre Maya</h2><p class="mt-3 opacity-80">TBD — povestea Mayei în cuvintele ei: cum a început, de ce masaj, ce înseamnă atingerea conștientă pentru ea.</p><ul class="mt-4 space-y-2 text-sm"><li>TBD — formare/certificare 1 (ex. curs masaj, an)</li><li>TBD — formare/certificare 2</li><li>TBD — de ce fac asta, într-o frază</li></ul><p class="mt-4 text-sm opacity-70">Atingeri conștiente, fără grabă — fiecare ședință pornește de la starea ta de moment.</p></div>
</section>
```

- [ ] **Step 2: Per-service CTA hrefs + labels (6 edits in `#servicii`)**

Replace each service row's reserve link with its ritual-specific version (text + href). Exact replacements:

1. Relaxare: `<a data-rbm="whatsapp" href="https://wa.me/40723770233?text=Buna%20Maya!%20Vreau%20Masaj%20de%20relaxare%2050%20min.%20Cod%20RESTORE10" target="_blank" class="underline text-sm">Rezervă masaj de relaxare</a>`
2. Terapeutic: `<a data-rbm="whatsapp" href="https://wa.me/40723770233?text=Buna%20Maya!%20Vreau%20Masaj%20terapeutic%2050%20min.%20Cod%20RESTORE10" target="_blank" class="underline text-sm">Rezervă masaj terapeutic</a>`
3. Reflexo: `<a data-rbm="whatsapp" href="https://wa.me/40723770233?text=Buna%20Maya!%20Vreau%20Reflexoterapie%2040%20min.%20Cod%20RESTORE10" target="_blank" class="underline text-sm">Rezervă reflexoterapie</a>`
4. Anticelulitic: `<a data-rbm="whatsapp" href="https://wa.me/40723770233?text=Buna%20Maya!%20Vreau%20Masaj%20anticelulitic%2050%20min.%20Cod%20RESTORE10" target="_blank" class="underline text-sm">Rezervă anticelulitic</a>`
5. Facial: `<a data-rbm="whatsapp" href="https://wa.me/40723770233?text=Buna%20Maya!%20Vreau%20Masaj%20facial%20japonez.%20Cod%20RESTORE10" target="_blank" class="underline text-sm">Rezervă facial japonez</a>`
6. Combo: `<a data-rbm="whatsapp" href="https://wa.me/40723770233?text=Buna%20Maya!%20Vreau%20un%20pachet%20Relax%20Glow%20sau%20Relief.%20Cod%20RESTORE10" target="_blank" class="underline text-sm">Rezervă pachetul</a>`

Keep `data-rbm="whatsapp"` attributes (app.js keeps working; inline hrefs already service-specific so no JS change needed).

- [ ] **Step 3: Insert voucher panel before `#contact` + append 2 FAQ entries**

Insert before `<section id="contact"`:

```html
<section id="vouchere" class="max-w-6xl mx-auto px-4 pb-14">
  <div class="rounded-3xl p-8 md:p-10 shadow text-white bg-sage text-center">
    <h2 class="font-serif-d text-3xl">Oferă o ședință cadou</h2>
    <p class="mt-2 text-sm opacity-90">Un voucher Restore by Maya — relaxarea preferată, oferită celor dragi.</p>
    <a data-rbm="whatsapp" href="https://wa.me/40723770233?text=Buna%20Maya!%20Vreau%20un%20voucher%20cadou%20Restore%20by%20Maya." target="_blank" class="inline-block mt-5 rounded-full px-7 py-3 font-medium" style="background:#F7F3EA;color:#2B3330">Cere un voucher</a>
    <p class="mt-3 text-xs opacity-70">TBD — valoare, valabilitate și personalizare voucher</p>
  </div>
</section>
```

Append inside `#intrebari`'s `<div class="mt-6 space-y-3 text-sm">` (after the last `</details>`):

```html
    <details class="bg-white rounded-2xl p-4 shadow"><summary class="font-medium cursor-pointer">Cum anulez sau reprogramez?</summary><p class="mt-2 opacity-80">TBD — scrie aici regula (ex. anunță cu 24h înainte pe WhatsApp).</p></details>
    <details class="bg-white rounded-2xl p-4 shadow"><summary class="font-medium cursor-pointer">Ce trebuie să aduc?</summary><p class="mt-2 opacity-80">TBD de verificat cu Maya — propus: nimic, prosoapele și uleiurile sunt din partea casei.</p></details>
```

- [ ] **Step 4: Verify Task 2**

Serve + check: Maya fallback visible (maya.jpg absent), all 6 service links contain their ritual name in href, voucher panel renders, 6 FAQ items, nav unchanged. Stop server.

---

### Task 3: Gallery before/after placeholders

**Files:**
- Modify: `C:\Projects\RestoreByMaya\index.html` (append inside `#galerie` after the 4-image grid)

**Interfaces:**
- Consumes: `#galerie` grid from base build. Produces: `#inainte-dupa` tiles (Task 4 verifies).

- [ ] **Step 1: Append before/after pair + consent note**

Insert after the gallery grid `</div>` (before `</section>` of `#galerie`):

```html
  <h3 class="font-serif-d text-2xl text-center mt-10">Înainte / După</h3>
  <p class="text-center text-sm opacity-60 mt-1">Rezultate reale — fotografiile vin în curând.</p>
  <!-- Publică doar fotografii cu acordul explicit al clientei. -->
  <div id="inainte-dupa" class="grid grid-cols-2 gap-4 mt-5 max-w-3xl mx-auto">
    <div class="rounded-2xl h-48 flex flex-col items-center justify-center border" style="background:rgba(107,138,125,.12)"><span class="text-xs tracking-widest opacity-60">ÎNAINTE</span><span class="text-sm opacity-70 mt-1">TBD — foto clientă</span></div>
    <div class="rounded-2xl h-48 flex flex-col items-center justify-center border" style="background:rgba(107,138,125,.12)"><span class="text-xs tracking-widest opacity-60">DUPĂ</span><span class="text-sm opacity-70 mt-1">TBD — foto clientă</span></div>
  </div>
```

- [ ] **Step 2: Verify Task 3**

Serve, open `#galerie`: 4 photos + labeled before/after tiles, no broken-image icons. Stop server.

---

### Task 4: Technical hardening + SEO schema + final check

**Files:**
- Modify: `C:\Projects\RestoreByMaya\index.html` (head: JSON-LD + font-display; hero img attrs; gallery img attrs; skip link)
- Modify: `C:\Projects\RestoreByMaya\styles.css` (append technical CSS)

**Interfaces:**
- Consumes: all sections from Tasks 1–3. Produces: finished page; runs the full checklist.

- [ ] **Step 1: Head additions (JSON-LD + font swap)**

In `<head>`, change the Google Fonts URL to include `&display=swap` (append to existing href), and insert before `</head>`:

```html
<script type="application/ld+json">{"@context":"https://schema.org","@type":"HealthAndBeautyBusiness","name":"Restore by Maya","description":"Masaje personalizate pentru relaxare, refacere și echilibru.","telephone":"+40723770233","priceRange":"30-140 RON","sameAs":["https://www.facebook.com/profile.php?id=61584245977795"]}</script>
```

- [ ] **Step 2: Image attributes + skip link**

- Hero img (`assets/table-real.jpg`): add `fetchpriority="high" width="1200" height="900"`.
- `#despre` facial img: add `loading="lazy" decoding="async" width="800" height="1000"`.
- Each gallery img: add `loading="lazy" decoding="async" width="600" height="400"`.
- Right after `<body class="bg-cream text-ink">`, insert: `<a href="#top" class="sr-only">Sari la conținut</a>` (uses `.sr-only` from Task 1).

- [ ] **Step 3: Append technical CSS**

```css
section[id]{scroll-margin-top:84px}
h1,h2{text-wrap:balance}
#preturi strong,.price{font-variant-numeric:tabular-nums}
body{touch-action:manipulation}
a{-webkit-tap-highlight-color:rgba(107,138,125,.3)}
```

- [ ] **Step 4: Full verification**

Serve and check all: HTTP 200; 390px no horizontal scroll + sticky bar; 1440px grids; tabs toggle; slider cycles + announces; lightbox; 6+2 details; every CTA href real (`tel:+40723770233`, `wa.me`, facebook); zero `href="#"`; zero `→`; JSON-LD parses (`python -c "import json;..."` on the script content); diacritics render; Maya fallback shows; before/after tiles show. Stop server.

## Self-Review

- Spec §3.0 gallery → Task 3. §3.1 slider (message cards, manual, live region, no-JS) → Task 1. §3.2 Maya (fallback, no invented bio) → Task 2 Step 1. §3.3 voucher → Task 2 Step 3. §3.4 per-service links → Task 2 Step 2. §3.5 FAQ → Task 2 Step 3. §3.6 technical (scroll-margin, dims/lazy, skip link, tabular-nums, balance, touch, JSON-LD no-address) → Task 4. Deep-linking judged N/A in spec — no task needed.
- No plan placeholders: every TBD string is verbatim content the engineer types; all hrefs/sizes/code exact.
- Consistency: `data-tst-*`/`tst-*` names defined once in Task 1, never reused elsewhere; `data-rbm` pattern untouched; `.sr-only` defined in Task 1, consumed in Task 4.
