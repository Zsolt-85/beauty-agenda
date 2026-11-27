import { createServerClient, type CookieOptions } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { requirePublicSupabaseEnv } from "./env";

/**
 * Request-scoped Supabase client for server components, route handlers and
 * server actions. It uses the anon key plus the caller's auth cookies, so RLS
 * policies see the signed-in provider/admin (or anonymous visitor).
 *
 * Returns a promise because Next.js 15 `cookies()` is async:
 *
 *   const supabase = await getSupabaseServerClient();
 */
export async function getSupabaseServerClient(): Promise<SupabaseClient> {
  const { url, anonKey } = requirePublicSupabaseEnv();
  const cookieStore = await cookies();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(
        cookiesToSet: { name: string; value: string; options: CookieOptions }[],
      ) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components cannot write cookies. Session refresh belongs in
          // middleware or a route handler; reads still work without it.
        }
      },
    },
  });
}
