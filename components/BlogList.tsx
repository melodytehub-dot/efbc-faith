"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { formatDay } from "@/lib/format";

export type PublicPost = {
  slug: string;
  title: string;
  excerpt: string | null;
  body: string;
  coverUrl: string | null;
  publishedAt: string | null;
};

export function BlogList() {
  const [posts, setPosts] = useState<PublicPost[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    api<{ posts: PublicPost[] }>("/api/blog")
      .then((data) => active && setPosts(data.posts))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, []);

  if (failed) {
    return (
      <div className="empty">
        <h3>Articles could not be loaded</h3>
        <p>Please refresh the page and try again.</p>
      </div>
    );
  }

  if (!posts) return <div className="event-grid" aria-busy="true" />;

  if (posts.length === 0) {
    return (
      <div className="empty">
        <h3>No articles yet</h3>
        <p>New articles will appear here once they are published.</p>
      </div>
    );
  }

  return (
    <ul className="event-grid blog-grid">
      {posts.map((post) => (
        <li key={post.slug} className="event-card blog-card">
          {/* A plain link loads each article as a full page; runtime article pages cannot load through the client router. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href={`/blog/${post.slug}/`} className="blog-link">
            <div className="event-cover">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={post.coverUrl ?? "/images/hero-sunrise.jpg"} alt="" loading="lazy" />
            </div>
            <div className="event-body">
              {post.publishedAt && <p className="event-when">{formatDay(post.publishedAt)}</p>}
              <h3>{post.title}</h3>
              {post.excerpt && <p className="event-desc">{post.excerpt}</p>}
            </div>
          </a>
        </li>
      ))}
    </ul>
  );
}
