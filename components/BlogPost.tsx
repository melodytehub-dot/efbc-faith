"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { formatDay } from "@/lib/format";
import type { PublicPost } from "@/components/BlogList";

export function BlogPost() {
  const pathname = usePathname() || "";
  const slug = pathname.split("/").filter(Boolean)[1] ?? "";
  const [post, setPost] = useState<PublicPost | null>(null);
  const [state, setState] = useState<"loading" | "missing" | "error" | "ready">("loading");

  useEffect(() => {
    let active = true;
    if (!slug || slug === "_") {
      setState("missing");
      return;
    }
    setState("loading");
    api<{ post: PublicPost }>(`/api/blog/${encodeURIComponent(slug)}`)
      .then((data) => {
        if (!active) return;
        setPost(data.post);
        document.title = `${data.post.title} | Emmanuel Farm Baptist Church`;
        setState("ready");
      })
      .catch((err) => {
        if (!active) return;
        setState(err instanceof ApiError && err.status === 404 ? "missing" : "error");
      });
    return () => {
      active = false;
    };
  }, [slug]);

  if (state === "loading") return <div className="wrap" aria-busy="true" style={{ minHeight: "50vh" }} />;

  if (state !== "ready" || !post) {
    return (
      <div className="wrap">
        <div className="empty" style={{ marginTop: 48 }}>
          <h3>{state === "error" ? "This article could not be loaded" : "This article is not available"}</h3>
          <p>
            <Link href="/blog/">Back to the blog</Link>
          </p>
        </div>
      </div>
    );
  }

  const paragraphs = post.body.split(/\n\s*\n/).filter((p) => p.trim());

  return (
    <article className="wrap blog-article">
      <p className="blog-back">
        <Link href="/blog/">All articles</Link>
      </p>
      <header className="page-head">
        {post.publishedAt && <p className="event-when">{formatDay(post.publishedAt)}</p>}
        <h1>{post.title}</h1>
        {post.excerpt && <p className="lede">{post.excerpt}</p>}
      </header>
      {post.coverUrl && (
        <div className="blog-cover">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={post.coverUrl} alt="" />
        </div>
      )}
      <div className="blog-body">
        {paragraphs.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
    </article>
  );
}
