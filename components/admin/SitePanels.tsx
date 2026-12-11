"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import { formatWhen } from "@/lib/format";
import { defaultServices, type ServiceTime, type SiteSettings } from "@/lib/site";
import { errorText, NoticeBox, type Notice, type PanelProps } from "./AdminPanels";

// ---------- Contact messages ----------

type Message = { id: string; name: string; email: string; phone: string | null; message: string; submittedAt: string };

export function MessagesPanel({ onExpired }: PanelProps) {
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(() => {
    api<{ messages: Message[] }>("/api/admin/messages")
      .then((data) => setMessages(data.messages))
      .catch((err) => setNotice({ type: "error", text: errorText(err, onExpired) }));
  }, [onExpired]);

  return (
    <div className="admin-stack">
      <div className="admin-head">
        <h1 className="admin-title">Contact messages</h1>
      </div>

      <NoticeBox notice={notice} />

      {messages === null && !notice && <p className="fine">Loading messages…</p>}
      {messages?.length === 0 && (
        <div className="empty">
          <h3>No messages yet</h3>
          <p>Messages sent from the contact page will appear here.</p>
        </div>
      )}

      {messages && messages.length > 0 && (
        <ul className="admin-list">
          {messages.map((item) => (
            <li key={item.id} className="card admin-row">
              <div className="admin-row-main">
                <strong>{item.name}</strong>
                <span className="fine">
                  {item.email}
                  {item.phone ? ` · ${item.phone}` : ""}
                </span>
                <span className="fine">{formatWhen(item.submittedAt)}</span>
                <p style={{ whiteSpace: "pre-wrap", marginTop: 8 }}>{item.message}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ---------- Prayer requests ----------

type PrayerStatus = "pending" | "approved" | "hidden";
type PrayerRequest = {
  id: string;
  topic: string;
  request: string;
  name: string | null;
  status: PrayerStatus;
  submittedAt: string;
};

const statusLabel: Record<PrayerStatus, string> = {
  pending: "Waiting for review",
  approved: "Posted",
  hidden: "Hidden",
};

export function PrayersPanel({ onExpired }: PanelProps) {
  const [prayers, setPrayers] = useState<PrayerRequest[] | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(() => {
    api<{ prayers: PrayerRequest[] }>("/api/admin/prayers")
      .then((data) => setPrayers(data.prayers))
      .catch((err) => setNotice({ type: "error", text: errorText(err, onExpired) }));
  }, [onExpired]);

  useEffect(() => {
    load();
  }, [load]);

  async function setStatus(item: PrayerRequest, status: PrayerStatus) {
    setBusyId(item.id);
    setNotice(null);
    try {
      await api(`/api/admin/prayers/${item.id}`, { method: "PATCH", body: { status } });
      load();
    } catch (err) {
      setNotice({ type: "error", text: errorText(err, onExpired) });
    } finally {
      setBusyId(null);
    }
  }

  async function remove(item: PrayerRequest) {
    if (!window.confirm("Delete this prayer request? This cannot be undone.")) return;
    setBusyId(item.id);
    setNotice(null);
    try {
      await api(`/api/admin/prayers/${item.id}`, { method: "DELETE" });
      load();
    } catch (err) {
      setNotice({ type: "error", text: errorText(err, onExpired) });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="admin-stack">
      <div className="admin-head">
        <h1 className="admin-title">Prayer requests</h1>
      </div>
      <p className="fine">Posted requests appear on the Prayer page. Hidden requests are kept here only.</p>

      <NoticeBox notice={notice} />

      {prayers === null && !notice && <p className="fine">Loading prayer requests…</p>}
      {prayers?.length === 0 && (
        <div className="empty">
          <h3>No prayer requests yet</h3>
          <p>Requests sent from the Prayer page will appear here.</p>
        </div>
      )}

      {prayers && prayers.length > 0 && (
        <ul className="admin-list">
          {prayers.map((item) => (
            <li key={item.id} className="card admin-row">
              <div className="admin-row-main">
                <span className="fine">
                  {item.topic} · {formatWhen(item.submittedAt)}
                </span>
                <strong>{item.name || "No name given"}</strong>
                <p style={{ whiteSpace: "pre-wrap" }}>{item.request}</p>
              </div>
              <span className={`pill ${item.status === "approved" ? "" : "pill-muted"}`}>{statusLabel[item.status]}</span>
              <div className="admin-row-actions">
                {item.status !== "approved" && (
                  <button type="button" className="btn btn-primary btn-sm" disabled={busyId === item.id} onClick={() => setStatus(item, "approved")}>
                    Post
                  </button>
                )}
                {item.status !== "hidden" && (
                  <button type="button" className="btn btn-ghost btn-sm" disabled={busyId === item.id} onClick={() => setStatus(item, "hidden")}>
                    Hide
                  </button>
                )}
                <button type="button" className="btn btn-ghost btn-sm btn-danger" disabled={busyId === item.id} onClick={() => remove(item)}>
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

// ---------- Bible quiz results ----------

type QuizResult = {
  id: string;
  fullName: string;
  score: number;
  total: number;
  secondsUsed: number;
  timedOut: boolean;
  submittedAt: string;
};

function byStudent(results: QuizResult[]) {
  const map = new Map<string, { name: string; rounds: number; best: number; total: number }>();
  for (const r of results) {
    const key = r.fullName.trim().toLowerCase();
    const current = map.get(key);
    if (!current) map.set(key, { name: r.fullName, rounds: 1, best: r.score, total: r.total });
    else {
      current.rounds += 1;
      if (r.score > current.best) current.best = r.score;
    }
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function clock(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = String(seconds % 60).padStart(2, "0");
  return `${m}:${s}`;
}

export function QuizResultsPanel({ onExpired }: PanelProps) {
  const [results, setResults] = useState<QuizResult[] | null>(null);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(() => {
    api<{ results: QuizResult[] }>("/api/admin/quiz-results")
      .then((data) => setResults(data.results))
      .catch((err) => setNotice({ type: "error", text: errorText(err, onExpired) }));
  }, [onExpired]);

  const term = query.trim().toLowerCase();
  const shown = results?.filter((r) => !term || r.fullName.toLowerCase().includes(term)) ?? [];

  return (
    <div className="admin-stack">
      <div className="admin-head">
        <h1 className="admin-title">Bible quiz results</h1>
        <p className="fine">Each finished round, newest first. A round ends after 50 questions or when the 30 minutes run out.</p>
      </div>

      <NoticeBox notice={notice} />

      {results === null && !notice && <p className="fine">Loading results…</p>}

      {results && results.length === 0 && (
        <div className="empty">
          <h3>No quiz results yet</h3>
          <p>Scores will appear here after someone finishes a round.</p>
        </div>
      )}

      {results && results.length > 0 && (
        <>
          <div className="field" style={{ maxWidth: 360 }}>
            <label htmlFor="quiz-search">Search by name</label>
            <input id="quiz-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>

          <div className="admin-table-wrap">
            <table className="admin-table">
              <caption>By student</caption>
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Rounds</th>
                  <th scope="col">Best score</th>
                </tr>
              </thead>
              <tbody>
                {byStudent(results).map((s) => (
                  <tr key={s.name}>
                    <td>{s.name}</td>
                    <td>{s.rounds}</td>
                    <td>
                      {s.best} of {s.total}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="admin-table-wrap">
            <table className="admin-table">
              <caption>Every round</caption>
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Score</th>
                  <th scope="col">Time</th>
                  <th scope="col">Date</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.id}>
                    <td>{r.fullName}</td>
                    <td>
                      {r.score} of {r.total} ({Math.round((r.score / r.total) * 100)}%)
                    </td>
                    <td>
                      {clock(r.secondsUsed)}
                      {r.timedOut ? " · time ran out" : ""}
                    </td>
                    <td>{formatWhen(r.submittedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {shown.length === 0 && <p className="fine">No results match that name.</p>}
        </>
      )}
    </div>
  );
}

// ---------- Gallery ----------

type GalleryItem = { id: string; url: string; album: string | null; description: string | null; year: number | null };

export function GalleryPanel({ onExpired }: PanelProps) {
  const [items, setItems] = useState<GalleryItem[] | null>(null);
  const [album, setAlbum] = useState("");
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [albumYears, setAlbumYears] = useState<Record<string, string>>({});

  const load = useCallback(
    () =>
      api<{ items: GalleryItem[] }>("/api/admin/gallery")
        .then((data) => setItems(data.items))
        .catch((err) => setNotice({ type: "error", text: errorText(err, onExpired) })),
    [onExpired],
  );

  useEffect(() => {
    load();
  }, [load]);

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (files.length === 0) return;
    setBusy(true);
    setNotice(null);
    let added = 0;
    try {
      for (const file of files) {
        const form = new FormData();
        form.append("file", file);
        form.append("kind", "gallery");
        const uploaded = await api<{ key: string }>("/api/admin/media", { form });
        await api("/api/admin/gallery", { body: { photoKey: uploaded.key, album: album.trim(), year: Number(year) } });
        added += 1;
      }
      setNotice({ type: "ok", text: added === 1 ? "Photo added to the gallery." : `${added} photos added to the gallery.` });
      setFiles([]);
      await load();
    } catch (err) {
      setNotice({ type: "error", text: `${added} of ${files.length} added. ${errorText(err, onExpired)}` });
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function renameAlbum(from: string, to: string) {
    setBusy(true);
    setNotice(null);
    try {
      await api("/api/admin/gallery/albums", { method: "PATCH", body: { from, to } });
      setRenaming(null);
      await load();
    } catch (err) {
      setNotice({ type: "error", text: errorText(err, onExpired) });
    } finally {
      setBusy(false);
    }
  }

  async function setAlbumYear(name: string) {
    const year = Number(albumYears[name]);
    setBusy(true);
    setNotice(null);
    try {
      await api("/api/admin/gallery/albums", { method: "PATCH", body: { from: name, to: name, year } });
      setNotice({ type: "ok", text: `Year set to ${year} for ${name}.` });
      await load();
    } catch (err) {
      setNotice({ type: "error", text: errorText(err, onExpired) });
    } finally {
      setBusy(false);
    }
  }

  async function removeAlbum(name: string) {
    if (!window.confirm(`Delete the album "${name}" and its photos? This cannot be undone.`)) return;
    setBusy(true);
    setNotice(null);
    try {
      await api(`/api/admin/gallery/albums?name=${encodeURIComponent(name)}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setNotice({ type: "error", text: errorText(err, onExpired) });
    } finally {
      setBusy(false);
    }
  }

  const groups = new Map<string, GalleryItem[]>();
  for (const item of items ?? []) {
    const key = item.album ?? "";
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  const albumNames = [...groups.keys()].filter(Boolean).sort((a, b) => a.localeCompare(b));

  return (
    <div className="admin-stack">
      <div className="admin-head">
        <h1 className="admin-title">Gallery</h1>
        <p className="fine">Photos appear on the public gallery page in the order they were added. Visitors can filter by year and album, and each photo can carry a short description.</p>
      </div>

      <NoticeBox notice={notice} />

      <form className="card admin-card-body admin-form" onSubmit={upload}>
        <h3>Add photos</h3>
        <div className="admin-form-grid">
          <div className="field">
            <label htmlFor="gallery-album">Album name (optional)</label>
            <input
              id="gallery-album"
              list="gallery-album-names"
              maxLength={80}
              value={album}
              onChange={(e) => setAlbum(e.target.value)}
              placeholder="Type a new name or pick an album"
            />
            <datalist id="gallery-album-names">
              {albumNames.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </div>
          <div className="field">
            <label htmlFor="gallery-year">Year</label>
            <input
              id="gallery-year"
              type="number"
              min={1900}
              max={2100}
              required
              value={year}
              onChange={(e) => setYear(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="gallery-files">Photos (JPG, PNG, or WebP, up to 8 MB each)</label>
            <input
              id="gallery-files"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
            />
          </div>
          <div className="btn-row">
            <button type="submit" className="btn btn-primary" disabled={busy || files.length === 0}>
              {busy ? "Uploading…" : files.length > 1 ? `Upload ${files.length} photos` : "Upload photo"}
            </button>
          </div>
        </div>
      </form>

      {items === null && !notice && <p className="fine">Loading photos…</p>}

      {items?.length === 0 && (
        <div className="empty">
          <h3>No photos yet</h3>
          <p>Photos you add will appear here.</p>
        </div>
      )}

      {[...groups.entries()].map(([name, group]) => (
        <section key={name || "no-album"} className="admin-stack">
          <div className="admin-head">
            <h2 className="admin-title" style={{ fontSize: 20 }}>
              {name || "No album"}
            </h2>
            {renaming === name ? (
              <div className="btn-row">
                <input
                  aria-label={`New name for ${name || "these photos"}`}
                  maxLength={80}
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                  style={{ maxWidth: 240 }}
                />
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={busy || !renameValue.trim() || renameValue.trim() === name}
                  onClick={() => renameAlbum(name, renameValue.trim())}
                >
                  Save name
                </button>
                <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => setRenaming(null)}>
                  Cancel
                </button>
              </div>
            ) : (
              <div className="btn-row">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={busy}
                  onClick={() => {
                    setRenaming(name);
                    setRenameValue(name);
                  }}
                >
                  {name ? "Rename album" : "Name these photos"}
                </button>
                {name && (
                  <button type="button" className="btn btn-ghost btn-sm btn-danger" disabled={busy} onClick={() => removeAlbum(name)}>
                    Delete album
                  </button>
                )}
                {name && (
                  <>
                    <input
                      aria-label={`Year for ${name}`}
                      type="number"
                      min={1900}
                      max={2100}
                      placeholder="Year"
                      value={albumYears[name] ?? ""}
                      onChange={(e) => setAlbumYears({ ...albumYears, [name]: e.target.value })}
                      style={{ width: 96 }}
                    />
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={busy || !albumYears[name]}
                      onClick={() => setAlbumYear(name)}
                    >
                      Set year
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
          <ul className="admin-gallery-grid">
            {group.map((item) => (
              <GalleryPhotoItem key={item.id} item={item} onChanged={load} onExpired={onExpired} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function GalleryPhotoItem({ item, onChanged, onExpired }: { item: GalleryItem; onChanged: () => void; onExpired: () => void }) {
  const [description, setDescription] = useState(item.description ?? "");
  const [year, setYear] = useState(String(item.year ?? ""));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const changed = description !== (item.description ?? "") || year !== String(item.year ?? "");

  async function save() {
    setSaving(true);
    setError("");
    try {
      await api(`/api/admin/gallery/${item.id}`, { method: "PATCH", body: { description, year: Number(year) } });
      onChanged();
    } catch (err) {
      setError(errorText(err, onExpired));
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!window.confirm("Remove this photo from the gallery? This cannot be undone.")) return;
    setSaving(true);
    setError("");
    try {
      await api(`/api/admin/gallery/${item.id}`, { method: "DELETE" });
      onChanged();
    } catch (err) {
      setError(errorText(err, onExpired));
    } finally {
      setSaving(false);
    }
  }

  return (
    <li className="card admin-gallery-item">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={item.url} alt="" loading="lazy" />
      <div className="field">
        <label htmlFor={`photo-description-${item.id}`}>Description</label>
        <input
          id={`photo-description-${item.id}`}
          maxLength={300}
          value={description}
          placeholder="Who, where, what"
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>
      <div className="field">
        <label htmlFor={`photo-year-${item.id}`}>Year</label>
        <input
          id={`photo-year-${item.id}`}
          type="number"
          min={1900}
          max={2100}
          value={year}
          onChange={(e) => setYear(e.target.value)}
        />
      </div>
      {error && (
        <p className="fine" role="alert">
          {error}
        </p>
      )}
      <div className="btn-row">
        <button type="button" className="btn btn-primary btn-sm" disabled={saving || !changed || !year} onClick={save}>
          {saving ? "Saving…" : "Save"}
        </button>
        <button type="button" className="btn btn-ghost btn-sm btn-danger" disabled={saving} onClick={remove}>
          Remove
        </button>
      </div>
    </li>
  );
}

// ---------- Bulletins (PDF) ----------

type PublicBulletin = { name: string; url: string; updatedAt: string };
type BulletinsState = { sunday: PublicBulletin | null; em: PublicBulletin | null };

const bulletinSlots = [
  { key: "sunday", label: "Sunday Bulletin" },
  { key: "em", label: "E & M Bulletin" },
] as const;

export function BulletinsPanel({ onExpired }: PanelProps) {
  const [data, setData] = useState<BulletinsState | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const load = useCallback(
    () =>
      api<BulletinsState>("/api/admin/bulletins")
        .then((found) => setData(found))
        .catch((err) => setNotice({ type: "error", text: errorText(err, onExpired) })),
    [onExpired],
  );

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="admin-stack">
      <div className="admin-head">
        <h1 className="admin-title">Bulletins</h1>
        <p className="fine">Upload each week&apos;s PDF here. A new upload replaces the one showing on the website.</p>
      </div>

      <NoticeBox notice={notice} />

      {data === null && !notice && <p className="fine">Loading bulletins…</p>}

      {data &&
        bulletinSlots.map((slot) => (
          <BulletinSlotForm
            key={slot.key}
            slot={slot.key}
            label={slot.label}
            current={data[slot.key]}
            onChanged={load}
            onNotice={setNotice}
            onExpired={onExpired}
          />
        ))}
    </div>
  );
}

function BulletinSlotForm({
  slot,
  label,
  current,
  onChanged,
  onNotice,
  onExpired,
}: {
  slot: "sunday" | "em";
  label: string;
  current: PublicBulletin | null;
  onChanged: () => void;
  onNotice: (notice: Notice | null) => void;
  onExpired: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [inputKey, setInputKey] = useState(0);
  const [busy, setBusy] = useState(false);

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) return;
    setBusy(true);
    onNotice(null);
    try {
      const form = new FormData();
      form.append("file", file);
      await api(`/api/admin/bulletins/${slot}`, { form });
      setFile(null);
      setInputKey((k) => k + 1);
      onNotice({ type: "ok", text: `${label} updated.` });
      onChanged();
    } catch (err) {
      onNotice({ type: "error", text: errorText(err, onExpired) });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm(`Remove the ${label} from the website?`)) return;
    setBusy(true);
    onNotice(null);
    try {
      await api(`/api/admin/bulletins/${slot}`, { method: "DELETE" });
      onNotice({ type: "ok", text: `${label} removed.` });
      onChanged();
    } catch (err) {
      onNotice({ type: "error", text: errorText(err, onExpired) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card admin-card-body admin-form" onSubmit={upload}>
      <h3>{label}</h3>
      <p className="fine">{current ? `Showing: ${current.name} (uploaded ${formatWhen(current.updatedAt)})` : "Nothing is showing on the website yet."}</p>
      <div className="admin-form-grid">
        <div className="field">
          <label htmlFor={`bulletin-${slot}`}>PDF file (up to 8 MB)</label>
          <input
            key={inputKey}
            id={`bulletin-${slot}`}
            type="file"
            accept="application/pdf"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </div>
        <div className="btn-row">
          <button type="submit" className="btn btn-primary" disabled={busy || !file}>
            {busy ? "Uploading…" : "Upload PDF"}
          </button>
          {current && (
            <button type="button" className="btn btn-ghost btn-danger" disabled={busy} onClick={remove}>
              Remove
            </button>
          )}
        </div>
      </div>
    </form>
  );
}

// ---------- Logo and home page text ----------

export function BrandingPanel({ onExpired }: PanelProps) {
  const [data, setData] = useState<SiteSettings | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);
  const [footerFile, setFooterFile] = useState<File | null>(null);
  const [footerFileKey, setFooterFileKey] = useState(0);
  const [form, setForm] = useState({ headline: "", subline: "", footerTitle: "", footerMessage: "" });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const load = useCallback(
    () =>
      api<SiteSettings>("/api/admin/site")
        .then((next) => {
          setData(next);
          setForm({
            headline: next.copy.headline ?? "",
            subline: next.copy.subline ?? "",
            footerTitle: next.copy.footerTitle ?? "",
            footerMessage: next.copy.footerMessage ?? "",
          });
        })
        .catch((err) => setNotice({ type: "error", text: errorText(err, onExpired) })),
    [onExpired],
  );

  useEffect(() => {
    load();
  }, [load]);

  async function uploadLogo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) return;
    setBusy(true);
    setNotice(null);
    try {
      const body = new FormData();
      body.append("file", file);
      await api("/api/admin/site/logo", { form: body });
      setFile(null);
      setFileKey((k) => k + 1);
      setNotice({ type: "ok", text: "Logo updated." });
      await load();
    } catch (err) {
      setNotice({ type: "error", text: errorText(err, onExpired) });
    } finally {
      setBusy(false);
    }
  }

  async function removeLogo() {
    if (!window.confirm("Go back to the logo that came with the site?")) return;
    setBusy(true);
    setNotice(null);
    try {
      await api("/api/admin/site/logo", { method: "DELETE" });
      setNotice({ type: "ok", text: "Logo removed." });
      await load();
    } catch (err) {
      setNotice({ type: "error", text: errorText(err, onExpired) });
    } finally {
      setBusy(false);
    }
  }

  async function uploadFooterLogo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!footerFile) return;
    setBusy(true);
    setNotice(null);
    try {
      const body = new FormData();
      body.append("file", footerFile);
      await api("/api/admin/site/footer-logo", { form: body });
      setFooterFile(null);
      setFooterFileKey((k) => k + 1);
      setNotice({ type: "ok", text: "Footer logo updated." });
      await load();
    } catch (err) {
      setNotice({ type: "error", text: errorText(err, onExpired) });
    } finally {
      setBusy(false);
    }
  }

  async function removeFooterLogo() {
    if (!window.confirm("Go back to the footer logo that came with the site?")) return;
    setBusy(true);
    setNotice(null);
    try {
      await api("/api/admin/site/footer-logo", { method: "DELETE" });
      setNotice({ type: "ok", text: "Footer logo removed." });
      await load();
    } catch (err) {
      setNotice({ type: "error", text: errorText(err, onExpired) });
    } finally {
      setBusy(false);
    }
  }

  async function saveCopy(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      await api("/api/admin/site/copy", { method: "PUT", body: form });
      setNotice({ type: "ok", text: "Wording saved." });
      await load();
    } catch (err) {
      setNotice({ type: "error", text: errorText(err, onExpired) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-stack">
      <div className="admin-head">
        <h1 className="admin-title">Logo and text</h1>
        <p className="fine">The church logo appears in the header. The footer logo appears at the top of the footer. Leave a text box empty to keep the wording built into the site.</p>
      </div>

      <NoticeBox notice={notice} />

      <form className="card admin-card-body admin-form" onSubmit={uploadLogo}>
        <h3>Church logo</h3>
        {data?.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="admin-logo-preview" src={data.logoUrl} alt="Current logo" />
        ) : (
          <p className="fine">Using the logo that came with the site.</p>
        )}
        <div className="admin-form-grid">
          <div className="field">
            <label htmlFor="brand-logo">Image (JPG, PNG, or WebP, up to 8 MB)</label>
            <input
              key={fileKey}
              id="brand-logo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </div>
          <div className="btn-row">
            <button type="submit" className="btn btn-primary" disabled={busy || !file}>
              {busy ? "Uploading…" : "Upload logo"}
            </button>
            {data?.logoUrl && (
              <button type="button" className="btn btn-ghost btn-danger" disabled={busy} onClick={removeLogo}>
                Remove logo
              </button>
            )}
          </div>
        </div>
      </form>

      <form className="card admin-card-body admin-form" onSubmit={uploadFooterLogo}>
        <h3>Footer logo</h3>
        {data?.footerLogoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="admin-logo-preview" src={data.footerLogoUrl} alt="Current footer logo" />
        ) : (
          <p className="fine">Using the footer logo that came with the site.</p>
        )}
        <div className="admin-form-grid">
          <div className="field">
            <label htmlFor="brand-footer-logo">Image (JPG, PNG, or WebP, up to 8 MB)</label>
            <input
              key={footerFileKey}
              id="brand-footer-logo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setFooterFile(e.target.files?.[0] ?? null)}
            />
          </div>
          <div className="btn-row">
            <button type="submit" className="btn btn-primary" disabled={busy || !footerFile}>
              {busy ? "Uploading…" : "Upload footer logo"}
            </button>
            {data?.footerLogoUrl && (
              <button type="button" className="btn btn-ghost btn-danger" disabled={busy} onClick={removeFooterLogo}>
                Remove footer logo
              </button>
            )}
          </div>
        </div>
      </form>

      <form className="card admin-card-body admin-form" onSubmit={saveCopy}>
        <h3>Home page and footer text</h3>
        <div className="admin-form-grid">
          <div className="field">
            <label htmlFor="copy-headline">Headline on the home page</label>
            <input id="copy-headline" maxLength={120} placeholder="Emmanuel Farm Baptist Church" value={form.headline} onChange={(e) => setForm({ ...form, headline: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="copy-subline">Line under the headline</label>
            <input id="copy-subline" maxLength={200} placeholder="Hope in Jesus Christ. Worship with us in Star City, Arkansas." value={form.subline} onChange={(e) => setForm({ ...form, subline: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="copy-footer-title">Footer title</label>
            <input id="copy-footer-title" maxLength={160} placeholder="A Sacred Place of Worship, Faith, Deep Connection." value={form.footerTitle} onChange={(e) => setForm({ ...form, footerTitle: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="copy-footer-message">Footer message</label>
            <textarea id="copy-footer-message" rows={3} maxLength={240} value={form.footerMessage} onChange={(e) => setForm({ ...form, footerMessage: e.target.value })} />
          </div>
        </div>
        <div className="btn-row">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? "Saving…" : "Save text"}
          </button>
        </div>
      </form>
    </div>
  );
}

// ---------- Weekly service times ----------

export function ServiceTimesPanel({ onExpired }: PanelProps) {
  const [rows, setRows] = useState<ServiceTime[]>(defaultServices);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const load = useCallback(
    () =>
      api<SiteSettings>("/api/admin/site")
        .then((data) => {
          setRows(data.services ?? defaultServices());
          setLoaded(true);
        })
        .catch((err) => setNotice({ type: "error", text: errorText(err, onExpired) })),
    [onExpired],
  );

  useEffect(() => {
    load();
  }, [load]);

  function update(id: string, field: "name" | "day" | "time", value: string) {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, [field]: value } : row)));
  }

  function move(index: number, direction: -1 | 1) {
    setRows((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function add() {
    setNotice(null);
    setRows((current) => [...current, { id: crypto.randomUUID(), name: "", day: "", time: "" }]);
  }

  function remove(id: string) {
    setNotice(null);
    setRows((current) => current.filter((row) => row.id !== id));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const services = rows.map((row) => ({
        id: row.id,
        name: row.name.trim(),
        day: row.day.trim(),
        time: row.time.trim(),
      }));
      const saved = await api<SiteSettings>("/api/admin/site/services", { method: "PUT", body: { services } });
      setRows(saved.services ?? []);
      setNotice({ type: "ok", text: "Service times saved." });
    } catch (err) {
      setNotice({ type: "error", text: errorText(err, onExpired) });
    } finally {
      setBusy(false);
    }
  }

  const needsName = rows.some((row) => !row.name.trim());

  return (
    <div className="admin-stack">
      <div className="admin-head">
        <h1 className="admin-title">Service times</h1>
        <p className="fine">
          These times appear in the weekly service schedule on the home page. Update them when the clocks change, or add another service at any
          time. Use Move up and Move down to set the order.
        </p>
      </div>

      <NoticeBox notice={notice} />

      {!loaded && !notice && <p className="fine">Loading service times…</p>}
      {!loaded && notice && (
        <div className="btn-row">
          <button type="button" className="btn btn-ghost" onClick={load}>
            Try again
          </button>
        </div>
      )}

      {loaded && (
        <form className="admin-stack" onSubmit={save}>
          {rows.length === 0 && (
            <div className="empty">
              <h3>No services listed</h3>
              <p>Add a service to show it on the home page.</p>
            </div>
          )}

          <div className="admin-service-list">
            {rows.map((row, index) => (
              <div key={row.id} className="card admin-service-row">
                <div className="admin-service-fields">
                  <div className="field">
                    <label htmlFor={`service-name-${row.id}`}>Service name</label>
                    <input
                      id={`service-name-${row.id}`}
                      maxLength={80}
                      placeholder="Sunday Service"
                      value={row.name}
                      onChange={(e) => update(row.id, "name", e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={`service-day-${row.id}`}>Day</label>
                    <input
                      id={`service-day-${row.id}`}
                      maxLength={40}
                      placeholder="Sunday"
                      value={row.day}
                      onChange={(e) => update(row.id, "day", e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={`service-time-${row.id}`}>Time</label>
                    <input
                      id={`service-time-${row.id}`}
                      maxLength={60}
                      placeholder="12:00–2:00 PM"
                      value={row.time}
                      onChange={(e) => update(row.id, "time", e.target.value)}
                    />
                  </div>
                </div>
                <div className="btn-row">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={busy || index === 0}
                    aria-label={`Move ${row.name || "service"} up`}
                    onClick={() => move(index, -1)}
                  >
                    Move up
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={busy || index === rows.length - 1}
                    aria-label={`Move ${row.name || "service"} down`}
                    onClick={() => move(index, 1)}
                  >
                    Move down
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm btn-danger"
                    disabled={busy}
                    aria-label={`Remove ${row.name || "service"}`}
                    onClick={() => remove(row.id)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="btn-row">
            <button type="button" className="btn btn-ghost" disabled={busy || rows.length >= 20} onClick={add}>
              Add service
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy || !loaded || needsName}>
              {busy ? "Saving…" : "Save service times"}
            </button>
          </div>
          {needsName && <p className="fine">Give each service a name before saving.</p>}
        </form>
      )}
    </div>
  );
}

// ---------- Teacher-written quiz questions ----------

type CustomQuestion = { id: string; question: string; answer: string; wrong: string[]; authorName: string };

export function QuizQuestionsPanel({ onExpired }: PanelProps) {
  const [questions, setQuestions] = useState<CustomQuestion[] | null>(null);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [wrong, setWrong] = useState(["", "", ""]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const load = useCallback(
    () =>
      api<{ questions: CustomQuestion[] }>("/api/admin/quiz-questions")
        .then((data) => setQuestions(data.questions))
        .catch((err) => setNotice({ type: "error", text: errorText(err, onExpired) })),
    [onExpired],
  );

  useEffect(() => {
    load();
  }, [load]);

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      await api("/api/admin/quiz-questions", { body: { question, answer, wrong } });
      setQuestion("");
      setAnswer("");
      setWrong(["", "", ""]);
      setNotice({ type: "ok", text: "Question added. It will appear in the next round." });
      await load();
    } catch (err) {
      setNotice({ type: "error", text: errorText(err, onExpired) });
    } finally {
      setBusy(false);
    }
  }

  async function remove(item: CustomQuestion) {
    if (!window.confirm("Remove this question from the quiz?")) return;
    setBusy(true);
    setNotice(null);
    try {
      await api(`/api/admin/quiz-questions/${item.id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setNotice({ type: "error", text: errorText(err, onExpired) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-stack">
      <div className="admin-head">
        <h1 className="admin-title">Quiz questions</h1>
        <p className="fine">Questions you write are mixed into the Bible quiz with the rest. Each question needs one correct answer and three different wrong answers.</p>
      </div>

      <NoticeBox notice={notice} />

      <form className="card admin-card-body admin-form" onSubmit={add}>
        <h3>Write a question</h3>
        <div className="admin-form-grid">
          <div className="field">
            <label htmlFor="cq-question">Question</label>
            <textarea id="cq-question" required maxLength={300} rows={3} value={question} onChange={(e) => setQuestion(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="cq-answer">Correct answer</label>
            <input id="cq-answer" required maxLength={200} value={answer} onChange={(e) => setAnswer(e.target.value)} />
          </div>
          {wrong.map((value, i) => (
            <div className="field" key={i}>
              <label htmlFor={`cq-wrong-${i}`}>Wrong answer {i + 1}</label>
              <input
                id={`cq-wrong-${i}`}
                required
                maxLength={200}
                value={value}
                onChange={(e) => setWrong((current) => current.map((w, j) => (j === i ? e.target.value : w)))}
              />
            </div>
          ))}
          <div className="btn-row">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? "Saving…" : "Add question"}
            </button>
          </div>
        </div>
      </form>

      {questions === null && !notice && <p className="fine">Loading questions…</p>}

      {questions?.length === 0 && (
        <div className="empty">
          <h3>No questions written yet</h3>
          <p>Questions you add will appear here.</p>
        </div>
      )}

      {questions && questions.length > 0 && (
        <ul className="admin-list">
          {questions.map((item) => (
            <li key={item.id} className="card admin-row">
              <div className="admin-row-main">
                <strong>{item.question}</strong>
                <span className="fine">
                  Answer: {item.answer} · Wrong: {item.wrong.join(", ")}
                </span>
                <span className="fine">Added by {item.authorName}</span>
              </div>
              <div className="admin-row-actions">
                <button type="button" className="btn btn-ghost btn-sm btn-danger" disabled={busy} onClick={() => remove(item)}>
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
