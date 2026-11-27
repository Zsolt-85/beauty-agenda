import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";

const MIGRATION_PATH = fileURLToPath(
  new URL("../supabase/migrations/0001_init.sql", import.meta.url),
);

const TABLES = [
  "profiles",
  "services",
  "availability_rules",
  "availability_exceptions",
  "clients",
  "bookings",
  "reviews",
  "referral_credits",
  "admin_actions",
  "complementary_services",
] as const;

let sql: string;

beforeAll(() => {
  sql = readFileSync(MIGRATION_PATH, "utf8")
    // strip SQL comments and collapse whitespace so assertions are formatting-proof
    .replace(/--[^\n]*/g, " ")
    .replace(/\s+/g, " ")
    .toLowerCase();
});

describe("0001_init.sql", () => {
  it("creates the ten marketplace tables", () => {
    for (const table of TABLES) {
      expect(sql, `missing table ${table}`).toMatch(
        new RegExp(`create table (if not exists )?public\\.${table}\\b`),
      );
    }
  });

  it("prevents double booking with a partial unique index on bookings", () => {
    expect(sql).toMatch(
      /create unique index \w+ on public\.bookings \(profile_id, start_at\) where status <> 'cancelled'/,
    );
  });

  it("allows at most one review per booking", () => {
    expect(sql).toMatch(
      /create unique index \w+ on public\.reviews \(booking_id\)/,
    );
  });

  it("constrains review ratings to 1..5", () => {
    expect(sql).toMatch(/check \(rating between 1 and 5\)/);
  });

  it("enables row level security on all ten tables", () => {
    for (const table of TABLES) {
      expect(sql, `RLS missing on ${table}`).toMatch(
        new RegExp(`alter table public\\.${table} enable row level security`),
      );
    }
  });

  it("defines an is_admin() helper and at least one policy per table", () => {
    expect(sql).toMatch(/create or replace function public\.is_admin\(\)/);
    for (const table of TABLES) {
      expect(sql, `no RLS policy on ${table}`).toMatch(
        new RegExp(`create policy \\w+ on public\\.${table}\\b`),
      );
    }
  });

  it("pins booking identity and ties each service to its provider", () => {
    expect(sql).toMatch(/create or replace function public\.is_privileged\(\)/);
    expect(sql).toMatch(
      /create trigger bookings_identity_guard before insert or update on public\.bookings/,
    );
    expect(sql).toMatch(
      /foreign key \(profile_id, service_id\) references public\.services \(profile_id, id\)/,
    );
    expect(sql).toMatch(/unique \(profile_id, id\)/);
  });
});
