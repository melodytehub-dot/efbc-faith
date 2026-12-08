/// <reference types="@cloudflare/workers-types" />

import { acknowledgeMembership, notifyMembership } from "./email";
import { fail, json, readJson, str, type Env, type Json } from "./shared";

// Membership applications from the website form (see app/membership). Answers are stored for
// the admin dashboard and emailed to the church.

export const MARITAL_STATUSES = ["Single", "Married", "Divorced", "Widowed", "Remarried"] as const;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_FAMILY = 8;
const MAX_SIGNATURE = 200_000;
const SIGNATURE_RE = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/;

export type Application = {
  fullName: string;
  dateOfBirth: string;
  homePhone: string;
  workPhone: string | null;
  cellPhone: string | null;
  address: string;
  city: string;
  postalCode: string;
  email: string | null;
  occupation: string;
  maritalStatus: (typeof MARITAL_STATUSES)[number];
  previousChurch: string | null;
  family: { name: string; relationship: string; birthdate: string | null }[];
  testimony: string;
  baptismDate: string | null;
  wishToBeBaptized: "yes" | "no" | null;
  serveInterests: string;
  signature: string; // PNG data URL drawn on the form
  signedOn: string;
};

type Parsed = { error: string; value?: undefined } | { error?: undefined; value: Application };

function optionalText(value: unknown, max: number): string | null | undefined {
  // undefined = too long; null = empty
  const text = str(value ?? "", max);
  return text === null ? undefined : text || null;
}

export function parseApplication(body: Json): Parsed {
  const need = "Please fill in every required field.";
  const fullName = str(body.fullName ?? "", 120);
  const dateOfBirth = typeof body.dateOfBirth === "string" ? body.dateOfBirth : "";
  const homePhone = str(body.homePhone ?? "", 40);
  const workPhone = optionalText(body.workPhone, 40);
  const cellPhone = optionalText(body.cellPhone, 40);
  const address = str(body.address ?? "", 200);
  const city = str(body.city ?? "", 100);
  const postalCode = str(body.postalCode ?? "", 20);
  const email = optionalText(body.email, 254);
  const occupation = str(body.occupation ?? "", 120);
  const maritalStatus = body.maritalStatus;
  const previousChurch = optionalText(body.previousChurch, 200);
  const testimony = str(body.testimony ?? "", 6000);
  const baptismDate = optionalText(body.baptismDate, 40);
  const wishToBeBaptized = body.wishToBeBaptized === "yes" || body.wishToBeBaptized === "no" ? body.wishToBeBaptized : null;
  const serveInterests = str(body.serveInterests ?? "", 1000);
  const signature = typeof body.signature === "string" ? body.signature : "";
  const signedOn = typeof body.signedOn === "string" ? body.signedOn : "";

  if (!fullName || !DATE_RE.test(dateOfBirth) || !homePhone || !address || !city || !postalCode || !occupation || !testimony || !serveInterests || !DATE_RE.test(signedOn)) {
    return { error: need };
  }
  if (!SIGNATURE_RE.test(signature) || signature.length > MAX_SIGNATURE) {
    return { error: "Please sign in the signature box." };
  }
  if (!MARITAL_STATUSES.includes(maritalStatus as never)) return { error: "Choose a marital status." };
  if (workPhone === undefined || cellPhone === undefined || previousChurch === undefined || baptismDate === undefined) {
    return { error: "One of the answers is too long." };
  }
  if (email === undefined) return { error: "That email address is too long." };
  if (email && !EMAIL_RE.test(email)) return { error: "Check the email address." };
  if (!baptismDate && !wishToBeBaptized) {
    return { error: "Tell us the date you were baptized, or whether you wish to be baptized." };
  }
  if (testimony === null || serveInterests === null) return { error: "One of the answers is too long." };

  const rows = Array.isArray(body.family) ? body.family.slice(0, MAX_FAMILY) : [];
  const family: Application["family"] = [];
  for (const item of rows) {
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    const name = str(r.name ?? "", 120);
    const relationship = str(r.relationship ?? "", 60);
    const birthdate = typeof r.birthdate === "string" && DATE_RE.test(r.birthdate) ? r.birthdate : null;
    if (name === null || relationship === null) return { error: "One of the family member entries is too long." };
    if (name || relationship || birthdate) family.push({ name, relationship, birthdate });
  }

  return {
    value: {
      fullName,
      dateOfBirth,
      homePhone,
      workPhone: workPhone || null,
      cellPhone: cellPhone || null,
      address,
      city,
      postalCode,
      email: email || null,
      occupation,
      maritalStatus: maritalStatus as Application["maritalStatus"],
      previousChurch: previousChurch || null,
      family,
      testimony,
      baptismDate: baptismDate || null,
      wishToBeBaptized,
      serveInterests,
      signature,
      signedOn,
    },
  };
}

export async function submitMembership(request: Request, env: Env): Promise<Response> {
  const body = await readJson(request);
  const parsed = body ? parseApplication(body) : { error: "Something went wrong with that request." };
  if (!parsed.value) return fail(parsed.error);
  const v = parsed.value;
  const submittedAt = new Date().toISOString();
  await env.DB.prepare(
    "INSERT INTO membership_applications (id, full_name, email, answers, submitted_at) VALUES (?, ?, ?, ?, ?)",
  )
    .bind(crypto.randomUUID(), v.fullName, v.email, JSON.stringify(v), submittedAt)
    .run();
  await Promise.all([
    notifyMembership(env, {
      fullName: v.fullName,
      email: v.email,
      homePhone: v.homePhone,
      cellPhone: v.cellPhone,
      address: v.address,
      city: v.city,
      postalCode: v.postalCode,
      dateOfBirth: v.dateOfBirth,
      maritalStatus: v.maritalStatus,
      occupation: v.occupation,
      baptismDate: v.baptismDate,
      wishToBeBaptized: v.wishToBeBaptized,
      serveInterests: v.serveInterests,
      testimony: v.testimony,
      submittedAt,
    }),
    v.email ? acknowledgeMembership(env, { fullName: v.fullName, email: v.email }) : Promise.resolve(),
  ]);
  return json({ ok: true }, 201);
}

export async function listMembership(env: Env): Promise<Response> {
  const { results } = await env.DB.prepare(
    "SELECT id, full_name, email, answers, submitted_at FROM membership_applications ORDER BY submitted_at DESC LIMIT 500",
  ).all<{ id: string; full_name: string; email: string | null; answers: string; submitted_at: string }>();
  return json({
    applications: results.map((row) => ({
      id: row.id,
      fullName: row.full_name,
      email: row.email,
      submittedAt: row.submitted_at,
      answers: JSON.parse(row.answers) as Application,
    })),
  });
}
