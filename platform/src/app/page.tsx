import { getSupabaseServerClient } from "@/lib/supabase/server";

// Minimal public catalog slice needed to verify that approval controls
// visibility. Task 5 replaces this with the full catalog and profile pages.
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id,slug,business_name,category,city,status")
    .eq("status", "active")
    .order("created_at", { ascending: true });

  if (error) {
    return (
      <main>
        <h1>Providers</h1>
        <p role="alert">The catalog is temporarily unavailable.</p>
      </main>
    );
  }

  return (
    <main>
      <h1>Providers</h1>
      {data?.length ? (
        <ul>
          {data.map((profile) => (
            <li key={profile.id} data-testid="catalog-profile">
              {profile.business_name} — {profile.category}, {profile.city}
            </li>
          ))}
        </ul>
      ) : (
        <p>No providers yet.</p>
      )}
    </main>
  );
}
