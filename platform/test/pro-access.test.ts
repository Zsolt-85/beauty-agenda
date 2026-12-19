import { describe, expect, it } from "vitest";
import {
  generateAccessCode,
  grantTrial,
  redeemAccessCode,
} from "../src/lib/pro-access";
import { RouteError } from "../src/lib/admin";

const PROFILE_ID = "a0000000-0000-4000-8000-000000000001";
const OTHER_PROFILE = "a0000000-0000-4000-8000-000000000002";
const NOW = new Date("2026-12-19T12:00:00.000Z");

interface FakeRow {
  code?: string;
  profile_id?: string;
  redeemed_at?: string | null;
  duration_days?: number;
  pro_access_until?: string | null;
}

function fakeClient(rows: { code?: FakeRow; profile?: FakeRow }) {
  const state = {
    code: rows.code ? { ...rows.code } : undefined,
    profile: rows.profile ? { ...rows.profile } : undefined,
  };
  let table = "";
  let updating: Record<string, unknown> = {};
  const chain: Record<string, unknown> = {
    select: () => chain,
    update: (patch: Record<string, unknown>) => {
      updating = patch;
      if (table === "provider_access_codes" && state.code) {
        state.code = { ...state.code, ...patch } as FakeRow;
      }
      if (table === "profiles" && state.profile) {
        state.profile = { ...state.profile, ...patch } as FakeRow;
      }
      return chain;
    },
    eq: () => chain,
    is: () => chain,
    async maybeSingle() {
      if (table === "provider_access_codes") {
        return { data: state.code ?? null, error: null };
      }
      return { data: null, error: null };
    },
    async single() {
      if (table === "profiles" && Object.keys(updating).length) {
        state.profile = { ...state.profile, ...updating } as FakeRow;
        return { data: state.profile, error: null };
      }
      return { data: state.profile ?? null, error: null };
    },
  };
  return {
    state,
    client: {
      from(name: string) {
        table = name;
        return chain;
      },
    },
  };
}

describe("provider access codes", () => {
  it("generates a short unambiguous 30-day code", () => {
    expect(generateAccessCode()).toMatch(/^BA-30-[A-Z2-9]{4}$/);
  });

  it("adds exactly 30 days when redeeming an unused code", async () => {
    const fake = fakeClient({
      code: {
        code: "BA-30-7K4P",
        profile_id: PROFILE_ID,
        redeemed_at: null,
        duration_days: 30,
      },
      profile: { pro_access_until: null },
    });

    const result = await redeemAccessCode("ba-30-7k4p", PROFILE_ID, NOW, fake.client as never);

    expect(result.accessUntil).toBe("2027-01-18T12:00:00.000Z");
    expect(fake.state.code?.redeemed_at).toBe(NOW.toISOString());
  });

  it("rejects a code that was already redeemed", async () => {
    const fake = fakeClient({
      code: {
        code: "BA-30-7K4P",
        profile_id: PROFILE_ID,
        redeemed_at: "2026-01-01T00:00:00.000Z",
        duration_days: 30,
      },
      profile: { pro_access_until: null },
    });

    await expect(
      redeemAccessCode("BA-30-7K4P", PROFILE_ID, NOW, fake.client as never),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("rejects a code issued for another profile", async () => {
    const fake = fakeClient({
      code: {
        code: "BA-30-7K4P",
        profile_id: OTHER_PROFILE,
        redeemed_at: null,
        duration_days: 30,
      },
      profile: { pro_access_until: null },
    });

    await expect(
      redeemAccessCode("BA-30-7K4P", PROFILE_ID, NOW, fake.client as never),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("starts a 7-day trial without shortening an existing access window", async () => {
    const fake = fakeClient({
      profile: { pro_access_until: "2027-02-01T00:00:00.000Z" },
    });

    await grantTrial(PROFILE_ID, NOW, fake.client as never);
    expect(fake.state.profile?.pro_access_until).toBe("2027-02-01T00:00:00.000Z");

    const fresh = fakeClient({ profile: { pro_access_until: null } });
    await grantTrial(PROFILE_ID, NOW, fresh.client as never);
    expect(fresh.state.profile?.pro_access_until).toBe("2026-12-26T12:00:00.000Z");
  });
});
