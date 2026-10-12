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
    errName: "Scrie numele (minimum 2 litere).", errPhone: "Scrie un număr valid (ex. 0770 441 923).",
    fieldName: "Nume", fieldPhone: "Telefon", prefLabel: "Preferință"
  }
};
const BookingState = { step: 1, serviceId: null, optIdx: 0, dayISO: null, dayPart: null, name: "", phone: "" };
function rzService() { return BOOKING_CONFIG.services.find(s => s.id === BookingState.serviceId); }
function rzDisp(id) { var m = (TRANSLATIONS[(window.RBM_LANG || "ro")].svcDisp || {})[id]; var s = null; for (var i = 0; i < BOOKING_CONFIG.services.length; i++) { if (BOOKING_CONFIG.services[i].id === id) s = BOOKING_CONFIG.services[i]; } return { name: (m && m.name) || (s && s.name) || "", desc: (m && m.desc) || "" }; }
function renderRz() {
  const mount = document.getElementById("rz-mount"); if (!mount) return;
  document.querySelectorAll("[data-rz-pdot]").forEach(d => d.classList.toggle("on", +d.getAttribute("data-rz-pdot") === BookingState.step));
  const prog = document.getElementById("rz-progress"); if (prog) prog.textContent = (BOOKING_CONFIG.progressFmt ? BOOKING_CONFIG.progressFmt(BookingState.step) : "Pasul " + BookingState.step + " din 3");
  if (BookingState.step === 1) {
    mount.innerHTML = '<h3 class="font-serif-d text-2xl text-center">' + BOOKING_CONFIG.copy.step1Title + '</h3><div class="grid md:grid-cols-2 gap-3 mt-5">' + BOOKING_CONFIG.services.map(s => {
      const o = s.options[BookingState.serviceId === s.id ? BookingState.optIdx : 0];
      const disp = rzDisp(s.id);
      return '<button type="button" data-rz-service="' + s.id + '" aria-pressed="' + (BookingState.serviceId === s.id) + '" class="rz-card text-left bg-white rounded-2xl p-4 shadow' + (BookingState.serviceId === s.id ? ' rz-sel' : '') + '"><span class="font-serif-d text-xl">' + disp.name + '</span><span class="block text-sm opacity-70 mt-1">' + disp.desc + '</span><span class="block text-sm opacity-70 mt-1">' + o.duration + ' • ' + o.price + '</span></button>';
    }).join("") + "</div>" + (rzService() && rzService().options.length > 1 ? '<div class="flex flex-wrap justify-center gap-2 mt-4">' + rzService().options.map((o, k) => '<button type="button" data-rz-opt="' + k + '" aria-pressed="' + (BookingState.optIdx === k) + '" class="rounded-full border px-4 py-2 text-sm' + (BookingState.optIdx === k ? ' rz-chip-on' : '') + '">' + o.duration + " • " + o.price + "</button>").join("") + "</div>" : "") + '<div class="text-center mt-6"><button type="button" id="rz-next1" class="bg-sage rounded-full px-7 py-3 font-medium" style="color:#fff"' + (BookingState.serviceId ? "" : " disabled") + ">" + BOOKING_CONFIG.copy.next + "</button></div>";
    mount.querySelectorAll("[data-rz-service]").forEach(b => b.onclick = () => { BookingState.serviceId = b.getAttribute("data-rz-service"); BookingState.optIdx = 0; renderRz(); });
    mount.querySelectorAll("[data-rz-opt]").forEach(b => b.onclick = () => { BookingState.optIdx = +b.getAttribute("data-rz-opt"); renderRz(); });
    const n1 = document.getElementById("rz-next1"); if (n1) n1.onclick = () => { if (BookingState.serviceId) { BookingState.step = 2; renderRz(); } };
  }
  else if (BookingState.step === 2) {
    const days = []; const now = new Date();
    for (let k = 0; k < BOOKING_CONFIG.daysAhead; k++) { const d = new Date(now); d.setDate(now.getDate() + k); days.push(d); }
    const fmt = d => new Intl.DateTimeFormat({ro:"ro-RO",hu:"hu-HU",en:"en-GB"}[(window.RBM_LANG||"ro")], { weekday: "short", day: "numeric", month: "short" }).format(d);
    const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    mount.innerHTML = '<h3 class="font-serif-d text-2xl text-center">' + BOOKING_CONFIG.copy.step2Title + '</h3><p class="text-center text-sm opacity-60 mt-1">' + BOOKING_CONFIG.copy.step2Hint + '</p><div class="flex gap-2 mt-5 overflow-x-auto pb-2">' + days.map(d => '<button type="button" data-rz-day="' + iso(d) + '" aria-pressed="' + (BookingState.dayISO === iso(d)) + '" class="rz-day shrink-0 rounded-2xl border px-3 py-2 text-sm' + (BookingState.dayISO === iso(d) ? ' rz-chip-on' : '') + '">' + fmt(d) + "</button>").join("") + '</div><div class="flex flex-wrap justify-center gap-2 mt-4">' + BOOKING_CONFIG.dayParts.map(p => '<button type="button" data-rz-part="' + p.id + '" aria-pressed="' + (BookingState.dayPart === p.id) + '" class="rounded-full border px-4 py-2 text-sm' + (BookingState.dayPart === p.id ? ' rz-chip-on' : '') + '">' + p.label + ' <span class="opacity-60">(' + p.hint + ")</span></button>").join("") + '</div><div class="flex justify-center gap-3 mt-6"><button type="button" id="rz-back2" class="rounded-full px-6 py-3 border">' + BOOKING_CONFIG.copy.back + '</button><button type="button" id="rz-next2" class="bg-sage rounded-full px-7 py-3 font-medium" style="color:#fff"' + (BookingState.dayISO && BookingState.dayPart ? "" : " disabled") + ">" + BOOKING_CONFIG.copy.next + "</button></div>";
    mount.querySelectorAll("[data-rz-day]").forEach(b => b.onclick = () => { BookingState.dayISO = b.getAttribute("data-rz-day"); renderRz(); });
    mount.querySelectorAll("[data-rz-part]").forEach(b => b.onclick = () => { BookingState.dayPart = b.getAttribute("data-rz-part"); renderRz(); });
    document.getElementById("rz-back2").onclick = () => { BookingState.step = 1; renderRz(); };
    const n2 = document.getElementById("rz-next2"); if (n2) n2.onclick = () => { if (BookingState.dayISO && BookingState.dayPart) { BookingState.step = 3; renderRz(); } };
  } else {
    const s = rzService(); const o = s.options[BookingState.optIdx];
    const part = BOOKING_CONFIG.dayParts.find(p => p.id === BookingState.dayPart);
    const disp3 = rzDisp(BookingState.serviceId);
    mount.innerHTML = '<h3 class="font-serif-d text-2xl text-center">' + BOOKING_CONFIG.copy.step3Title + '</h3><div class="max-w-md mx-auto mt-5 bg-white rounded-2xl p-5 shadow text-sm"><p><strong>' + disp3.name + "</strong> — " + o.duration + " • " + o.price + "</p><p class='opacity-70 mt-1'>" + (BOOKING_CONFIG.copy.prefLabel || "Preferință") + ": " + BookingState.dayISO + " • " + (part ? part.label : "") + '</p><label class="block mt-4">' + (BOOKING_CONFIG.copy.fieldName || "Nume") + '<input id="rz-name" name="name" autocomplete="name" class="mt-1 w-full rounded-xl border px-3 py-2" value="' + BookingState.name.replace(/"/g, "&quot;") + '"></label><label class="block mt-3">' + (BOOKING_CONFIG.copy.fieldPhone || "Telefon") + '<input id="rz-phone" name="phone" autocomplete="tel" inputmode="tel" class="mt-1 w-full rounded-xl border px-3 py-2" value="' + BookingState.phone.replace(/"/g, "&quot;") + '"></label><p id="rz-err" class="rz-err" aria-live="polite"></p><div class="flex justify-center gap-3 mt-5"><button type="button" id="rz-back3" class="rounded-full px-6 py-3 border">' + BOOKING_CONFIG.copy.back + '</button><a id="rz-send" data-rbm="whatsapp" href="https://wa.me/40770441923" target="_blank" class="bg-sage rounded-full px-7 py-3 font-medium" style="color:#fff">' + BOOKING_CONFIG.copy.send + "</a></div></div>";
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
  const partRo = { dimineata: "Dimineața", "dupa-amiaza": "După-amiaza", seara: "Seara" }[BookingState.dayPart] || (part ? part.label : "");
  const text = "Bună Maya! Vreau " + s.name + " (" + o.duration + ") — " + o.price + ". Prefer " + dayLabel + " " + partRo.toLowerCase() + ". Nume: " + BookingState.name.trim() + ", Tel: " + rzNormPhone(BookingState.phone) + ". Cod " + (window.RBM ? window.RBM.promo : "RESTORE10");
  return "https://wa.me/40770441923?text=" + encodeURIComponent(text);
}
}
document.addEventListener("DOMContentLoaded", renderRz);
