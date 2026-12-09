"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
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
    .filter((part) => /[A-Za-z]/.test(part))
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

const TERMS = ["2025 - 2026"];
const CURRENT_TERM = TERMS[0];
const ALL_POSITIONS = "all";
const STAFF_POSITION = "Staff";

type StaffPerson = {
  id: string;
  name: string;
  role: string;
  position: string;
  photoUrl: string | null;
  ministryId: string | null;
};
type FilterOption = { value: string; label: string };

type StaffGroup = { id: string; name: string; people: StaffPerson[] };

type GroupMember = {
  id: string;
  name: string;
  role: string;
  email: string | null;
  phone: string | null;
  description: string | null;
  photoUrl: string | null;
};

const OFFICER_COUNCIL = "officer council";

function officerCouncil(data: PeopleData) {
  return data.ministries.find((ministry) => ministry.name.trim().toLowerCase() === OFFICER_COUNCIL) ?? null;
}

function sameName(a: string, b: string) {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

function ministryMembers(data: PeopleData, ministryId: string): GroupMember[] {
  const ministry = data.ministries.find((item) => item.id === ministryId);
  if (!ministry) return [];
  const members: GroupMember[] = ministry.leaders.map((leader) => ({
    id: leader.id,
    name: leader.name,
    role: leader.role ?? ministry.name,
    email: leader.email,
    phone: leader.phone,
    description: leader.description,
    photoUrl: leader.photoUrl,
  }));

  // The pastor leads the Officer Council, so he belongs at the front of that group.
  const pastor = data.pastor;
  if (ministry.name.trim().toLowerCase() === OFFICER_COUNCIL && pastor && !members.some((person) => sameName(person.name, pastor.name))) {
    members.unshift({
      id: "pastor",
      name: pastor.name,
      role: pastor.title ?? "Pastor",
      email: null,
      phone: null,
      description: pastor.bio,
      photoUrl: pastor.photoUrl,
    });
  }

  return members;
}

function staffGroups(data: PeopleData): StaffGroup[] {
  const groups: StaffGroup[] = data.ministries.map((ministry) => {
    const isStaff = ministry.name === "Church Staff";
    return {
      id: ministry.id,
      name: ministry.name,
      people: ministry.leaders.map((leader) => {
        const role = leader.role ?? ministry.name;
        return {
          id: leader.id,
          name: leader.name,
          role,
          position: isStaff ? STAFF_POSITION : role,
          photoUrl: leader.photoUrl,
          ministryId: ministry.id,
        };
      }),
    };
  });

  if (data.pastor) {
    const role = data.pastor.title ?? "Pastor";
    const name = data.pastor.name.trim().toLowerCase();
    const listed = groups.some((group) => group.people.some((person) => person.name.trim().toLowerCase() === name));
    if (!listed) {
      groups.unshift({
        id: "pastor",
        name: "Pastor",
        people: [
          {
            id: "pastor",
            name: data.pastor.name,
            role,
            position: role,
            photoUrl: data.pastor.photoUrl,
            ministryId: officerCouncil(data)?.id ?? null,
          },
        ],
      });
    }
  }

  return groups.filter((group) => group.people.length > 0);
}

function positionOptions(staff: StaffPerson[]): FilterOption[] {
  const seen = new Set<string>();
  const options: FilterOption[] = [{ value: ALL_POSITIONS, label: "All positions" }];
  for (const person of staff) {
    if (seen.has(person.position)) continue;
    seen.add(person.position);
    options.push({ value: person.position, label: person.position });
  }
  return options;
}

function FilterPicker({ label, value, options, onChange }: { label: string; value: string; options: FilterOption[]; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const current = options.find((option) => option.value === value)?.label ?? value;

  const choose = (next: string) => {
    onChange(next);
    setOpen(false);
  };

  return (
    <div className="term-picker">
      <span className="term-label">{label}</span>
      <div className="term-select">
        <button type="button" className="term-button" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          <span>{current}</span>
          <svg className="term-chevron" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 14l6-6 6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        {open && (
          <ul className="term-menu" role="listbox" aria-label={label}>
            {options.map((option) => {
              const selected = option.value === value;
              return (
                <li
                  key={option.value}
                  role="option"
                  aria-selected={selected}
                  tabIndex={0}
                  className={selected ? "term-option is-selected" : "term-option"}
                  onClick={() => choose(option.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      choose(option.value);
                    }
                    if (e.key === "Escape") setOpen(false);
                  }}
                >
                  <span>{option.label}</span>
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
  const [position, setPosition] = useState(ALL_POSITIONS);

  if (failed) {
    return (
      <div className="wrap">
        <p className="notice notice-error" role="alert">We could not load leadership right now. Please try again later.</p>
      </div>
    );
  }
  if (!data) return <div className="wrap"><p className="fine">Loading…</p></div>;

  const termStaff = term === CURRENT_TERM ? staffGroups(data) : [];
  const everyone = termStaff.flatMap((group) => group.people);
  const groups = (position === ALL_POSITIONS ? termStaff : termStaff.map((group) => ({ ...group, people: group.people.filter((person) => person.position === position) }))).filter(
    (group) => group.people.length > 0,
  );

  return (
    <div className="staff-page">
      <header className="staff-hero">
        <p className="staff-eyebrow">Our church family</p>
        <h1 className="staff-title">Leadership</h1>
        <div className="filter-row">
          <FilterPicker label="Term" value={term} options={TERMS.map((t) => ({ value: t, label: t }))} onChange={setTerm} />
          <FilterPicker label="Position" value={position} options={positionOptions(everyone)} onChange={setPosition} />
        </div>
      </header>
      <div className="staff-body">
        {groups.length > 0 ? (
          groups.map((group) => (
            <section key={group.id} className="staff-group" aria-labelledby={`staff-group-${group.id}`}>
              <h2 id={`staff-group-${group.id}`} className="staff-group-title">
                {group.name}
              </h2>
              <ul className="staff-grid">
                {group.people.map((person) => {
                  const href = person.ministryId ? `/ministries/${person.ministryId}/${person.id}/` : null;
                  const content = (
                    <>
                      <div className="staff-photo">
                        {person.photoUrl ? <Photo url={person.photoUrl} alt={person.name} /> : <span className="avatar" aria-hidden="true">{initials(person.name)}</span>}
                      </div>
                      <div className="staff-text">
                        <h3>{person.name}</h3>
                        <p>{person.role}</p>
                      </div>
                    </>
                  );
                  return (
                    <li key={person.id} className="staff-card">
                      {href ? (
                        // Plain link: ministry profiles are runtime pages, so a full page load is required.
                        <a className="staff-card-link" href={href} aria-label={`View ${person.name}'s profile`}>
                          {content}
                        </a>
                      ) : (
                        <div className="staff-card-link">{content}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        ) : (
          <p className="staff-empty">{termStaff.length === 0 ? "Staff for this term will appear here." : "No one is listed for this position."}</p>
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
        const count = ministryMembers(data, ministry.id).length;
        return (
          <li key={ministry.id} className="card ministry-card">
            <a className="ministry-card-link" href={`/ministries/${ministry.id}/`} aria-label={`View ${ministry.name}`}>
              {image ? (
                <div className="ministry-photo">
                  <Photo url={image} alt="" />
                </div>
              ) : (
                <div className="ministry-photo ministry-photo-empty" aria-hidden="true">
                  <span>{initials(ministry.name)}</span>
                </div>
              )}
              <div className="ministry-card-body">
                <h3>{ministry.name}</h3>
                <p className="ministry-count">
                  {count} {count === 1 ? "person" : "people"}
                </p>
                <span className="btn btn-ghost btn-sm">
                  View group
                  <Icon name="arrow-right" />
                </span>
              </div>
            </a>
          </li>
        );
      })}
    </ul>
  );
}

// ---------- Ministry group ----------

export function MinistryGroupView() {
  const pathname = usePathname() || "";
  const ministryId = pathname.split("/").filter(Boolean)[1] ?? "";
  const { data, failed } = usePeople();

  useEffect(() => {
    if (!data) return;
    const ministry = data.ministries.find((item) => item.id === ministryId);
    if (ministry) document.title = `${ministry.name} | Emmanuel Farm Baptist Church`;
  }, [data, ministryId]);

  if (failed) {
    return (
      <div className="wrap">
        <p className="notice notice-error" role="alert">We could not load this ministry right now. Please try again later.</p>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="wrap" aria-busy="true" style={{ minHeight: "50vh" }}>
        <p className="fine">Loading…</p>
      </div>
    );
  }

  const ministry = data.ministries.find((item) => item.id === ministryId);
  if (!ministry) {
    return (
      <div className="wrap">
        <div className="empty" style={{ marginTop: 48 }}>
          <h1>This ministry is not available</h1>
          <p>
            <Link href="/ministries/">See all ministries</Link>
          </p>
        </div>
      </div>
    );
  }

  const members = ministryMembers(data, ministry.id);

  return (
    <div className="ministry-group-page">
      <div className="wrap">
        <nav className="crumb" aria-label="Breadcrumb">
          <Link href="/ministries/">Ministries</Link>
          <span aria-hidden="true">/</span>
          <span>{ministry.name}</span>
        </nav>
        <header className={ministry.photoUrl ? "group-head" : "group-head group-head-solo"}>
          {ministry.photoUrl && (
            <div className="group-photo">
              <Photo url={ministry.photoUrl} alt={`${ministry.name} group`} />
            </div>
          )}
          <div className="group-head-text">
            <h1>{ministry.name}</h1>
            <p className="group-count">
              {members.length} {members.length === 1 ? "member" : "members"}
            </p>
          </div>
        </header>

        {members.length > 0 ? (
          <ul className="staff-grid member-grid">
            {members.map((person) => (
              <li key={person.id} className="staff-card">
                <a className="staff-card-link" href={`/ministries/${ministry.id}/${person.id}/`} aria-label={`View ${person.name}'s profile`}>
                  <div className="staff-photo">
                    {person.photoUrl ? <Photo url={person.photoUrl} alt={person.name} /> : <span className="avatar" aria-hidden="true">{initials(person.name)}</span>}
                  </div>
                  <div className="staff-text">
                    <h3>{person.name}</h3>
                    <p>{person.role}</p>
                  </div>
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="staff-empty">The people serving in this ministry will appear here.</p>
        )}
      </div>
    </div>
  );
}

// ---------- One person's profile ----------

export function LeaderProfileView() {
  const pathname = usePathname() || "";
  const parts = pathname.split("/").filter(Boolean);
  const ministryId = parts[1] ?? "";
  const leaderId = parts[2] ?? "";
  const { data, failed } = usePeople();

  const ministry = data?.ministries.find((item) => item.id === ministryId) ?? null;
  const person = ministry ? ministryMembers(data as PeopleData, ministry.id).find((item) => item.id === leaderId) ?? null : null;

  useEffect(() => {
    if (person) document.title = `${person.name} | Emmanuel Farm Baptist Church`;
  }, [person?.name]);

  if (failed) {
    return (
      <div className="wrap">
        <p className="notice notice-error" role="alert">We could not load this profile right now. Please try again later.</p>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="wrap" aria-busy="true" style={{ minHeight: "50vh" }}>
        <p className="fine">Loading…</p>
      </div>
    );
  }
  if (!ministry || !person) {
    return (
      <div className="wrap">
        <div className="empty" style={{ marginTop: 48 }}>
          <h1>This profile is not available</h1>
          <p>
            <a href={ministry ? `/ministries/${ministry.id}/` : "/ministries/"}>{ministry ? `Back to ${ministry.name}` : "See all ministries"}</a>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="wrap leader-profile-page">
      <nav className="crumb" aria-label="Breadcrumb">
        <Link href="/ministries/">Ministries</Link>
        <span aria-hidden="true">/</span>
        <a href={`/ministries/${ministry.id}/`}>{ministry.name}</a>
        <span aria-hidden="true">/</span>
        <span>{person.name}</span>
      </nav>

      <article className="leader-profile">
        <div className="leader-portrait">
          {person.photoUrl ? <Photo url={person.photoUrl} alt={person.name} /> : <span className="avatar" aria-hidden="true">{initials(person.name)}</span>}
        </div>
        <div className="leader-details">
          <p className="staff-eyebrow">{ministry.name}</p>
          <h1>{person.name}</h1>
          <p className="leader-role">{person.role}</p>

          <section className="leader-section" aria-labelledby="leader-contact">
            <h2 id="leader-contact">Contact</h2>
            <dl className="leader-contact">
              {person.phone && (
                <div>
                  <dt>Phone</dt>
                  <dd>
                    <a href={`tel:${person.phone.replace(/[^\d+]/g, "")}`}>{person.phone}</a>
                  </dd>
                </div>
              )}
              {person.email && (
                <div>
                  <dt>Email</dt>
                  <dd>
                    <a href={`mailto:${person.email}`}>{person.email}</a>
                  </dd>
                </div>
              )}
              <div>
                <dt>Ministry</dt>
                <dd>
                  <a href={`/ministries/${ministry.id}/`}>{ministry.name}</a>
                </dd>
              </div>
            </dl>
          </section>

          {person.description && (
            <section className="leader-section" aria-labelledby="leader-bio">
              <h2 id="leader-bio">Short bio</h2>
              <p className="leader-bio">{person.description}</p>
            </section>
          )}

          <div className="btn-row">
            <a className="btn btn-ghost" href={`/ministries/${ministry.id}/`}>
              Back to {ministry.name}
            </a>
            <a className="btn btn-ghost" href={`tel:${church.phoneLinks[0]}`}>
              <Icon name="phone" /> Call the church
            </a>
          </div>
        </div>
      </article>
    </div>
  );
}
