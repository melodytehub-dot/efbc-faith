/// <reference types="@cloudflare/workers-types" />

import { PERSON_KEY_RE, fail, getSetting, json, readJson, setSetting, type Env, type Json } from "./shared";

// Pastor profile, ministries with their leaders, and the member directory.
// Photos are stored in R2 under people/ and removed when their item is replaced or deleted.

type MinistryRow = { id: string; name: string; photo_key: string | null; sort_order: number };
type LeaderRow = {
  id: string;
  ministry_id: string;
  name: string;
  role: string | null;
  email: string | null;
  phone: string | null;
  description: string | null;
  photo_key: string | null;
  sort_order: number;
};
type FamilyRow = { id: string; name: string; photo_key: string | null; sort_order: number };
type PastorSetting = { name: string; title: string | null; bio: string | null; photoKey: string | null };

type Parsed<T> = { ok: true; value: T; error?: undefined } | { ok: false; error: string; value?: undefined };

const ID_RE = /^[0-9a-f-]{36}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SAVE_ERROR = "Something went wrong with that change. Please try again.";

const photoUrl = (key: string | null) => (key ? `/api/media/${key}` : null);

function toLeader(row: LeaderRow) {
  return {
    id: row.id,
    name: row.name,
    role: row.role,
    email: row.email,
    phone: row.phone,
    description: row.description,
    photoKey: row.photo_key,
    photoUrl: photoUrl(row.photo_key),
  };
}

export async function getPeople(db: D1Database) {
  const [pastor, ministries, leaders, families, directory] = await Promise.all([
    getSetting<PastorSetting>(db, "pastor"),
    db.prepare("SELECT * FROM ministries ORDER BY sort_order ASC, name ASC").all<MinistryRow>(),
    db.prepare("SELECT * FROM leaders ORDER BY sort_order ASC, name ASC").all<LeaderRow>(),
    db.prepare("SELECT * FROM families ORDER BY name COLLATE NOCASE ASC").all<FamilyRow>(),
    getSetting<{ visible: boolean }>(db, "directory"),
  ]);

  const byMinistry = new Map<string, ReturnType<typeof toLeader>[]>();
  for (const row of leaders.results) {
    const list = byMinistry.get(row.ministry_id) ?? [];
    list.push(toLeader(row));
    byMinistry.set(row.ministry_id, list);
  }

  return {
    pastor: pastor
      ? { name: pastor.name, title: pastor.title, bio: pastor.bio, photoKey: pastor.photoKey, photoUrl: photoUrl(pastor.photoKey) }
      : null,
    ministries: ministries.results.map((row) => ({
      id: row.id,
      name: row.name,
      photoKey: row.photo_key,
      photoUrl: photoUrl(row.photo_key),
      leaders: byMinistry.get(row.id) ?? [],
    })),
    families: families.results.map((row) => ({
      id: row.id,
      name: row.name,
      photoKey: row.photo_key,
      photoUrl: photoUrl(row.photo_key),
    })),
    directoryVisible: directory?.visible === true,
  };
}

// What visitors see. The member directory stays empty until staff switch it on.
export async function getPublicPeople(db: D1Database) {
  const data = await getPeople(db);
  return { ...data, families: data.directoryVisible ? data.families : [] };
}

function text(body: Json, key: string, max: number, label: string, required = false): Parsed<string | null> {
  const raw = body[key];
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value) return required ? { ok: false, error: `Add ${label}.` } : { ok: true, value: null };
  if (value.length > max) return { ok: false, error: `${capitalise(label)} must be ${max} characters or fewer.` };
  return { ok: true, value };
}

function photo(body: Json): Parsed<string | null> {
  const raw = body.photoKey;
  if (raw === undefined || raw === null || raw === "") return { ok: true, value: null };
  if (typeof raw !== "string" || !PERSON_KEY_RE.test(raw)) {
    return { ok: false, error: "That photo could not be used. Upload it again." };
  }
  return { ok: true, value: raw };
}

function capitalise(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

async function nextSort(db: D1Database, table: "ministries" | "families"): Promise<number> {
  const row = await db.prepare(`SELECT COALESCE(MAX(sort_order), 0) + 1 AS next FROM ${table}`).first<{ next: number }>();
  return row?.next ?? 1;
}

async function removePhoto(env: Env, key: string | null | undefined, keep: string | null) {
  if (key && key !== keep) await env.MEDIA.delete(key);
}

async function savePastor(request: Request, env: Env): Promise<Response> {
  const body = await readJson(request);
  if (!body) return fail(SAVE_ERROR);
  const name = text(body, "name", 120, "the pastor's name", true);
  const title = text(body, "title", 120, "a title");
  const bio = text(body, "bio", 1000, "the bio");
  const photoKey = photo(body);
  for (const result of [name, title, bio, photoKey]) if (!result.ok) return fail(result.error);
  if (!name.ok || !title.ok || !bio.ok || !photoKey.ok) return fail(SAVE_ERROR);

  const previous = await getSetting<PastorSetting>(env.DB, "pastor");
  await setSetting(env.DB, "pastor", { name: name.value, title: title.value, bio: bio.value, photoKey: photoKey.value });
  await removePhoto(env, previous?.photoKey, photoKey.value);
  return json({ ok: true });
}

async function saveMinistry(request: Request, env: Env, id: string | null): Promise<Response> {
  const body = await readJson(request);
  if (!body) return fail(SAVE_ERROR);
  const name = text(body, "name", 120, "a ministry name", true);
  const photoKey = photo(body);
  if (!name.ok) return fail(name.error);
  if (!photoKey.ok) return fail(photoKey.error);
  const now = new Date().toISOString();

  if (!id) {
    const newId = crypto.randomUUID();
    const sort = await nextSort(env.DB, "ministries");
    await env.DB.prepare(
      "INSERT INTO ministries (id, name, photo_key, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
    )
      .bind(newId, name.value, photoKey.value, sort, now, now)
      .run();
    return json({ ok: true, id: newId }, 201);
  }

  const existing = await env.DB.prepare("SELECT * FROM ministries WHERE id = ?").bind(id).first<MinistryRow>();
  if (!existing) return fail("That ministry could not be found.", 404);
  await env.DB.prepare("UPDATE ministries SET name = ?, photo_key = ?, updated_at = ? WHERE id = ?")
    .bind(name.value, photoKey.value, now, id)
    .run();
  await removePhoto(env, existing.photo_key, photoKey.value);
  return json({ ok: true, id });
}

async function deleteMinistry(env: Env, id: string): Promise<Response> {
  const existing = await env.DB.prepare("SELECT * FROM ministries WHERE id = ?").bind(id).first<MinistryRow>();
  if (!existing) return fail("That ministry could not be found.", 404);
  const leaders = await env.DB.prepare("SELECT photo_key FROM leaders WHERE ministry_id = ?").bind(id).all<{ photo_key: string | null }>();
  await env.DB.prepare("DELETE FROM ministries WHERE id = ?").bind(id).run();
  for (const leader of leaders.results) await removePhoto(env, leader.photo_key, null);
  await removePhoto(env, existing.photo_key, null);
  return json({ ok: true });
}

async function saveLeader(request: Request, env: Env, id: string | null): Promise<Response> {
  const body = await readJson(request);
  if (!body) return fail(SAVE_ERROR);
  const name = text(body, "name", 120, "a name", true);
  const role = text(body, "role", 120, "the role");
  const email = text(body, "email", 254, "the email address");
  const phone = text(body, "phone", 40, "the phone number");
  const description = text(body, "description", 600, "the description");
  const photoKey = photo(body);
  const ministryId = typeof body.ministryId === "string" ? body.ministryId : "";
  for (const result of [name, role, email, phone, description, photoKey]) if (!result.ok) return fail(result.error);
  if (!name.ok || !role.ok || !email.ok || !phone.ok || !description.ok || !photoKey.ok) return fail(SAVE_ERROR);
  if (email.value && !EMAIL_RE.test(email.value)) return fail("Enter a valid email address.");
  if (!ID_RE.test(ministryId)) return fail("Choose a ministry for this leader.");
  const ministry = await env.DB.prepare("SELECT id FROM ministries WHERE id = ?").bind(ministryId).first();
  if (!ministry) return fail("Choose a ministry for this leader.");
  const now = new Date().toISOString();

  if (!id) {
    const newId = crypto.randomUUID();
    const sortRow = await env.DB.prepare(
      "SELECT COALESCE(MAX(sort_order), 0) + 1 AS next FROM leaders WHERE ministry_id = ?",
    )
      .bind(ministryId)
      .first<{ next: number }>();
    await env.DB.prepare(
      "INSERT INTO leaders (id, ministry_id, name, role, email, phone, description, photo_key, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    )
      .bind(newId, ministryId, name.value, role.value, email.value, phone.value, description.value, photoKey.value, sortRow?.next ?? 1, now, now)
      .run();
    return json({ ok: true, id: newId }, 201);
  }

  const existing = await env.DB.prepare("SELECT * FROM leaders WHERE id = ?").bind(id).first<LeaderRow>();
  if (!existing) return fail("That leader could not be found.", 404);
  await env.DB.prepare(
    "UPDATE leaders SET ministry_id = ?, name = ?, role = ?, email = ?, phone = ?, description = ?, photo_key = ?, updated_at = ? WHERE id = ?",
  )
    .bind(ministryId, name.value, role.value, email.value, phone.value, description.value, photoKey.value, now, id)
    .run();
  await removePhoto(env, existing.photo_key, photoKey.value);
  return json({ ok: true, id });
}

async function deleteLeader(env: Env, id: string): Promise<Response> {
  const existing = await env.DB.prepare("SELECT photo_key FROM leaders WHERE id = ?").bind(id).first<{ photo_key: string | null }>();
  if (!existing) return fail("That leader could not be found.", 404);
  await env.DB.prepare("DELETE FROM leaders WHERE id = ?").bind(id).run();
  await removePhoto(env, existing.photo_key, null);
  return json({ ok: true });
}

async function saveFamily(request: Request, env: Env, id: string | null): Promise<Response> {
  const body = await readJson(request);
  if (!body) return fail(SAVE_ERROR);
  const name = text(body, "name", 120, "a family name", true);
  const photoKey = photo(body);
  if (!name.ok) return fail(name.error);
  if (!photoKey.ok) return fail(photoKey.error);
  const now = new Date().toISOString();

  if (!id) {
    const newId = crypto.randomUUID();
    const sort = await nextSort(env.DB, "families");
    await env.DB.prepare(
      "INSERT INTO families (id, name, photo_key, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
    )
      .bind(newId, name.value, photoKey.value, sort, now, now)
      .run();
    return json({ ok: true, id: newId }, 201);
  }

  const existing = await env.DB.prepare("SELECT * FROM families WHERE id = ?").bind(id).first<FamilyRow>();
  if (!existing) return fail("That family could not be found.", 404);
  await env.DB.prepare("UPDATE families SET name = ?, photo_key = ?, updated_at = ? WHERE id = ?")
    .bind(name.value, photoKey.value, now, id)
    .run();
  await removePhoto(env, existing.photo_key, photoKey.value);
  return json({ ok: true, id });
}

async function deleteFamily(env: Env, id: string): Promise<Response> {
  const existing = await env.DB.prepare("SELECT photo_key FROM families WHERE id = ?").bind(id).first<{ photo_key: string | null }>();
  if (!existing) return fail("That family could not be found.", 404);
  await env.DB.prepare("DELETE FROM families WHERE id = ?").bind(id).run();
  await removePhoto(env, existing.photo_key, null);
  return json({ ok: true });
}

export async function handlePeopleAdmin(request: Request, env: Env, pathname: string, method: string): Promise<Response | null> {
  if (pathname === "/api/admin/people" && method === "GET") return json(await getPeople(env.DB));
  if (pathname === "/api/admin/directory" && method === "PUT") {
    const body = await readJson(request);
    await setSetting(env.DB, "directory", { visible: body?.visible === true });
    return json({ ok: true });
  }
  if (pathname === "/api/admin/pastor" && method === "PUT") return savePastor(request, env);
  if (pathname === "/api/admin/ministries" && method === "POST") return saveMinistry(request, env, null);
  if (pathname === "/api/admin/leaders" && method === "POST") return saveLeader(request, env, null);
  if (pathname === "/api/admin/families" && method === "POST") return saveFamily(request, env, null);

  const match = pathname.match(/^\/api\/admin\/(ministries|leaders|families)\/([0-9a-f-]{36})$/);
  if (!match || !ID_RE.test(match[2])) return null;
  const [, kind, id] = match;

  if (method === "PUT") {
    if (kind === "ministries") return saveMinistry(request, env, id);
    if (kind === "leaders") return saveLeader(request, env, id);
    return saveFamily(request, env, id);
  }
  if (method === "DELETE") {
    if (kind === "ministries") return deleteMinistry(env, id);
    if (kind === "leaders") return deleteLeader(env, id);
    return deleteFamily(env, id);
  }
  return null;
}
