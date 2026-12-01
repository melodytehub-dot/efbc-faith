"use client";

import { useState, type FormEvent } from "react";
import { SignaturePad } from "./SignaturePad";
import { api, ApiError } from "@/lib/api";
import { church } from "@/lib/church";

const MARITAL = ["Single", "Married", "Divorced", "Widowed", "Remarried"];
const FAMILY_ROWS = 8;

type Family = { name: string; relationship: string; birthdate: string };

const emptyRow = (): Family => ({ name: "", relationship: "", birthdate: "" });

export function MembershipForm() {
  const [values, setValues] = useState<Record<string, string>>({});
  const [family, setFamily] = useState<Family[]>(() => [emptyRow()]);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (key: string) => (e: { target: { value: string } }) => setValues((v) => ({ ...v, [key]: e.target.value }));

  function addRow() {
    setFamily((rows) => (rows.length < FAMILY_ROWS ? [...rows, emptyRow()] : rows));
  }

  function removeRow(index: number) {
    setFamily((rows) => rows.filter((_, i) => i !== index));
  }

  function setRow(index: number, key: keyof Family, value: string) {
    setFamily((rows) => rows.map((row, i) => (i === index ? { ...row, [key]: value } : row)));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/api/membership", {
        body: {
          fullName: values.fullName,
          dateOfBirth: values.dateOfBirth,
          homePhone: values.homePhone,
          workPhone: values.workPhone,
          cellPhone: values.cellPhone,
          address: values.address,
          city: values.city,
          postalCode: values.postalCode,
          email: values.email,
          occupation: values.occupation,
          maritalStatus: values.maritalStatus,
          previousChurch: values.previousChurch,
          family,
          testimony: values.testimony,
          baptismDate: values.baptismDate,
          wishToBeBaptized: values.wishToBeBaptized,
          serveInterests: values.serveInterests,
          signature: values.signature,
          signedOn: values.signedOn,
        },
      });
      setSent(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="card mf-done" role="status">
        <h2>Thank you</h2>
        <p>Your membership form has been received.</p>
        <p className="fine">Questions? Call {church.phones[0]}.</p>
      </div>
    );
  }

  return (
    <form className="mf" onSubmit={submit}>
      <div className="mf-intro">
        <p>
          <span className="mf-label">English:</span> Fill out and return the following information:
        </p>
        <p className="mf-statement">
          I have received Jesus Christ as my personal Savior and Lord, and desire to become an active member and support the ministries of this
          church. Therefore I hereby apply for membership.
        </p>
        <p>
          <span className="mf-label">Lai:</span> A tanglei membership form hi phih law kuat tthan hna:
        </p>
        <p className="mf-statement">
          Jesuh Khrih cu keimah pumpak Khamhtu le Bawipa ah ka cohlan cang, cun hi Khrihfabu riantuannak ah a cawlcangmi chungtel sinak caah hi
          form hi ka rak phih.
        </p>
      </div>

      <div className="mf-grid">
        <div className="field mf-wide">
          <label htmlFor="mf-name">First &amp; Last Name</label>
          <input id="mf-name" autoComplete="name" required value={values.fullName ?? ""} onChange={set("fullName")} />
        </div>
        <div className="field">
          <label htmlFor="mf-dob">Date of Birth</label>
          <input id="mf-dob" type="date" required value={values.dateOfBirth ?? ""} onChange={set("dateOfBirth")} />
        </div>
        <div className="field">
          <label htmlFor="mf-home">Home Phone</label>
          <input id="mf-home" type="tel" autoComplete="tel" required value={values.homePhone ?? ""} onChange={set("homePhone")} />
        </div>
        <div className="field">
          <label htmlFor="mf-work">Work Phone*</label>
          <input id="mf-work" type="tel" value={values.workPhone ?? ""} onChange={set("workPhone")} />
        </div>
        <div className="field">
          <label htmlFor="mf-cell">Cell Phone*</label>
          <input id="mf-cell" type="tel" value={values.cellPhone ?? ""} onChange={set("cellPhone")} />
        </div>
        <div className="field mf-wide">
          <label htmlFor="mf-address">Address</label>
          <input id="mf-address" autoComplete="street-address" required value={values.address ?? ""} onChange={set("address")} />
        </div>
        <div className="field">
          <label htmlFor="mf-city">City</label>
          <input id="mf-city" autoComplete="address-level2" required value={values.city ?? ""} onChange={set("city")} />
        </div>
        <div className="field">
          <label htmlFor="mf-postal">Postal Code</label>
          <input id="mf-postal" autoComplete="postal-code" required value={values.postalCode ?? ""} onChange={set("postalCode")} />
        </div>
        <div className="field">
          <label htmlFor="mf-email">E-Mail*</label>
          <input id="mf-email" type="email" autoComplete="email" value={values.email ?? ""} onChange={set("email")} />
        </div>
        <div className="field">
          <label htmlFor="mf-job">Occupation</label>
          <input id="mf-job" required value={values.occupation ?? ""} onChange={set("occupation")} />
        </div>
      </div>

      <fieldset className="mf-group">
        <legend>Marital Status</legend>
        <div className="mf-choices">
          {MARITAL.map((status) => (
            <label key={status} className="mf-choice">
              <input type="radio" name="maritalStatus" value={status} required checked={values.maritalStatus === status} onChange={set("maritalStatus")} />
              {status}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="field">
        <label htmlFor="mf-previous">Church previously attended (name of church &amp; City/Prov)</label>
        <input id="mf-previous" value={values.previousChurch ?? ""} onChange={set("previousChurch")} />
        <span className="fine">*If available and applicable.</span>
      </div>

      <fieldset className="mf-group">
        <legend>Family Members</legend>
        <div className="mf-family">
          <div className="mf-family-head" aria-hidden="true">
            <span>Name</span>
            <span>Relationship</span>
            <span>Birthdate</span>
          </div>
          {family.map((row, i) => (
            <div key={i} className="mf-family-item">
              <div className="mf-family-row">
                <div className="field">
                  <label htmlFor={`mf-fam-name-${i}`} className="mf-mobile-label">
                    Name
                  </label>
                  <input id={`mf-fam-name-${i}`} value={row.name} onChange={(e) => setRow(i, "name", e.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor={`mf-fam-rel-${i}`} className="mf-mobile-label">
                    Relationship
                  </label>
                  <input id={`mf-fam-rel-${i}`} value={row.relationship} onChange={(e) => setRow(i, "relationship", e.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor={`mf-fam-date-${i}`} className="mf-mobile-label">
                    Birthdate
                  </label>
                  <input id={`mf-fam-date-${i}`} type="date" value={row.birthdate} onChange={(e) => setRow(i, "birthdate", e.target.value)} />
                </div>
              </div>
              {i > 0 && (
                <button type="button" className="btn btn-ghost btn-sm mf-remove" onClick={() => removeRow(i)} aria-label={`Remove family member ${i + 1}`}>
                  Remove
                </button>
              )}
            </div>
          ))}
        </div>
        {family.length < FAMILY_ROWS && (
          <button type="button" className="btn btn-ghost btn-sm mf-add" onClick={addRow}>
            Add another family member
          </button>
        )}
      </fieldset>

      <fieldset className="mf-group">
        <legend>Personal testimony</legend>
        <p className="mf-prompt">When and how did you come to know Jesus Christ as your Savior?</p>
        <p className="mf-prompt mf-prompt-lai">Jesuh Khrih cu ka Khamhtu ah zeitik le zeitindah na rak hngalh?</p>
        <div className="field">
          <label htmlFor="mf-testimony" className="mf-sr">
            Personal testimony
          </label>
          <textarea id="mf-testimony" rows={10} required value={values.testimony ?? ""} onChange={set("testimony")} />
        </div>
      </fieldset>

      <div className="mf-grid">
        <div className="field">
          <label htmlFor="mf-baptized">Have you been baptized (date)?</label>
          <input id="mf-baptized" type="date" value={values.baptismDate ?? ""} onChange={set("baptismDate")} />
        </div>
        <fieldset className="mf-group mf-wish">
          <legend>If not, do you wish to be?</legend>
          <div className="mf-choices">
            {(["yes", "no"] as const).map((answer) => (
              <label key={answer} className="mf-choice">
                <input type="radio" name="wishToBeBaptized" value={answer} checked={values.wishToBeBaptized === answer} onChange={set("wishToBeBaptized")} />
                {answer === "yes" ? "Yes" : "No"}
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="field">
        <label htmlFor="mf-serve">
          What way(s) do you desire to serve within our church family (based on your interests, abilities, gifts, and time)?
        </label>
        <textarea id="mf-serve" rows={5} required value={values.serveInterests ?? ""} onChange={set("serveInterests")} />
      </div>

      <div className="mf-grid">
        <div className="field mf-wide">
          <SignaturePad id="mf-signature" onChange={(dataUrl) => setValues((v) => ({ ...v, signature: dataUrl }))} />
        </div>
        <div className="field">
          <label htmlFor="mf-signed">Date</label>
          <input id="mf-signed" type="date" required value={values.signedOn ?? ""} onChange={set("signedOn")} />
        </div>
      </div>

      {error && (
        <p className="notice notice-error" role="alert">
          {error}
        </p>
      )}

      <div className="btn-row">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Sending…" : "Submit membership form"}
        </button>
      </div>
    </form>
  );
}
