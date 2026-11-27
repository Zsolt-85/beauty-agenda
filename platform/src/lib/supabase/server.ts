import { createServerClient, type CookieOptions } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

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
 * Request-scoped Supabase client for server components, route handlers and
 * server actions. It uses the anon key plus the caller's auth cookies, so RLS
 * policies see the signed-in provider/admin (or anonymous visitor).
 *
 * Returns a promise because Next.js 15 `cookies()` is async:
 *
 *   const supabase = await getSupabaseServerClient();
 */
export async function getSupabaseServerClient(): Promise<SupabaseClient> {
  const { url, anonKey } = requirePublicEnv();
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
