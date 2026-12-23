/**
 * Public catalog read model. Every query goes through the request's anon
 * server client: RLS exposes only active profiles, their active services and
 * availability, public reviews and the admin-owned complementarity map.
 *
 * There is no per-client filtering, no category lock and no payment input in
 * ordering. The only filters are the visitor's own category/city selection.
 */

import type {
  AvailabilityRule,
  ComplementaryService,
  Profile,
  Review,
  Service,
} from "@/lib/db/types";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export interface CatalogData {
  profiles: Profile[];
  services: Service[];
  availabilityRules: AvailabilityRule[];
  reviews: Review[];
  complementary: ComplementaryService[];
}

export interface CatalogFilters {
  category?: string;
  city?: string;
}

export async function loadCatalog(): Promise<CatalogData> {
  const supabase = await getSupabaseServerClient();
  const [profiles, services, availabilityRules, reviews, complementary] =
    await Promise.all([
      // Public projection only: never serialize private Pro/admin fields such
      // as legal_name or pro_access_until into page data.
      supabase
        .from("profiles")
        .select(
          "id, slug, owner_name, business_name, phone_e164, category, city, description, brochure, proof_url, status, trial_ends_at, contact, address, created_at",
        )
        .eq("status", "active"),
      supabase.from("services").select("*").eq("active", true),
      supabase.from("availability_rules").select("*"),
      supabase.from("reviews").select("*"),
      supabase.from("complementary_services").select("*"),
    ]);

  for (const result of [profiles, services, availabilityRules, reviews, complementary]) {
    if (result.error) throw new Error(result.error.message);
  }

  return {
    profiles: (profiles.data ?? []) as Profile[],
    services: (services.data ?? []) as Service[],
    availabilityRules: (availabilityRules.data ?? []) as AvailabilityRule[],
    reviews: (reviews.data ?? []) as Review[],
    complementary: (complementary.data ?? []) as ComplementaryService[],
  };
}

export function groupByProfile<T extends { profile_id: string }>(
  rows: T[],
): Map<string, T[]> {
  const grouped = new Map<string, T[]>();
  for (const row of rows) {
    const bucket = grouped.get(row.profile_id) ?? [];
    bucket.push(row);
    grouped.set(row.profile_id, bucket);
  }
  return grouped;
}

export function averageRating(reviews: Review[], profileId: string): number | null {
  const own = reviews.filter((review) => review.profile_id === profileId);
  if (own.length === 0) return null;
  return own.reduce((sum, review) => sum + review.rating, 0) / own.length;
}

export function matchesFilters(profile: Profile, filters: CatalogFilters): boolean {
  const category = filters.category?.trim().toLowerCase();
  const city = filters.city?.trim().toLowerCase();
  if (category && profile.category.toLowerCase() !== category) return false;
  if (city && profile.city.toLowerCase() !== city) return false;
  return true;
}

/**
 * Relevance order, most significant first: category match, city match,
 * published availability, rating, then name for a stable tiebreak.
 * Payment status is never part of this score.
 */
export function sortByRelevance(
  profiles: Profile[],
  data: CatalogData,
  filters: CatalogFilters,
): Profile[] {
  const rules = groupByProfile(data.availabilityRules);
  const category = filters.category?.trim().toLowerCase() ?? "";
  const city = filters.city?.trim().toLowerCase() ?? "";

  const score = (profile: Profile): [number, number, number, number] => [
    category && profile.category.toLowerCase() === category ? 1 : 0,
    city && profile.city.toLowerCase() === city ? 1 : 0,
    (rules.get(profile.id)?.length ?? 0) > 0 ? 1 : 0,
    averageRating(data.reviews, profile.id) ?? 0,
  ];

  return [...profiles].sort((a, b) => {
    const left = score(a);
    const right = score(b);
    for (let index = 0; index < left.length; index += 1) {
      if (left[index] !== right[index]) return right[index] - left[index];
    }
    return a.business_name.localeCompare(b.business_name);
  });
}

/**
 * Complementary suggestions come only from the admin-editable map. A same-
 * category provider can never be suggested (the map forbids self-pairs), but
 * they remain fully visible in the open catalog — this is a separate surface.
 */
export function complementaryProfiles(
  profile: Profile,
  data: CatalogData,
): Profile[] {
  const ownCategory = profile.category.toLowerCase();
  const suggested = new Set(
    data.complementary
      .filter((row) => row.category.toLowerCase() === ownCategory)
      .map((row) => row.suggested_category.toLowerCase()),
  );

  const sorted = data.profiles.filter(
    (candidate) =>
      candidate.id !== profile.id &&
      candidate.category.toLowerCase() !== ownCategory &&
      suggested.has(candidate.category.toLowerCase()),
  );

  const ownCity = profile.city.toLowerCase();
  return sorted.sort((a, b) => {
    const cityA = a.city.toLowerCase() === ownCity ? 1 : 0;
    const cityB = b.city.toLowerCase() === ownCity ? 1 : 0;
    if (cityA !== cityB) return cityB - cityA;
    const ratingA = averageRating(data.reviews, a.id) ?? 0;
    const ratingB = averageRating(data.reviews, b.id) ?? 0;
    if (ratingA !== ratingB) return ratingB - ratingA;
    return a.business_name.localeCompare(b.business_name);
  });
}
