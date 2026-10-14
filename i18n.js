// Restore by Maya — RO/HU/EN translations (default RO).
// Romanian values are character-identical to the original page copy.
// Prices, durations ("50 min"), phone numbers and WhatsApp prefilled
// messages stay Romanian by design — only words translate.
const TRANSLATIONS = {
  ro: {
    meta: { title: "Restore by Maya — Masaje personalizate pentru relaxare, refacere și echilibru" },
    skip: "Sari la conținut",
    promo: { pre: "Menționează codul", post: "— −10% la prima ședință" },
    nav: { services: "Servicii", prices: "Prețuri", about: "Despre", gallery: "Galerie", faq: "Întrebări", contact: "Contact", book: "Rezervă" },
    header: { cta: "Programează-te" },
    hero: {
      kicker: "Masaj, reechilibrare și reîncărcare",
      h1a: "Lasă grijile la ușă.", h1b: "Redescoperă liniștea.",
      sub: "Masaje personalizate pentru relaxare, refacere și echilibru. Fiecare ședință este adaptată stării tale de moment.",
      ctaWa: "Rezervă pe WhatsApp", ctaOnline: "Rezervă online", ctaPrices: "Vezi prețuri",
      chip1: "Pe bază de programare", chip2: "Ședințe individuale", chip3: "Tehnici adaptate momentului",
      prefer: "Preferi să suni?", cardStrong: "−10% prima ședință", cardSub: "cu codul RESTORE10"
    },
    services: { title: "Servicii", sub: "Alege ritualul potrivit stării tale de azi." },
    svc1: { name: "Masaj de relaxare", desc: "Detensionare blândă, respirație, liniștire generală.", cta: "Rezervă masaj de relaxare" },
    svc2: { name: "Masaj terapeutic", desc: "Lucru profund pe spate, cervical, lombar, picioare.", cta: "Rezervă masaj terapeutic" },
    svc3: { name: "Reflexoterapie", desc: "Stimularea punctelor din talpă pentru echilibru.", cta: "Rezervă reflexoterapie" },
    svc4: { name: "Anticelulitic manual", desc: "Tehnici manuale ferme pentru tonus și fermitate.", cta: "Rezervă anticelulitic" },
    svc5: { name: "Facial japonez", desc: "Lifting natural, drenaj, glow.", cta: "Rezervă facial japonez" },
    pkg: { title: "Pachete speciale", desc1: "Masaj relaxare plus terapeutic segmentar (70 min) — 140 lei", desc2: "Masaj relaxare plus facial japonez (100 min) — 180 lei", cta: "Rezervă pachetul" },
    prices: {
      title: "Prețuri", note: "Listă orientativă — prețurile finale se confirmă la programare.",
      row1: "Masaj de relaxare — 50 min", row2: "Masaj terapeutic — 50 min",
      row3: "Terapeutic zonă (cervicală/lombară/picioare) — 20 min",
      row4: "Reflexoterapie — 40 min", row5: "Anticelulitic manual — 50 min",
      row6: "Facial japonez — 50 min",
      row7: "Relaxare + terapeutic segmentar — 70 min", row8: "Relaxare + facial japonez — 100 min"
    },
    tst: { title: "Ce spun clientele", note: "Mesaje reale de la cliente — adaugă aici capturile tale." },
    maya: { title: "Despre Maya", closing: "Atingeri conștiente, fără grabă — fiecare ședință pornește de la starea ta de moment." },
    gal: { title: "Galerie", sub: "Înainte / După", note: "Rezultate reale — fotografiile vin în curând.", before: "ÎNAINTE", after: "DUPĂ" },
    faq: {
      title: "Întrebări frecvente",
      q1: "Cum mă programez?", a1: "Pe WhatsApp sau telefon, pe bază de programare. Menționează RESTORE10 la prima ședință.",
      q2: "Cât durează o ședință?", a2: "Între 15 și 70 de minute, în funcție de ritual. Vezi tabelul de prețuri.",
      q3: "Oferiți vouchere cadou?", a3: "Da — vouchere cadou pentru orice ritual. Scrie-ne pe WhatsApp și îl pregătim.",
      q4: "Există contraindicații?", a4: "Dacă ești însărcinată, ai febră, infecții acute sau intervenții recente, scrie-ne înainte — îți recomandăm varianta sigură.",
      q5: "Cum anulez sau reprogramez?", a5: "TBD — scrie aici regula (ex. anunță cu 24h înainte pe WhatsApp).",
      q6: "Ce trebuie să aduc?", a6: "TBD de verificat cu Maya — propus: nimic, prosoapele și uleiurile sunt din partea casei."
    },
    rz: { title: "Rezervă online", note: "Trei pași rapizi — cererea ajunge pe WhatsApp." },
    voucher: { title: "Oferă o ședință cadou", text: "Un voucher Restore by Maya — relaxarea preferată, oferită celor dragi.", cta: "Cere un voucher" },
    contact: { title: "Programează-te", sub: "Pe bază de programare — locația și intervalul se confirmă pe WhatsApp", call: "Sună acum" },
    footer: { tag: "Masaje personalizate pentru relaxare, refacere și echilibru" },
    sticky: { call: "Sună" },
    booking: {
      step1Title: "Alege ritualul", step2Title: "Când ți-ar conveni",
      step2Hint: "Alegi o preferință — ora exactă o stabilim pe WhatsApp.",
      step3Title: "Datele tale", back: "← Înapoi", next: "Continuă →",
      send: "Trimite cererea pe WhatsApp",
      errName: "Scrie numele (minimum 2 litere).", errPhone: "Scrie un număr valid (ex. 0770 441 923).",
      fieldName: "Nume", fieldPhone: "Telefon", prefLabel: "Preferință"
    },
    svcDisp: {
      relax: { name: "Masaj de relaxare", desc: "Detensionare blândă, respirație, liniștire generală." },
      terapeutic: { name: "Masaj terapeutic", desc: "Lucru profund pe spate, cervical, lombar, picioare." },
      reflexo: { name: "Reflexoterapie", desc: "Stimularea punctelor din talpă pentru echilibru." },
      anticelulitic: { name: "Masaj anticelulitic manual", desc: "Tehnici manuale ferme pentru tonus și fermitate." },
      facial: { name: "Masaj facial japonez", desc: "Lifting natural, drenaj, glow." },
      glow: { name: "Relax & Glow", desc: "Facial 30 min + relaxare 50 min" },
      relief: { name: "Relax & Relief", desc: "Relaxare 50 min + terapeutic 20–25 min" },
      combo70: { name: "Masaj relaxare plus terapeutic segmentar", desc: "Relaxare + terapeutic segmentar, 70 min" },
      combo100: { name: "Masaj relaxare plus facial japonez", desc: "Relaxare + facial japonez, 100 min" }
    },
    dayParts: [
      { label: "Dimineața", hint: "până la 12" },
      { label: "După-amiaza", hint: "12–17" },
      { label: "Seara", hint: "după 17" }
    ],
    progress: "Pasul {n} din 3"
  },
  hu: {
    meta: { title: "Restore by Maya — Személyre szabott masszázsok ellazulásra, regenerálódásra és egyensúlyra" },
    skip: "Ugrás a tartalomra",
    promo: { pre: "Említsd meg a kódot", post: "— −10% az első alkalomra" },
    nav: { services: "Szolgáltatások", prices: "Árak", about: "Rólam", gallery: "Galéria", faq: "Kérdések", contact: "Kapcsolat", book: "Foglalás" },
    header: { cta: "Foglalj időpontot" },
    hero: {
      kicker: "Masszázs, feltöltődés és egyensúly",
      h1a: "Engedd el a gondokat.", h1b: "Találd meg a nyugalmad.",
      sub: "Személyre szabott masszázsok ellazulásra, regenerálódásra és egyensúlyra. Minden alkalom az aktuális állapotodhoz igazodik.",
      ctaWa: "Foglalj WhatsApp-on", ctaOnline: "Foglalj online", ctaPrices: "Árak",
      chip1: "Csak előzetes bejelentkezéssel", chip2: "Egyéni alkalmak", chip3: "A pillanathoz igazított technikák",
      prefer: "Inkább telefonálnál?", cardStrong: "−10% az első alkalomra", cardSub: "RESTORE10 kóddal"
    },
    services: { title: "Szolgáltatások", sub: "Válaszd ki a mai hangulatodhoz illő rituálét." },
    svc1: { name: "Relaxáló masszázs", desc: "Gyengéd lazítás, légzés, általános megnyugvás.", cta: "Relaxáló masszázs foglalása" },
    svc2: { name: "Terápiás masszázs", desc: "Mélyreható munka háton, nyakon, derékon és lábakon.", cta: "Terápiás masszázs foglalása" },
    svc3: { name: "Reflexológia", desc: "A talp pontjainak stimulálása az egyensúlyért.", cta: "Reflexológia foglalása" },
    svc4: { name: "Kézi anticellulit masszázs", desc: "Határozott kézi technikák a tónusért és a feszességért.", cta: "Anticellulit masszázs foglalása" },
    svc5: { name: "Japán arcmasszázs", desc: "Természetes lifting, drenázs, ragyogás.", cta: "Japán arcmasszázs foglalása" },
    pkg: { title: "Különleges csomagok", desc1: "Relaxáló plusz terápiás szegmentális masszázs (70 min) — 140 lei", desc2: "Relaxáló plusz japán arcmasszázs (100 min) — 180 lei", cta: "Csomag foglalása" },
    prices: {
      title: "Árak", note: "Tájékoztató lista — a végleges árakat foglaláskor egyeztetjük.",
      row1: "Relaxáló masszázs — 50 min", row2: "Terápiás masszázs — 50 min",
      row3: "Terápiás zóna (nyak/derék/láb) — 20 min",
      row4: "Reflexológia — 40 min", row5: "Kézi anticellulit masszázs — 50 min",
      row6: "Japán arcmasszázs — 50 min",
      row7: "Relaxáló + terápiás szegmentális — 70 min", row8: "Relaxáló + japán arc — 100 min"
    },
    tst: { title: "Vendégeim mondták", note: "Valódi üzenetek vendégektől — ide kerülnek majd a képernyőfotók." },
    maya: { title: "Mayáról", closing: "Tudatos érintések, kapkodás nélkül — minden alkalom az aktuális állapotodból indul ki." },
    gal: { title: "Galéria", sub: "Előtte / Utána", note: "Valódi eredmények — a fotók hamarosan érkeznek.", before: "ELŐTTE", after: "UTÁNA" },
    faq: {
      title: "Gyakori kérdések",
      q1: "Hogyan foglalhatok időpontot?", a1: "WhatsApp-on vagy telefonon, előzetes bejelentkezéssel. Az első alkalommal említsd meg a RESTORE10 kódot.",
      q2: "Mennyi ideig tart egy alkalom?", a2: "15 és 70 perc között, a rituálétól függően. Lásd az árlistát.",
      q3: "Vannak ajándékutalványok?", a3: "Igen — ajándékutalvány bármely rituáléra. Írj nekünk WhatsApp-on, és elkészítjük.",
      q4: "Vannak ellenjavallatok?", a4: "Ha terhes vagy, lázad van, akut fertőzésed vagy friss műtéted volt, írj nekünk előtte — a biztonságos változatot ajánljuk.",
      q5: "Hogyan mondhatom le vagy tehetem át az időpontot?", a5: "TBD — ide írd a szabályt (pl. jelezd 24 órával előtte WhatsApp-on).",
      q6: "Mit kell hoznom?", a6: "TBD, Mayával egyeztetendő — javasolt: semmit, törölközőt és olajokat mi adjuk."
    },
    rz: { title: "Foglalj online", note: "Három gyors lépés — a kérésed WhatsApp-on érkezik meg." },
    voucher: { title: "Ajándékozz egy alkalmat", text: "Egy Restore by Maya utalvány — a kedvenc relaxáció, szeretteidnek.", cta: "Utalványt kérek" },
    contact: { title: "Foglalj időpontot", sub: "Csak előzetes bejelentkezéssel — a helyszínt és az időpontot WhatsApp-on egyeztetjük.", call: "Hívj most" },
    footer: { tag: "Személyre szabott masszázsok ellazulásra, regenerálódásra és egyensúlyra." },
    sticky: { call: "Hívás" },
    booking: {
      step1Title: "Válaszd ki a rituálét", step2Title: "Mikor lenne jó neked",
      step2Hint: "Egy preferenciát választasz — a pontos időpontot WhatsApp-on egyeztetjük.",
      step3Title: "Adataid", back: "← Vissza", next: "Tovább →",
      send: "Kérés elküldése WhatsApp-on",
      errName: "Írd be a neved (legalább 2 betű).", errPhone: "Adj meg egy érvényes számot (pl. 0770 441 923).",
      fieldName: "Név", fieldPhone: "Telefon", prefLabel: "Preferált időpont"
    },
    svcDisp: {
      relax: { name: "Relaxáló masszázs", desc: "Gyengéd lazítás, légzés, általános megnyugvás." },
      terapeutic: { name: "Terápiás masszázs", desc: "Mélyreható munka háton, nyakon, derékon és lábakon." },
      reflexo: { name: "Reflexológia", desc: "A talp pontjainak stimulálása az egyensúlyért." },
      anticelulitic: { name: "Kézi anticellulit masszázs", desc: "Határozott kézi technikák a tónusért és a feszességért." },
      facial: { name: "Japán arcmasszázs", desc: "Természetes lifting, drenázs, ragyogás." },
      glow: { name: "Relax & Glow", desc: "Arcmasszázs 30 min + relaxáló masszázs 50 min" },
      relief: { name: "Relax & Relief", desc: "Relaxáló masszázs 50 min + terápiás 20–25 min" },
      combo70: { name: "Relaxáló plusz terápiás szegmentális masszázs", desc: "Relaxáló + terápiás szegmentális, 70 min" },
      combo100: { name: "Relaxáló plusz japán arcmasszázs", desc: "Relaxáló + japán arc, 100 min" }
    },
    dayParts: [
      { label: "Délelőtt", hint: "12 óráig" },
      { label: "Délután", hint: "12–17" },
      { label: "Este", hint: "17 után" }
    ],
    progress: "{n}. lépés a 3-ból"
  },
  en: {
    meta: { title: "Restore by Maya — Personalised massages for relaxation, recovery and balance" },
    skip: "Skip to content",
    promo: { pre: "Mention the code", post: "— −10% off your first session" },
    nav: { services: "Services", prices: "Prices", about: "About", gallery: "Gallery", faq: "FAQ", contact: "Contact", book: "Book now" },
    header: { cta: "Book now" },
    hero: {
      kicker: "Massage, rebalance and recharge",
      h1a: "Leave your worries at the door.", h1b: "Rediscover your calm.",
      sub: "Personalised massages for relaxation, recovery and balance. Every session is tailored to how you feel that day.",
      ctaWa: "Book on WhatsApp", ctaOnline: "Book online", ctaPrices: "See prices",
      chip1: "By appointment only", chip2: "One-on-one sessions", chip3: "Techniques adapted to the moment",
      prefer: "Prefer to call?", cardStrong: "−10% off your first session", cardSub: "with code RESTORE10"
    },
    services: { title: "Services", sub: "Choose the ritual that fits how you feel today." },
    svc1: { name: "Relaxation massage", desc: "Gentle release, breathing and overall calming.", cta: "Book a relaxation massage" },
    svc2: { name: "Therapeutic massage", desc: "Deep work on the back, neck, lower back and legs.", cta: "Book a therapeutic massage" },
    svc3: { name: "Reflexology", desc: "Stimulating points on the soles of the feet for balance.", cta: "Book reflexology" },
    svc4: { name: "Manual anti-cellulite massage", desc: "Firm manual techniques for tone and firmness.", cta: "Book an anti-cellulite massage" },
    svc5: { name: "Japanese facial massage", desc: "Natural lifting, drainage and glow.", cta: "Book a Japanese facial" },
    pkg: { title: "Special packages", desc1: "Relaxation plus therapeutic segmental massage (70 min) — 140 lei", desc2: "Relaxation plus Japanese facial massage (100 min) — 180 lei", cta: "Book the package" },
    prices: {
      title: "Prices", note: "Indicative list — final prices are confirmed when booking.",
      row1: "Relaxation massage — 50 min", row2: "Therapeutic massage — 50 min",
      row3: "Therapeutic zone (neck/lower back/legs) — 20 min",
      row4: "Reflexology — 40 min", row5: "Manual anti-cellulite massage — 50 min",
      row6: "Japanese facial massage — 50 min",
      row7: "Relaxation + therapeutic segmental — 70 min", row8: "Relaxation + Japanese facial — 100 min"
    },
    tst: { title: "What my clients say", note: "Real messages from clients — your screenshots go here." },
    maya: { title: "About Maya", closing: "Mindful touch, never rushed — every session starts from how you feel in the moment." },
    gal: { title: "Gallery", sub: "Before / After", note: "Real results — photos coming soon.", before: "BEFORE", after: "AFTER" },
    faq: {
      title: "Frequently asked questions",
      q1: "How do I book?", a1: "On WhatsApp or by phone, by appointment. Mention RESTORE10 at your first session.",
      q2: "How long is a session?", a2: "Between 15 and 70 minutes, depending on the ritual. See the price list.",
      q3: "Do you offer gift vouchers?", a3: "Yes — gift vouchers for any ritual. Message us on WhatsApp and we'll prepare one.",
      q4: "Are there any contraindications?", a4: "If you are pregnant, have a fever, an acute infection or recent surgery, message us first — we'll recommend the safe option.",
      q5: "How do I cancel or reschedule?", a5: "TBD — write the rule here (e.g. let us know 24h ahead on WhatsApp).",
      q6: "What should I bring?", a6: "TBD, to confirm with Maya — suggested: nothing, towels and oils are on the house."
    },
    rz: { title: "Book online", note: "Three quick steps — your request arrives on WhatsApp." },
    voucher: { title: "Gift a session", text: "A Restore by Maya voucher — their favourite relaxation, for the ones you love.", cta: "Request a voucher" },
    contact: { title: "Book now", sub: "By appointment only — location and time are confirmed on WhatsApp.", call: "Call now" },
    footer: { tag: "Personalised massages for relaxation, recovery and balance." },
    sticky: { call: "Call" },
    booking: {
      step1Title: "Choose your ritual", step2Title: "When would suit you",
      step2Hint: "Pick a preference — we'll set the exact time on WhatsApp.",
      step3Title: "Your details", back: "← Back", next: "Continue →",
      send: "Send request on WhatsApp",
      errName: "Enter your name (at least 2 letters).", errPhone: "Enter a valid number (e.g. 0770 441 923).",
      fieldName: "Name", fieldPhone: "Phone", prefLabel: "Preferred time"
    },
    svcDisp: {
      relax: { name: "Relaxation massage", desc: "Gentle release, breathing and overall calming." },
      terapeutic: { name: "Therapeutic massage", desc: "Deep work on the back, neck, lower back and legs." },
      reflexo: { name: "Reflexology", desc: "Stimulating points on the soles of the feet for balance." },
      anticelulitic: { name: "Manual anti-cellulite massage", desc: "Firm manual techniques for tone and firmness." },
      facial: { name: "Japanese facial massage", desc: "Natural lifting, drainage and glow." },
      glow: { name: "Relax & Glow", desc: "30-min facial + 50-min relaxation" },
      relief: { name: "Relax & Relief", desc: "50-min relaxation + 20–25-min therapeutic" },
      combo70: { name: "Relaxation plus therapeutic segmental massage", desc: "Relaxation + therapeutic segmental, 70 min" },
      combo100: { name: "Relaxation plus Japanese facial massage", desc: "Relaxation + Japanese facial, 100 min" }
    },
    dayParts: [
      { label: "Morning", hint: "before 12" },
      { label: "Afternoon", hint: "12–5" },
      { label: "Evening", hint: "after 5" }
    ],
    progress: "Step {n} of 3"
  }
};

function rbmGet(lang, path) {
  return path.split(".").reduce(function (o, p) {
    return (o && o[p] !== undefined) ? o[p] : undefined;
  }, TRANSLATIONS[lang]);
}

function setLang(l) {
  if (!TRANSLATIONS[l]) l = "ro";
  window.RBM_LANG = l;
  try { localStorage.setItem("rbm-lang", l); } catch (e) {}
  if (typeof document !== "undefined") {
    document.documentElement.lang = l;
    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      var v = rbmGet(l, el.getAttribute("data-i18n"));
      if (typeof v === "string") el.textContent = v;
    });
    document.querySelectorAll("#langsw button").forEach(function (b) {
      b.classList.toggle("on", b.getAttribute("data-lang") === l);
    });
  }
  if (typeof BOOKING_CONFIG !== "undefined") {
    var d = TRANSLATIONS[l];
    if (d.booking) Object.assign(BOOKING_CONFIG.copy, d.booking);
    if (d.dayParts) d.dayParts.forEach(function (dp, i) {
      if (BOOKING_CONFIG.dayParts[i]) {
        BOOKING_CONFIG.dayParts[i].label = dp.label;
        BOOKING_CONFIG.dayParts[i].hint = dp.hint;
      }
    });
    if (d.progress) {
      BOOKING_CONFIG.progressFmt = function (n) { return d.progress.replace("{n}", String(n)); };
    }
  }
  if (typeof renderRz === "function" && typeof document !== "undefined" && document.getElementById("rz-mount")) {
    renderRz();
    var step = (typeof BookingState !== "undefined") ? BookingState.step : 1;
    var prog = document.getElementById("rz-progress");
    if (prog && typeof BOOKING_CONFIG !== "undefined" && BOOKING_CONFIG.progressFmt) {
      prog.textContent = BOOKING_CONFIG.progressFmt(step);
    }
  }
}

document.addEventListener("DOMContentLoaded", function () {
  var start = "ro";
  try { start = localStorage.getItem("rbm-lang") || "ro"; } catch (e) {}
  document.querySelectorAll("#langsw button").forEach(function (b) {
    b.addEventListener("click", function () { setLang(b.getAttribute("data-lang")); });
  });
  setLang(start);
});
