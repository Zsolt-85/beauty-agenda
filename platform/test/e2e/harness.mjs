// Self-contained runtime for the provider-onboarding e2e test.
//
// There is no Supabase CLI/Docker in this environment, so this harness serves
// the two halves of the real stack in one process:
//   1. a small PostgREST-shaped HTTP stub on SUPABASE_MOCK_PORT that enforces
//      the public/service-role boundary and keeps rows in memory;
//   2. the real Next.js dev server on PORT, pointed at that stub.
// The browser still talks to Next over HTTP and Next still talks to Supabase
// through @supabase/ssr / @supabase/supabase-js — only Postgres is substituted.
// Schema/RLS SQL itself is covered by test/schema.test.ts.

import http from "node:http";
import { randomUUID } from "node:crypto";
import next from "next";

const PORT = Number(process.env.E2E_PORT ?? 3100);
const MOCK_PORT = 54321;
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "e2e-anon-key";
const SERVICE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ?? "e2e-service-role-key";
const ADMIN_SECRET = process.env.ADMIN_SECRET ?? "e2e-admin-secret";
const LINK_SECRET = process.env.LINK_SECRET ?? "e2e-link-secret";

const DAY_MS = 24 * 60 * 60 * 1000;
const PUBLIC_TABLES = new Set([
  "profiles",
  "services",
  "availability_rules",
  "availability_exceptions",
  // The migration grants anon read on both of these (0001_init.sql), so the
  // stub must too: the public profile page renders reviews and the
  // complementarity map through the anon server client.
  "reviews",
  "complementary_services",
]);
const ALLOWED_TABLES = new Set([
  ...PUBLIC_TABLES,
  "admin_actions",
  "clients",
  "bookings",
  "reviews",
  "referral_credits",
  "complementary_services",
  "provider_access_codes",
]);

// Test-only control for the "failure after the status claim, before commit"
// scenario. The SQL function has no exception block, so a failure rolls the
// whole call back; the stub stages mutations and applies them only on success.
let failCompleteNext = false;

/** @type {Map<string, Array<Record<string, unknown>>>} */
const rowsByTable = new Map();
function table(name) {
  if (!rowsByTable.has(name)) rowsByTable.set(name, []);
  return rowsByTable.get(name);
}

function isoIn(days) {
  return new Date(Date.now() + days * DAY_MS).toISOString();
}

// A seeded active provider proves the public catalog path works before the
// test registers anything. Task 1's seed.sql is the production equivalent.
// Mirrors supabase/seed.sql: two active providers, one service and one
// availability rule each, plus the default complementarity map.
const SEEDED_AT = new Date().toISOString();

// Mirrors the `brochure` JSONB seeded for Maya in supabase/seed.sql (0004).
const MAYA_BROCHURE = {
  hero: {
    kicker: "Masaj, reechilibrare și reîncărcare",
    heading: ["Lasă grijile la ușă.", "Redescoperă liniștea."],
    sub: "Masaje personalizate pentru relaxare, refacere și echilibru. Fiecare ședință este adaptată stării tale de moment.",
    chips: [
      "Pe bază de programare",
      "Ședințe individuale",
      "Tehnici adaptate momentului",
    ],
  },
  about: {
    title: "Despre Maya",
    closing:
      "Atingeri conștiente, fără grabă — fiecare ședință pornește de la starea ta de moment.",
  },
  legacyNote: "Mesaje reale de la cliente",
  legacyTestimonials: [
    {
      author: "Clientă",
      date: "20.10.2026",
      service: "Masaj terapeutic",
      text: "„Ma simt foarte bine, ma simt ca noua. Am venit cu dureri de spate care m-au lasat fara aer si nu puteam sa merg, iar cand am plecat dupa masajul terapeutic a fost exact ce aveam nevoie — ferm, profesionist, dar in acelasi timp foarte atent. Iti multumesc inca o data pt tot!”",
    },
    {
      author: "Clientă",
      date: "13.10.2026",
      service: "Masaj facial japonez (Kobido)",
      text: "„Bună, Maya! Perfect, am notat pentru marți la ora stabilită. Să știi că m-am simțit extraordinar data trecută! Chiar m-au complimentat cunoștințele că radiez după masajul tău. Abia aștept să revin! O zi frumoasă!”",
    },
    {
      author: "Clientă",
      date: "20.10.2026",
      service: "Masaj terapeutic",
      text: "„Itu multumesc inca o data — ai un dar rar. Maini minunate, simti exact unde e tensiunea si o alungi cu blandete.”",
    },
  ],
};

// Seed fixtures are restored by `/__e2e/reset`, so date-dependent slot supply
// is identical for every test that books.
function seedFixtures() {
  rowsByTable.clear();
table("profiles").push(
  {
    id: "a0000000-0000-4000-8000-000000000001",
    slug: "restore-by-maya",
    owner_name: "Maya",
    business_name: "Restore by Maya",
    phone_e164: "+40770441923",
    category: "massage",
    city: "Oradea",
    description:
      "Masaj terapeutic și de relaxare, cu accent pe lucrul cu țesuturile profunde.",
    brochure: MAYA_BROCHURE,
    proof_url: null,
    status: "active",
    trial_ends_at: isoIn(30),
    pro_access_until: isoIn(7),
    address: null,
    legal_name: null,
    contact: {},
    created_at: SEEDED_AT,
  },
  {
    id: "a0000000-0000-4000-8000-000000000002",
    slug: "nails-by-andreea",
    owner_name: "Andreea",
    business_name: "Nails by Andreea",
    phone_e164: "+40740111222",
    category: "nails",
    city: "Oradea",
    description: "Manichiură și pedichiură cu gel, construcție și nail art.",
    proof_url: null,
    status: "active",
    trial_ends_at: isoIn(30),
    pro_access_until: isoIn(7),
    address: null,
    legal_name: null,
    contact: {},
    created_at: SEEDED_AT,
  },
);

table("services").push(
  {
    id: "b0000000-0000-4000-8000-000000000001",
    profile_id: "a0000000-0000-4000-8000-000000000001",
    name: "Masaj de relaxare",
    description: "Detensionare blândă, respirație, liniștire generală.",
    duration_min: 60,
    price_display: "180 lei",
    active: true,
  },
  {
    id: "b0000000-0000-4000-8000-000000000002",
    profile_id: "a0000000-0000-4000-8000-000000000002",
    name: "Manichiură cu gel",
    description: "Manichiură cu gel, inclusiv pregătirea unghiei.",
    duration_min: 90,
    price_display: "140 lei",
    active: true,
  },
  {
    id: "b0000000-0000-4000-8000-000000000003",
    profile_id: "a0000000-0000-4000-8000-000000000001",
    name: "Masaj terapeutic",
    description: "Lucru profund pe spate, cervical, lombar, picioare.",
    duration_min: 60,
    price_display: "140 lei",
    active: true,
  },
  {
    id: "b0000000-0000-4000-8000-000000000004",
    profile_id: "a0000000-0000-4000-8000-000000000001",
    name: "Reflexoterapie",
    description: "Stimularea punctelor din talpă pentru echilibru.",
    duration_min: 60,
    price_display: "100 lei",
    active: true,
  },
  {
    id: "b0000000-0000-4000-8000-000000000005",
    profile_id: "a0000000-0000-4000-8000-000000000001",
    name: "Anticelulitic manual",
    description: "Tehnici manuale ferme pentru tonus și fermitate.",
    duration_min: 60,
    price_display: "120 lei",
    active: true,
  },
  {
    id: "b0000000-0000-4000-8000-000000000006",
    profile_id: "a0000000-0000-4000-8000-000000000001",
    name: "Facial japonez",
    description: "Lifting natural, drenaj, glow.",
    duration_min: 60,
    price_display: "100 lei",
    active: true,
  },
  {
    id: "b0000000-0000-4000-8000-000000000007",
    profile_id: "a0000000-0000-4000-8000-000000000002",
    name: "Nail art",
    description: "Design și nail art, conform preferințelor clientei.",
    duration_min: 90,
    price_display: "Se confirmă la programare",
    active: true,
  },
);

table("availability_rules").push(
  {
    id: "c0000000-0000-4000-8000-000000000001",
    profile_id: "a0000000-0000-4000-8000-000000000001",
    weekday: 1,
    start_time: "10:00",
    end_time: "18:00",
    slot_minutes: 60,
  },
  {
    id: "c0000000-0000-4000-8000-000000000002",
    profile_id: "a0000000-0000-4000-8000-000000000002",
    weekday: 2,
    start_time: "10:00",
    end_time: "18:00",
    slot_minutes: 90,
  },
);

table("complementary_services").push(
  { category: "massage", suggested_category: "facial" },
  { category: "massage", suggested_category: "reflexology" },
  { category: "massage", suggested_category: "physiotherapy" },
  { category: "massage", suggested_category: "nails" },
  { category: "nails", suggested_category: "massage" },
  { category: "nails", suggested_category: "facial" },
  { category: "nails", suggested_category: "brows" },
);
}
seedFixtures();

function send(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(payload),
    "access-control-allow-origin": "*",
  });
  res.end(payload);
}

function requestKey(req) {
  const auth = req.headers.authorization;
  if (typeof auth === "string" && auth.startsWith("Bearer ")) {
    return auth.slice("Bearer ".length);
  }
  return typeof req.headers.apikey === "string" ? req.headers.apikey : "";
}

function caller(req) {
  const key = requestKey(req);
  if (key === SERVICE_KEY) return "service";
  if (key === ANON_KEY) return "anon";
  return "none";
}

function filtersOf(url) {
  const ignored = new Set(["select", "order", "limit", "offset"]);
  const filters = [];
  for (const [key, value] of url.searchParams) {
    if (ignored.has(key)) continue;
    if (!String(value).startsWith("eq.")) continue;
    filters.push([key, String(value).slice(3)]);
  }
  return filters;
}

function matches(row, filters) {
  return filters.every(([key, value]) => String(row[key]) === value);
}

function wantsSingle(req) {
  return String(req.headers.accept ?? "").includes("vnd.pgrst.object+json");
}

// 0001_init.sql's partial unique index bookings_active_slot_idx. Checked at
// insert time with no await in between, so two concurrent POSTs cannot both win.
function activeBookingAt(profileId, startAt, except = null) {
  return table("bookings").find(
    (row) =>
      row !== except &&
      row.status !== "cancelled" &&
      row.profile_id === profileId &&
      row.start_at === startAt,
  );
}

function uniqueViolation(res) {
  send(res, 409, {
    code: "23505",
    message: 'duplicate key value violates unique constraint "bookings_active_slot_idx"',
    details: "Key (profile_id, start_at) already exists.",
  });
}

function respond(res, status, rows, req) {
  if (wantsSingle(req)) {
    if (!rows.length) {
      send(res, 406, { message: "The result contains no rows" });
      return;
    }
    send(res, status, rows[0]);
    return;
  }
  send(res, status, rows);
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function publicVisible(name, row) {
  if (name === "profiles") return row.status === "active";
  if (name === "reviews" || name === "complementary_services") return true;
  if (!PUBLIC_TABLES.has(name)) return false;
  const owner = table("profiles").find((p) => p.id === row.profile_id);
  return owner?.status === "active" && row.active !== false;
}

async function handleRest(req, res, url) {
  const name = url.pathname.split("/")[3];
  if (!ALLOWED_TABLES.has(name)) {
    send(res, 404, { message: `Unknown table ${name}` });
    return;
  }
  const role = caller(req);
  if (role === "none") {
    send(res, 401, { message: "Missing or invalid API key" });
    return;
  }

  if (req.method === "GET") {
    let rows = table(name).filter((row) => matches(row, filtersOf(url)));
    if (role === "anon") rows = rows.filter((row) => publicVisible(name, row));
    const select = url.searchParams.get("select");
    if (select && select.trim() !== "*") {
      const columns = select.split(",").map((c) => c.trim()).filter(Boolean);
      if (!columns.includes("*")) {
        rows = rows.map((row) => Object.fromEntries(columns.map((c) => [c, row[c]])));
      }
    }
    respond(res, 200, rows, req);
    return;
  }

  if (req.method === "POST") {
    const body = await readBody(req);
    const incoming = Array.isArray(body) ? body : [body];
    if (
      role === "anon" &&
      (name !== "profiles" || incoming.some((row) => row.status !== "pending"))
    ) {
      send(res, 401, { message: "RLS: operation not permitted" });
      return;
    }
    if (
      name === "bookings" &&
      incoming.some(
        (row) =>
          row.status !== "cancelled" && activeBookingAt(row.profile_id, row.start_at),
      )
    ) {
      uniqueViolation(res);
      return;
    }
    const inserted = incoming.map((row) => ({
      id: randomUUID(),
      created_at: new Date().toISOString(),
      ...row,
    }));
    table(name).push(...inserted);
    respond(res, 201, inserted, req);
    return;
  }

  if (req.method === "PATCH") {
    if (role !== "service") {
      send(res, 401, { message: "RLS: writes require the service role" });
      return;
    }
    const patch = await readBody(req);
    const updated = [];
    for (const row of table(name)) {
      if (!matches(row, filtersOf(url))) continue;
      Object.assign(row, patch);
      updated.push(row);
    }
    respond(res, 200, updated, req);
    return;
  }

  if (req.method === "DELETE") {
    if (role !== "service") {
      send(res, 401, { message: "RLS: writes require the service role" });
      return;
    }
    const filters = filtersOf(url);
    rowsByTable.set(
      name,
      table(name).filter((row) => !matches(row, filters)),
    );
    respond(res, 200, [], req);
    return;
  }

  send(res, 405, { message: `Unsupported method ${req.method}` });
}

function monthsBeforeMs(instantMs, months) {
  const date = new Date(instantMs);
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() - months);
  const lastDay = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
  ).getUTCDate();
  date.setUTCDate(Math.min(day, lastDay));
  return date.getTime();
}

/**
 * Stub of migration 0003's complete_booking function: claim + cap check +
 * credit insert, all applied together or not at all. Node's single-threaded
 * request loop plays the role of the Postgres advisory lock for the test.
 */
function handleCompleteRpc(res, p) {
  const id = String(p.p_booking_id);
  const completedAt = String(p.p_completed_at);
  const rowOf = (status, completed, creditPosted, now, reason) => ({
    booking_id: id,
    status,
    completed_at: completed,
    credit_posted: creditPosted,
    completed_now: now,
    reason,
  });

  const booking = table("bookings").find((row) => row.id === id);
  if (!booking) {
    send(res, 200, [rowOf("missing", null, false, false, "booking not found")]);
    return;
  }
  if (booking.status !== "confirmed") {
    send(res, 200, [
      rowOf(booking.status, booking.completed_at, false, false, "not confirmed"),
    ]);
    return;
  }

  const completedMs = Date.parse(completedAt);
  const client = table("clients").find((row) => row.id === booking.client_id);
  let creditRow = null;
  if (
    client?.origin_profile_id &&
    booking.profile_id !== client.origin_profile_id &&
    client.attributed_at
  ) {
    const attributedMs = Date.parse(client.attributed_at);
    const inWindow =
      attributedMs <= completedMs && completedMs <= attributedMs + 30 * DAY_MS;
    const cutoff = monthsBeforeMs(completedMs, 12);
    const alreadyCredited = table("referral_credits").some(
      (credit) =>
        credit.client_id === client.id &&
        credit.origin_profile_id === client.origin_profile_id &&
        credit.voided === false &&
        Date.parse(credit.created_at) >= cutoff &&
        Date.parse(credit.created_at) <= completedMs,
    );
    if (inWindow && !alreadyCredited) {
      creditRow = {
        client_id: client.id,
        origin_profile_id: client.origin_profile_id,
        booked_profile_id: booking.profile_id,
        booking_id: booking.id,
        amount_usd: 5,
        // Mirrors migration 0003: the ledger row is stamped with p_completed_at,
        // not the insert's wall-clock now(). A cron sweep passes the same
        // instant to every booking, so the next cap check sees this row.
        created_at: completedAt,
        voided: false,
      };
    }
  }

  // Simulated failure after the claim is staged but before the transaction
  // commits: no mutation is applied, so a retry can still claim the booking.
  if (failCompleteNext) {
    failCompleteNext = false;
    send(res, 500, { code: "P0001", message: "injected post-claim failure" });
    return;
  }

  booking.status = "completed";
  booking.completed_at = completedAt;
  if (creditRow) table("referral_credits").push({ id: randomUUID(), ...creditRow });
  send(res, 200, [
    rowOf("completed", completedAt, creditRow !== null, true, creditRow ? "credit posted" : "no credit"),
  ]);
}

// The server-side booking route calls these Postgres functions through PostgREST.
// The stub mirrors their single-transaction behaviour in memory.
async function handleRpc(req, res, url) {
  const name = url.pathname.split("/").pop();
  if (name !== "create_booking" && name !== "complete_booking") {
    send(res, 404, { message: `Unknown function ${name}` });
    return;
  }
  if (caller(req) !== "service") {
    send(res, 401, { message: "function writes require the service role" });
    return;
  }
  if (req.method !== "POST") {
    send(res, 405, { message: `Unsupported method ${req.method}` });
    return;
  }

  const p = await readBody(req);
  if (name === "complete_booking") {
    handleCompleteRpc(res, p);
    return;
  }

  const profile = table("profiles").find((row) => row.id === p.p_profile_id);
  if (!profile || profile.status !== "active") {
    send(res, 400, { code: "23514", message: "profile is not bookable" });
    return;
  }
  const service = table("services").find(
    (row) => row.id === p.p_service_id && row.profile_id === p.p_profile_id,
  );
  if (!service || service.active === false) {
    send(res, 400, { code: "23514", message: "service is not bookable for this provider" });
    return;
  }
  const startAt = String(p.p_start_at);
  const endAt = String(p.p_end_at);
  if (!(Date.parse(endAt) > Date.parse(startAt))) {
    send(res, 400, { code: "23514", message: "booking end must be after its start" });
    return;
  }

  const old = p.p_replace_booking_id
    ? table("bookings").find((row) => row.id === p.p_replace_booking_id)
    : null;
  if (p.p_replace_booking_id && !old) {
    send(res, 404, { code: "23503", message: "booking to reschedule was not found" });
    return;
  }
  if (old && old.status !== "confirmed") {
    send(res, 409, { code: "23514", message: "only confirmed bookings can be rescheduled" });
    return;
  }

  if (activeBookingAt(p.p_profile_id, startAt, old)) {
    uniqueViolation(res);
    return;
  }

  let client = table("clients").find((row) => row.phone_e164 === p.p_phone_e164);
  if (client && old && old.client_id !== client.id) {
    send(res, 403, { code: "42501", message: "booking identity cannot be changed" });
    return;
  }
  if (!client) {
    // Insert-only upsert: an existing client's email, locale and attribution
    // are never changed by a booking request (mirrors 0002_create_booking.sql).
    client = {
      id: randomUUID(),
      created_at: new Date().toISOString(),
      phone_e164: p.p_phone_e164,
      email: p.p_email ?? null,
      locale: p.p_locale ?? "ro",
      origin_profile_id: p.p_origin_profile_id ?? null,
      attributed_at: p.p_origin_profile_id ? new Date().toISOString() : null,
    };
    table("clients").push(client);
  }

  if (old) old.status = "cancelled";
  const booking = {
    id: randomUUID(),
    created_at: new Date().toISOString(),
    client_id: client.id,
    profile_id: p.p_profile_id,
    service_id: p.p_service_id,
    start_at: startAt,
    end_at: endAt,
    status: "confirmed",
    completed_at: null,
  };
  table("bookings").push(booking);
  send(res, 201, [{ client_id: client.id, booking_id: booking.id }]);
}

async function handleControl(req, res) {
  const body = await readBody(req);
  if (body.failCompleteNext === true) failCompleteNext = true;
  if (body.resetFailCompleteNext === true) failCompleteNext = false;
  send(res, 200, { failCompleteNext });
}

const mock = http.createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://127.0.0.1");
  if (url.pathname === "/__e2e/reset") {
    seedFixtures();
    failCompleteNext = false;
    send(res, 200, { reset: true });
    return;
  }
  if (url.pathname === "/__e2e/control") {
    handleControl(req, res).catch((error) => {
      send(res, 500, { message: String(error) });
    });
    return;
  }
  if (url.pathname.startsWith("/rest/v1/rpc/")) {
    handleRpc(req, res, url).catch((error) => {
      send(res, 500, { message: String(error) });
    });
    return;
  }
  if (url.pathname.startsWith("/rest/v1/")) {
    handleRest(req, res, url).catch((error) => {
      send(res, 500, { message: String(error) });
    });
    return;
  }
  if (url.pathname.startsWith("/rpc/")) {
    handleRpc(req, res, url).catch((error) => {
      send(res, 500, { message: String(error) });
    });
    return;
  }
  send(res, 404, { message: "Not found" });
});

await new Promise((resolve) => mock.listen(MOCK_PORT, "127.0.0.1", resolve));
console.log(`[e2e] Supabase stub listening on ${MOCK_PORT}`);

// The secret must never reach the browser. It is only used by the harness's
// Next process and sent by the test as an x-admin-secret header.
process.env.ADMIN_SECRET ??= ADMIN_SECRET;
process.env.LINK_SECRET ??= LINK_SECRET;

const app = next({ dev: true, dir: process.cwd() });
await app.prepare();
const handler = app.getRequestHandler();
const server = http.createServer((req, res) => {
  // Playwright's webServer readiness probe needs a 200 even before any page
  // exists (the RED run happens before /register and / are implemented).
  if (req.url === "/__e2e_ready") {
    res.writeHead(200, { "content-type": "text/plain" });
    res.end("ok");
    return;
  }
  return handler(req, res);
});
await new Promise((resolve) => server.listen(PORT, "127.0.0.1", resolve));
console.log(`[e2e] Next listening on ${PORT}`);

let closing = false;
function shutdown() {
  if (closing) return;
  closing = true;
  server.close();
  mock.close();
  setTimeout(() => process.exit(0), 50).unref();
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
