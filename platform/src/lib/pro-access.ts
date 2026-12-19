/**
 * Metered Pro access: one-time codes and the 7-day welcome trial.
 *
 * Codes are issued by admin after offline payment and redeemed in the Pro
 * desk. The database never sees card or payment data. All access here is
 * server-only; the service-role client bypasses RLS deliberately.
 */

import { randomInt } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { RouteError } from "./route-error";
import { getSupabaseAdminClient } from "./supabase/server";

/** Excludes 0/O/1/I so a code can be read aloud over WhatsApp. */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const DAY_MS = 24 * 60 * 60 * 1000;

type Client = Pick<SupabaseClient, "from">;

export function generateAccessCode(): string {
  let suffix = "";
  for (let i = 0; i < 4; i += 1) {
    suffix += ALPHABET[randomInt(ALPHABET.length)];
  }
  return `BA-30-${suffix}`;
}

function later(a: Date, b: Date | null): Date {
  return b && b.getTime() > a.getTime() ? b : a;
}

export async function redeemAccessCode(
  code: string,
  profileId: string,
  now: Date = new Date(),
  client: Client = getSupabaseAdminClient(),
): Promise<{ accessUntil: string }> {
  const normalized = String(code ?? "").trim().toUpperCase();
  if (!/^BA-30-[A-Z2-9]{4}$/.test(normalized)) {
    throw new RouteError("Enter a valid access code", 422);
  }

  const { data: row, error: lookupError } = await client
    .from("provider_access_codes")
    .select("*")
    .eq("code", normalized)
    .maybeSingle();
  if (lookupError) throw new RouteError(lookupError.message, 502);
  if (!row) throw new RouteError("This code was not found", 422);
  if (row.redeemed_at) throw new RouteError("This code has already been used", 409);
  if (row.profile_id !== profileId) {
    throw new RouteError("This code belongs to another provider", 403);
  }

  const { data: profile, error: profileError } = await client
    .from("profiles")
    .select("pro_access_until")
    .eq("id", profileId)
    .single();
  if (profileError || !profile) throw new RouteError("Provider not found", 404);

  const base = later(now, profile.pro_access_until ? new Date(profile.pro_access_until) : null);
  const accessUntil = new Date(base.getTime() + (row.duration_days ?? 30) * DAY_MS).toISOString();

  const { data: claimed, error: claimError } = await client
    .from("provider_access_codes")
    .update({ redeemed_at: now.toISOString() })
    .eq("id", row.id)
    .is("redeemed_at", null)
    .select("id")
    .maybeSingle();
  if (claimError) throw new RouteError(claimError.message, 502);
  if (!claimed) throw new RouteError("This code has already been used", 409);

  const { error: updateError } = await client
    .from("profiles")
    .update({ pro_access_until: accessUntil })
    .eq("id", profileId);
  if (updateError) throw new RouteError(updateError.message, 502);

  return { accessUntil };
}

/** Called when admin approves a provider: seven free days on the desk. */
export async function grantTrial(
  profileId: string,
  now: Date = new Date(),
  client: Client = getSupabaseAdminClient(),
): Promise<void> {
  const { data: profile, error: readError } = await client
    .from("profiles")
    .select("pro_access_until")
    .eq("id", profileId)
    .single();
  if (readError || !profile) throw new RouteError("Provider not found", 404);

  const accessUntil = later(
    new Date(now.getTime() + 7 * DAY_MS),
    profile.pro_access_until ? new Date(profile.pro_access_until) : null,
  ).toISOString();

  const { error } = await client
    .from("profiles")
    .update({ pro_access_until: accessUntil })
    .eq("id", profileId);
  if (error) throw new RouteError(error.message, 502);
}
