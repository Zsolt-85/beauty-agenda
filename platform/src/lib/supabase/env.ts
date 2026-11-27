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

export interface ServerSupabaseEnv {
  url: string;
  serviceRoleKey: string;
}

/**
 * Server-only Supabase configuration. The service-role key bypasses RLS, so it
 * must never be read in a client component or given a NEXT_PUBLIC_ prefix.
 */
export function requireServerSupabaseEnv(): ServerSupabaseEnv {
  const { url } = requirePublicSupabaseEnv();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!serviceRoleKey) {
    throw new Error(
      "Missing SUPABASE_SERVICE_ROLE_KEY. Server routes need it to write " +
        "past RLS; keep it server-only and never prefix it with NEXT_PUBLIC_.",
    );
  }

  return { url, serviceRoleKey };
}
