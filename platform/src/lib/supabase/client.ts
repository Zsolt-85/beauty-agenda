import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requirePublicSupabaseEnv } from "./env";

let browserClient: SupabaseClient | undefined;

/**
 * Browser/anon Supabase client. Use in client components and any public,
 * unauthenticated read. Server code should use `getSupabaseServerClient()` so
 * the request's auth cookies are honoured.
 */
export function getSupabaseClient(): SupabaseClient {
  if (!browserClient) {
    const { url, anonKey } = requirePublicSupabaseEnv();
    browserClient = createBrowserClient(url, anonKey);
  }

  return browserClient;
}
