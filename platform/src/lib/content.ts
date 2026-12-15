/**
 * Provider-authored content carried over from the retired landing page.
 * This is business content, not interface chrome: it is shown exactly as
 * written, while the surrounding labels are translated through `t()`.
 */

export const FAQ_ITEMS = [
  {
    id: "booking",
    question: "Cum mă programez?",
    answer: "Pe WhatsApp sau telefon, pe bază de programare.",
  },
  {
    id: "duration",
    question: "Cât durează o ședință?",
    answer: "Între 15 și 70 de minute, în funcție de ritual.",
  },
  {
    id: "vouchers",
    question: "Oferiți vouchere cadou?",
    answer: "Da — vouchere cadou pentru orice ritual. Scrie-ne pe WhatsApp și îl pregătim.",
  },
  {
    id: "contraindications",
    question: "Există contraindicații?",
    answer:
      "Dacă ești însărcinată, ai febră, infecții acute sau intervenții recente, scrie-ne înainte — îți recomandăm varianta sigură.",
  },
] as const;

export const GALLERY = [
  { key: "table", src: "/images/gallery-table.webp", alt: "Masa de masaj Restore by Maya" },
  { key: "facial", src: "/images/gallery-facial.webp", alt: "Masaj facial" },
  { key: "cupping", src: "/images/gallery-cupping.webp", alt: "Terapie cu ventuze" },
  { key: "reflex", src: "/images/gallery-reflex.webp", alt: "Reflexoterapie" },
] as const;
