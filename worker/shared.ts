/// <reference types="@cloudflare/workers-types" />

export interface Env {
  DB: D1Database;
  MEDIA: R2Bucket;
  ASSETS: Fetcher;
  SESSION_SECRET?: string;
  // Only used once, to create the owner account when no staff accounts exist yet.
  ADMIN_PASSWORD?: string;
  // Resend sender configuration for the website forms.
  RESEND_API_KEY?: string;
  MAIL_FROM?: string;
  MAIL_TO?: string;
}

export type Json = Record<string, unknown>;

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
export const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
export const COVER_KEY_RE = /^covers\/[0-9a-f-]{36}\.(jpg|png|webp)$/;
export const PERSON_KEY_RE = /^people\/[0-9a-f-]{36}\.(jpg|png|webp)$/;
export const GALLERY_KEY_RE = /^gallery\/[0-9a-f-]{36}\.(jpg|png|webp)$/;
export const MEDIA_KEY_RE = /^(covers|people|gallery)\/[0-9a-f-]{36}\.(jpg|png|webp)$/;

export function json(data: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
  });
}

export function fail(message: string, status = 400) {
  return json({ error: message }, status);
}

export async function readJson(request: Request): Promise<Json | null> {
  try {
    const body = await request.json();
    return body && typeof body === "object" && !Array.isArray(body) ? (body as Json) : null;
  } catch {
    return null;
  }
}

export function str(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length <= max ? trimmed : null;
}

export async function getSetting<T>(db: D1Database, key: string): Promise<T | null> {
  const row = await db.prepare("SELECT value FROM settings WHERE key = ?").bind(key).first<{ value: string }>();
  return row ? (JSON.parse(row.value) as T) : null;
}

export async function setSetting(db: D1Database, key: string, value: unknown) {
  await db
    .prepare(
      "INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
    )
    .bind(key, JSON.stringify(value), new Date().toISOString())
    .run();
}
