"use client";

import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { api } from "@/lib/api";
import type { Family, Leader, Ministry, PeopleData, Pastor } from "@/lib/people";
import { errorText, NoticeBox, type Notice, type PanelProps } from "./AdminPanels";

// Uploads a chosen photo (if any) and returns the R2 key to store. Existing keys pass through.
async function resolvePhoto(file: File | null, existingKey: string | null): Promise<string | null> {
  if (!file) return existingKey;
  const form = new FormData();
  form.append("file", file);
  form.append("kind", "person");
  const uploaded = await api<{ key: string }>("/api/admin/media", { form });
  return uploaded.key;
}

function PhotoField({
  id,
  file,
  existingUrl,
  required,
  onFile,
  onClear,
}: {
  id: string;
  file: File | null;
  existingUrl: string | null;
  required?: boolean;
  onFile: (file: File | null) => void;
  onClear: () => void;
}) {
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const shown = preview ?? existingUrl;

  return (
    <div className="field admin-photo-field">
      <label htmlFor={id}>Photo{required ? "" : " (optional)"}</label>
      {shown && (
        <div className="admin-photo-preview">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={shown} alt="" />
          {!file && existingUrl && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClear}>
              Remove photo
            </button>
          )}
        </div>
      )}
      <input
        id={id}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        required={required && !existingUrl}
        onChange={(e) => onFile(e.target.files?.[0] ?? null)}
      />
      <span className="fine">JPG, PNG, or WebP up to 8 MB.</span>
    </div>
  );
}

function usePeople(onExpired: () => void) {
  const [data, setData] = useState<PeopleData | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const load = useCallback(
    () =>
      api<PeopleData>("/api/admin/people")
        .then((next) => setData(next))
        .catch((err) => setNotice({ type: "error", text: errorText(err, onExpired) })),
    [onExpired],
  );

  useEffect(() => {
    load();
  }, [load]);

  return { data, notice, setNotice, load };
}

// Runs a save or delete and reports its outcome in the panel.
function useAction(onExpired: () => void, setNotice: (n: Notice | null) => void, reload: () => Promise<void>) {
  const [busy, setBusy] = useState(false);

  async function run(task: () => Promise<unknown>, okText?: string) {
    setBusy(true);
    setNotice(null);
    try {
      await task();
      await reload();
      if (okText) setNotice({ type: "ok", text: okText });
      return true;
    } catch (err) {
      setNotice({ type: "error", text: errorText(err, onExpired) });
      return false;
    } finally {
      setBusy(false);
    }
  }

  return { busy, run };
}

function Section({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return (
    <div className="admin-stack">
      <div className="admin-head">
        <h2 className="admin-title">{title}</h2>
        {intro && <p className="fine">{intro}</p>}
      </div>
      {children}
    </div>
  );
}

// ---------- Pastor ----------

export function PastorPanel({ onExpired }: PanelProps) {
  const { data, notice, setNotice, load } = usePeople(onExpired);
  const { busy, run } = useAction(onExpired, setNotice, load);
  const [name, setName] = useState<string | null>(null);
  const [title, setTitle] = useState<string | null>(null);
  const [bio, setBio] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [photoKey, setPhotoKey] = useState<string | null | undefined>(undefined);

  const pastor: Pastor | null = data?.pastor ?? null;
  const shownName = name ?? pastor?.name ?? "";
  const shownTitle = title ?? pastor?.title ?? "";
  const shownBio = bio ?? pastor?.bio ?? "";
  const cleared = photoKey === null;
  const currentKey = cleared ? null : pastor?.photoKey ?? null;
  const currentUrl = cleared ? null : pastor?.photoUrl ?? null;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await run(async () => {
      const key = await resolvePhoto(file, currentKey);
      await api("/api/admin/pastor", {
        method: "PUT",
        body: { name: shownName, title: shownTitle, bio: shownBio, photoKey: key },
      });
      setFile(null);
      setName(null);
      setTitle(null);
      setBio(null);
      setPhotoKey(undefined);
    }, "Pastor profile saved.");
  }

  return (
    <Section title="Pastor" intro="This profile appears at the top of the Leadership page.">
      <NoticeBox notice={notice} />
      <form className="card admin-card-body admin-form" onSubmit={save}>
        <div className="field">
          <label htmlFor="pastor-name">Name</label>
          <input id="pastor-name" maxLength={120} required value={shownName} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="pastor-title">Title (optional)</label>
          <input id="pastor-title" maxLength={120} value={shownTitle} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="pastor-bio">About (optional)</label>
          <textarea id="pastor-bio" rows={5} maxLength={2000} value={shownBio} onChange={(e) => setBio(e.target.value)} />
        </div>
        <PhotoField
          id="pastor-photo"
          file={file}
          existingUrl={currentUrl}
          onFile={setFile}
          onClear={() => setPhotoKey(null)}
        />
        <div className="btn-row">
          <button type="submit" className="btn btn-primary" disabled={busy || !shownName}>
            {busy ? "Saving…" : "Save pastor"}
          </button>
        </div>
      </form>
    </Section>
  );
}

// ---------- Ministries and leaders ----------

type MinistryDraft = { name: string; file: File | null; photoKey: string | null; photoUrl: string | null };
type LeaderDraft = {
  ministryId: string;
  name: string;
  role: string;
  email: string;
  phone: string;
  description: string;
  file: File | null;
  photoKey: string | null;
  photoUrl: string | null;
};

export function MinistriesPanel({ onExpired }: PanelProps) {
  const { data, notice, setNotice, load } = usePeople(onExpired);
  const { busy, run } = useAction(onExpired, setNotice, load);
  const [newMinistry, setNewMinistry] = useState<MinistryDraft>({ name: "", file: null, photoKey: null, photoUrl: null });
  const [editingMinistry, setEditingMinistry] = useState<MinistryDraft | null>(null);
  const [editingMinistryId, setEditingMinistryId] = useState<string | null>(null);
  const [leaderDraft, setLeaderDraft] = useState<LeaderDraft | null>(null);
  const [leaderId, setLeaderId] = useState<string | null>(null);

  function startEditMinistry(m: Ministry) {
    setEditingMinistryId(m.id);
    setEditingMinistry({ name: m.name, file: null, photoKey: m.photoKey, photoUrl: m.photoUrl });
  }

  function startLeader(ministryId: string, leader?: Leader) {
    setLeaderId(leader?.id ?? null);
    setLeaderDraft(
      leader
        ? { ministryId, name: leader.name, role: leader.role ?? "", email: leader.email ?? "", phone: leader.phone ?? "", description: leader.description ?? "", file: null, photoKey: leader.photoKey, photoUrl: leader.photoUrl }
        : { ministryId, name: "", role: "", email: "", phone: "", description: "", file: null, photoKey: null, photoUrl: null },
    );
  }

  async function saveMinistry(draft: MinistryDraft, id: string | null) {
    return run(async () => {
      const key = await resolvePhoto(draft.file, draft.photoKey);
      await api(id ? `/api/admin/ministries/${id}` : "/api/admin/ministries", {
        method: id ? "PUT" : "POST",
        body: { name: draft.name, photoKey: key },
      });
    }, id ? "Ministry saved." : "Ministry added.");
  }

  async function saveLeader(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!leaderDraft) return;
    const draft = leaderDraft;
    const ok = await run(async () => {
      const key = await resolvePhoto(draft.file, draft.photoKey);
      await api(leaderId ? `/api/admin/leaders/${leaderId}` : "/api/admin/leaders", {
        method: leaderId ? "PUT" : "POST",
        body: {
          ministryId: draft.ministryId,
          name: draft.name,
          role: draft.role,
          email: draft.email,
          phone: draft.phone,
          description: draft.description,
          photoKey: key,
        },
      });
    }, leaderId ? "Leader saved." : "Leader added.");
    if (ok) {
      setLeaderDraft(null);
      setLeaderId(null);
    }
  }

  async function removeLeader(leader: Leader) {
    if (!window.confirm(`Remove ${leader.name}? This cannot be undone.`)) return;
    await run(() => api(`/api/admin/leaders/${leader.id}`, { method: "DELETE" }), "Leader removed.");
  }

  async function removeMinistry(m: Ministry) {
    if (!window.confirm(`Remove ${m.name} and its ${m.leaders.length} leader${m.leaders.length === 1 ? "" : "s"}? This cannot be undone.`)) return;
    await run(() => api(`/api/admin/ministries/${m.id}`, { method: "DELETE" }), "Ministry removed.");
  }

  const ministries = data?.ministries ?? [];

  return (
    <Section title="Ministries and leaders" intro="Ministries appear on the Ministries page. Leaders appear under their ministry on the Leadership page.">
      <NoticeBox notice={notice} />

      <form
        className="card admin-card-body admin-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const ok = await run(async () => {
            const key = await resolvePhoto(newMinistry.file, null);
            await api("/api/admin/ministries", { method: "POST", body: { name: newMinistry.name, photoKey: key } });
          }, "Ministry added.");
          if (ok) setNewMinistry({ name: "", file: null, photoKey: null, photoUrl: null });
        }}
      >
        <h3>Add a ministry</h3>
        <div className="field">
          <label htmlFor="new-ministry">Ministry name</label>
          <input id="new-ministry" maxLength={120} required value={newMinistry.name} onChange={(e) => setNewMinistry({ ...newMinistry, name: e.target.value })} />
        </div>
        <PhotoField id="new-ministry-photo" file={newMinistry.file} existingUrl={null} onFile={(file) => setNewMinistry({ ...newMinistry, file })} onClear={() => undefined} />
        <div className="btn-row">
          <button type="submit" className="btn btn-primary" disabled={busy || !newMinistry.name}>
            {busy ? "Saving…" : "Add ministry"}
          </button>
        </div>
      </form>

      {ministries.length === 0 && data && <p className="empty">No ministries yet. Add one above.</p>}

      <ul className="admin-list">
        {ministries.map((m) => (
          <li key={m.id} className="card admin-card-body admin-ministry">
            {editingMinistryId === m.id && editingMinistry ? (
              <form
                className="admin-form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const ok = await saveMinistry(editingMinistry, m.id);
                  if (ok) {
                    setEditingMinistryId(null);
                    setEditingMinistry(null);
                  }
                }}
              >
                <div className="field">
                  <label htmlFor={`min-${m.id}`}>Ministry name</label>
                  <input id={`min-${m.id}`} maxLength={120} required value={editingMinistry.name} onChange={(e) => setEditingMinistry({ ...editingMinistry, name: e.target.value })} />
                </div>
                <PhotoField
                  id={`min-photo-${m.id}`}
                  file={editingMinistry.file}
                  existingUrl={editingMinistry.photoUrl}
                  onFile={(file) => setEditingMinistry({ ...editingMinistry, file })}
                  onClear={() => setEditingMinistry({ ...editingMinistry, photoKey: null, photoUrl: null })}
                />
                <div className="btn-row">
                  <button type="submit" className="btn btn-primary" disabled={busy || !editingMinistry.name}>
                    Save ministry
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={() => { setEditingMinistryId(null); setEditingMinistry(null); }}>
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <div className="admin-row">
                <div className="admin-row-main">
                  <strong>{m.name}</strong>
                  <span className="fine">
                    {m.leaders.length} leader{m.leaders.length === 1 ? "" : "s"}
                  </span>
                </div>
                <div className="admin-row-actions">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => startEditMinistry(m)}>
                    Edit
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm btn-danger" disabled={busy} onClick={() => removeMinistry(m)}>
                    Remove
                  </button>
                </div>
              </div>
            )}

            {m.leaders.length > 0 && (
              <ul className="admin-subrows">
                {m.leaders.map((leader) =>
                  leaderId === leader.id && leaderDraft ? null : (
                    <li key={leader.id} className="admin-row">
                      <div className="admin-row-main">
                        <strong>{leader.name}</strong>
                        {leader.role && <span className="fine">{leader.role}</span>}
                      </div>
                      <div className="admin-row-actions">
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => startLeader(m.id, leader)}>
                          Edit
                        </button>
                        <button type="button" className="btn btn-ghost btn-sm btn-danger" disabled={busy} onClick={() => removeLeader(leader)}>
                          Remove
                        </button>
                      </div>
                    </li>
                  ),
                )}
              </ul>
            )}

            {leaderDraft && leaderDraft.ministryId === m.id ? (
              <form className="admin-form admin-subform" onSubmit={saveLeader}>
                <h3>{leaderId ? "Edit leader" : "Add a leader"}</h3>
                <div className="field">
                  <label htmlFor={`ld-name-${m.id}`}>Name</label>
                  <input id={`ld-name-${m.id}`} maxLength={120} required value={leaderDraft.name} onChange={(e) => setLeaderDraft({ ...leaderDraft, name: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor={`ld-role-${m.id}`}>Role (optional)</label>
                  <input id={`ld-role-${m.id}`} maxLength={120} value={leaderDraft.role} onChange={(e) => setLeaderDraft({ ...leaderDraft, role: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor={`ld-email-${m.id}`}>Email (optional)</label>
                  <input id={`ld-email-${m.id}`} type="email" maxLength={254} value={leaderDraft.email} onChange={(e) => setLeaderDraft({ ...leaderDraft, email: e.target.value })} />
                  <span className="fine">Shown on this person&apos;s profile page.</span>
                </div>
                <div className="field">
                  <label htmlFor={`ld-phone-${m.id}`}>Phone (optional)</label>
                  <input id={`ld-phone-${m.id}`} type="tel" maxLength={40} value={leaderDraft.phone} onChange={(e) => setLeaderDraft({ ...leaderDraft, phone: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor={`ld-desc-${m.id}`}>Short bio (optional)</label>
                  <textarea id={`ld-desc-${m.id}`} rows={3} maxLength={600} value={leaderDraft.description} onChange={(e) => setLeaderDraft({ ...leaderDraft, description: e.target.value })} />
                </div>
                <PhotoField
                  id={`ld-photo-${m.id}`}
                  file={leaderDraft.file}
                  existingUrl={leaderDraft.photoUrl}
                  onFile={(file) => setLeaderDraft({ ...leaderDraft, file })}
                  onClear={() => setLeaderDraft({ ...leaderDraft, photoKey: null, photoUrl: null })}
                />
                <div className="btn-row">
                  <button type="submit" className="btn btn-primary" disabled={busy || !leaderDraft.name}>
                    {busy ? "Saving…" : "Save leader"}
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={() => { setLeaderDraft(null); setLeaderId(null); }}>
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <div className="btn-row">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => startLeader(m.id)}>
                  Add a leader to {m.name}
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </Section>
  );
}

// ---------- Member directory ----------

export function DirectoryPanel({ onExpired }: PanelProps) {
  const { data, notice, setNotice, load } = usePeople(onExpired);
  const { busy, run } = useAction(onExpired, setNotice, load);
  const [newName, setNewName] = useState("");
  const [newFile, setNewFile] = useState<File | null>(null);
  const [editing, setEditing] = useState<{ id: string; name: string; file: File | null; photoKey: string | null; photoUrl: string | null } | null>(null);

  const families: Family[] = data?.families ?? [];
  const visible = data?.directoryVisible ?? false;

  async function setVisible(next: boolean) {
    if (next && !window.confirm("Show the member directory on the website? Only switch this on after every family shown has agreed to their photo appearing.")) return;
    await run(() => api("/api/admin/directory", { method: "PUT", body: { visible: next } }), next ? "The directory is now visible on the website." : "The directory is hidden from the website.");
  }

  return (
    <Section title="Member directory" intro="One photo per family. Families and photos are shown only after the switch below is on.">
      <NoticeBox notice={notice} />

      <div className="card admin-card-body admin-form">
        <h3>Show on the website</h3>
        <p className="fine">
          {visible ? "Visitors can see the member directory now." : "The directory is hidden. Visitors cannot see it."}
        </p>
        <div className="btn-row">
          <button type="button" className={visible ? "btn btn-ghost" : "btn btn-primary"} disabled={busy || !data} onClick={() => setVisible(!visible)}>
            {visible ? "Hide directory" : "Show directory"}
          </button>
        </div>
      </div>

      <form
        className="card admin-card-body admin-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const ok = await run(async () => {
            const key = await resolvePhoto(newFile, null);
            await api("/api/admin/families", { method: "POST", body: { name: newName, photoKey: key } });
          }, "Family added.");
          if (ok) {
            setNewName("");
            setNewFile(null);
          }
        }}
      >
        <h3>Add a family</h3>
        <div className="field">
          <label htmlFor="fam-name">Family name</label>
          <input id="fam-name" maxLength={120} required value={newName} onChange={(e) => setNewName(e.target.value)} />
        </div>
        <PhotoField id="fam-photo" file={newFile} existingUrl={null} required onFile={setNewFile} onClear={() => undefined} />
        <div className="btn-row">
          <button type="submit" className="btn btn-primary" disabled={busy || !newName || !newFile}>
            {busy ? "Saving…" : "Add family"}
          </button>
        </div>
      </form>

      {families.length === 0 && data && <p className="empty">No families yet.</p>}

      <ul className="admin-list">
        {families.map((family) => (
          <li key={family.id} className="card admin-card-body">
            {editing?.id === family.id ? (
              <form
                className="admin-form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const current = editing;
                  const ok = await run(async () => {
                    const key = await resolvePhoto(current.file, current.photoKey);
                    await api(`/api/admin/families/${current.id}`, { method: "PUT", body: { name: current.name, photoKey: key } });
                  }, "Family saved.");
                  if (ok) setEditing(null);
                }}
              >
                <div className="field">
                  <label htmlFor={`fam-edit-${family.id}`}>Family name</label>
                  <input id={`fam-edit-${family.id}`} maxLength={120} required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
                </div>
                <PhotoField
                  id={`fam-edit-photo-${family.id}`}
                  file={editing.file}
                  existingUrl={editing.photoUrl}
                  required
                  onFile={(file) => setEditing({ ...editing, file })}
                  onClear={() => setEditing({ ...editing, photoKey: null, photoUrl: null })}
                />
                <div className="btn-row">
                  <button type="submit" className="btn btn-primary" disabled={busy || !editing.name}>
                    Save family
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <div className="admin-row">
                <div className="admin-row-main admin-row-with-photo">
                  {family.photoUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img className="admin-thumb" src={family.photoUrl} alt="" />
                  )}
                  <strong>{family.name}</strong>
                </div>
                <div className="admin-row-actions">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setEditing({ id: family.id, name: family.name, file: null, photoKey: family.photoKey, photoUrl: family.photoUrl })}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm btn-danger"
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm(`Remove ${family.name} from the directory? This cannot be undone.`)) {
                        void run(() => api(`/api/admin/families/${family.id}`, { method: "DELETE" }), "Family removed.");
                      }
                    }}
                  >
                    Remove
                  </button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </Section>
  );
}
