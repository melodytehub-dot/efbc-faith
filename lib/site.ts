import { api } from "./api";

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

export type SiteSettings = {
  logoUrl: string | null;
  logoName: string | null;
  footerLogoUrl: string | null;
  copy: SiteCopy;
  services: ServiceTime[] | null;
};

// Shown until the church saves its own schedule in the admin.
export function defaultServices(): ServiceTime[] {
  return [
    { id: "sunday-service", name: "Sunday Service", day: "Sunday", time: "12:00–2:00 PM" },
    { id: "church-prayer", name: "Church Prayer", day: "Tuesday", time: "5:00 PM" },
    { id: "womens-prayer", name: "Women’s Ministry Prayer", day: "Wednesday", time: "5:00 PM" },
    { id: "em-worship", name: "E & M Worship Service", day: "Thursday", time: "5:00 PM" },
  ];
}

let pending: Promise<SiteSettings> | null = null;

// One request per page load, shared by the header, footer and home page.
export function siteSettings(): Promise<SiteSettings> {
  pending ??= api<SiteSettings>("/api/site").catch(() => {
    pending = null;
    return { logoUrl: null, logoName: null, footerLogoUrl: null, copy: {}, services: null } satisfies SiteSettings;
  });
  return pending;
}
