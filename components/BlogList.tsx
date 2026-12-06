"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { formatCompactDate, formatDay } from "@/lib/format";

export type PublicPost = {
  slug: string;
  title: string;
  excerpt: string | null;
  body: string;
  coverUrl: string | null;
  publishedAt: string | null;
};

export function BlogList({ preview = false }: { preview?: boolean }) {
  const [posts, setPosts] = useState<PublicPost[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    api<{ posts: PublicPost[] }>(preview ? "/api/blog?limit=3" : "/api/blog")
      .then(({ posts }) => active && setPosts(preview ? posts.slice(0, 3) : posts))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [preview]);

  if (failed) {
    return (
      <div className="empty">
        <h3>Articles could not be loaded</h3>
        <p>Please refresh the page and try again.</p>
      </div>
    );
  }

  if (!posts) return <p className="muted" role="status">Loading articles…</p>;

  if (posts.length === 0) {
    return (
      <div className="empty">
        <h3>No articles yet</h3>
        <p>New articles will appear here once they are published.</p>
      </div>
    );
  }

  return (
    <ul className={preview ? "event-grid blog-grid home-blog-list" : "event-grid blog-grid"}>
      {posts.map((post) => (
        <li key={post.slug} className="event-card blog-card">
          {/* A plain link loads each article as a full page; runtime article pages cannot load through the client router. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href={`/blog/${post.slug}/`} className="blog-link">
            {(!preview || post.coverUrl) && (
              <div className="event-cover">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={post.coverUrl ?? "/images/hero-sunrise.jpg"} alt="" loading="lazy" />
              </div>
            )}
            <div className="event-body">
              {post.publishedAt && (
                <time className="event-when" dateTime={post.publishedAt}>
                  {preview ? formatCompactDate(post.publishedAt) : formatDay(post.publishedAt)}
                </time>
              )}
              <h3>{post.title}</h3>
              {post.excerpt && <p className="event-desc">{post.excerpt}</p>}
            </div>
          </a>
        </li>
      ))}
    </ul>
  );
}
