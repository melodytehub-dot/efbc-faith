/// <reference types="@cloudflare/workers-types" />

import { GALLERY_KEY_RE, fail, json, readJson, str, type Env } from "./shared";

// Gallery photos uploaded from the dashboard. Photos are grouped by album on the public page.

type GalleryRow = {
  id: string;
  photo_key: string;
  album: string | null;
  description: string | null;
  year: number | null;
  sort_order: number;
};

const COLUMNS = "id, photo_key, album, description, year, sort_order";

const toPhoto = (row: GalleryRow) => ({
  id: row.id,
  url: `/api/media/${row.photo_key}`,
  description: row.description,
  year: row.year,
});

export async function listPublicGallery(env: Env): Promise<Response> {
  const { results } = await env.DB.prepare(
    `SELECT ${COLUMNS} FROM gallery_items ORDER BY album IS NULL, album COLLATE NOCASE, sort_order, created_at`,
  ).all<GalleryRow>();
  const albums: { name: string | null; photos: ReturnType<typeof toPhoto>[] }[] = [];
  for (const row of results) {
    const name = row.album || null;
    let album = albums.find((a) => a.name === name);
    if (!album) {
      album = { name, photos: [] };
      albums.push(album);
    }
    album.photos.push(toPhoto(row));
  }
  return json({ albums });
}

function yearValue(raw: unknown, fallback: number): number | null {
  if (raw === undefined || raw === null || raw === "") return fallback;
  const year = Number(raw);
  return Number.isInteger(year) && year >= 1900 && year <= 2100 ? year : null;
}

export async function handleGalleryAdmin(request: Request, env: Env, pathname: string, method: string) {
  if (pathname === "/api/admin/gallery" && method === "GET") {
    const { results } = await env.DB.prepare(
      `SELECT ${COLUMNS} FROM gallery_items ORDER BY album IS NULL, album COLLATE NOCASE, sort_order, created_at`,
    ).all<GalleryRow>();
    return json({ items: results.map((row) => ({ ...toPhoto(row), album: row.album })) });
  }

  if (pathname === "/api/admin/gallery" && method === "POST") {
    const body = await readJson(request);
    const photoKey = typeof body?.photoKey === "string" ? body.photoKey : "";
    if (!GALLERY_KEY_RE.test(photoKey)) return fail("Upload a photo first, then add it to the gallery.");
    const album = str(body?.album ?? "", 80);
    if (album === null) return fail("Album names can be up to 80 characters.");
    const description = str(body?.description ?? "", 300);
    if (description === null) return fail("Photo descriptions can be up to 300 characters.");
    const year = yearValue(body?.year, new Date().getFullYear());
    if (year === null) return fail("Choose a year between 1900 and 2100.");
    const now = new Date().toISOString();
    await env.DB.prepare(
      "INSERT INTO gallery_items (id, photo_key, album, description, year, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    )
      .bind(crypto.randomUUID(), photoKey, album || null, description || null, year, Date.now(), now)
      .run();
    return json({ ok: true }, 201);
  }

  // Rename an album, move its photos into an existing one, or set the year for every photo in it.
  // An empty name is the ungrouped photos.
  if (pathname === "/api/admin/gallery/albums" && method === "PATCH") {
    const body = await readJson(request);
    const from = str(body?.from ?? "", 80);
    const to = str(body?.to ?? "", 80);
    if (from === null || to === null) return fail("Album names can be up to 80 characters.");
    const fromValue = from || null;
    const toValue = to || null;
    const year = body?.year === undefined ? null : yearValue(body.year, new Date().getFullYear());
    if (body?.year !== undefined && year === null) return fail("Choose a year between 1900 and 2100.");
    if (year !== null) {
      await env.DB.prepare("UPDATE gallery_items SET year = ? WHERE album IS ?").bind(year, fromValue).run();
    }
    if (fromValue === toValue) return json({ ok: true });
    if (toValue) {
      const clash = await env.DB.prepare("SELECT 1 FROM gallery_items WHERE album = ? LIMIT 1").bind(toValue).first();
      if (clash) return fail("There is already an album with that name. Pick another name, or move the photos into it.");
    }
    await env.DB.prepare("UPDATE gallery_items SET album = ? WHERE album IS ?").bind(toValue, fromValue).run();
    return json({ ok: true });
  }

  // Remove a whole album with its photos.
  if (pathname === "/api/admin/gallery/albums" && method === "DELETE") {
    const raw = new URL(request.url).searchParams.get("name") ?? "";
    const name = str(raw, 80);
    if (name === null) return fail("That album could not be found.", 404);
    const album = name || null;
    const { results } = await env.DB.prepare("SELECT photo_key FROM gallery_items WHERE album IS ?").bind(album).all<{ photo_key: string }>();
    if (results.length === 0) return fail("That album could not be found.", 404);
    await env.DB.prepare("DELETE FROM gallery_items WHERE album IS ?").bind(album).run();
    await Promise.all(results.map((row) => env.MEDIA.delete(row.photo_key)));
    return json({ ok: true, removed: results.length });
  }

  const match = pathname.match(/^\/api\/admin\/gallery\/([0-9a-f-]{36})$/);
  if (match && method === "PATCH") {
    const row = await env.DB.prepare("SELECT * FROM gallery_items WHERE id = ?").bind(match[1]).first<GalleryRow>();
    if (!row) return fail("That photo is no longer in the gallery.", 404);
    const body = await readJson(request);
    if (!body) return fail("Something went wrong with that request.");
    const description = body.description === undefined ? row.description : str(body.description ?? "", 300);
    if (description === null) return fail("Photo descriptions can be up to 300 characters.");
    const year = body.year === undefined ? row.year : yearValue(body.year, new Date().getFullYear());
    if (year === null) return fail("Choose a year between 1900 and 2100.");
    let album = row.album;
    if (body.album !== undefined) {
      const nextAlbum = str(body.album ?? "", 80);
      if (nextAlbum === null) return fail("Album names can be up to 80 characters.");
      album = nextAlbum || null;
    }
    await env.DB.prepare("UPDATE gallery_items SET description = ?, year = ?, album = ? WHERE id = ?")
      .bind(description || null, year, album, match[1])
      .run();
    return json({ ok: true });
  }

  if (match && method === "DELETE") {
    const row = await env.DB.prepare("SELECT photo_key FROM gallery_items WHERE id = ?").bind(match[1]).first<{ photo_key: string }>();
    if (!row) return fail("That photo is no longer in the gallery.", 404);
    await env.DB.prepare("DELETE FROM gallery_items WHERE id = ?").bind(match[1]).run();
    await env.MEDIA.delete(row.photo_key);
    return json({ ok: true });
  }

  return null;
}
