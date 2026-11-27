/**
 * Public Supabase configuration shared by the browser and server clients.
 * Kept in one place so the required variables and the error text cannot drift.
 */
export interface PublicSupabaseEnv {
  url: string;
  anonKey: string;
}

export function requirePublicSupabaseEnv(): PublicSupabaseEnv {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY. " +
        "Copy .env.example to .env.local and fill it in.",
    );
  }

  return { url, anonKey };
}
