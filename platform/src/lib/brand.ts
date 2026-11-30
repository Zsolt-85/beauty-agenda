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
};

/** Full accessible name used by the wordmark and document metadata. */
export function wordmark(): string {
  return BRAND.productName;
}
