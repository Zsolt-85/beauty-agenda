import { BRAND } from "./brand";
import type { Profile } from "./db/types";

export interface ProviderContactLinks {
  phoneDisplay: string;
  phoneHref: string;
  whatsapp: string;
  facebook: string;
}

function phoneHrefFrom(display: string): string {
  const digits = display.replace(/\D/g, "");
  if (digits.startsWith("0040") && digits.length >= 12) return `+40${digits.slice(4)}`;
  if (digits.startsWith("40") && digits.length >= 11) return `+${digits}`;
  if (digits.startsWith("0") && digits.length >= 10) return `+40${digits.slice(1)}`;
  return BRAND.phoneHref;
}

/** Per-provider contact links, falling back to the brand until they set their own. */
export function providerContact(profile: Profile): ProviderContactLinks {
  const stored = profile.contact ?? {};
  const phoneDisplay = stored.phoneDisplay?.trim() || BRAND.phoneDisplay;
  return {
    phoneDisplay,
    phoneHref: stored.phoneDisplay?.trim() ? phoneHrefFrom(phoneDisplay) : BRAND.phoneHref,
    whatsapp: stored.whatsapp?.trim() || BRAND.whatsapp,
    facebook: stored.facebook?.trim() || BRAND.facebook,
  };
}
