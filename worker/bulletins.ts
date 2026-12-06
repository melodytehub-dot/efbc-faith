/// <reference types="@cloudflare/workers-types" />

import { MAX_UPLOAD_BYTES, fail, getSetting, json, setSetting, str, type Env } from "./shared";

// Weekly PDF bulletins uploaded from the dashboard. Each slot holds one PDF at a time.

export const BULLETIN_KEY_RE = /^bulletins\/[0-9a-f-]{36}\.pdf$/;

type BulletinSlot = "sunday" | "em";
type BulletinFile = { key: string; name: string; updatedAt: string };
type BulletinSettings = Partial<Record<BulletinSlot, BulletinFile | null>>;

async function readSettings(env: Env): Promise<BulletinSettings> {
  return (await getSetting<BulletinSettings>(env.DB, "bulletins")) ?? {};
}

function publicBulletins(settings: BulletinSettings) {
  const show = (file: BulletinFile | null | undefined) =>
    file ? { name: file.name, url: `/api/media/${file.key}`, updatedAt: file.updatedAt } : null;
  return { sunday: show(settings.sunday), em: show(settings.em) };
}

export async function getPublicBulletins(env: Env): Promise<Response> {
  return json(publicBulletins(await readSettings(env)));
}

async function isPdf(file: File) {
  const head = new Uint8Array(await file.slice(0, 5).arrayBuffer());
  return String.fromCharCode(...head) === "%PDF-";
}

export async function handleBulletinAdmin(request: Request, env: Env, pathname: string, method: string) {
  if (pathname === "/api/admin/bulletins" && method === "GET") {
    return json(publicBulletins(await readSettings(env)));
  }

  const match = pathname.match(/^\/api\/admin\/bulletins\/(sunday|em)$/);
  if (!match) return null;
  const slot = match[1] as BulletinSlot;
  const settings = await readSettings(env);
  const previous = settings[slot];

  if (method === "POST") {
    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) return fail("Choose a PDF to upload.");
    if (file.size > MAX_UPLOAD_BYTES) return fail("That PDF is larger than 8 MB. Please choose a smaller one.");
    if (file.type !== "application/pdf" || !(await isPdf(file))) return fail("Please upload a PDF file.");
    const key = `bulletins/${crypto.randomUUID()}.pdf`;
    await env.MEDIA.put(key, file.stream(), { httpMetadata: { contentType: "application/pdf" } });
    const next: BulletinFile = { key, name: str(file.name, 120) || "bulletin.pdf", updatedAt: new Date().toISOString() };
    await setSetting(env.DB, "bulletins", { ...settings, [slot]: next });
    if (previous) await env.MEDIA.delete(previous.key);
    return json(publicBulletins({ ...settings, [slot]: next }), 201);
  }

  if (method === "DELETE") {
    if (previous) {
      await setSetting(env.DB, "bulletins", { ...settings, [slot]: null });
      await env.MEDIA.delete(previous.key);
    }
    return json(publicBulletins({ ...settings, [slot]: null }));
  }

  return null;
}
