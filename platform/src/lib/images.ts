/** Named images used by the screens. Swapping an asset never touches JSX. */
export const IMG = {
  hero: "/images/hero.webp",
  massage: "/images/massage.webp",
  nails: "/images/nails.webp",
  facial: "/images/facial.webp",
} as const;

export type ImageKey = keyof typeof IMG;
