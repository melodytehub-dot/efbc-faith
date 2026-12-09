/// <reference types="@cloudflare/workers-types" />

// Cloudflare Worker: serves the static site and a small JSON API for live stream,
// events, announcements, featured sermon, photos, staff accounts, and the admin dashboard.

import { changePassword, clearSessionCookie, currentStaff, login } from "./auth";
import { BULLETIN_KEY_RE, getPublicBulletins, handleBulletinAdmin } from "./bulletins";
import { getPublicPost, getPublicPosts, handleBlogAdmin } from "./blog";
import { listContact, submitContact } from "./contact";
import { handleGalleryAdmin, listPublicGallery } from "./gallery";
import { listMembership, submitMembership } from "./membership";
import { handleQuizQuestionsAdmin, listPublicQuizQuestions, listQuizResults, submitQuizResult } from "./quiz";
import { handlePrayerAdmin, listPublicPrayers, submitPrayerRequest } from "./prayer";
import { getPublicPeople, handlePeopleAdmin } from "./people";
import { BRAND_KEY_RE, getPublicSite, handleSiteAdmin } from "./site";
import { handleStaff } from "./staff";
import {
  COVER_KEY_RE,
  IMAGE_TYPES,
  MAX_UPLOAD_BYTES,
  MEDIA_KEY_RE,
  fail,
  getSetting,
  json,
  readJson,
  setSetting,
  str,
  type Env,
  type Json,
} from "./shared";

// ---------- Time helpers (church is in Central Time) ----------

function todayChicago(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Chicago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

const DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

// ---------- YouTube ----------

export function parseYouTubeId(input: string): string | null {
  const value = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(value)) return value;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^www\./, "").replace(/^m\./, "");
  let id: string | null = null;
  if (host === "youtu.be") {
    id = url.pathname.slice(1).split("/")[0];
  } else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (url.pathname === "/watch") id = url.searchParams.get("v");
    else {
      const m = url.pathname.match(/^\/(live|embed|shorts)\/([^/?#]+)/);
      if (m) id = m[2];
    }
  }
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

type LiveSetting = { isLive: boolean; videoId: string | null };
type AnnouncementSetting = { active: boolean; text: string; link: string | null };
type SermonSetting = { videoId: string; title: string; date: string | null } | null;

// ---------- Events ----------

type EventRow = {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string | null;
  location: string | null;
  description: string | null;
  cover_key: string | null;
  published: number;
};

function toEvent(row: EventRow) {
  return {
    id: row.id,
    title: row.title,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    location: row.location,
    description: row.description,
    coverKey: row.cover_key,
    coverUrl: row.cover_key ? `/api/media/${row.cover_key}` : null,
    published: row.published === 1,
  };
}

async function parseEventInput(body: Json) {
  const title = str(body.title, 120);
  const startsAt = typeof body.startsAt === "string" ? body.startsAt : "";
  const endsAt = typeof body.endsAt === "string" && body.endsAt ? body.endsAt : null;
  const location = str(body.location ?? "", 160);
  const description = str(body.description ?? "", 3000);
  const coverKey = typeof body.coverKey === "string" && body.coverKey ? body.coverKey : null;
  if (!title) return { error: "Add a title for the event (up to 120 characters)." };
  if (!DATETIME_RE.test(startsAt)) return { error: "Choose a start date and time." };
  if (endsAt && !DATETIME_RE.test(endsAt)) return { error: "The end time is not valid." };
  if (endsAt && endsAt < startsAt) return { error: "The end time must be after the start time." };
  if (location === null || description === null) return { error: "Location or description is too long." };
  if (coverKey && !COVER_KEY_RE.test(coverKey)) return { error: "The cover photo is not valid." };
  return {
    value: {
      title,
      startsAt,
      endsAt,
      location: location || null,
      description: description || null,
      coverKey,
      published: body.published === false ? 0 : 1,
    },
  };
}

// ---------- Routes ----------

function publicListLimit(url: URL, max: number): number {
  const limit = Number(url.searchParams.get("limit"));
  return Number.isInteger(limit) && limit > 0 ? Math.min(limit, max) : max;
}

async function handleApi(request: Request, env: Env, url: URL): Promise<Response> {
  const { pathname } = url;
  const method = request.method;
  const db = env.DB;

  // Public
  if (method === "GET" && pathname === "/api/live") {
    const live = (await getSetting<LiveSetting>(db, "live")) ?? { isLive: false, videoId: null };
    return json({ isLive: live.isLive && !!live.videoId, videoId: live.isLive ? live.videoId : null });
  }

  if (method === "GET" && pathname === "/api/announcement") {
    const a = await getSetting<AnnouncementSetting>(db, "announcement");
    return json(a && a.active && a.text ? { active: true, text: a.text, link: a.link } : { active: false });
  }

  if (method === "GET" && pathname === "/api/sermon") {
    return json({ sermon: await getSetting<SermonSetting>(db, "featured_sermon") });
  }

  if (method === "GET" && pathname === "/api/events") {
    const { results } = await db
      .prepare("SELECT * FROM events WHERE published = 1 AND starts_at >= ? ORDER BY starts_at ASC LIMIT ?")
      .bind(todayChicago(), publicListLimit(url, 60))
      .all<EventRow>();
    return json({ events: results.map(toEvent) });
  }

  if (method === "GET" && pathname === "/api/people") {
    return json(await getPublicPeople(db));
  }

  if (method === "GET" && pathname === "/api/blog") {
    return json(await getPublicPosts(db, publicListLimit(url, 100)));
  }

  if (method === "GET" && pathname === "/api/bulletins") return getPublicBulletins(env);
  if (method === "GET" && pathname === "/api/site") return getPublicSite(env);

  if (method === "GET" && pathname.startsWith("/api/blog/")) {
    const found = await getPublicPost(db, decodeURIComponent(pathname.slice("/api/blog/".length)));
    return found ? json(found) : fail("That article could not be found.", 404);
  }

  if (method === "POST" && pathname === "/api/membership") return submitMembership(request, env);
  if (method === "POST" && pathname === "/api/contact") return submitContact(request, env);
  if (method === "POST" && pathname === "/api/quiz/results") return submitQuizResult(request, env);
  if (method === "GET" && pathname === "/api/gallery") return listPublicGallery(env);
  if (method === "GET" && pathname === "/api/quiz/questions") return listPublicQuizQuestions(env);
  if (method === "POST" && pathname === "/api/prayers") return submitPrayerRequest(request, env);
  if (method === "GET" && pathname === "/api/prayers") return listPublicPrayers(env);

  if (method === "GET" && pathname.startsWith("/api/media/")) {
    const key = decodeURIComponent(pathname.slice("/api/media/".length));
    if (!MEDIA_KEY_RE.test(key) && !BULLETIN_KEY_RE.test(key) && !BRAND_KEY_RE.test(key)) return fail("Not found", 404);
    const object = await env.MEDIA.get(key);
    if (!object) return fail("Not found", 404);
    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set("etag", object.httpEtag);
    headers.set("cache-control", "public, max-age=31536000, immutable");
    return new Response(object.body, { headers });
  }

  // Sign in and out (no session needed)
  if (method === "POST" && pathname === "/api/admin/login") return login(request, env);
  if (method === "POST" && pathname === "/api/admin/logout") {
    return json({ ok: true }, 200, { "set-cookie": clearSessionCookie() });
  }

  if (!pathname.startsWith("/api/admin/")) return fail("Not found", 404);

  // Everything below needs a signed-in staff account
  const me = await currentStaff(request, env);
  if (!me) return fail("Please sign in to continue.", 401);

  if (method === "GET" && pathname === "/api/admin/session") return json({ user: me });
  if (method === "POST" && pathname === "/api/admin/password") return changePassword(request, env, me);

  // Until a new password is chosen, nothing else is available
  if (me.mustChangePassword) return fail("Choose a new password before continuing.", 403);

  // Teacher accounts only see quiz results and write quiz questions
  const teacherAllowed =
    (method === "GET" && pathname === "/api/admin/quiz-results") || pathname.startsWith("/api/admin/quiz-questions");
  if (me.role === "teacher" && !teacherAllowed) return fail("This account can only manage Bible quiz results and questions.", 403);
  if (method === "GET" && pathname === "/api/admin/quiz-results") return listQuizResults(env);
  if (pathname.startsWith("/api/admin/quiz-questions")) {
    const quizResponse = await handleQuizQuestionsAdmin(request, env, pathname, method, me.name);
    if (quizResponse) return quizResponse;
  }

  const staffResponse = await handleStaff(request, env, me, pathname, method);
  if (staffResponse) return staffResponse;

  const peopleResponse = await handlePeopleAdmin(request, env, pathname, method);
  if (peopleResponse) return peopleResponse;

  const blogResponse = await handleBlogAdmin(request, env, pathname, method);
  if (blogResponse) return blogResponse;

  if (method === "GET" && pathname === "/api/admin/membership") return listMembership(env);
  if (method === "GET" && pathname === "/api/admin/messages") return listContact(env);

  const galleryResponse = await handleGalleryAdmin(request, env, pathname, method);
  if (galleryResponse) return galleryResponse;

  const bulletinResponse = await handleBulletinAdmin(request, env, pathname, method);
  if (bulletinResponse) return bulletinResponse;

  const siteResponse = await handleSiteAdmin(request, env, pathname, method);
  if (siteResponse) return siteResponse;

  const prayerResponse = await handlePrayerAdmin(request, env, pathname, method);
  if (prayerResponse) return prayerResponse;

  // Live stream
  if (pathname === "/api/admin/live") {
    if (method === "GET") {
      const live = (await getSetting<LiveSetting>(db, "live")) ?? { isLive: false, videoId: null };
      return json(live);
    }
    if (method === "PUT") {
      const body = await readJson(request);
      if (!body) return fail("Something went wrong with that request.");
      const current = (await getSetting<LiveSetting>(db, "live")) ?? { isLive: false, videoId: null };
      let videoId = current.videoId;
      if (typeof body.youtube === "string" && body.youtube.trim()) {
        videoId = parseYouTubeId(body.youtube);
        if (!videoId) return fail("That does not look like a YouTube link. Paste the link from the video page.");
      }
      const isLive = body.isLive === true;
      if (isLive && !videoId) return fail("Paste the YouTube live link before going live.");
      const next: LiveSetting = { isLive, videoId };
      await setSetting(db, "live", next);
      return json(next);
    }
  }

  // Events
  if (pathname === "/api/admin/events" && method === "GET") {
    const { results } = await db.prepare("SELECT * FROM events ORDER BY starts_at ASC").all<EventRow>();
    return json({ events: results.map(toEvent) });
  }

  if (pathname === "/api/admin/events" && method === "POST") {
    const body = await readJson(request);
    const parsed = body ? await parseEventInput(body) : { error: "Something went wrong with that request." };
    if (!parsed.value) return fail(parsed.error!);
    const v = parsed.value;
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    await db
      .prepare(
        "INSERT INTO events (id, title, starts_at, ends_at, location, description, cover_key, published, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      )
      .bind(id, v.title, v.startsAt, v.endsAt, v.location, v.description, v.coverKey, v.published, now, now)
      .run();
    const row = await db.prepare("SELECT * FROM events WHERE id = ?").bind(id).first<EventRow>();
    return json({ event: toEvent(row!) }, 201);
  }

  const eventMatch = pathname.match(/^\/api\/admin\/events\/([0-9a-f-]{36})$/);
  if (eventMatch) {
    const id = eventMatch[1];
    const existing = await db.prepare("SELECT * FROM events WHERE id = ?").bind(id).first<EventRow>();
    if (!existing) return fail("That event could not be found.", 404);

    if (method === "PUT") {
      const body = await readJson(request);
      const parsed = body ? await parseEventInput(body) : { error: "Something went wrong with that request." };
      if (!parsed.value) return fail(parsed.error!);
      const v = parsed.value;
      await db
        .prepare(
          "UPDATE events SET title = ?, starts_at = ?, ends_at = ?, location = ?, description = ?, cover_key = ?, published = ?, updated_at = ? WHERE id = ?",
        )
        .bind(v.title, v.startsAt, v.endsAt, v.location, v.description, v.coverKey, v.published, new Date().toISOString(), id)
        .run();
      if (existing.cover_key && existing.cover_key !== v.coverKey) await env.MEDIA.delete(existing.cover_key);
      const row = await db.prepare("SELECT * FROM events WHERE id = ?").bind(id).first<EventRow>();
      return json({ event: toEvent(row!) });
    }

    if (method === "DELETE") {
      await db.prepare("DELETE FROM events WHERE id = ?").bind(id).run();
      if (existing.cover_key) await env.MEDIA.delete(existing.cover_key);
      return json({ ok: true });
    }
  }

  // Photo upload: event covers (default) or people (pastor, leaders, families)
  if (pathname === "/api/admin/media" && method === "POST") {
    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) return fail("Choose a photo to upload.");
    const ext = IMAGE_TYPES[file.type];
    if (!ext) return fail("Please upload a JPG, PNG, or WebP photo.");
    if (file.size > MAX_UPLOAD_BYTES) return fail("That photo is larger than 8 MB. Please choose a smaller one.");
    const kind = form?.get("kind");
    const folder = kind === "person" ? "people" : kind === "gallery" ? "gallery" : "covers";
    const key = `${folder}/${crypto.randomUUID()}.${ext}`;
    await env.MEDIA.put(key, file.stream(), { httpMetadata: { contentType: file.type } });
    return json({ key, url: `/api/media/${key}` }, 201);
  }

  // Announcement banner
  if (pathname === "/api/admin/announcement") {
    if (method === "GET") {
      return json((await getSetting<AnnouncementSetting>(db, "announcement")) ?? { active: false, text: "", link: null });
    }
    if (method === "PUT") {
      const body = await readJson(request);
      const text = body ? str(body.text, 240) : null;
      if (text === null) return fail("The announcement is too long (240 characters at most).");
      const link = body?.link ? str(body.link, 500) : null;
      if (link && !/^(https:\/\/|\/)/.test(link)) return fail("The link must start with https:// or /.");
      const active = body?.active === true;
      if (active && !text) return fail("Write the announcement text before showing it.");
      const next: AnnouncementSetting = { active, text: text || "", link: link || null };
      await setSetting(db, "announcement", next);
      return json(next);
    }
  }

  // Featured sermon
  if (pathname === "/api/admin/sermon") {
    if (method === "GET") {
      return json({ sermon: await getSetting<SermonSetting>(db, "featured_sermon") });
    }
    if (method === "PUT") {
      const body = await readJson(request);
      if (!body) return fail("Something went wrong with that request.");
      if (body.clear === true) {
        await db.prepare("DELETE FROM settings WHERE key = ?").bind("featured_sermon").run();
        return json({ sermon: null });
      }
      const videoId = typeof body.youtube === "string" ? parseYouTubeId(body.youtube) : null;
      if (!videoId) return fail("That does not look like a YouTube link. Paste the link from the video page.");
      const title = str(body.title, 160) || "Featured message";
      const date = typeof body.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? body.date : null;
      const sermon = { videoId, title, date };
      await setSetting(db, "featured_sermon", sermon);
      return json({ sermon });
    }
  }

  return fail("Not found", 404);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    // One canonical host: send the bare domain to www so the site has a single address.
    if (url.hostname === "efbcusa.com") {
      const target = new URL(request.url);
      target.protocol = "https:";
      target.hostname = "www.efbcusa.com";
      return Response.redirect(target.toString(), 301);
    }
    if (!url.pathname.startsWith("/api/")) {
      const response = await env.ASSETS.fetch(request);
      // Article pages are written at runtime, so every article URL shares one prerendered shell.
      if (response.status === 404 && /^\/blog\/[^/]+\/$/.test(url.pathname) && url.pathname !== "/blog/_/") {
        const shell = new URL(url);
        shell.pathname = "/blog/_/";
        return env.ASSETS.fetch(new Request(shell, request));
      }
      // Ministry groups and member profiles are managed at runtime for the same reason.
      if (response.status === 404 && /^\/ministries\/[^/]+\/[^/]+\/$/.test(url.pathname) && url.pathname !== "/ministries/_/_/") {
        const shell = new URL(url);
        shell.pathname = "/ministries/_/_/";
        return env.ASSETS.fetch(new Request(shell, request));
      }
      if (response.status === 404 && /^\/ministries\/[^/]+\/$/.test(url.pathname) && url.pathname !== "/ministries/_/") {
        const shell = new URL(url);
        shell.pathname = "/ministries/_/";
        return env.ASSETS.fetch(new Request(shell, request));
      }
      return response;
    }
    try {
      return await handleApi(request, env, url);
    } catch (err) {
      console.error("API error", err);
      return fail("Something went wrong. Please try again.", 500);
    }
  },
};
