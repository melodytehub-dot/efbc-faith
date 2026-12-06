"use client";

import { useEffect, useState } from "react";
import { Icon } from "./Icon";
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

function readingMinutes(body: string) {
  const words = body.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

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
    <ul className={preview ? "blog-grid home-blog-list" : "blog-grid is-index"}>
      {posts.map((post, index) => (
        <li key={post.slug} className={`blog-card${!preview && index === 0 ? " is-featured" : ""}`}>
          {/* A plain link loads each article as a full page; runtime article pages cannot load through the client router. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href={`/blog/${post.slug}/`} className="blog-link">
            <div className="blog-thumb">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={post.coverUrl ?? "/images/hero-sunrise.jpg"} alt="" loading="lazy" />
              {post.publishedAt && !preview && (
                <time className="blog-date" dateTime={post.publishedAt}>
                  {formatDay(post.publishedAt)}
                </time>
              )}
            </div>
            <div className="blog-body-text">
              <p className="blog-meta">
                {post.publishedAt && <span>{preview ? formatCompactDate(post.publishedAt) : formatDay(post.publishedAt)}</span>}
                {post.publishedAt && <span aria-hidden="true">·</span>}
                <span>{readingMinutes(post.body)} min read</span>
              </p>
              <h3>{post.title}</h3>
              {post.excerpt && <p className="blog-excerpt">{post.excerpt}</p>}
              <span className="blog-more">
                Read article <Icon name="arrow-right" />
              </span>
            </div>
          </a>
        </li>
      ))}
    </ul>
  );
}
