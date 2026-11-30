"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Icon } from "@/components/Icon";
import { church } from "@/lib/church";
import type { Family, Leader, Ministry, PeopleData, Pastor } from "@/lib/people";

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

function PastorCard({ pastor }: { pastor: Pastor }) {
  return (
    <article className="pastor-card">
      <div className="pastor-photo">
        {pastor.photoUrl ? <Photo url={pastor.photoUrl} alt={pastor.name} /> : <span className="avatar" aria-hidden="true">{initials(pastor.name)}</span>}
      </div>
      <div>
        {pastor.title && <p className="eyebrow">{pastor.title}</p>}
        <h2>{pastor.name}</h2>
        {pastor.bio && <p className="pastor-bio">{pastor.bio}</p>}
      </div>
    </article>
  );
}

function LeaderCard({ leader }: { leader: Leader }) {
  return (
    <li className="person-card">
      <div className="person-photo">
        {leader.photoUrl ? <Photo url={leader.photoUrl} alt={leader.name} /> : <span className="avatar" aria-hidden="true">{initials(leader.name)}</span>}
      </div>
      <div className="person-text">
        <h3>{leader.name}</h3>
        {leader.role && <p className="fine">{leader.role}</p>}
        {leader.phone && (
          <a className="fine" href={`tel:${leader.phone.replace(/[^+\d]/g, "")}`}>
            {leader.phone}
          </a>
        )}
        {leader.description && <p>{leader.description}</p>}
      </div>
    </li>
  );
}

function MinistryBlock({ ministry }: { ministry: Ministry }) {
  return (
    <section className="section" aria-labelledby={`ministry-${ministry.id}`}>
      <div className="section-head">
        <div>
          <h2 id={`ministry-${ministry.id}`}>{ministry.name}</h2>
        </div>
      </div>
      {ministry.leaders.length > 0 ? (
        <ul className="people-grid">
          {ministry.leaders.map((leader) => (
            <LeaderCard key={leader.id} leader={leader} />
          ))}
        </ul>
      ) : (
        <p className="fine">Leaders for this ministry will appear here.</p>
      )}
    </section>
  );
}

export function LeadershipView() {
  const { data, failed } = usePeople();

  if (failed) return <p className="notice notice-error" role="alert">We could not load leadership right now. Please try again later.</p>;
  if (!data) return <p className="fine">Loading…</p>;

  const withLeaders = data.ministries.filter((m) => m.leaders.length > 0);

  return (
    <>
      {data.pastor && (
        <section className="section" aria-label="Pastor">
          <PastorCard pastor={data.pastor} />
        </section>
      )}
      {withLeaders.map((ministry) => (
        <MinistryBlock key={ministry.id} ministry={ministry} />
      ))}
    </>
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
