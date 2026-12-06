/// <reference types="@cloudflare/workers-types" />

import { COVER_KEY_RE, fail, json, readJson, str, type Env, type Json } from "./shared";

// Blog articles. Posts are written in the admin dashboard; only published posts are public.

type PostRow = {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  body: string;
  cover_key: string | null;
  published: number;
  published_at: string | null;
  updated_at: string;
};

const ID_RE = /^[0-9a-f-]{36}$/;
const SAVE_ERROR = "Something went wrong with that change. Please try again.";

function toPublic(row: PostRow) {
  return {
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    body: row.body,
    coverUrl: row.cover_key ? `/api/media/${row.cover_key}` : null,
    publishedAt: row.published_at,
  };
}

function toAdmin(row: PostRow) {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    body: row.body,
    coverKey: row.cover_key,
    coverUrl: row.cover_key ? `/api/media/${row.cover_key}` : null,
    published: row.published === 1,
    publishedAt: row.published_at,
    updatedAt: row.updated_at,
  };
}

export async function getPublicPosts(db: D1Database, limit: number) {
  const { results } = await db
    .prepare("SELECT * FROM blog_posts WHERE published = 1 ORDER BY published_at DESC LIMIT ?")
    .bind(limit)
    .all<PostRow>();
  return { posts: results.map(toPublic) };
}

export async function getPublicPost(db: D1Database, slug: string) {
  const row = await db
    .prepare("SELECT * FROM blog_posts WHERE slug = ? AND published = 1")
    .bind(slug)
    .first<PostRow>();
  return row ? { post: toPublic(row) } : null;
}

function slugify(title: string) {
  const base = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70)
    .replace(/-+$/, "");
  return base || "article";
}

async function uniqueSlug(db: D1Database, title: string, ignoreId: string | null) {
  const base = slugify(title);
  for (let n = 1; n < 100; n++) {
    const candidate = n === 1 ? base : `${base}-${n}`;
    const taken = await db.prepare("SELECT id FROM blog_posts WHERE slug = ?").bind(candidate).first<{ id: string }>();
    if (!taken || taken.id === ignoreId) return candidate;
  }
  return `${base}-${crypto.randomUUID().slice(0, 8)}`;
}

function parsePost(body: Json): { error: string; value?: undefined } | { error?: undefined; value: { title: string; excerpt: string | null; body: string; coverKey: string | null; published: boolean } } {
  const title = str(body.title ?? "", 150);
  const excerpt = str(body.excerpt ?? "", 300);
  const text = typeof body.body === "string" ? body.body.replace(/\r\n/g, "\n").trim() : null;
  const coverKey = typeof body.coverKey === "string" && body.coverKey ? body.coverKey : null;
  if (!title) return { error: "Add a title for the article (up to 150 characters)." };
  if (excerpt === null) return { error: "The short summary is too long (up to 300 characters)." };
  if (text === null || text.length === 0) return { error: "Write the article before saving." };
  if (text.length > 30000) return { error: "The article is too long. Please keep it under 30,000 characters." };
  if (coverKey && !COVER_KEY_RE.test(coverKey)) return { error: "The cover photo is not valid." };
  return {
    value: { title, excerpt: excerpt || null, body: text, coverKey, published: body.published === true },
  };
}

export async function handleBlogAdmin(request: Request, env: Env, pathname: string, method: string): Promise<Response | null> {
  const db = env.DB;

  if (pathname === "/api/admin/blog" && method === "GET") {
    const { results } = await db.prepare("SELECT * FROM blog_posts ORDER BY updated_at DESC").all<PostRow>();
    return json({ posts: results.map(toAdmin) });
  }

  if (pathname === "/api/admin/blog" && method === "POST") {
    const body = await readJson(request);
    const parsed = body ? parsePost(body) : { error: "Something went wrong with that request." };
    if (!parsed.value) return fail(parsed.error);
    const v = parsed.value;
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const slug = await uniqueSlug(db, v.title, null);
    await db
      .prepare(
        "INSERT INTO blog_posts (id, slug, title, excerpt, body, cover_key, published, published_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      )
      .bind(id, slug, v.title, v.excerpt, v.body, v.coverKey, v.published ? 1 : 0, v.published ? now : null, now, now)
      .run();
    const row = await db.prepare("SELECT * FROM blog_posts WHERE id = ?").bind(id).first<PostRow>();
    return json({ post: toAdmin(row!) }, 201);
  }

  const match = pathname.match(/^\/api\/admin\/blog\/([0-9a-f-]{36})$/);
  if (match && ID_RE.test(match[1])) {
    const id = match[1];
    const existing = await db.prepare("SELECT * FROM blog_posts WHERE id = ?").bind(id).first<PostRow>();
    if (!existing) return fail("That article could not be found.", 404);

    if (method === "PUT") {
      const body = await readJson(request);
      const parsed = body ? parsePost(body) : { error: "Something went wrong with that request." };
      if (!parsed.value) return fail(parsed.error);
      const v = parsed.value;
      const now = new Date().toISOString();
      // Keep the first publication date so the article stays in place when edited.
      const publishedAt = v.published ? existing.published_at ?? now : null;
      try {
        await db
          .prepare(
            "UPDATE blog_posts SET title = ?, excerpt = ?, body = ?, cover_key = ?, published = ?, published_at = ?, updated_at = ? WHERE id = ?",
          )
          .bind(v.title, v.excerpt, v.body, v.coverKey, v.published ? 1 : 0, publishedAt, now, id)
          .run();
      } catch {
        return fail(SAVE_ERROR, 500);
      }
      if (existing.cover_key && existing.cover_key !== v.coverKey) await env.MEDIA.delete(existing.cover_key);
      const row = await db.prepare("SELECT * FROM blog_posts WHERE id = ?").bind(id).first<PostRow>();
      return json({ post: toAdmin(row!) });
    }

    if (method === "DELETE") {
      await db.prepare("DELETE FROM blog_posts WHERE id = ?").bind(id).run();
      if (existing.cover_key) await env.MEDIA.delete(existing.cover_key);
      return json({ ok: true });
    }
  }

  return null;
}
