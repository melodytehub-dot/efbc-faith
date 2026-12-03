"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import { errorText, NoticeBox, type Notice, type PanelProps } from "./AdminPanels";

export type StaffUser = { id: string; email: string; name: string; mustChangePassword: boolean; role: "admin" | "teacher" };

type StaffMember = StaffUser & { createdAt: string; isCurrentUser: boolean };
type Issued = { name: string; email: string; password: string };

export function StaffPanel({ onExpired }: PanelProps) {
  const [staff, setStaff] = useState<StaffMember[] | null>(null);
  const [issued, setIssued] = useState<Issued | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [role, setRole] = useState<"admin" | "teacher">("admin");
  const [email, setEmail] = useState("");

  const load = useCallback(
    () =>
      api<{ staff: StaffMember[] }>("/api/admin/staff")
        .then((data) => setStaff(data.staff))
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
      const data = await api<{ user: StaffUser; temporaryPassword: string }>("/api/admin/staff", { body: { name, email, role } });
      setIssued({ name: data.user.name, email: data.user.email, password: data.temporaryPassword });
      setName("");
      setEmail("");
      setRole("admin");
      await load();
    } catch (err) {
      setNotice({ type: "error", text: errorText(err, onExpired) });
    } finally {
      setBusy(false);
    }
  }

  async function reset(member: StaffMember) {
    if (!window.confirm(`Reset the password for ${member.name}? Their current sign-in will stop working.`)) return;
    setBusy(true);
    setNotice(null);
    try {
      const data = await api<{ temporaryPassword: string }>(`/api/admin/staff/${member.id}/reset`, { method: "POST" });
      setIssued({ name: member.name, email: member.email, password: data.temporaryPassword });
      await load();
    } catch (err) {
      setNotice({ type: "error", text: errorText(err, onExpired) });
    } finally {
      setBusy(false);
    }
  }

  async function remove(member: StaffMember) {
    if (!window.confirm(`Remove ${member.name}'s access? This cannot be undone.`)) return;
    setBusy(true);
    setNotice(null);
    try {
      await api(`/api/admin/staff/${member.id}`, { method: "DELETE" });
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
        <h2 className="admin-title">Staff accounts</h2>
        <p className="fine">
          Each person signs in with their own email and password. A new or reset password is shown once. The person
          chooses their own password the first time they sign in.
        </p>
      </div>

      <NoticeBox notice={notice} />

      {issued && (
        <div className="card admin-card-body admin-temp" role="status">
          <h3>Temporary password for {issued.name}</h3>
          <p className="fine">
            Share it with {issued.name} ({issued.email}) privately. It will not be shown again.
          </p>
          <code className="admin-temp-code">{issued.password}</code>
          <div className="btn-row">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setIssued(null)}>
              Done
            </button>
          </div>
        </div>
      )}

      <div className="card admin-card-body admin-form">
        <h3>Add a staff account</h3>
        <form onSubmit={add} className="admin-form-grid">
          <div className="field">
            <label htmlFor="staff-name">Name</label>
            <input id="staff-name" maxLength={80} required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="staff-email">Email</label>
            <input id="staff-email" type="email" maxLength={254} required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <fieldset className="field">
            <legend>Access</legend>
            <label className="fine">
              <input type="radio" name="staff-role" checked={role === "admin"} onChange={() => setRole("admin")} /> Full dashboard
            </label>
            <label className="fine">
              <input type="radio" name="staff-role" checked={role === "teacher"} onChange={() => setRole("teacher")} /> Teacher (Bible quiz results only)
            </label>
          </fieldset>
          <div className="btn-row">
            <button type="submit" className="btn btn-primary" disabled={busy || !name || !email}>
              {busy ? "Saving…" : "Add account"}
            </button>
          </div>
        </form>
      </div>

      {staff === null ? (
        <p className="fine">Loading accounts…</p>
      ) : (
        <ul className="admin-list">
          {staff.map((member) => (
            <li key={member.id} className="card admin-row">
              <div className="admin-row-main">
                <strong>
                  {member.name}
                  {member.isCurrentUser && <span className="pill"> You</span>}
                </strong>
                <span className="fine">{member.email}</span>
                <span className="fine">{member.role === "teacher" ? "Teacher · quiz results only" : "Full dashboard"}</span>
                {member.mustChangePassword && <span className="fine">Waiting to choose a new password</span>}
              </div>
              {!member.isCurrentUser && (
                <div className="admin-row-actions">
                  <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => reset(member)}>
                    Reset password
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm btn-danger" disabled={busy} onClick={() => remove(member)}>
                    Remove
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Used on the forced screen after a temporary password, and from the menu for voluntary changes.
export function ChangePasswordForm({
  forced,
  onDone,
  onCancel,
  onExpired,
}: {
  forced: boolean;
  onDone: (user: StaffUser) => void;
  onCancel?: () => void;
  onExpired: () => void;
}) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (next.length < 10) return setError("Use at least 10 characters for the new password.");
    if (next !== confirm) return setError("The two new passwords do not match.");
    setBusy(true);
    try {
      const data = await api<{ user: StaffUser }>("/api/admin/password", {
        body: { currentPassword: current, newPassword: next },
      });
      onDone(data.user);
    } catch (err) {
      setError(errorText(err, onExpired));
      setBusy(false);
    }
  }

  return (
    <form className={forced ? "card admin-card admin-login-card" : "card admin-card-body admin-form"} onSubmit={submit}>
      {forced ? (
        <>
          <h1>Choose a new password</h1>
          <p className="fine">Enter the temporary password you were given, then choose your own password to continue.</p>
        </>
      ) : (
        <h3>Change your password</h3>
      )}
      <div className="field">
        <label htmlFor="pw-current">{forced ? "Temporary password" : "Current password"}</label>
        <input id="pw-current" type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="pw-new">New password</label>
        <input id="pw-new" type="password" autoComplete="new-password" minLength={10} required value={next} onChange={(e) => setNext(e.target.value)} />
        <span className="fine">At least 10 characters.</span>
      </div>
      <div className="field">
        <label htmlFor="pw-confirm">Type the new password again</label>
        <input id="pw-confirm" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
      </div>
      {error && (
        <p className="notice notice-error" role="alert">
          {error}
        </p>
      )}
      <div className="btn-row">
        <button type="submit" className="btn btn-primary" disabled={busy || !current || !next || !confirm}>
          {busy ? "Saving…" : "Save password"}
        </button>
        {onCancel && (
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
