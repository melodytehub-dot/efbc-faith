"use client";

import { useEffect, useState, type FormEvent } from "react";
import { api, ApiError } from "@/lib/api";
import { formatWhen } from "@/lib/format";

const TOPICS = [
  "Personal",
  "Family and children",
  "Health",
  "Work and school",
  "Thanksgiving",
  "Church and leaders",
  "Other",
];

type Prayer = { id: string; topic: string; request: string; name: string | null; submittedAt: string };

export function PrayerRequests() {
  const [prayers, setPrayers] = useState<Prayer[] | null>(null);
  const [values, setValues] = useState({ topic: "", name: "", request: "" });
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<{ prayers: Prayer[] }>("/api/prayers")
      .then((data) => setPrayers(data.prayers))
      .catch(() => setPrayers([]));
  }, []);

  function update(key: keyof typeof values, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setSent(false);
    try {
      await api("/api/prayers", { body: values });
      setValues({ topic: "", name: "", request: "" });
      setSent(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We could not send your request. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <section className="section" aria-labelledby="posted-prayers">
        <div className="section-head">
          <div>
            <h2 id="posted-prayers">Prayers we are lifting up</h2>
            <p>Requests shared by our church family.</p>
          </div>
        </div>

        {prayers === null && <p className="fine">Loading requests…</p>}
        {prayers?.length === 0 && (
          <div className="empty">
            <h3>No requests posted yet</h3>
            <p>Share a request below and it will appear here once it has been read.</p>
          </div>
        )}
        {prayers && prayers.length > 0 && (
          <ul className="prayer-list">
            {prayers.map((item) => (
              <li key={item.id} className="card prayer-card">
                <span className="eyebrow">{item.topic}</span>
                <p>{item.request}</p>
                <span className="fine">
                  {item.name ? `${item.name} · ` : ""}
                  {formatWhen(item.submittedAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="section" aria-labelledby="share-prayer">
        <form className="card quiz-form" style={{ maxWidth: 640 }} onSubmit={onSubmit} noValidate>
          <h3 id="share-prayer">Share a prayer request</h3>
          <p className="muted">Our church leaders read each request before it is posted.</p>

          <div className="field">
            <label htmlFor="pr-topic">Topic</label>
            <select id="pr-topic" required value={values.topic} onChange={(e) => update("topic", e.target.value)}>
              <option value="">Choose a topic</option>
              {TOPICS.map((topic) => (
                <option key={topic} value={topic}>
                  {topic}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="pr-name">Your name (optional)</label>
            <input id="pr-name" maxLength={60} autoComplete="name" value={values.name} onChange={(e) => update("name", e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="pr-request">Prayer request</label>
            <textarea id="pr-request" required rows={5} maxLength={1000} value={values.request} onChange={(e) => update("request", e.target.value)} />
          </div>

          {error && (
            <p className="notice notice-error" role="alert">
              {error}
            </p>
          )}
          {sent && (
            <p className="notice notice-ok" role="status">
              Thank you. Your request has been received and will be posted once it has been read.
            </p>
          )}

          <div className="btn-row">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? "Sending…" : "Send request"}
            </button>
          </div>
        </form>
      </section>
    </>
  );
}
