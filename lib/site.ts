import { api } from "./api";

export type SiteCopy = {
  headline?: string;
  subline?: string;
  footerTitle?: string;
  footerMessage?: string;
};

export type SiteSettings = {
  logoUrl: string | null;
  logoName: string | null;
  copy: SiteCopy;
};

let pending: Promise<SiteSettings> | null = null;

// One request per page load, shared by the header, footer and home page.
export function siteSettings(): Promise<SiteSettings> {
  pending ??= api<SiteSettings>("/api/site").catch(() => {
    pending = null;
    return { logoUrl: null, logoName: null, copy: {} } satisfies SiteSettings;
  });
  return pending;
}
