"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import { formatDay } from "@/lib/format";
import { errorText, NoticeBox, type Notice, type PanelProps } from "./AdminPanels";

// ---------- Blog ----------

type Post = {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  body: string;
  coverKey: string | null;
  coverUrl: string | null;
  published: boolean;
  publishedAt: string | null;
  updatedAt: string;
};

export function BlogPanel({ onExpired }: PanelProps) {
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [editing, setEditing] = useState<Post | "new" | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const load = useCallback(() => {
    api<{ posts: Post[] }>("/api/admin/blog")
      .then((data) => setPosts(data.posts))
      .catch((err) => setNotice({ type: "error", text: errorText(err, onExpired) }));
  }, [onExpired]);

  useEffect(() => {
    load();
  }, [load]);

  async function remove(post: Post) {
    if (!window.confirm(`Delete "${post.title}"? This cannot be undone.`)) return;
    try {
      await api(`/api/admin/blog/${post.id}`, { method: "DELETE" });
      setNotice({ type: "ok", text: "The article was deleted." });
      load();
    } catch (err) {
      setNotice({ type: "error", text: errorText(err, onExpired) });
    }
  }

  function saved(text: string) {
    setEditing(null);
    setNotice({ type: "ok", text });
    load();
  }

  return (
    <div className="admin-stack">
      <div className="admin-head">
        <h1 className="admin-title">Blog</h1>
        {editing === null && (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setEditing("new")}>
            Write article
          </button>
        )}
      </div>

      <NoticeBox notice={notice} />

      {editing !== null && (
        <PostForm
          key={editing === "new" ? "new" : editing.id}
          initial={editing === "new" ? null : editing}
          onExpired={onExpired}
          onCancel={() => setEditing(null)}
          onSaved={saved}
        />
      )}

      {posts === null && <p className="fine">Loading articles…</p>}
      {posts?.length === 0 && editing === null && (
        <div className="empty">
          <h3>No articles yet</h3>
          <p>Write an article and publish it when it is ready. It will appear on the Blog page.</p>
        </div>
      )}

      {posts && posts.length > 0 && (
        <ul className="admin-list">
          {posts.map((post) => (
            <li key={post.id} className="card admin-row">
              <div className="admin-row-main">
                <strong>{post.title}</strong>
                <span className="fine">
                  {post.published && post.publishedAt ? `Published ${formatDay(post.publishedAt)}` : `Last edited ${formatDay(post.updatedAt)}`}
                </span>
              </div>
              <span className={`pill ${post.published ? "" : "pill-muted"}`}>{post.published ? "On website" : "Draft"}</span>
              <div className="admin-row-actions">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(post)}>
                  Edit
                </button>
                <button type="button" className="btn btn-ghost btn-sm btn-danger" onClick={() => remove(post)}>
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function PostForm({
  initial,
  onExpired,
  onCancel,
  onSaved,
}: {
  initial: Post | null;
  onExpired: () => void;
  onCancel: () => void;
  onSaved: (text: string) => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [excerpt, setExcerpt] = useState(initial?.excerpt ?? "");
  const [body, setBody] = useState(initial?.body ?? "");
  const [published, setPublished] = useState(initial?.published ?? false);
  const [coverKey, setCoverKey] = useState<string | null>(initial?.coverKey ?? null);
  const [coverUrl, setCoverUrl] = useState<string | null>(initial?.coverUrl ?? null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const shownCover = preview ?? coverUrl;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      let key = coverKey;
      if (file) {
        const form = new FormData();
        form.append("file", file);
        const uploaded = await api<{ key: string }>("/api/admin/media", { form });
        key = uploaded.key;
      }
      const payload = { title, excerpt, body, coverKey: key, published };
      if (initial) {
        await api(`/api/admin/blog/${initial.id}`, { method: "PUT", body: payload });
      } else {
        await api("/api/admin/blog", { body: payload });
      }
      onSaved(published ? "Article saved. It is now on the Blog page." : "Article saved as a draft. Visitors cannot see it yet.");
    } catch (err) {
      setError(errorText(err, onExpired));
      setBusy(false);
    }
  }

  return (
    <form className="card admin-card-body admin-form" onSubmit={submit}>
      <h2 className="admin-subtitle">{initial ? "Edit article" : "New article"}</h2>

      <div className="field">
        <label htmlFor="bl-title">Title</label>
        <input id="bl-title" required maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>

      <div className="field">
        <label htmlFor="bl-excerpt">Short summary (optional)</label>
        <textarea id="bl-excerpt" rows={2} maxLength={300} value={excerpt} onChange={(e) => setExcerpt(e.target.value)} />
        <span className="fine">Shown on the Blog page under the title.</span>
      </div>

      <div className="field">
        <label htmlFor="bl-body">Article</label>
        <textarea id="bl-body" rows={16} required maxLength={30000} value={body} onChange={(e) => setBody(e.target.value)} />
        <span className="fine">Leave a blank line between paragraphs.</span>
      </div>

      <div className="field">
        <label htmlFor="bl-cover">Cover photo (optional)</label>
        {shownCover && <img className="admin-thumb" src={shownCover} alt="" />}
        <div className="btn-row">
          <input
            id="bl-cover"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
          {(shownCover || file) && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setFile(null);
                setCoverKey(null);
                setCoverUrl(null);
              }}
            >
              Remove photo
            </button>
          )}
        </div>
      </div>

      <label className="check">
        <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} />
        Show on the website
      </label>

      {error && (
        <p className="notice notice-error" role="alert">
          {error}
        </p>
      )}

      <div className="btn-row">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Saving…" : "Save article"}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
      </div>
    </form>
  );
}

// ---------- Membership applications ----------

type Application = {
  id: string;
  fullName: string;
  email: string | null;
  submittedAt: string;
  answers: {
    fullName: string;
    dateOfBirth: string;
    homePhone: string;
    workPhone: string | null;
    cellPhone: string | null;
    address: string;
    city: string;
    postalCode: string;
    email: string | null;
    occupation: string;
    maritalStatus: string;
    previousChurch: string | null;
    family: { name: string; relationship: string; birthdate: string | null }[];
    testimony: string;
    baptismDate: string | null;
    wishToBeBaptized: "yes" | "no" | null;
    serveInterests: string;
    signature: string;
    signedOn: string;
  };
};

export function MembershipPanel({ onExpired }: PanelProps) {
  const [applications, setApplications] = useState<Application[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(() => {
    api<{ applications: Application[] }>("/api/admin/membership")
      .then((data) => setApplications(data.applications))
      .catch((err) => setNotice({ type: "error", text: errorText(err, onExpired) }));
  }, [onExpired]);

  return (
    <div className="admin-stack">
      <div className="admin-head">
        <h1 className="admin-title">Membership applications</h1>
      </div>

      <NoticeBox notice={notice} />

      {applications === null && !notice && <p className="fine">Loading applications…</p>}
      {applications?.length === 0 && (
        <div className="empty">
          <h3>No applications yet</h3>
          <p>Completed membership forms from the website will appear here.</p>
        </div>
      )}

      {applications && applications.length > 0 && (
        <ul className="admin-list">
          {applications.map((item) => {
            const a = item.answers;
            const open = openId === item.id;
            const details: [string, string | null][] = [
              ["Date of birth", a.dateOfBirth && formatDay(a.dateOfBirth)],
              ["Home phone", a.homePhone],
              ["Work phone", a.workPhone],
              ["Cell phone", a.cellPhone],
              ["Email", a.email],
              ["Address", `${a.address}, ${a.city} ${a.postalCode}`],
              ["Occupation", a.occupation],
              ["Marital status", a.maritalStatus],
              ["Church previously attended", a.previousChurch],
              ["Baptized on", a.baptismDate && formatDay(a.baptismDate)],
              ["Wishes to be baptized", a.baptismDate ? null : a.wishToBeBaptized === "yes" ? "Yes" : a.wishToBeBaptized === "no" ? "No" : null],
              ["Would like to serve", a.serveInterests],
              ["Signed on", formatDay(a.signedOn)],
            ];
            const family = a.family.filter((f) => f.name || f.relationship || f.birthdate);
            return (
              <li key={item.id} className="card admin-row admin-row-stack">
                <div className="admin-row-head">
                  <div className="admin-row-main">
                    <strong>{item.fullName}</strong>
                    <span className="fine">Submitted {formatDay(item.submittedAt)}</span>
                  </div>
                  <button type="button" className="btn btn-ghost btn-sm" aria-expanded={open} onClick={() => setOpenId(open ? null : item.id)}>
                    {open ? "Hide form" : "View form"}
                  </button>
                </div>
                {open && (
                  <div className="admin-details">
                    <dl>
                      {details
                        .filter(([, value]) => value)
                        .map(([label, value]) => (
                          <div key={label}>
                            <dt>{label}</dt>
                            <dd>{value}</dd>
                          </div>
                        ))}
                    </dl>
                    <div className="admin-sig-block">
                      <p className="fine">Signature</p>
                      {a.signature && <img className="admin-sig" src={a.signature} alt={`Signature of ${item.fullName}`} />}
                    </div>
                    {family.length > 0 && (
                      <>
                        <h3 className="admin-subtitle">Family members</h3>
                        <ul className="admin-plain">
                          {family.map((f, i) => (
                            <li key={i}>
                              {[f.name, f.relationship, f.birthdate && formatDay(f.birthdate)].filter(Boolean).join(" · ")}
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                    <h3 className="admin-subtitle">Personal testimony</h3>
                    <p className="admin-prewrap">{a.testimony}</p>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
