/**
 * Server-only provider registration and admin operations.
 *
 * These functions are exported here rather than from `src/app/api/admin/route.ts`
 * because Next.js rejects any named export from a route module other than the
 * HTTP handlers and its config keys. The route is the HTTP adapter for them.
 *
 * Registration is public and never accepts money, card or fee data. Privileged
 * writes are authorized by the route (ADMIN_SECRET) before they reach this
 * module; all writes use the service-role client, never the browser client.
 */

import { randomUUID } from "node:crypto";
import { BUSINESS } from "@/lib/config";
import type {
  ComplementaryService,
  RegisterProviderInput,
} from "@/lib/db/types";
import { normalizePhone } from "@/lib/phone";
import { getSupabaseAdminClient } from "@/lib/supabase/server";

const TRIAL_MS = BUSINESS.trialDays * 24 * 60 * 60 * 1000;
const TIME_OF_DAY = /^([01]\d|2[0-3]):[0-5]\d$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export class RouteError extends Error {
  constructor(
    message: string,
    readonly status: number = 400,
  ) {
    super(message);
  }
}

function trialEndsAt(from: Date = new Date()): string {
  return new Date(from.getTime() + TRIAL_MS).toISOString();
}

function requiredText(value: unknown, label: string): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new RouteError(`${label} is required`);
  }
  return value.trim();
}

function optionalText(value: unknown, label: string): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") throw new RouteError(`${label} must be text`);
  return value.trim() || null;
}

function optionalProofUrl(value: unknown): string | null {
  const text = optionalText(value, "Proof URL");
  if (!text) return null;
  try {
    const url = new URL(text);
    if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error();
    return url.toString();
  } catch {
    throw new RouteError("Proof URL must be an http(s) URL");
  }
}

function positiveInt(value: unknown, label: string): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new RouteError(`${label} must be a positive integer`);
  }
  return parsed;
}

function timeOfDay(value: unknown, label: string): string {
  const text = requiredText(value, label);
  if (!TIME_OF_DAY.test(text)) {
    throw new RouteError(`${label} must use HH:MM`);
  }
  return text;
}

function optionalTimeOfDay(value: unknown, label: string): string | null {
  if (value === undefined || value === null || value === "") return null;
  return timeOfDay(value, label);
}

function weekday(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 6) {
    throw new RouteError("Weekday must be between 0 and 6");
  }
  return parsed;
}

function isoDate(value: unknown): string {
  const text = requiredText(value, "Date");
  if (!ISO_DATE.test(text) || Number.isNaN(Date.parse(text))) {
    throw new RouteError("Date must be YYYY-MM-DD");
  }
  return text;
}

function slugify(businessName: string): string {
  const base = businessName
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  return `${base || "provider"}-${randomUUID().slice(0, 8)}`;
}

async function insertRow(
  tableName: string,
  values: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const { data, error } = await getSupabaseAdminClient()
    .from(tableName)
    .insert(values)
    .select()
    .single();
  if (error) throw new RouteError(error.message, 502);
  return (data ?? {}) as Record<string, unknown>;
}

async function recordAdminAction(action: string, target: string): Promise<void> {
  const { error } = await getSupabaseAdminClient()
    .from("admin_actions")
    .insert({ actor: "admin", action, target });
  if (error) throw new RouteError(error.message, 502);
}

async function requireActiveProfile(id: string): Promise<void> {
  const { data, error } = await getSupabaseAdminClient()
    .from("profiles")
    .select("status")
    .eq("id", id)
    .single();
  if (error) throw new RouteError("Profile not found", 404);
  if (data?.status !== "active") {
    throw new RouteError("Only approved (active) providers can be edited", 409);
  }
}

/** Everything the console needs; callable only after the route checks ADMIN_SECRET. */
export async function getAdminState() {
  const supabase = getSupabaseAdminClient();
  const [
    profiles,
    adminActions,
    services,
    availabilityRules,
    availabilityExceptions,
    complementaryServices,
  ] = await Promise.all([
    supabase.from("profiles").select("*").order("created_at", { ascending: true }),
    supabase.from("admin_actions").select("*").order("created_at", { ascending: true }),
    supabase.from("services").select("*"),
    supabase.from("availability_rules").select("*"),
    supabase.from("availability_exceptions").select("*"),
    supabase.from("complementary_services").select("*"),
  ]);
  for (const result of [
    profiles,
    adminActions,
    services,
    availabilityRules,
    availabilityExceptions,
    complementaryServices,
  ]) {
    if (result.error) throw new RouteError(result.error.message, 502);
  }

  return {
    profiles: profiles.data ?? [],
    adminActions: adminActions.data ?? [],
    services: services.data ?? [],
    availabilityRules: availabilityRules.data ?? [],
    availabilityExceptions: availabilityExceptions.data ?? [],
    complementaryServices: (complementaryServices.data ?? []) as ComplementaryService[],
  };
}

/**
 * Public provider registration. Always lands as `pending`; the trial clock
 * starts now and is reset by approval. Extra fields (cards, fees, status) are
 * ignored rather than stored.
 */
export async function registerProvider(
  input: RegisterProviderInput,
): Promise<{ profileId: string; status: "pending" }> {
  const businessName = requiredText(input?.businessName, "Business name");
  const ownerName = requiredText(input?.ownerName, "Owner name");
  const category = requiredText(input?.category, "Category");
  const city = requiredText(input?.city, "City");
  const phoneE164 = normalizePhone(requiredText(input?.phone, "Phone"));
  if (!phoneE164) {
    throw new RouteError("Phone must be a Romanian mobile number");
  }

  const { data, error } = await getSupabaseAdminClient()
    .from("profiles")
    .insert({
      slug: slugify(businessName),
      owner_name: ownerName,
      business_name: businessName,
      phone_e164: phoneE164,
      category,
      city,
      description: optionalText(input?.description, "Description"),
      proof_url: optionalProofUrl(input?.proofUrl),
      status: "pending",
      trial_ends_at: trialEndsAt(),
    })
    .select("id,status")
    .single();

  if (error) throw new RouteError(error.message, 502);
  return { profileId: data.id as string, status: "pending" };
}

async function setStatus(
  id: string,
  status: "active" | "paused",
  resetTrial: boolean,
  actionLabel: "approve" | "pause" | "activate",
): Promise<Record<string, unknown>> {
  const profileId = requiredText(id, "Profile ID");
  const patch: Record<string, unknown> = { status };
  if (resetTrial) patch.trial_ends_at = trialEndsAt();

  const { data, error } = await getSupabaseAdminClient()
    .from("profiles")
    .update(patch)
    .eq("id", profileId)
    .select("id,status,trial_ends_at")
    .single();
  if (error) throw new RouteError(error.message, 502);

  await recordAdminAction(actionLabel, profileId);
  return (data ?? {}) as Record<string, unknown>;
}

/** Approval makes a profile public and starts a fresh 30-day trial. */
export async function approveProfile(id: string): Promise<Record<string, unknown>> {
  return setStatus(id, "active", true, "approve");
}

/** Non-payment is a soft pause; the profile is never deleted. */
export async function pauseProfile(id: string): Promise<Record<string, unknown>> {
  return setStatus(id, "paused", false, "pause");
}

/** Re-listing a paused provider starts a fresh public trial window as well. */
export async function activateProfile(id: string): Promise<Record<string, unknown>> {
  return setStatus(id, "active", true, "activate");
}

export async function addService(body: Record<string, unknown>) {
  const profileId = requiredText(body.profileId, "Profile ID");
  await requireActiveProfile(profileId);
  const row = await insertRow("services", {
    profile_id: profileId,
    name: requiredText(body.name, "Service name"),
    description: optionalText(body.description, "Description"),
    duration_min: positiveInt(body.durationMin, "Duration (minutes)"),
    price_display: requiredText(body.priceDisplay, "Price (display only)"),
    active: true,
  });
  await recordAdminAction("add_service", profileId);
  return row;
}

export async function addAvailabilityRule(body: Record<string, unknown>) {
  const profileId = requiredText(body.profileId, "Profile ID");
  await requireActiveProfile(profileId);
  const start = timeOfDay(body.startTime, "Start time");
  const end = timeOfDay(body.endTime, "End time");
  if (start >= end) throw new RouteError("Start time must be before end time");
  const row = await insertRow("availability_rules", {
    profile_id: profileId,
    weekday: weekday(body.weekday),
    start_time: start,
    end_time: end,
    slot_minutes: positiveInt(body.slotMinutes, "Slot minutes"),
  });
  await recordAdminAction("add_availability_rule", profileId);
  return row;
}

export async function addAvailabilityException(body: Record<string, unknown>) {
  const profileId = requiredText(body.profileId, "Profile ID");
  await requireActiveProfile(profileId);
  const start = optionalTimeOfDay(body.startTime, "Start time");
  const end = optionalTimeOfDay(body.endTime, "End time");
  if ((start === null) !== (end === null)) {
    throw new RouteError("Both exception times must be given, or neither");
  }
  if (start && end && start >= end) {
    throw new RouteError("Start time must be before end time");
  }
  const row = await insertRow("availability_exceptions", {
    profile_id: profileId,
    date: isoDate(body.date),
    start_time: start,
    end_time: end,
    reason: optionalText(body.reason, "Reason"),
  });
  await recordAdminAction("add_availability_exception", profileId);
  return row;
}

function suggestionCategory(value: unknown, label: string): string {
  const text = requiredText(value, label).toLowerCase();
  if (!/^[a-z0-9][a-z0-9 -]{0,39}$/.test(text)) {
    throw new RouteError(`${label} must be a simple category name`);
  }
  return text;
}

/** Admin-editable complementarity map; never a paid or per-client placement. */
export async function addComplementaryService(body: Record<string, unknown>) {
  const category = suggestionCategory(body.category, "Category");
  const suggestedCategory = suggestionCategory(
    body.suggestedCategory,
    "Suggested category",
  );
  if (category === suggestedCategory) {
    throw new RouteError("A category cannot complement itself");
  }

  const { error } = await getSupabaseAdminClient()
    .from("complementary_services")
    .upsert(
      { category, suggested_category: suggestedCategory },
      { onConflict: "category,suggested_category" },
    );
  if (error) throw new RouteError(error.message, 502);

  await recordAdminAction("add_complementary", `${category}->${suggestedCategory}`);
  return { category, suggested_category: suggestedCategory };
}

export async function removeComplementaryService(body: Record<string, unknown>) {
  const id = requiredText(body.id, "Suggestion ID");
  const { error } = await getSupabaseAdminClient()
    .from("complementary_services")
    .delete()
    .eq("id", id);
  if (error) throw new RouteError(error.message, 502);

  await recordAdminAction("remove_complementary", id);
  return { id };
}
