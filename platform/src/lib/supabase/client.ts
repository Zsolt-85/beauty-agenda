import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

let browserClient: SupabaseClient | undefined;

function requirePublicEnv(): { url: string; anonKey: string } {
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

/**
 * Browser/anon Supabase client. Use in client components and any public,
 * unauthenticated read. Server code should use `getSupabaseServerClient()` so
 * the request's auth cookies are honoured.
 */
export function getSupabaseClient(): SupabaseClient {
  if (!browserClient) {
    const { url, anonKey } = requirePublicEnv();
    browserClient = createBrowserClient(url, anonKey);
  }

  return browserClient;
}
