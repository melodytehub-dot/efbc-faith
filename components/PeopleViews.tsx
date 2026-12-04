"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Icon } from "@/components/Icon";
import { church } from "@/lib/church";
import type { Family, PeopleData } from "@/lib/people";

function usePeople() {
  const [data, setData] = useState<PeopleData | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    api<PeopleData>("/api/people")
      .then((next) => active && setData(next))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, []);

  return { data, failed };
}

function Photo({ url, alt }: { url: string | null; alt: string }) {
  if (!url) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={alt} loading="lazy" />;
}

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

const TERMS = ["2025 - 2026", "2022 - 2026", "2020 - 2022"];
const CURRENT_TERM = TERMS[0];

type StaffPerson = { id: string; name: string; role: string; photoUrl: string | null };

function staffFrom(data: PeopleData): StaffPerson[] {
  const people: StaffPerson[] = [];
  if (data.pastor) {
    people.push({ id: "pastor", name: data.pastor.name, role: data.pastor.title ?? "Pastor", photoUrl: data.pastor.photoUrl });
  }
  for (const ministry of data.ministries) {
    for (const leader of ministry.leaders) {
      people.push({ id: leader.id, name: leader.name, role: leader.role ?? ministry.name, photoUrl: leader.photoUrl });
    }
  }
  return people;
}

function TermPicker({ value, onChange }: { value: string; onChange: (term: string) => void }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="term-picker">
      <span className="term-label">Term</span>
      <div className="term-select">
        <button type="button" className="term-button" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          <span>{value}</span>
          <svg className="term-chevron" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 14l6-6 6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        {open && (
          <ul className="term-menu" role="listbox" aria-label="Term">
            {TERMS.map((term) => {
              const selected = term === value;
              return (
                <li
                  key={term}
                  role="option"
                  aria-selected={selected}
                  tabIndex={0}
                  className={selected ? "term-option is-selected" : "term-option"}
                  onClick={() => {
                    onChange(term);
                    setOpen(false);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onChange(term);
                      setOpen(false);
                    }
                    if (e.key === "Escape") setOpen(false);
                  }}
                >
                  <span>{term}</span>
                  {selected && (
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

export function LeadershipView() {
  const { data, failed } = usePeople();
  const [term, setTerm] = useState(CURRENT_TERM);

  if (failed) {
    return (
      <div className="wrap">
        <p className="notice notice-error" role="alert">We could not load leadership right now. Please try again later.</p>
      </div>
    );
  }
  if (!data) return <div className="wrap"><p className="fine">Loading…</p></div>;

  const staff = term === CURRENT_TERM ? staffFrom(data) : [];

  return (
    <div className="staff-page">
      <header className="staff-hero">
        <p className="staff-eyebrow">Leadership</p>
        <h1>Staff</h1>
        <TermPicker value={term} onChange={setTerm} />
      </header>
      <div className="staff-body">
        {staff.length > 0 ? (
          <ul className="staff-grid">
            {staff.map((person) => (
              <li key={person.id} className="staff-card">
                <div className="staff-photo">
                  {person.photoUrl ? <Photo url={person.photoUrl} alt={person.name} /> : <span className="avatar" aria-hidden="true">{initials(person.name)}</span>}
                </div>
                <div className="staff-text">
                  <h2>{person.name}</h2>
                  <p>{person.role}</p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="staff-empty">Staff for this term will appear here.</p>
        )}
      </div>
    </div>
  );
}

function FamilyCard({ family }: { family: Family }) {
  return (
    <li className="person-card">
      <div className="person-photo">
        {family.photoUrl ? <Photo url={family.photoUrl} alt={`The ${family.name} family`} /> : <span className="avatar" aria-hidden="true">{initials(family.name)}</span>}
      </div>
      <div className="person-text">
        <h3>{family.name}</h3>
      </div>
    </li>
  );
}

export function MembersView() {
  const { data, failed } = usePeople();

  if (failed) return <p className="notice notice-error" role="alert">We could not load the member directory right now. Please try again later.</p>;
  if (!data) return <p className="fine">Loading…</p>;
  if (!data.directoryVisible) {
    return <p className="fine">The member directory is not available right now. Please contact the church office for more information.</p>;
  }

  return (
    <ul className="people-grid">
      {data.families.map((family) => (
        <FamilyCard key={family.id} family={family} />
      ))}
    </ul>
  );
}

export function MinistriesList() {
  const { data, failed } = usePeople();

  if (failed) return <p className="notice notice-error" role="alert">We could not load ministries right now. Please try again later.</p>;
  if (!data) return <p className="fine">Loading…</p>;

  return (
    <ul className="ministry-grid">
      {data.ministries.map((ministry) => {
        const image = ministry.photoUrl ?? ministry.leaders.find((leader) => leader.photoUrl)?.photoUrl ?? null;
        return (
        <li key={ministry.id} className="card ministry-card">
          {image && (
            <div className="ministry-photo">
              <Photo url={image} alt="" />
            </div>
          )}
          <h3>{ministry.name}</h3>
          <a className="btn btn-ghost btn-sm" href={`tel:${church.phoneLinks[0]}`}>
            <Icon name="phone" /> Call to ask
          </a>
        </li>
        );
      })}
    </ul>
  );
}
