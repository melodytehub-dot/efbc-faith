/// <reference types="@cloudflare/workers-types" />

import { IMAGE_TYPES, MAX_UPLOAD_BYTES, fail, getSetting, json, readJson, setSetting, str, type Env } from "./shared";

// Branding for the public site: the church logo and the main home page wording.
// Empty wording falls back to the text built into the site.

export const BRAND_KEY_RE = /^brand\/[0-9a-f-]{36}\.(jpg|png|webp)$/;

export type SiteCopy = {
  headline?: string;
  subline?: string;
  footerTitle?: string;
  footerMessage?: string;
};

export type ServiceTime = {
  id: string;
  name: string;
  day: string;
  time: string;
};

type BrandImage = { key: string; name: string; updatedAt: string };

type SiteSetting = {
  logo?: BrandImage | null;
  footerLogo?: BrandImage | null;
  copy?: SiteCopy;
  services?: ServiceTime[] | null;
};

async function readSite(env: Env): Promise<SiteSetting> {
  return (await getSetting<SiteSetting>(env.DB, "site")) ?? {};
}

function publicSite(setting: SiteSetting) {
  return {
    logoUrl: setting.logo ? `/api/media/${setting.logo.key}` : null,
    logoName: setting.logo?.name ?? null,
    footerLogoUrl: setting.footerLogo ? `/api/media/${setting.footerLogo.key}` : null,
    copy: setting.copy ?? {},
    services: setting.services ?? null,
  };
}

export async function getPublicSite(env: Env): Promise<Response> {
  return json(publicSite(await readSite(env)));
}

type BrandSlot = "logo" | "footerLogo";

async function uploadBrand(request: Request, env: Env, slot: BrandSlot) {
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return fail(slot === "logo" ? "Choose a logo to upload." : "Choose a footer logo to upload.");
  const ext = IMAGE_TYPES[file.type];
  if (!ext) return fail("Please upload a JPG, PNG, or WebP image.");
  if (file.size > MAX_UPLOAD_BYTES) return fail("That image is larger than 8 MB. Please choose a smaller one.");
  const setting = await readSite(env);
  const key = `brand/${crypto.randomUUID()}.${ext}`;
  await env.MEDIA.put(key, file.stream(), { httpMetadata: { contentType: file.type } });
  const next: SiteSetting = {
    ...setting,
    [slot]: { key, name: str(file.name, 120) || "logo", updatedAt: new Date().toISOString() },
  };
  await setSetting(env.DB, "site", next);
  const previous = setting[slot];
  if (previous) await env.MEDIA.delete(previous.key);
  return json(publicSite(next), 201);
}

async function removeBrand(env: Env, slot: BrandSlot) {
  const setting = await readSite(env);
  const current = setting[slot];
  if (!current) return json(publicSite(setting));
  const next: SiteSetting = { ...setting, [slot]: null };
  await setSetting(env.DB, "site", next);
  await env.MEDIA.delete(current.key);
  return json(publicSite(next));
}

export async function handleSiteAdmin(request: Request, env: Env, pathname: string, method: string) {
  if (pathname === "/api/admin/site" && method === "GET") {
    return json(publicSite(await readSite(env)));
  }

  if (pathname === "/api/admin/site/logo" && method === "POST") {
    return uploadBrand(request, env, "logo");
  }

  if (pathname === "/api/admin/site/logo" && method === "DELETE") {
    return removeBrand(env, "logo");
  }

  if (pathname === "/api/admin/site/footer-logo" && method === "POST") {
    return uploadBrand(request, env, "footerLogo");
  }

  if (pathname === "/api/admin/site/footer-logo" && method === "DELETE") {
    return removeBrand(env, "footerLogo");
  }

  if (pathname === "/api/admin/site/copy" && method === "PUT") {
    const body = await readJson(request);
    if (!body) return fail("Something went wrong with that request.");
    const fields: [keyof SiteCopy, number, string][] = [
      ["headline", 120, "The headline"],
      ["subline", 200, "The line under the headline"],
      ["footerTitle", 160, "The footer title"],
      ["footerMessage", 240, "The footer message"],
    ];
    const copy: SiteCopy = {};
    for (const [field, max, label] of fields) {
      const value = str(body[field] ?? "", max);
      if (value === null) return fail(`${label} is too long.`);
      if (value) copy[field] = value;
    }
    const setting = await readSite(env);
    const next: SiteSetting = { ...setting, copy };
    await setSetting(env.DB, "site", next);
    return json(publicSite(next));
  }

  if (pathname === "/api/admin/site/services" && method === "PUT") {
    const body = await readJson(request);
    if (!body || !Array.isArray(body.services)) return fail("Something went wrong with that request.");
    if (body.services.length > 20) return fail("Keep the weekly schedule to 20 services or fewer.");

    const services: ServiceTime[] = [];
    const ids = new Set<string>();
    for (const raw of body.services) {
      if (!raw || typeof raw !== "object") return fail("Something went wrong with that request.");
      const item = raw as Record<string, unknown>;
      const name = str(item.name, 80);
      const day = str(item.day ?? "", 40);
      const time = str(item.time ?? "", 60);
      if (name === null || day === null || time === null) return fail("One of the service entries is too long.");
      if (!name) return fail("Add a name for each service.");
      let id = str(item.id, 64) || "";
      if (!/^[A-Za-z0-9_-]+$/.test(id) || ids.has(id)) id = crypto.randomUUID();
      ids.add(id);
      services.push({ id, name, day, time });
    }

    const setting = await readSite(env);
    const next: SiteSetting = { ...setting, services };
    await setSetting(env.DB, "site", next);
    return json(publicSite(next));
  }

  return null;
}
