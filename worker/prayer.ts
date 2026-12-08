/// <reference types="@cloudflare/workers-types" />

import { notifyPrayerRequest } from "./email";
import { fail, json, readJson, str, type Env } from "./shared";

// Prayer requests. Visitors submit them; the church is notified and a staff member approves
// each one before it is posted publicly.

export const PRAYER_TOPICS = [
  "Personal",
  "Family and children",
  "Health",
  "Work and school",
  "Thanksgiving",
  "Church and leaders",
  "Other",
] as const;

type PublicRow = { id: string; topic: string; request: string; requester_name: string | null; submitted_at: string };

export async function submitPrayerRequest(request: Request, env: Env): Promise<Response> {
  const body = await readJson(request);
  const topic = str(body?.topic, 60);
  const text = str(body?.request, 1000);
  const name = str(body?.name ?? "", 60);
  if (!topic || !(PRAYER_TOPICS as readonly string[]).includes(topic)) return fail("Choose a topic for your request.");
  if (!text || text.length < 10) return fail("Write your prayer request (at least 10 characters).");
  if (name === null) return fail("Please check the name.");
  const submittedAt = new Date().toISOString();
  await env.DB.prepare(
    "INSERT INTO prayer_requests (id, topic, request, requester_name, status, submitted_at) VALUES (?, ?, ?, ?, 'pending', ?)",
  )
    .bind(crypto.randomUUID(), topic, text, name || null, submittedAt)
    .run();
  await notifyPrayerRequest(env, { topic, text, name: name || null, submittedAt });
  return json({ ok: true }, 201);
}

export async function listPublicPrayers(env: Env): Promise<Response> {
  const { results } = await env.DB.prepare(
    "SELECT id, topic, request, requester_name, submitted_at FROM prayer_requests WHERE status = 'approved' ORDER BY submitted_at DESC LIMIT 100",
  ).all<PublicRow>();
  return json({
    prayers: results.map((row) => ({
      id: row.id,
      topic: row.topic,
      request: row.request,
      name: row.requester_name,
      submittedAt: row.submitted_at,
    })),
  });
}

export async function handlePrayerAdmin(request: Request, env: Env, pathname: string, method: string): Promise<Response | null> {
  if (pathname === "/api/admin/prayers" && method === "GET") {
    const { results } = await env.DB.prepare(
      "SELECT id, topic, request, requester_name, status, submitted_at FROM prayer_requests ORDER BY submitted_at DESC LIMIT 300",
    ).all<PublicRow & { status: string }>();
    return json({
      prayers: results.map((row) => ({
        id: row.id,
        topic: row.topic,
        request: row.request,
        name: row.requester_name,
        status: row.status,
        submittedAt: row.submitted_at,
      })),
    });
  }

  const match = pathname.match(/^\/api\/admin\/prayers\/([0-9a-f-]{36})$/);
  if (match && method === "PATCH") {
    const body = await readJson(request);
    const status = body?.status;
    if (status !== "approved" && status !== "pending" && status !== "hidden") return fail("Choose a valid status.");
    await env.DB.prepare("UPDATE prayer_requests SET status = ?, reviewed_at = ? WHERE id = ?")
      .bind(status, new Date().toISOString(), match[1])
      .run();
    return json({ ok: true });
  }
  if (match && method === "DELETE") {
    await env.DB.prepare("DELETE FROM prayer_requests WHERE id = ?").bind(match[1]).run();
    return json({ ok: true });
  }

  return null;
}
