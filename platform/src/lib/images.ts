/** Named images used by the screens. Swapping an asset never touches JSX. */
export const IMG = {
  hero: "/images/hero.webp",
  massage: "/images/massage.webp",
  nails: "/images/nails.webp",
  facial: "/images/facial.webp",
} as const;

export type ImageKey = keyof typeof IMG;

/** Illustrative imagery mapped to the service category, never to a person. */
const CATEGORY_IMAGE: Record<string, string> = {
  massage: IMG.massage,
  reflexology: IMG.massage,
  physiotherapy: IMG.massage,
  nails: IMG.nails,
  facial: IMG.facial,
  brows: IMG.facial,
};

/** Lead image matches the category; the other two stay generic and deterministic. */
export function imagesForCategory(category: string): string[] {
  const lead = CATEGORY_IMAGE[category.trim().toLowerCase()] ?? IMG.hero;
  const others = [IMG.massage, IMG.nails, IMG.facial]
    .filter((src) => src !== lead)
    .slice(0, 2);
  return [lead, ...others];
}
