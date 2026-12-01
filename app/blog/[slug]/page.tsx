import type { Metadata } from "next";
import { BlogPost } from "@/components/BlogPost";

// Articles are added from the admin dashboard after the site is built, so every article
// URL is served by one prerendered shell (see worker/index.ts) that loads the article itself.
export const dynamicParams = false;

export function generateStaticParams() {
  return [{ slug: "_" }];
}

export const metadata: Metadata = { title: "Article" };

export default function BlogArticlePage() {
  return <BlogPost />;
}
