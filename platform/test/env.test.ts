import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  requirePublicSupabaseEnv,
  requireServerSupabaseEnv,
} from "../src/lib/supabase/env";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("requirePublicSupabaseEnv", () => {
  it("returns the configured url and anon key", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key");

    expect(requirePublicSupabaseEnv()).toEqual({
      url: "https://example.supabase.co",
      anonKey: "anon-key",
    });
  });

  it("throws one actionable error when a value is missing", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key");

    expect(() => requirePublicSupabaseEnv()).toThrow(
      /Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY/,
    );
  });

  it("reads the server-only service-role key with the public URL", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-role-key");

    expect(requireServerSupabaseEnv()).toEqual({
      url: "https://example.supabase.co",
      serviceRoleKey: "service-role-key",
    });
  });

  it("refuses to run privileged writes without a service-role key", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");

    expect(() => requireServerSupabaseEnv()).toThrow(
      /Missing SUPABASE_SERVICE_ROLE_KEY/,
    );
  });

  it("is the single env helper used by both Supabase clients", () => {
    for (const file of ["client.ts", "server.ts"]) {
      const source = readFileSync(
        fileURLToPath(new URL(`../src/lib/supabase/${file}`, import.meta.url)),
        "utf8",
      );

      expect(source, file).toContain('from "./env"');
      expect(source, file).toContain("requirePublicSupabaseEnv");
      expect(source, file).not.toMatch(/function requirePublicEnv/);
    }
  });
});
