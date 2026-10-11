# RestoreByMaya Landing Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a premium interactive single-page static site for Restore by Maya in `C:\Projects\RestoreByMaya`.

**Architecture:** One `index.html` plus `styles.css` + `app.js` + `assets/` folder. Tailwind via CDN with custom CSS variables for brand. No build, no backend. Booking via `tel:` + `wa.me` + Facebook outbound link.

**Tech Stack:** HTML5, Tailwind CDN v3, vanilla CSS/JS, Google Fonts (Cormorant Garamond + Jost + Pinyon Script fallback to system fonts offline).

**Spec:** `docs/superpowers/specs/2026-10-11-restorebymaya-design.md`

## Global Constraints

- Language of visible copy is Romanian (diacritics UTF-8).
- Brand sage `#6B8A7D`, deep sage `#4E665C`, cream `#F7F3EA`, ink `#2B3330`, gold `#C9A86A`.
- Single CONFIG block in `index.html` holds PHONE/WHATSAPP/PRICES — later correction is one edit.
- Default data is Price list A (LISTA DE PRETURI.jpg) + phone `0040 723 770 233` + WhatsApp `40723770233` + Facebook `https://www.facebook.com/profile.php?id=61584245977795` + promo `RESTORE10`.
- No internal files (`MASAJ.xlsx`, `KOLTSEGVETES.xlsx`, apartment regulament) copied to `assets/`.
- Mobile-first, no horizontal scroll at 390px, all buttons must have working href (never `#`).

---

### Task 1: Scaffold + assets + CONFIG

**Files:**
- Create: `C:\Projects\RestoreByMaya\index.html`
- Create: `C:\Projects\RestoreByMaya\styles.css`
- Create: `C:\Projects\RestoreByMaya\app.js`
- Create: `C:\Projects\RestoreByMaya\assets\.gitkeep` (then copy real assets in steps below)

**Interfaces:**
- Consumes: source files in `C:\Projects\RestoreByMaya\logo\`, `*.jpg`, `*.jpeg` (listed in steps).
- Produces: `assets/logo-main.png`, `assets/logo-script.png`, `assets/table-real.jpg`, `assets/spa-still.jpg`, `assets/facial.jpg`, `assets/cupping.jpg`, `assets/reflex.jpg`; `CONFIG` JS object `window.RBM` consumed by Tasks 2-5.

- [ ] **Step 1: Create base files with exact head + CONFIG**

Create `index.html` with this exact head and CONFIG (values are swappable later in this one block only):

```html
<!DOCTYPE html>
<html lang="ro">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Restore by Maya — Masaje personalizate pentru relaxare, refacere și echilibru</title>
<meta name="description" content="Masaj de relaxare, terapeutic, reflexoterapie, anticelulitic manual și masaj facial japonez. Pe bază de programare. Menționează RESTORE10 pentru -10% la prima ședință.">
<script src="https://cdn.tailwindcss.com"></script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600;700&family=Jost:wght@300;400;500;600&family=Pinyon+Script&display=swap" rel="stylesheet">
<link rel="stylesheet" href="styles.css">
<script>
window.RBM = {
  phoneDisplay: "0040 723 770 233",
  phoneHref: "tel:+40723770233",
  whatsapp: "https://wa.me/40723770233?text=Buna%20Maya!%20Vreau%20o%20programare%20Restore%20by%20Maya.%20Cod%20RESTORE10",
  facebook: "https://www.facebook.com/profile.php?id=61584245977795",
  promo: "RESTORE10"
};
</script>
</head>
<body class="bg-cream text-ink">
<!-- sections added in Tasks 2-5 -->
<script src="app.js"></script>
</body>
</html>
```

Create `styles.css` with this exact content:

```css
:root{--sage:#6B8A7D;--sage-deep:#4E665C;--cream:#F7F3EA;--ink:#2B3330;--gold:#C9A86A}
html{scroll-behavior:smooth}
body{font-family:'Jost',system-ui,sans-serif;background:var(--cream);color:var(--ink)}
.font-serif-d{font-family:'Cormorant Garamond',Georgia,serif}
.font-script{font-family:'Pinyon Script',cursive}
.bg-sage{background:var(--sage)}.bg-sage-deep{background:var(--sage-deep)}.bg-cream{background:var(--cream)}
.text-cream{color:var(--cream)}
.reveal{opacity:0;transform:translateY(18px);transition:opacity .7s ease,transform .7s ease}
.reveal.visible{opacity:1;transform:none}
```

Create `app.js` with this exact content:

```js
document.querySelectorAll('[data-rbm="phone"]').forEach(a=>{a.href=window.RBM.phoneHref;a.textContent=window.RBM.phoneDisplay;});
document.querySelectorAll('[data-rbm="whatsapp"]').forEach(a=>{a.href=window.RBM.whatsapp;});
document.querySelectorAll('[data-rbm="facebook"]').forEach(a=>{a.href=window.RBM.facebook;});
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');io.unobserve(e.target);}}),{threshold:.12});
document.querySelectorAll('.reveal').forEach(el=>io.observe(el));
```

- [ ] **Step 2: Copy assets to exact names**

Run (PowerShell, in `C:\Projects\RestoreByMaya`):

```powershell
New-Item -ItemType Directory -Path "assets" -Force | Out-Null
Copy-Item -LiteralPath "logo\Restore by Maya Logo Design.png" -Destination "assets\logo-main.png" -Force
Copy-Item -LiteralPath "logo\logo 2.png" -Destination "assets\logo-script.png" -Force
Copy-Item -LiteralPath "WhatsApp Image 2025-11-28 at 15.35.15_34c1cad1.jpg" -Destination "assets\table-real.jpg" -Force
Copy-Item -LiteralPath "WhatsApp Image 2026-10-06 at 13.20.47.jpeg" -Destination "assets\facial.jpg" -Force
Copy-Item -LiteralPath "WhatsApp Image 2026-10-08 at 10.25.47.jpeg" -Destination "assets/cupping.jpg" -Force
Copy-Item -LiteralPath "reflexologia piciorului.jpg" -Destination "assets\reflex.jpg" -Force
Get-ChildItem "assets" | Select-Object Name, Length
```

Expected: 6 files listed, each >20KB. If `reflexologia piciorului.jpg` missing, substitute `reflexoterapie-1441978929.jpg` and keep destination name `assets\reflex.jpg`.

- [ ] **Step 3: Smoke test scaffold**

Run:

```powershell
python -m http.server 8000
```

Expected: serves directory. Open `http://localhost:8000/` — blank cream page, no console errors. Stop with Ctrl+C. Do not commit (repo is not git-initialized).

---

### Task 2: Promo bar + header + hero

**Files:**
- Modify: `C:\Projects\RestoreByMaya\index.html` (insert after `<body>`)
- Modify: `C:\Projects\RestoreByMaya\styles.css` (append hero CSS)

**Interfaces:**
- Consumes: `window.RBM` from Task 1, `assets/logo-main.png`, `assets/table-real.jpg`.
- Produces: anchors `#servicii #preturi #contact` consumed by nav CTAs in Tasks 3-5.

- [ ] **Step 1: Insert promo + header + hero HTML**

Insert this exact block right after `<body class="bg-cream text-ink">`:

```html
<div class="bg-sage-deep text-center text-sm tracking-wide" style="color:#F7F3EA;padding:.55rem 1rem">Menționează codul <strong>RESTORE10</strong> — −10% la prima ședință</div>
<header class="sticky top-0 z-40 backdrop-blur border-b" style="background:rgba(247,243,234,.88)">
  <div class="max-w-6xl mx-auto flex items-center justify-between px-4 py-3">
    <a href="#top" class="flex items-center gap-3"><img src="assets/logo-main.png" alt="Restore by Maya" class="h-11 w-11 rounded-full object-cover"><span class="font-serif-d text-xl tracking-[.25em]">RESTORE <span class="font-script tracking-normal text-2xl">by Maya</span></span></a>
    <nav class="hidden md:flex gap-6 text-sm"><a href="#servicii">Servicii</a><a href="#preturi">Prețuri</a><a href="#despre">Despre</a><a href="#galerie">Galerie</a><a href="#intrebari">Întrebări</a><a href="#contact">Contact</a></nav>
    <a data-rbm="whatsapp" href="#" target="_blank" class="bg-sage rounded-full px-5 py-2 text-sm font-medium" style="color:#fff">Programează-te</a>
  </div>
</header>
<section id="top" class="max-w-6xl mx-auto grid md:grid-cols-2 gap-10 px-4 pt-12 pb-16 items-center">
  <div class="reveal">
    <p class="text-xs tracking-[.3em] uppercase opacity-70">Masaj • Reechilibrare • Reîncărcare</p>
    <h1 class="font-serif-d text-5xl leading-tight mt-3">Lasă grijile la ușă.<br>Redescoperă liniștea.</h1>
    <p class="mt-4 text-lg opacity-80">Masaje personalizate pentru relaxare, refacere și echilibru. Fiecare ședință este adaptată stării tale de moment.</p>
    <div class="flex flex-wrap gap-3 mt-6">
      <a data-rbm="whatsapp" href="#" target="_blank" class="bg-sage rounded-full px-6 py-3 font-medium" style="color:#fff">Rezervă pe WhatsApp</a>
      <a href="#preturi" class="rounded-full px-6 py-3 border">Vezi prețuri</a>
    </div>
    <div class="flex flex-wrap gap-2 mt-5 text-xs">
      <span class="border rounded-full px-3 py-1">Pe bază de programare</span>
      <span class="border rounded-full px-3 py-1">Ședințe individuale</span>
      <span class="border rounded-full px-3 py-1">Tehnici adaptate momentului</span>
    </div>
    <p class="mt-4 text-sm">Preferi să suni? <a data-rbm="phone" href="#" class="underline font-medium">0040 723 770 233</a></p>
  </div>
  <div class="reveal relative">
    <img src="assets/table-real.jpg" alt="Masa de masaj Restore by Maya" class="rounded-3xl shadow-2xl w-full object-cover" style="min-height:380px">
    <div class="absolute -bottom-5 -left-4 bg-white rounded-2xl shadow-xl px-5 py-4 text-sm"><strong>−10% prima ședință</strong><br>cu codul RESTORE10</div>
  </div>
</section>
```

- [ ] **Step 2: Verify header/hero**

Run `python -m http.server 8000`, open `http://localhost:8000/`.
Expected: promo bar visible, sticky header with 6 links, hero 2-col on desktop / stacked on 390px, WhatsApp/phone links filled by `app.js` (inspect shows real `wa.me` + `tel:` hrefs), no horizontal scroll.

---

### Task 3: Servicii + Prețuri tabs

**Files:**
- Modify: `C:\Projects\RestoreByMaya\index.html` (append after hero `</section>`)
- Modify: `C:\Projects\RestoreByMaya\app.js` (append tabs logic)

**Interfaces:**
- Consumes: anchors `#servicii #preturi`, `window.RBM`.
- Produces: tab buttons `#tab-ind #tab-abo` + panels `#panel-ind #panel-abo` used by smoke test.

- [ ] **Step 1: Insert services + prices HTML**

Insert after hero section:

```html
<section id="servicii" class="max-w-6xl mx-auto px-4 py-14">
  <h2 class="font-serif-d text-4xl text-center">Servicii</h2>
  <p class="text-center opacity-70 mt-2">Alege ritualul potrivit stării tale de azi.</p>
  <div class="grid md:grid-cols-3 gap-5 mt-8">
    <div class="reveal bg-white rounded-3xl p-6 shadow"><h3 class="font-serif-d text-2xl">Masaj de relaxare</h3><p class="text-sm opacity-70 mt-1">50 min • 100 lei</p><p class="mt-2 text-sm">Detensionare blândă, respirație, liniștire generală.</p><a data-rbm="whatsapp" href="#" target="_blank" class="underline text-sm">Rezervă →</a></div>
    <div class="reveal bg-white rounded-3xl p-6 shadow"><h3 class="font-serif-d text-2xl">Masaj terapeutic</h3><p class="text-sm opacity-70 mt-1">50 min • 140 lei / zonă 20–25 min • 80 lei</p><p class="mt-2 text-sm">Lucru profund pe spate, cervical, lombar, picioare.</p><a data-rbm="whatsapp" href="#" target="_blank" class="underline text-sm">Rezervă →</a></div>
    <div class="reveal bg-white rounded-3xl p-6 shadow"><h3 class="font-serif-d text-2xl">Reflexoterapie</h3><p class="text-sm opacity-70 mt-1">40 min • 100 lei</p><p class="mt-2 text-sm">Stimularea punctelor din talpă pentru echilibru.</p><a data-rbm="whatsapp" href="#" target="_blank" class="underline text-sm">Rezervă →</a></div>
    <div class="reveal bg-white rounded-3xl p-6 shadow"><h3 class="font-serif-d text-2xl">Anticelulitic manual</h3><p class="text-sm opacity-70 mt-1">50 min • 130 lei</p><p class="mt-2 text-sm">Tehnici manuale ferme pentru tonus și fermitate.</p><a data-rbm="whatsapp" href="#" target="_blank" class="underline text-sm">Rezervă →</a></div>
    <div class="reveal bg-white rounded-3xl p-6 shadow"><h3 class="font-serif-d text-2xl">Facial japonez</h3><p class="text-sm opacity-70 mt-1">50 min • 110 lei / 40 min • 90 lei / express 15 min • 30 lei</p><p class="mt-2 text-sm">Lifting natural, drenaj, glow.</p><a data-rbm="whatsapp" href="#" target="_blank" class="underline text-sm">Rezervă →</a></div>
    <div class="reveal rounded-3xl p-6 shadow text-white bg-sage"><h3 class="font-serif-d text-2xl">Relax &amp; Glow / Relief</h3><p class="text-sm mt-1 opacity-90">Facial 30 min + relaxare 50 min • 150 lei</p><p class="text-sm opacity-90">Relaxare 50 min + terapeutic 20–25 min • 150 lei</p><a data-rbm="whatsapp" href="#" target="_blank" class="underline text-sm">Rezervă combo →</a></div>
  </div>
</section>
<section id="preturi" class="bg-white border-y"><div class="max-w-6xl mx-auto px-4 py-14">
  <h2 class="font-serif-d text-4xl text-center">Prețuri</h2>
  <p class="text-center text-sm opacity-60 mt-2">Listă orientativă — prețurile finale se confirmă la programare.</p>
  <div class="flex justify-center gap-3 mt-6"><button id="tab-ind" class="rounded-full px-5 py-2 bg-sage text-white text-sm">Ședințe individuale</button><button id="tab-abo" class="rounded-full px-5 py-2 border text-sm">Abonamente &amp; pachete</button></div>
  <div id="panel-ind" class="max-w-3xl mx-auto mt-6 text-sm leading-8">
    <div class="flex justify-between border-b py-2"><span>Masaj de relaxare — 50 min</span><strong>100 lei</strong></div>
    <div class="flex justify-between border-b py-2"><span>Masaj terapeutic — 50 min</span><strong>140 lei</strong></div>
    <div class="flex justify-between border-b py-2"><span>Terapeutic zonă (cervicală/lombară/picioare) — 20–25 min</span><strong>80 lei</strong></div>
    <div class="flex justify-between border-b py-2"><span>Reflexoterapie — 40 min</span><strong>100 lei</strong></div>
    <div class="flex justify-between border-b py-2"><span>Anticelulitic manual — 50 min</span><strong>130 lei</strong></div>
    <div class="flex justify-between border-b py-2"><span>Facial japonez — 50 / 40 / 15 min</span><strong>110 / 90 / 30 lei</strong></div>
  </div>
  <div id="panel-abo" class="max-w-3xl mx-auto mt-6 text-sm leading-8 hidden">
    <div class="flex justify-between border-b py-2"><span>Relaxare — 5 / 10 ședințe</span><strong>450 / 800 lei</strong></div>
    <div class="flex justify-between border-b py-2"><span>Terapeutic — 5 / 10 ședințe</span><strong>650 / 1200 lei</strong></div>
    <div class="flex justify-between border-b py-2"><span>Reflexoterapie — 5 / 10 ședințe</span><strong>450 / 800 lei</strong></div>
    <div class="flex justify-between border-b py-2"><span>Anticelulitic — 5 / 10 ședințe</span><strong>600 / 1100 lei</strong></div>
    <div class="flex justify-between border-b py-2"><span>Facial japonez — 5 / 10 ședințe</span><strong>550 / 1000 lei</strong></div>
    <div class="flex justify-between border-b py-2"><span>Relax &amp; Glow / Relief — 5 / 10 ședințe</span><strong>650–700 / 1200–1300 lei</strong></div>
  </div>
</div></section>
```

- [ ] **Step 2: Append tabs JS to `app.js`**

Append:

```js
const tI=document.getElementById('tab-ind'),tA=document.getElementById('tab-abo'),pI=document.getElementById('panel-ind'),pA=document.getElementById('panel-abo');
if(tI&&tA){const on='#6B8A7D';tI.onclick=()=>{pI.classList.remove('hidden');pA.classList.add('hidden');tI.style.background=on;tI.style.color='#fff';tA.style.background='';tA.style.color='';};tA.onclick=()=>{pA.classList.remove('hidden');pI.classList.add('hidden');tA.style.background=on;tA.style.color='#fff';tI.style.background='';tI.style.color='';};}
```

- [ ] **Step 3: Verify tabs**

Run server, click both tabs. Expected: panels toggle, exactly one visible at a time, prices readable on 390px without overflow.

---

### Task 4: Despre + Galerie lightbox + Întrebări

**Files:**
- Modify: `C:\Projects\RestoreByMaya\index.html` (append after prices)
- Modify: `C:\Projects\RestoreByMaya\app.js` (append lightbox + FAQ)

**Interfaces:**
- Consumes: `assets/facial.jpg`, `assets/cupping.jpg`, `assets/reflex.jpg`, `assets/table-real.jpg`.
- Produces: `#galerie` grid with `[data-lightbox]`, `#intrebari` `<details>` blocks.

- [ ] **Step 1: Insert about + gallery + FAQ HTML**

```html
<section id="despre" class="max-w-6xl mx-auto px-4 py-14 grid md:grid-cols-2 gap-10 items-center">
  <img src="assets/facial.jpg" alt="Masaj facial Restore by Maya" class="reveal rounded-3xl shadow-xl w-full object-cover">
  <div class="reveal"><h2 class="font-serif-d text-4xl">Despre Maya</h2><p class="mt-3 opacity-80">Atingeri conștiente, tehnici care refac energia corpului tău. Fără grabă, fără protocoale rigide — fiecare ședință pornește de la starea ta de moment.</p><ul class="mt-4 space-y-2 text-sm"><li>✓ Igienă riguroasă, prosoape și cearșafuri curate</li><li>✓ Uleiuri de calitate, atmosferă calmă</li><li>✓ Recomandare personalizată la final</li></ul></div>
</section>
<section id="galerie" class="max-w-6xl mx-auto px-4 pb-14">
  <h2 class="font-serif-d text-4xl text-center">Galerie</h2>
  <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
    <img data-lightbox src="assets/table-real.jpg" alt="Masa de masaj" class="reveal rounded-2xl h-48 w-full object-cover cursor-zoom-in">
    <img data-lightbox src="assets/facial.jpg" alt="Facial" class="reveal rounded-2xl h-48 w-full object-cover cursor-zoom-in">
    <img data-lightbox src="assets/cupping.jpg" alt="Terapie cu ventuze" class="reveal rounded-2xl h-48 w-full object-cover cursor-zoom-in">
    <img data-lightbox src="assets/reflex.jpg" alt="Reflexoterapie" class="reveal rounded-2xl h-48 w-full object-cover cursor-zoom-in">
  </div>
</section>
<section id="intrebari" class="max-w-3xl mx-auto px-4 pb-16">
  <h2 class="font-serif-d text-4xl text-center">Întrebări frecvente</h2>
  <div class="mt-6 space-y-3 text-sm">
    <details class="bg-white rounded-2xl p-4 shadow"><summary class="font-medium cursor-pointer">Cum mă programez?</summary><p class="mt-2 opacity-80">Pe WhatsApp sau telefon, pe bază de programare. Menționează RESTORE10 la prima ședință.</p></details>
    <details class="bg-white rounded-2xl p-4 shadow"><summary class="font-medium cursor-pointer">Cât durează o ședință?</summary><p class="mt-2 opacity-80">Între 15 și 70 de minute, în funcție de ritual. Vezi tabelul de prețuri.</p></details>
    <details class="bg-white rounded-2xl p-4 shadow"><summary class="font-medium cursor-pointer">Oferiți vouchere sau abonamente?</summary><p class="mt-2 opacity-80">Da — abonamente de 5 și 10 ședințe și pachete Relax &amp; Glow / Relief. Detaliile se confirmă la programare.</p></details>
    <details class="bg-white rounded-2xl p-4 shadow"><summary class="font-medium cursor-pointer">Există contraindicații?</summary><p class="mt-2 opacity-80">Dacă ești însărcinată, ai febră, infecții acute sau intervenții recente, scrie-ne înainte — îți recomandăm varianta sigură.</p></details>
  </div>
</section>
```

- [ ] **Step 2: Append lightbox JS**

```js
document.querySelectorAll('[data-lightbox]').forEach(img=>{img.addEventListener('click',()=>{const o=document.createElement('div');o.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.85);display:flex;align-items:center;justify-content:center;z-index:99;padding:1rem';o.innerHTML='<img src="'+img.src+'" style="max-height:90vh;max-width:92vw;border-radius:1rem">';o.onclick=()=>o.remove();document.body.appendChild(o);});});
```

- [ ] **Step 3: Verify gallery + FAQ**

Click each gallery image → overlay opens/closes. Open each `<details>` → content visible with JS disabled too.

---

### Task 5: Contact + footer + sticky bar + final check

**Files:**
- Modify: `C:\Projects\RestoreByMaya\index.html` (append before `</body>`)
- Modify: `C:\Projects\RestoreByMaya\styles.css` (append sticky-bar CSS)

**Interfaces:**
- Consumes: `window.RBM`, anchors `#contact`.
- Produces: finished page. Final verification checklist below.

- [ ] **Step 1: Insert contact + footer + sticky bar**

```html
<section id="contact" class="bg-sage-deep" style="color:#F7F3EA"><div class="max-w-6xl mx-auto px-4 py-14 text-center">
  <h2 class="font-serif-d text-4xl">Programează-te</h2>
  <p class="mt-2 opacity-80">Pe bază de programare • Locația și intervalul se confirmă pe WhatsApp</p>
  <div class="flex flex-wrap justify-center gap-3 mt-6">
    <a data-rbm="whatsapp" href="#" target="_blank" class="rounded-full px-7 py-3 font-medium" style="background:#F7F3EA;color:#2B3330">WhatsApp</a>
    <a data-rbm="phone" href="#" class="rounded-full px-7 py-3 border" style="border-color:#F7F3EA">Sună acum</a>
    <a data-rbm="facebook" href="#" target="_blank" class="rounded-full px-7 py-3 border" style="border-color:#F7F3EA">Facebook</a>
  </div>
  <p class="mt-4 text-sm opacity-70">Adresă / program: TBD — se completează la definirea ulterioară</p>
</div></section>
<footer class="max-w-6xl mx-auto px-4 py-8 text-sm flex flex-col md:flex-row gap-3 items-center justify-between opacity-80">
  <span>© 2026 Restore by Maya</span>
  <span>Masaje personalizate pentru relaxare, refacere și echilibru</span>
</footer>
<div class="stickybar"><a data-rbm="phone" href="#">Sună</a><a data-rbm="whatsapp" href="#" target="_blank">WhatsApp</a></div>
```

Append to `styles.css`:

```css
.stickybar{display:none}
@media(max-width:768px){.stickybar{display:flex;position:fixed;bottom:0;left:0;right:0;z-index:50;background:var(--sage-deep);color:#fff}.stickybar a{flex:1;text-align:center;padding:.9rem;font-weight:600}.stickybar a+a{border-left:1px solid rgba(255,255,255,.25)}body{padding-bottom:3.2rem}}
```

- [ ] **Step 2: Final verification**

Run:

```powershell
python -m http.server 8000
```

Checklist (all must pass):
1. `http://localhost:8000/` loads with no console errors.
2. 390px wide: no horizontal scroll, hero stacks, sticky bar visible with 2 working links.
3. 1440px: hero 2-col, services 3-col, gallery 4-col.
4. Tabs toggle, lightbox opens/closes, all `<details>` open.
5. Every CTA href resolves: `tel:+40723770233`, `wa.me/40723770233`, facebook profile URL — none equals `#`.
6. Romanian diacritics render (ă â î ș ț).

- [ ] **Step 3: Report TBDs**

Reply with the exact list for the user: PHONE_2 (`0770 441 923` vs `0723 770 233`), PRICE B vs A, ADDRESS/HOURS (Magnolia/Poșta?), real testimonials. No code changes for TBDs in this plan.

## Self-Review

- Spec §3 colors/fonts → Task 1 CSS variables +Fonts. §4 nine sections → Tasks 2-5 (promo+header+hero / services+prices / about+gallery+FAQ / contact+footer+stickybar). §5 booking flow → `window.RBM` + `tel:`/`wa.me`/Facebook in Tasks 1,2,5. §6 fallbacks → alt text, system-font fallback, no dead buttons (Task 5 check #5). §7 testing → Task 5 six-point checklist + per-task verifies. §8 out-of-scope respected (no calendar, no i18n, no embeds).
- No placeholders: every step has exact file paths, exact HTML/CSS/JS, exact PowerShell/URLs, exact expected outputs.
- Type consistency: `window.RBM.{phoneDisplay,phoneHref,whatsapp,facebook,promo}` named once in Task 1, referenced via `data-rbm` attributes only afterward — no renames.
