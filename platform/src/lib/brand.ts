/**
 * The single public identity of the product. Rename here: routes, components,
 * metadata and the wordmark all read from this object. The visual presentation
 * split (`first` / `last`) is styling, not a second name.
 */
export const BRAND = {
  first: "beauty",
  last: "AGENDA",
  productName: "Beauty Agenda",
  domain: "beautyagenda.ro",
  tagline: "Îngrijirea potrivită, aproape de tine.",
  phoneDisplay: "0040 770 441 923",
  phoneHref: "tel:+40770441923",
  whatsapp:
    "https://wa.me/40770441923?text=Buna%20Maya!%20Vreau%20o%20programare.",
  facebook: "https://www.facebook.com/profile.php?id=61584245977795",
};

/** Full accessible name used by the wordmark and document metadata. */
export function wordmark(): string {
  return BRAND.productName;
}
