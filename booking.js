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
