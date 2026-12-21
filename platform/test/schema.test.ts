import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { BUSINESS } from "../src/lib/config";

const MIGRATION_PATH = fileURLToPath(
  new URL("../supabase/migrations/0001_init.sql", import.meta.url),
);

it("enables RLS on the access-code table so anon keys cannot read issued codes", () => {
  const sql = readFileSync(
    fileURLToPath(new URL("../supabase/migrations/0007_pro_access.sql", import.meta.url)),
    "utf8",
  );
  expect(sql).toMatch(/alter table public\.provider_access_codes enable row level security/i);
});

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

  it("does not let anon insert a client row (attribution must come from the service-role RPC)", () => {
    expect(sql).not.toMatch(/create policy clients_register on public\.clients\b/);
    expect(sql).not.toMatch(/with check \(true\)/);
    // Clients still have read/update policies; only the insert grant is gone.
    expect(sql).toMatch(/create policy clients_read on public\.clients\b/);
    expect(sql).toMatch(/create policy clients_self_update on public\.clients\b/);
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

describe("0003_complete_booking.sql", () => {
  const PATH = fileURLToPath(
    new URL("../supabase/migrations/0003_complete_booking.sql", import.meta.url),
  );
  const sql = readFileSync(PATH, "utf8")
    .replace(/--[^\n]*/g, " ")
    .replace(/\s+/g, " ")
    .toLowerCase();

  it("claims and completes the booking inside the same function that posts the credit", () => {
    expect(sql).toMatch(
      /create or replace function public\.complete_booking\(/,
    );
    expect(sql).toMatch(/for update/);
    expect(sql).toMatch(/status = 'completed'/);
    expect(sql).toMatch(/insert into public\.referral_credits/);
    expect(sql).toMatch(/revoke all on function public\.complete_booking/);
  });

  it("stamps the credit with p_completed_at so one cron sweep cannot post two", () => {
    const insert = sql.match(
      /insert into public\.referral_credits \(([^)]*)\) values \(([^)]*)\)/,
    );
    expect(insert, "the credit insert must be present").toBeTruthy();
    expect(insert![1]).toContain("created_at");
    expect(insert![2]).toContain("p_completed_at");
    // A wall-clock now() here would be after the cap predicate's upper bound.
    expect(insert![2]).not.toMatch(/\bnow\(\)/);
  });

  it("serialises the cap check per (client, origin) with a transaction-scoped lock", () => {
    expect(sql).toMatch(/pg_advisory_xact_lock/);
    expect(sql).toMatch(/not c\.voided/);
    expect(sql).toMatch(/c\.created_at >= p_completed_at - interval '12 months'/);
    expect(sql).toMatch(/hashtext\(v_booking\.client_id::text \|\| ':' \|\| v_client\.origin_profile_id::text\)/);
    // No retry marker: a failed call must roll back entirely instead.
    expect(sql).not.toMatch(/pending_credit/);
  });

  it("mirrors the TypeScript BUSINESS constants used by creditEligibility", () => {
    expect(BUSINESS.creditUsd).toBe(5);
    expect(BUSINESS.attributionDays).toBe(30);
    expect(BUSINESS.creditPairMonths).toBe(12);
    expect(BUSINESS.completionHours).toBe(24);
    expect(sql).toContain("5.00");
    expect(sql).toContain("interval '30 days'");
    expect(sql).toContain("interval '12 months'");
  });
});

describe("0004_brochure_content.sql", () => {
  const PATH = fileURLToPath(
    new URL("../supabase/migrations/0004_brochure_content.sql", import.meta.url),
  );
  const sql = readFileSync(PATH, "utf8")
    .replace(/--[^\n]*/g, " ")
    .replace(/\s+/g, " ")
    .toLowerCase();

  it("adds a nullable JSONB column to profiles without a new policy or table", () => {
    expect(sql).toMatch(/alter table public\.profiles add column if not exists brochure jsonb/);
    expect(sql).not.toMatch(/create table/);
    expect(sql).not.toMatch(/create policy/);
  });

  it("documents that the column is provider copy, never reviews or payment data", () => {
    expect(sql).toContain("provider-authored brochure copy");
    expect(sql).toContain("pre-platform client messages");
    expect(sql).toContain("never reviews, payments or card data");
  });
});

describe("0005_lock_client_writes.sql", () => {
  const PATH = fileURLToPath(
    new URL("../supabase/migrations/0005_lock_client_writes.sql", import.meta.url),
  );
  const sql = readFileSync(PATH, "utf8")
    .replace(/--[^\n]*/g, " ")
    .replace(/\s+/g, " ")
    .toLowerCase();

  it("drops the legacy anon clients insert policy on already-migrated databases", () => {
    expect(sql).toMatch(/drop policy if exists clients_register on public\.clients/);
  });
});

describe("supabase/seed.sql", () => {
  const PATH = fileURLToPath(new URL("../supabase/seed.sql", import.meta.url));
  const raw = readFileSync(PATH, "utf8");
  const sql = raw
    .replace(/--[^\n]*/g, " ")
    .replace(/\s+/g, " ")
    .toLowerCase();

  it("upserts the known seed IDs so launch copy survives a reused database", () => {
    expect(sql).toMatch(
      /on conflict \(id\) do update set brochure = excluded\.brochure/,
    );
    expect(sql.match(/on conflict \(id\) do update/g)?.length).toBe(3);
    expect(sql).not.toMatch(/on conflict \(id\) do nothing/);
    for (const column of [
      "name",
      "description",
      "duration_min",
      "price_display",
      "active",
    ]) {
      expect(sql, `services must refresh ${column}`).toContain(
        `${column} = excluded.${column}`,
      );
    }
  });

  it("documents the brochure IS NOT NULL deployment check", () => {
    expect(raw).toContain("brochure is not null");
  });
});
