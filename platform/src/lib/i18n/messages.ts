/**
 * UI chrome translations (RO primary, HU and EN secondary).
 *
 * Only platform-owned labels go through `t()`: navigation, buttons, form
 * labels, empty states and headings. Provider-authored service descriptions,
 * city/category values, legacy client messages and platform reviews are
 * rendered exactly as stored — they are never translated or rewritten.
 */
export type Locale = "ro" | "hu" | "en";

export const LOCALES: readonly Locale[] = ["ro", "hu", "en"];
export const DEFAULT_LOCALE: Locale = "ro";

export function isLocale(value: unknown): value is Locale {
  return value === "ro" || value === "hu" || value === "en";
}

type Catalogue = Record<string, string>;

const ro: Catalogue = {
  "nav.main": "Navigare",
  "nav.catalog": "Caută furnizori",
  "nav.register": "Devino furnizor",
  "nav.language": "Limba interfeței",
  "nav.skip": "Sari la conținut",
  "nav.catalogShort": "Catalog",
  "nav.search": "Caută",
  "nav.bookings": "Rezervări",
  "common.close": "Închide",

  "catalog.title": "Furnizori în marketplace",
  "catalog.subtitle": "Toți furnizorii verificați sunt vizibili pentru oricine.",
  "catalog.filter.category": "Categorie",
  "catalog.filter.city": "Oraș",
  "catalog.filter.all": "Toate categoriile",
  "catalog.filter.submit": "Filtrează",
  "catalog.empty": "Încă nu avem furnizori. Revino curând.",
  "catalog.noMatches": "Niciun furnizor nu corespunde filtrelor alese.",
  "catalog.error": "Catalogul este temporar indisponibil.",
  "catalog.count": "{count} furnizori",

  "profile.back": "Înapoi la catalog",
  "profile.category": "Categorie",
  "profile.city": "Oraș",
  "profile.services": "Servicii",
  "profile.noServices": "Acest furnizor nu a adăugat încă servicii.",
  "profile.duration": "Durată",
  "profile.price": "Preț (doar informativ)",
  "profile.availability": "Disponibilitate",
  "profile.noAvailability": "Nu există încă ore de disponibilitate publicate.",
  "profile.minutes": "{count} min",
  "profile.reviews": "Recenzii verificate",
  "profile.noReviews": "Încă nu există recenzii verificate.",
  "profile.rating": "{rating}/5",
  "profile.book": "Rezervă",
  "profile.notFound": "Furnizorul nu a fost găsit.",
  "profile.legacy.title": "Ce spun clientele",
  "profile.legacy.note":
    "Mesaje existente deja înainte de platformă. Nu sunt recenzii verificate și nu au stele.",
  "profile.complementary.title":
    "Servicii complementare recomandate de {provider}",
  "profile.complementary.note":
    "Recomandare a furnizorului ales, nu o poziție plătită.",
  "profile.complementary.empty":
    "Nu există încă recomandări complementare pentru această categorie.",

  "weekday.0": "Duminică",
  "weekday.1": "Luni",
  "weekday.2": "Marți",
  "weekday.3": "Miercuri",
  "weekday.4": "Joi",
  "weekday.5": "Vineri",
  "weekday.6": "Sâmbătă",

  "booking.title": "Rezervă o programare",
  "booking.confirmation": "Programarea ta este confirmată.",
  "booking.back": "Înapoi la profil",
  "booking.link": "Vezi programarea mea",
  "booking.whatsapp": "Trimite linkul pe WhatsApp",
  "booking.whatsapp.text":
    "Programarea ta la {provider} este confirmată pentru {time}. Vezi sau modifică programarea aici: {link}",
  "booking.error.phone": "Telefonul trebuie să fie un număr de mobil românesc.",
  "booking.error.generic": "Rezervarea nu a putut fi finalizată. Încearcă din nou.",
  "booking.form.name": "Nume",
  "booking.form.phone": "Telefon",
  "booking.form.email": "Email (opțional)",
  "booking.form.service": "Serviciu",
  "booking.form.slot": "Ora disponibilă",
  "booking.form.submit": "Confirmă rezervarea",
  "booking.error.unavailable": "Acest interval nu mai este disponibil.",
  "booking.complementary.title":
    "{provider} îți recomandă și aceste servicii complementare",

  "review.title": "Lasă o recenzie verificată",
  "review.rating": "Notă",
  "review.text": "Mesaj",
  "review.submit": "Trimite recenzia",
  "review.thanks": "Mulțumim, recenzia ta a fost publicată.",
  "review.notEligible": "Poți recenza doar după o programare finalizată.",

  "my.title": "Programările mele",
  "my.upcoming": "Viitoare",
  "my.past": "Trecute",
  "my.cancel": "Anulează",
  "my.reschedule": "Reprogramează",
  "my.review": "Recenzează",
  "my.noBookings": "Nu ai încă programări.",
  "my.invalidLink": "Acest link este invalid sau a expirat.",
};

const hu: Catalogue = {
  "nav.main": "Navigáció",
  "nav.catalog": "Szolgáltatók keresése",
  "nav.register": "Legyen szolgáltató",
  "nav.language": "Felület nyelve",
  "nav.skip": "Ugrás a tartalomhoz",
  "nav.catalogShort": "Katalógus",
  "nav.search": "Keresés",
  "nav.bookings": "Foglalások",
  "common.close": "Bezárás",

  "catalog.title": "Szolgáltatók a piactéren",
  "catalog.subtitle": "Minden ellenőrzött szolgáltató mindenki számára látható.",
  "catalog.filter.category": "Kategória",
  "catalog.filter.city": "Város",
  "catalog.filter.all": "Minden kategória",
  "catalog.filter.submit": "Szűrés",
  "catalog.empty": "Még nincs szolgáltató. Nemsokára visszatérünk.",
  "catalog.noMatches": "Nincs a szűrőknek megfelelő szolgáltató.",
  "catalog.error": "A katalógus átmenetileg nem elérhető.",
  "catalog.count": "{count} szolgáltató",

  "profile.back": "Vissza a katalógushoz",
  "profile.category": "Kategória",
  "profile.city": "Város",
  "profile.services": "Szolgáltatások",
  "profile.noServices": "Ez a szolgáltató még nem adott hozzá szolgáltatásokat.",
  "profile.duration": "Időtartam",
  "profile.price": "Ár (csak tájékoztatás)",
  "profile.availability": "Elérhetőség",
  "profile.noAvailability": "Még nincs közzétett elérhetőségi idő.",
  "profile.minutes": "{count} perc",
  "profile.reviews": "Ellenőrzött vélemények",
  "profile.noReviews": "Még nincs ellenőrzött vélemény.",
  "profile.rating": "{rating}/5",
  "profile.book": "Foglalás",
  "profile.notFound": "A szolgáltató nem található.",
  "profile.legacy.title": "Mit mondanak a kliensek",
  "profile.legacy.note":
    "Még a platform előtt írt üzenetek. Nem ellenőrzött vélemények, nincs csillagjuk.",
  "profile.complementary.title":
    "Kiegészítő szolgáltatások, amelyeket a {provider} ajánl",
  "profile.complementary.note": "A választott szolgáltató ajánlása, nem fizetett hirdetés.",
  "profile.complementary.empty":
    "Ehhez a kategóriához még nincs kiegészítő ajánlat.",

  "weekday.0": "Vasárnap",
  "weekday.1": "Hétfő",
  "weekday.2": "Kedd",
  "weekday.3": "Szerda",
  "weekday.4": "Csütörtök",
  "weekday.5": "Péntek",
  "weekday.6": "Szombat",

  "booking.title": "Időpont foglalása",
  "booking.confirmation": "Az időpontod megerősítve.",
  "booking.back": "Vissza a profilhoz",
  "booking.link": "A foglalásom megtekintése",
  "booking.whatsapp": "Link küldése WhatsAppen",
  "booking.whatsapp.text":
    "Az időpontod a(z) {provider} szolgáltatónál megerősítve: {time}. Itt tekintheted meg vagy módosíthatod: {link}",
  "booking.error.phone": "A telefonszám román mobil szám kell legyen.",
  "booking.error.generic": "A foglalás nem sikerült. Próbáld újra.",
  "booking.form.name": "Név",
  "booking.form.phone": "Telefonszám",
  "booking.form.email": "Email (opcionális)",
  "booking.form.service": "Szolgáltatás",
  "booking.form.slot": "Szabad időpont",
  "booking.form.submit": "Foglalás megerősítése",
  "booking.error.unavailable": "Ez az időpont már nem elérhető.",
  "booking.complementary.title":
    "A {provider} ezeket a kiegészítő szolgáltatásokat is ajánlja",

  "review.title": "Ellenőrzött vélemény írása",
  "review.rating": "Értékelés",
  "review.text": "Üzenet",
  "review.submit": "Vélemény küldése",
  "review.thanks": "Köszönjük, a véleményed megjelent.",
  "review.notEligible": "Csak befejezett foglalás után írhatsz véleményt.",

  "my.title": "A foglalásaim",
  "my.upcoming": "Közelgő",
  "my.past": "Korábbi",
  "my.cancel": "Lemondás",
  "my.reschedule": "Átütemezés",
  "my.review": "Vélemény írása",
  "my.noBookings": "Még nincs foglalásod.",
  "my.invalidLink": "Ez a link érvénytelen vagy lejárt.",
};

const en: Catalogue = {
  "nav.main": "Navigation",
  "nav.catalog": "Find providers",
  "nav.register": "Become a provider",
  "nav.language": "Interface language",
  "nav.skip": "Skip to content",
  "nav.catalogShort": "Catalog",
  "nav.search": "Search",
  "nav.bookings": "Bookings",
  "common.close": "Close",

  "catalog.title": "Providers on the marketplace",
  "catalog.subtitle": "Every verified provider is visible to everyone.",
  "catalog.filter.category": "Category",
  "catalog.filter.city": "City",
  "catalog.filter.all": "All categories",
  "catalog.filter.submit": "Filter",
  "catalog.empty": "No providers yet. Please check back soon.",
  "catalog.noMatches": "No providers match the selected filters.",
  "catalog.error": "The catalog is temporarily unavailable.",
  "catalog.count": "{count} providers",

  "profile.back": "Back to catalog",
  "profile.category": "Category",
  "profile.city": "City",
  "profile.services": "Services",
  "profile.noServices": "This provider has not added any services yet.",
  "profile.duration": "Duration",
  "profile.price": "Price (display only)",
  "profile.availability": "Availability",
  "profile.noAvailability": "No availability hours have been published yet.",
  "profile.minutes": "{count} min",
  "profile.reviews": "Verified reviews",
  "profile.noReviews": "There are no verified reviews yet.",
  "profile.rating": "{rating}/5",
  "profile.book": "Book",
  "profile.notFound": "Provider not found.",
  "profile.legacy.title": "What clients say",
  "profile.legacy.note":
    "Messages written before the platform existed. They are not verified reviews and carry no stars.",
  "profile.complementary.title": "Complementary services recommended by {provider}",
  "profile.complementary.note": "The chosen provider's recommendation, never paid placement.",
  "profile.complementary.empty":
    "There are no complementary recommendations for this category yet.",

  "weekday.0": "Sunday",
  "weekday.1": "Monday",
  "weekday.2": "Tuesday",
  "weekday.3": "Wednesday",
  "weekday.4": "Thursday",
  "weekday.5": "Friday",
  "weekday.6": "Saturday",

  "booking.title": "Book an appointment",
  "booking.confirmation": "Your appointment is confirmed.",
  "booking.back": "Back to profile",
  "booking.link": "View my booking",
  "booking.whatsapp": "Send the link on WhatsApp",
  "booking.whatsapp.text":
    "Your appointment with {provider} is confirmed for {time}. View or change it here: {link}",
  "booking.error.phone": "Phone must be a Romanian mobile number.",
  "booking.error.generic": "The booking could not be completed. Please try again.",
  "booking.form.name": "Name",
  "booking.form.phone": "Phone",
  "booking.form.email": "Email (optional)",
  "booking.form.service": "Service",
  "booking.form.slot": "Available time",
  "booking.form.submit": "Confirm booking",
  "booking.error.unavailable": "That time is no longer available.",
  "booking.complementary.title":
    "{provider} also recommends these complementary services",

  "review.title": "Leave a verified review",
  "review.rating": "Rating",
  "review.text": "Message",
  "review.submit": "Submit review",
  "review.thanks": "Thank you, your review has been published.",
  "review.notEligible": "You can only review a completed booking.",

  "my.title": "My bookings",
  "my.upcoming": "Upcoming",
  "my.past": "Past",
  "my.cancel": "Cancel",
  "my.reschedule": "Reschedule",
  "my.review": "Review",
  "my.noBookings": "You have no bookings yet.",
  "my.invalidLink": "This link is invalid or has expired.",
};

const catalogues: Record<Locale, Catalogue> = { ro, hu, en };

/** The full dictionary of one locale, for key-parity checks and tooling. */
export function dictionary(locale: Locale): Readonly<Catalogue> {
  return catalogues[locale];
}

/** Look up a UI string. Unknown keys fall back to EN, then to the key itself. */
export function t(locale: Locale, key: string): string {
  return catalogues[locale]?.[key] ?? en[key] ?? ro[key] ?? key;
}

/** Substitute `{name}` placeholders in a translated chrome string. */
export function interpolate(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) => values[name] ?? match);
}
