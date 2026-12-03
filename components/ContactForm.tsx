"use client";

import { useState, type FormEvent } from "react";
import { api, ApiError } from "@/lib/api";

export function ContactForm() {
  const [values, setValues] = useState({ name: "", email: "", phone: "", message: "" });
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function update(key: keyof typeof values, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/api/contact", { body: values });
      setSent(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="card" role="status">
        <h2>Thank you</h2>
        <p className="muted" style={{ marginTop: 10 }}>
          Your message has been received. Someone from the church will reply soon.
        </p>
      </div>
    );
  }

  return (
    <form className="card mf" onSubmit={submit} style={{ display: "grid", gap: 18 }}>
      <div className="field">
        <label htmlFor="cf-name">Full name</label>
        <input id="cf-name" required maxLength={80} autoComplete="name" value={values.name} onChange={(e) => update("name", e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="cf-email">Email</label>
        <input id="cf-email" type="email" required maxLength={254} autoComplete="email" value={values.email} onChange={(e) => update("email", e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="cf-phone">Phone (optional)</label>
        <input id="cf-phone" type="tel" maxLength={30} autoComplete="tel" value={values.phone} onChange={(e) => update("phone", e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="cf-message">Message</label>
        <textarea id="cf-message" required rows={5} maxLength={2000} value={values.message} onChange={(e) => update("message", e.target.value)} />
      </div>

      {error && (
        <p className="notice notice-error" role="alert">
          {error}
        </p>
      )}

      <div className="btn-row">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Sending…" : "Send message"}
        </button>
      </div>
    </form>
  );
}
