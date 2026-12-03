/// <reference types="@cloudflare/workers-types" />

import { GALLERY_KEY_RE, fail, json, readJson, str, type Env } from "./shared";

// Gallery photos uploaded from the dashboard. Photos are grouped by album on the public page.

type GalleryRow = { id: string; photo_key: string; album: string | null; sort_order: number };

export async function listPublicGallery(env: Env): Promise<Response> {
  const { results } = await env.DB.prepare(
    "SELECT id, photo_key, album, sort_order FROM gallery_items ORDER BY album IS NULL, album COLLATE NOCASE, sort_order, created_at",
  ).all<GalleryRow>();
  const albums: { name: string | null; photos: { id: string; url: string }[] }[] = [];
  for (const row of results) {
    const name = row.album || null;
    let album = albums.find((a) => a.name === name);
    if (!album) {
      album = { name, photos: [] };
      albums.push(album);
    }
    album.photos.push({ id: row.id, url: `/api/media/${row.photo_key}` });
  }
  return json({ albums });
}

export async function handleGalleryAdmin(request: Request, env: Env, pathname: string, method: string) {
  if (pathname === "/api/admin/gallery" && method === "GET") {
    const { results } = await env.DB.prepare(
      "SELECT id, photo_key, album, sort_order FROM gallery_items ORDER BY album IS NULL, album COLLATE NOCASE, sort_order, created_at",
    ).all<GalleryRow>();
    return json({
      items: results.map((row) => ({ id: row.id, url: `/api/media/${row.photo_key}`, album: row.album })),
    });
  }

  if (pathname === "/api/admin/gallery" && method === "POST") {
    const body = await readJson(request);
    const photoKey = typeof body?.photoKey === "string" ? body.photoKey : "";
    if (!GALLERY_KEY_RE.test(photoKey)) return fail("Upload a photo first, then add it to the gallery.");
    const album = str(body?.album ?? "", 80);
    if (album === null) return fail("Album names can be up to 80 characters.");
    const now = new Date().toISOString();
    await env.DB.prepare(
      "INSERT INTO gallery_items (id, photo_key, album, sort_order, created_at) VALUES (?, ?, ?, ?, ?)",
    )
      .bind(crypto.randomUUID(), photoKey, album || null, Date.now(), now)
      .run();
    return json({ ok: true }, 201);
  }

  const match = pathname.match(/^\/api\/admin\/gallery\/([0-9a-f-]{36})$/);
  if (match && method === "DELETE") {
    const row = await env.DB.prepare("SELECT photo_key FROM gallery_items WHERE id = ?").bind(match[1]).first<{ photo_key: string }>();
    if (!row) return fail("That photo is no longer in the gallery.", 404);
    await env.DB.prepare("DELETE FROM gallery_items WHERE id = ?").bind(match[1]).run();
    await env.MEDIA.delete(row.photo_key);
    return json({ ok: true });
  }

  return null;
}
