import type { MetadataRoute } from "next";

export const dynamic = "force-static";

const base = "https://www.efbcusa.com";

// Pages built at deploy time. Articles are written at runtime, so they are not listed here.
const pages: { path: string; priority: number }[] = [
  { path: "/", priority: 1 },
  { path: "/about/", priority: 0.8 },
  { path: "/live/", priority: 0.8 },
  { path: "/sermons/", priority: 0.8 },
  { path: "/events/", priority: 0.8 },
  { path: "/blog/", priority: 0.8 },
  { path: "/gallery/", priority: 0.7 },
  { path: "/prayer/", priority: 0.7 },
  { path: "/give/", priority: 0.7 },
  { path: "/ministries/", priority: 0.7 },
  { path: "/leadership/", priority: 0.7 },
  { path: "/membership/", priority: 0.6 },
  { path: "/contact/", priority: 0.6 },
  { path: "/bible/", priority: 0.6 },
  { path: "/hymns/", priority: 0.6 },
  { path: "/readings/", priority: 0.5 },
  { path: "/bible-quiz/", priority: 0.5 },
  { path: "/members/", priority: 0.5 },
  { path: "/more/", priority: 0.5 },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return pages.map(({ path, priority }) => ({
    url: `${base}${path}`,
    lastModified,
    changeFrequency: path === "/" || path === "/events/" || path === "/blog/" ? "weekly" : "monthly",
    priority,
  }));
}
