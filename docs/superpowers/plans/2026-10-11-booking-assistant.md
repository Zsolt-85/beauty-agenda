# Booking Assistant Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a modular 3-step native booking assistant (`#rezerva`) that ends in a structured WhatsApp request, all copy/services/prices editable in one config block.

**Architecture:** New `booking.js` owns everything (config + state + render + message); `index.html` gains a skeleton section + hero/nav links; `styles.css` gains `rz-*` styles. Steps render from config via one `render()`; back-navigation restores from a single state object.

**Tech Stack:** HTML5, Tailwind CDN v3 (existing utilities), vanilla JS, existing `window.RBM`.

**Spec:** `docs/superpowers/specs/2026-10-11-booking-assistant-design.md`

## Global Constraints

- Visible copy is Romanian (UTF-8 diacritics).
- Brand sage `#6B8A7D`, deep sage `#4E665C`, cream `#F7F3EA`, ink `#2B3330`, gold `#C9A86A` — no new hues.
- WhatsApp base `https://wa.me/40723770233`, promo `RESTORE10` from `window.RBM` (no duplication).
- Honesty: day/interval labeled preference only, never "disponibil"/slots.
- Zero `href="#"`; all ids in `rz-*` namespace; `tab-*`/`tst-*` untouched.
- No autoplay; keep `prefers-reduced-motion`, focus-visible, single h1.

---

### Task 1: Skeleton + BOOKING_CONFIG + Step 1 render + styles

**Files:**
- Create: `C:\Projects\RestoreByMaya\booking.js` (full config + state + step-1 render)
- Modify: `C:\Projects\RestoreByMaya\index.html` (insert `#rezerva` skeleton before `#vouchere`; hero second CTA; nav link)
- Modify: `C:\Projects\RestoreByMaya\styles.css` (append rz styles)

**Interfaces:**
- Consumes: `window.RBM` (whatsapp, promo).
- Produces: `BOOKING_CONFIG`, `BookingState`, `renderRz()` consumed/extended by Tasks 2–3; mounts `#rz-mount`, `#rz-progress`.

- [ ] **Step 1: Insert HTML skeleton + links**

In `index.html`, add nav item `<a href="#rezerva">Rezervă</a>` after the Contact link (keep 7 links total). In hero CTA row, add `<a href="#rezerva" class="rounded-full px-6 py-3 border">Rezervă online</a>` after the WhatsApp button. Insert before `<section id="vouchere"`:

```html
<section id="rezerva" class="max-w-3xl mx-auto px-4 py-14">
  <h2 class="font-serif-d text-4xl text-center">Rezervă online</h2>
  <p class="text-center text-sm opacity-60 mt-2">Trei pași rapizi — cererea ajunge pe WhatsApp.</p>
  <p id="rz-progress" class="text-center text-xs opacity-60 mt-4" aria-live="polite">Pasul 1 din 3</p>
  <div class="flex justify-center gap-2 mt-2" aria-hidden="true"><span data-rz-pdot="1" class="rz-pdot"></span><span data-rz-pdot="2" class="rz-pdot"></span><span data-rz-pdot="3" class="rz-pdot"></span></div>
  <div id="rz-mount" class="mt-6"></div>
  <noscript><div class="text-center text-sm mt-4"><p>Rezervă direct:</p><p class="mt-2"><a data-rbm="whatsapp" href="https://wa.me/40723770233?text=Buna%20Maya!%20Vreau%20o%20programare." class="underline font-medium">WhatsApp</a> · <a data-rbm="phone" href="tel:+40723770233" class="underline font-medium">0040 723 770 233</a></p></div></noscript>
</section>
```

- [ ] **Step 2: Create `booking.js` with config + state + step-1 render**

Create `booking.js` with this exact content (Tasks 2–3 append functions below the marked line):

```js
const BOOKING_CONFIG = {
  daysAhead: 14,
  services: [
    { id: "relax", name: "Masaj de relaxare", options: [{ duration: "50 min", price: "100 lei" }] },
    { id: "terapeutic", name: "Masaj terapeutic", options: [{ duration: "50 min", price: "140 lei" }, { duration: "zonă 20–25 min", price: "80 lei" }] },
    { id: "reflexo", name: "Reflexoterapie", options: [{ duration: "40 min", price: "100 lei" }] },
    { id: "anticelulitic", name: "Masaj anticelulitic manual", options: [{ duration: "50 min", price: "130 lei" }] },
    { id: "facial", name: "Masaj facial japonez", options: [{ duration: "50 min", price: "110 lei" }, { duration: "40 min", price: "90 lei" }, { duration: "express 15 min", price: "30 lei" }] },
    { id: "glow", name: "Relax & Glow", options: [{ duration: "facial 30 min + relaxare 50 min", price: "150 lei" }] },
    { id: "relief", name: "Relax & Relief", options: [{ duration: "relaxare 50 min + terapeutic 20–25 min", price: "150 lei" }] }
  ],
  dayParts: [
    { id: "dimineata", label: "Dimineața", hint: "până la 12" },
    { id: "dupa-amiaza", label: "După-amiaza", hint: "12–17" },
    { id: "seara", label: "Seara", hint: "după 17" }
  ],
  copy: {
    step1Title: "Alege ritualul", step2Title: "Când ți-ar conveni", step2Hint: "Alegi o preferință — ora exactă o stabilim pe WhatsApp.",
    step3Title: "Datele tale", back: "← Înapoi", next: "Continuă →", send: "Trimite cererea pe WhatsApp",
    errName: "Scrie numele (minimum 2 litere).", errPhone: "Scrie un număr valid (ex. 0723 770 233)."
  }
};
const BookingState = { step: 1, serviceId: null, optIdx: 0, dayISO: null, dayPart: null, name: "", phone: "" };
function rzService() { return BOOKING_CONFIG.services.find(s => s.id === BookingState.serviceId); }
function renderRz() {
  const mount = document.getElementById("rz-mount"); if (!mount) return;
  document.querySelectorAll("[data-rz-pdot]").forEach(d => d.classList.toggle("on", +d.getAttribute("data-rz-pdot") === BookingState.step));
  const prog = document.getElementById("rz-progress"); if (prog) prog.textContent = "Pasul " + BookingState.step + " din 3";
  if (BookingState.step === 1) {
    mount.innerHTML = '<h3 class="font-serif-d text-2xl text-center">' + BOOKING_CONFIG.copy.step1Title + '</h3><div class="grid md:grid-cols-2 gap-3 mt-5">' + BOOKING_CONFIG.services.map(s => {
      const o = s.options[BookingState.serviceId === s.id ? BookingState.optIdx : 0];
      return '<button type="button" data-rz-service="' + s.id + '" aria-pressed="' + (BookingState.serviceId === s.id) + '" class="rz-card text-left bg-white rounded-2xl p-4 shadow' + (BookingState.serviceId === s.id ? ' rz-sel' : '') + '"><span class="font-serif-d text-xl">' + s.name + '</span><span class="block text-sm opacity-70 mt-1">' + o.duration + ' • ' + o.price + '</span></button>';
    }).join("") + "</div>" + (rzService() && rzService().options.length > 1 ? '<div class="flex flex-wrap justify-center gap-2 mt-4">' + rzService().options.map((o, k) => '<button type="button" data-rz-opt="' + k + '" aria-pressed="' + (BookingState.optIdx === k) + '" class="rounded-full border px-4 py-2 text-sm' + (BookingState.optIdx === k ? ' rz-chip-on' : '') + '">' + o.duration + " • " + o.price + "</button>").join("") + "</div>" : "") + '<div class="text-center mt-6"><button type="button" id="rz-next1" class="bg-sage rounded-full px-7 py-3 font-medium" style="color:#fff"' + (BookingState.serviceId ? "" : " disabled") + ">" + BOOKING_CONFIG.copy.next + "</button></div>";
    mount.querySelectorAll("[data-rz-service]").forEach(b => b.onclick = () => { BookingState.serviceId = b.getAttribute("data-rz-service"); BookingState.optIdx = 0; renderRz(); });
    mount.querySelectorAll("[data-rz-opt]").forEach(b => b.onclick = () => { BookingState.optIdx = +b.getAttribute("data-rz-opt"); renderRz(); });
    const n1 = document.getElementById("rz-next1"); if (n1) n1.onclick = () => { if (BookingState.serviceId) { BookingState.step = 2; renderRz(); } };
  }
  // === TASKS 2-3 APPEND BELOW ===
}
document.addEventListener("DOMContentLoaded", renderRz);
```

Add `<script src="booking.js"></script>` after `<script src="app.js"></script>` in index.html.

- [ ] **Step 3: Append rz CSS**

```css
.rz-card{border:2px solid transparent;cursor:pointer}
.rz-card.rz-sel{border-color:var(--sage)}
.rz-chip-on{background:var(--sage);color:#fff;border-color:var(--sage)}
.rz-pdot{width:.6rem;height:.6rem;border-radius:9999px;background:var(--ink);opacity:.25;display:inline-block}
.rz-pdot.on{opacity:1;background:var(--sage-deep)}
.rz-day{min-width:4.2rem}
.rz-err{color:#B3261E;font-size:.85rem;margin-top:.25rem}
#rz-next1:disabled{opacity:.45;cursor:not-allowed}
```

- [ ] **Step 4: Verify Task 1**

Serve, open `#rezerva`: 7 cards render, selecting highlights + shows duration radios for multi-option services, Continuă disabled until selection, progress reads "Pasul 1 din 3", `node --check booking.js` clean. Stop server.

---

### Task 2: Steps 2–3 + message builder + send

**Files:**
- Modify: `C:\Projects\RestoreByMaya\booking.js` (append step 2–3 + builder above the TASKS marker, extend renderRz with else-branches)
- Test: manual serve walkthrough per Step 4.

**Interfaces:**
- Consumes: `BOOKING_CONFIG`, `BookingState`, `renderRz`, mounts from Task 1.
- Produces: completed flow + `#rz-send` anchor (Task 3 validates + tests).

- [ ] **Step 1: Append helpers + step branches**

Replace the line `  // === TASKS 2-3 APPEND BELOW ===` with:

```js
  else if (BookingState.step === 2) {
    const days = []; const now = new Date();
    for (let k = 0; k < BOOKING_CONFIG.daysAhead; k++) { const d = new Date(now); d.setDate(now.getDate() + k); days.push(d); }
    const fmt = d => new Intl.DateTimeFormat("ro-RO", { weekday: "short", day: "numeric", month: "short" }).format(d);
    const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    mount.innerHTML = '<h3 class="font-serif-d text-2xl text-center">' + BOOKING_CONFIG.copy.step2Title + '</h3><p class="text-center text-sm opacity-60 mt-1">' + BOOKING_CONFIG.copy.step2Hint + '</p><div class="flex gap-2 mt-5 overflow-x-auto pb-2">' + days.map(d => '<button type="button" data-rz-day="' + iso(d) + '" aria-pressed="' + (BookingState.dayISO === iso(d)) + '" class="rz-day shrink-0 rounded-2xl border px-3 py-2 text-sm' + (BookingState.dayISO === iso(d) ? ' rz-chip-on' : '') + '">' + fmt(d) + "</button>").join("") + '</div><div class="flex flex-wrap justify-center gap-2 mt-4">' + BOOKING_CONFIG.dayParts.map(p => '<button type="button" data-rz-part="' + p.id + '" aria-pressed="' + (BookingState.dayPart === p.id) + '" class="rounded-full border px-4 py-2 text-sm' + (BookingState.dayPart === p.id ? ' rz-chip-on' : '') + '">' + p.label + ' <span class="opacity-60">(' + p.hint + ")</span></button>").join("") + '</div><div class="flex justify-center gap-3 mt-6"><button type="button" id="rz-back2" class="rounded-full px-6 py-3 border">' + BOOKING_CONFIG.copy.back + '</button><button type="button" id="rz-next2" class="bg-sage rounded-full px-7 py-3 font-medium" style="color:#fff"' + (BookingState.dayISO && BookingState.dayPart ? "" : " disabled") + ">" + BOOKING_CONFIG.copy.next + "</button></div>";
    mount.querySelectorAll("[data-rz-day]").forEach(b => b.onclick = () => { BookingState.dayISO = b.getAttribute("data-rz-day"); renderRz(); });
    mount.querySelectorAll("[data-rz-part]").forEach(b => b.onclick = () => { BookingState.dayPart = b.getAttribute("data-rz-part"); renderRz(); });
    document.getElementById("rz-back2").onclick = () => { BookingState.step = 1; renderRz(); };
    const n2 = document.getElementById("rz-next2"); if (n2) n2.onclick = () => { if (BookingState.dayISO && BookingState.dayPart) { BookingState.step = 3; renderRz(); } };
  } else {
    const s = rzService(); const o = s.options[BookingState.optIdx];
    const part = BOOKING_CONFIG.dayParts.find(p => p.id === BookingState.dayPart);
    mount.innerHTML = '<h3 class="font-serif-d text-2xl text-center">' + BOOKING_CONFIG.copy.step3Title + '</h3><div class="max-w-md mx-auto mt-5 bg-white rounded-2xl p-5 shadow text-sm"><p><strong>' + s.name + "</strong> — " + o.duration + " • " + o.price + "</p><p class='opacity-70 mt-1'>Preferință: " + BookingState.dayISO + " • " + (part ? part.label : "") + '</p><label class="block mt-4">Nume<input id="rz-name" name="name" autocomplete="name" class="mt-1 w-full rounded-xl border px-3 py-2" value="' + BookingState.name.replace(/"/g, "&quot;") + '"></label><label class="block mt-3">Telefon<input id="rz-phone" name="phone" autocomplete="tel" inputmode="tel" class="mt-1 w-full rounded-xl border px-3 py-2" value="' + BookingState.phone.replace(/"/g, "&quot;") + '"></label><p id="rz-err" class="rz-err" aria-live="polite"></p><div class="flex justify-center gap-3 mt-5"><button type="button" id="rz-back3" class="rounded-full px-6 py-3 border">' + BOOKING_CONFIG.copy.back + '</button><a id="rz-send" data-rbm="whatsapp" href="https://wa.me/40723770233" target="_blank" class="bg-sage rounded-full px-7 py-3 font-medium" style="color:#fff">' + BOOKING_CONFIG.copy.send + "</a></div></div>";
    const nm = document.getElementById("rz-name"), ph = document.getElementById("rz-phone");
    nm.oninput = () => { BookingState.name = nm.value; }; ph.oninput = () => { BookingState.phone = ph.value; };
    document.getElementById("rz-back3").onclick = () => { BookingState.step = 2; renderRz(); };
    const send = document.getElementById("rz-send"); send.onclick = e => { const err = rzValidate(); const box = document.getElementById("rz-err"); if (err) { e.preventDefault(); box.textContent = err; (BookingState.name.trim().length < 2 ? nm : ph).focus(); return; } box.textContent = ""; send.href = rzMessage(); };
  }
function rzNormPhone(p) { const d = p.replace(/[\s.\-()/]/g, ""); const m = d.match(/^(\+40|0040|0)?(7\d{8})$/); return m ? "+40" + m[2] : null; }
function rzValidate() {
  if (BookingState.name.trim().length < 2) return BOOKING_CONFIG.copy.errName;
  if (!rzNormPhone(BookingState.phone)) return BOOKING_CONFIG.copy.errPhone;
  return null;
}
function rzMessage() {
  const s = rzService(); const o = s.options[BookingState.optIdx];
  const part = BOOKING_CONFIG.dayParts.find(p => p.id === BookingState.dayPart);
  const d = new Date(BookingState.dayISO + "T12:00:00");
  const dayLabel = new Intl.DateTimeFormat("ro-RO", { weekday: "long", day: "numeric", month: "long" }).format(d);
  const text = "Bună Maya! Vreau " + s.name + " (" + o.duration + ") — " + o.price + ". Prefer " + dayLabel + " " + (part ? part.label.toLowerCase() : "") + ". Nume: " + BookingState.name.trim() + ", Tel: " + rzNormPhone(BookingState.phone) + ". Cod " + (window.RBM ? window.RBM.promo : "RESTORE10");
  return "https://wa.me/40723770233?text=" + encodeURIComponent(text);
}
```

- [ ] **Step 2: Verify Task 2**

Serve and walk: pick facial 40min → day+seara → name/phone → send href contains `Vreau%20Masaj%20facial%20japonez%20(40%20min)`, price, day label RO, normalized +40 phone, `Cod%20RESTORE10`. Back from 3→2→1 retains all entries. Invalid phone shows `errPhone` + focuses phone. `node --check booking.js`. Stop server.

---

### Task 3: Validation polish + full verification

**Files:**
- Modify: `C:\Projects\RestoreByMaya\booking.js` only if review findings require; otherwise verify-only + report.
- Test: full checklist below.

**Interfaces:**
- Consumes: complete flow from Tasks 1–2. Produces: shipped feature.

- [ ] **Step 1: Edge-case hardening (apply only what is missing)**

Confirm present, else add: `aria-pressed` on all toggle buttons (already in markup); `aria-live` on `#rz-progress` and `#rz-err` (present); disabled Continuă buttons carry `disabled` (present); `type="button"` on every button (verify via grep — all are). If any missing, add and re-run `node --check`.

- [ ] **Step 2: Full verification checklist (all must pass)**

Serve and check: HTTP 200; `#rezerva` after services/before vouchere? (skeleton placed before `#vouchere` — confirm order); hero "Rezervă online" scrolls to `#rezerva`; nav has Rezervă link; 7 service cards; day strip has 14 day buttons starting today; per-ritual message exact for relaxare + terapeutic-zonă + facial-express; phone variants accepted (`0723 770 233`, `+40723770233`, `0040723770233`) and rejected (`123`, `0777`); back retention 3→1; 390px no horizontal scroll; keyboard-only full completion; no-JS noscript block visible with working links; zero `href="#"`; zero arrows in link text; diacritics render; old sections (tabs/slider/lightbox/sticky) untouched and working.

## Self-Review

- Spec §2 modularity → Task 1 config/state/render split + `rz-*` namespace. §3 flow/placement/links/message → Tasks 1–2 (order, hero/nav links, anchor send, message format, Sunday shown, validate-on-click). §4 honesty/edges → day hint copy, noscript fallback, phone regexes in Task 2. §5 testing → Task 3 checklist + node checks per task.
- No placeholders: every string/regex/href exact; TBD-free (business TBDs out of scope).
- Consistency: `BOOKING_CONFIG/BookingState/renderRz/rz*` named once in Task 1, reused verbatim in Tasks 2–3; `window.RBM` promo/whatsapp reused, never redefined.
