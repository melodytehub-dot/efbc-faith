/// <reference types="@cloudflare/workers-types" />

import { acknowledgeContact, notifyContact } from "./email";
import { fail, json, readJson, str, type Env } from "./shared";

// Messages from the contact form. Each message is saved for the dashboard and emailed to the church.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function submitContact(request: Request, env: Env): Promise<Response> {
  const body = await readJson(request);
  const name = str(body?.name, 80);
  const email = str(body?.email, 254) ?? "";
  const phone = str(body?.phone ?? "", 30);
  const message = str(body?.message, 2000);
  if (!name) return fail("Please enter your name.");
  if (!EMAIL_RE.test(email)) return fail("Enter a valid email address.");
  if (phone === null) return fail("Please check the phone number.");
  if (!message) return fail("Please write a message (up to 2,000 characters).");
  const submittedAt = new Date().toISOString();
  await env.DB.prepare(
    "INSERT INTO contact_messages (id, name, email, phone, message, submitted_at) VALUES (?, ?, ?, ?, ?, ?)",
  )
    .bind(crypto.randomUUID(), name, email, phone || null, message, submittedAt)
    .run();
  await Promise.all([
    notifyContact(env, { name, email, phone: phone || null, text: message, submittedAt }),
    acknowledgeContact(env, { name, email }),
  ]);
  return json({ ok: true }, 201);
}

export async function listContact(env: Env): Promise<Response> {
  const { results } = await env.DB.prepare(
    "SELECT id, name, email, phone, message, submitted_at FROM contact_messages ORDER BY submitted_at DESC LIMIT 500",
  ).all<{ id: string; name: string; email: string; phone: string | null; message: string; submitted_at: string }>();
  return json({
    messages: results.map((row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      phone: row.phone,
      message: row.message,
      submittedAt: row.submitted_at,
    })),
  });
}
