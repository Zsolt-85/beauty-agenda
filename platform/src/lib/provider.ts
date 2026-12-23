/**
 * Server-only Pro desk operations. Every action is scoped to the profile id
 * from the verified token; a `profileId` in the request body is ignored.
 */

import { addAvailabilityException, addAvailabilityRule, addService } from "./admin";
import type {
  AvailabilityException,
  AvailabilityRule,
  Profile,
  Service,
} from "./db/types";
import { normalizePhone } from "./phone";
import { redeemAccessCode } from "./pro-access";
import { computeProviderStats, type ProviderStats } from "./pro-stats";
import { RouteError } from "./route-error";
import { getSupabaseAdminClient } from "./supabase/server";

export interface ProviderState {
  profile: Profile;
  services: Service[];
  rules: AvailabilityRule[];
  exceptions: AvailabilityException[];
  accessUntil: string | null;
  stats: ProviderStats;
}

function text(value: unknown, label: string): string {
  const result = typeof value === "string" ? value.trim() : "";
  if (!result) throw new RouteError(`${label} is required`, 422);
  return result;
}

const CATEGORIES = new Set([
  "massage",
  "nails",
  "facial",
  "reflexology",
  "physiotherapy",
  "brows",
]);

function optionalText(value: unknown, label: string, max = 200): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") throw new RouteError(`${label} must be text`, 422);
  const trimmed = value.trim();
  if (trimmed.length > max) throw new RouteError(`${label} is too long`, 422);
  return trimmed || null;
}

function idOf(input: Record<string, unknown>): string {
  return text(input.id, "ID");
}

async function audit(profileId: string, action: string, target: string): Promise<void> {
  const { error } = await getSupabaseAdminClient()
    .from("admin_actions")
    .insert({ actor: `provider:${profileId}`, action, target });
  if (error) throw new RouteError(error.message, 502);
}

export async function getProviderState(profileId: string): Promise<ProviderState> {
  const client = getSupabaseAdminClient();
  const [profile, services, rules, exceptions, clients, bookings, reviews, credits] =
    await Promise.all([
      client.from("profiles").select("*").eq("id", profileId).single(),
      client.from("services").select("*").eq("profile_id", profileId),
      client.from("availability_rules").select("*").eq("profile_id", profileId),
      client.from("availability_exceptions").select("*").eq("profile_id", profileId),
      client.from("clients").select("*"),
      // All bookings are needed: cross-bookings happen at OTHER providers for
      // clients originally referred by this one. computeProviderStats filters
      // the provider's own rows before calculating headline numbers.
      client.from("bookings").select("*"),
      client.from("reviews").select("*").eq("profile_id", profileId),
      client.from("referral_credits").select("*"),
    ]);
  for (const result of [profile, services, rules, exceptions, clients, bookings, reviews, credits]) {
    if (result.error) throw new RouteError(result.error.message, 502);
  }
  if (!profile.data) throw new RouteError("Provider not found", 404);

  const stats = computeProviderStats({
    profileId,
    now: new Date(),
    bookings: (bookings.data ?? []) as never,
    clients: (clients.data ?? []) as never,
    reviews: (reviews.data ?? []) as never,
    credits: (credits.data ?? []) as never,
    rules: (rules.data ?? []) as never,
    exceptions: (exceptions.data ?? []) as never,
  });

  return {
    profile: profile.data as Profile,
    services: (services.data ?? []) as Service[],
    rules: (rules.data ?? []) as AvailabilityRule[],
    exceptions: (exceptions.data ?? []) as AvailabilityException[],
    accessUntil: (profile.data as Profile).pro_access_until,
    stats,
  };
}

export async function applyProviderAction(
  profileId: string,
  action: string,
  body: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  // The desk posts fields at the top level; callers with an explicit `input`
  // object are supported too. `action` itself is ignored by every branch.
  const input = (
    body.input && typeof body.input === "object" ? body.input : body
  ) as Record<string, unknown>;
  const client = getSupabaseAdminClient();

  // A valid 365-day link must not keep edit rights after metered access ends.
  // Redemption is the only action allowed while the desk is locked.
  if (action !== "redeem") {
    const { data, error } = await client
      .from("profiles")
      .select("pro_access_until")
      .eq("id", profileId)
      .single();
    if (error) throw new RouteError(error.message, 502);
    const until = data?.pro_access_until ? new Date(data.pro_access_until).getTime() : 0;
    if (until <= Date.now()) {
      throw new RouteError("Pro access has expired. Extend it to keep editing.", 403);
    }
  }

  const actor = `provider:${profileId}`;
  switch (action) {
    case "redeem": {
      const result = await redeemAccessCode(text(body.code, "Access code"), profileId);
      await audit(profileId, "redeem_access_code", profileId);
      return result;
    }

    case "addService":
      return addService(
        {
          ...input,
          profileId,
          durationMin: input.durationMin ?? input.duration_min,
          priceDisplay: input.priceDisplay ?? input.price_display,
        },
        actor,
      );

    case "updateService": {
      const id = idOf(input);
      const patch: Record<string, unknown> = {};
      for (const [from, to] of [
        ["name", "name"],
        ["description", "description"],
        ["durationMin", "duration_min"],
        ["duration_min", "duration_min"],
        ["priceDisplay", "price_display"],
        ["price_display", "price_display"],
      ]) {
        if (input[from] !== undefined) patch[to] = input[from];
      }
      const { data, error } = await client
        .from("services")
        .update(patch)
        .eq("id", id)
        .eq("profile_id", profileId)
        .select()
        .single();
      if (error || !data) throw new RouteError("Service not found", 404);
      await audit(profileId, "update_service", id);
      return data as Record<string, unknown>;
    }

    case "setServiceActive": {
      const id = idOf(input);
      if (typeof input.active !== "boolean") throw new RouteError("active must be a boolean", 422);
      const { data, error } = await client
        .from("services")
        .update({ active: input.active })
        .eq("id", id)
        .eq("profile_id", profileId)
        .select()
        .single();
      if (error || !data) throw new RouteError("Service not found", 404);
      await audit(profileId, "set_service_active", id);
      return data as Record<string, unknown>;
    }

    case "addRule":
      return addAvailabilityRule(
        {
          ...input,
          profileId,
          startTime: input.startTime ?? input.start_time,
          endTime: input.endTime ?? input.end_time,
          slotMinutes: input.slotMinutes ?? input.slot_minutes,
        },
        actor,
      );

    case "deleteRule": {
      const id = idOf(input);
      const { error } = await client
        .from("availability_rules")
        .delete()
        .eq("id", id)
        .eq("profile_id", profileId);
      if (error) throw new RouteError(error.message, 502);
      await audit(profileId, "delete_availability_rule", id);
      return { id };
    }

    case "addException":
      return addAvailabilityException(
        {
          ...input,
          profileId,
          startTime: input.startTime ?? input.start_time,
          endTime: input.endTime ?? input.end_time,
        },
        actor,
      );

    case "deleteException": {
      const id = idOf(input);
      const { error } = await client
        .from("availability_exceptions")
        .delete()
        .eq("id", id)
        .eq("profile_id", profileId);
      if (error) throw new RouteError(error.message, 502);
      await audit(profileId, "delete_availability_exception", id);
      return { id };
    }

    case "saveProfile": {
      const businessName = text(input.businessName, "Salon name");
      const ownerName = text(input.ownerName, "Owner name");
      const phone = normalizePhone(text(input.phone, "Phone"));
      if (!phone) throw new RouteError("Phone must be a Romanian mobile number", 422);
      const category = text(input.category, "Category");
      if (!CATEGORIES.has(category)) throw new RouteError("Unknown category", 422);
      const city = text(input.city, "City");

      const contact: Record<string, string> = {};
      for (const key of ["phoneDisplay", "whatsapp", "facebook"] as const) {
        const value = optionalText(input[key], key, 300);
        if (value) contact[key] = value;
      }
      const patch: Record<string, unknown> = {
        business_name: businessName,
        owner_name: ownerName,
        phone_e164: phone,
        category,
        city,
        address: optionalText(input.address, "Address"),
        legal_name: optionalText(input.legalName, "Registered business name"),
        description: optionalText(input.description, "Description", 1000),
        contact,
      };
      const { data, error } = await client
        .from("profiles")
        .update(patch)
        .eq("id", profileId)
        .select()
        .single();
      if (error || !data) throw new RouteError("Provider not found", 404);
      await audit(profileId, "save_profile", profileId);
      return data as Record<string, unknown>;
    }

    default:
      throw new RouteError(`Unknown action: ${action}`);
  }
}
