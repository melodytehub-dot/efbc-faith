import type { Metadata } from "next";
import { Icon } from "@/components/Icon";
import { church, aboutIntro, coreValues, leadership, mission, pastor, vision, verseOfTheDay } from "@/lib/church";

export const metadata: Metadata = { title: "About" };

export default function AboutPage() {
  const initials = (name: string) =>
    name
      .replace(/^Pu\.\s*/, "")
      .split(" ")
      .map((p) => p[0])
      .slice(0, 2)
      .join("")
      .toUpperCase();

  return (
    <div className="wrap">
      <header className="page-head">
        <h1>About us</h1>
        <p className="lede">{aboutIntro}</p>
      </header>

      <div className="photo" style={{ aspectRatio: "16 / 7" }}>
        <img src="/images/sanctuary.jpg" alt="Inside the sanctuary during a service" />
      </div>

      <section className="section grid-2" aria-label="Mission and vision">
        <div className="card">
          <span className="eyebrow">Our mission</span>
          <p style={{ marginTop: 16, color: "var(--muted)" }}>{mission}</p>
        </div>
        <div className="card">
          <span className="eyebrow">Our vision</span>
          <p style={{ marginTop: 16, color: "var(--muted)" }}>{vision}</p>
        </div>
      </section>

      <section className="section">
        <div className="verse">
          <blockquote>
            <p>&ldquo;{verseOfTheDay.english}&rdquo;</p>
          </blockquote>
          <cite>{verseOfTheDay.reference}</cite>
          <p className="chin">{verseOfTheDay.chin}</p>
        </div>
      </section>

      <section className="section grid-2" aria-labelledby="pastor-heading">
        <div className="card">
          <div className="photo" style={{ aspectRatio: "4 / 5", marginBottom: 20 }}>
            <img src="/images/pastor.jpg" alt="Rev. Dr. Van Bawi Kam" style={{ objectPosition: "50% 20%" }} />
          </div>
          <span className="eyebrow">Our pastor</span>
          <h2 id="pastor-heading" style={{ marginTop: 16 }}>{pastor.name}</h2>
          <p style={{ marginTop: 8, color: "var(--muted)" }}>{pastor.role}</p>
        </div>
        <div className="card" style={{ display: "grid", gap: 14 }}>
          {pastor.bio.map((paragraph) => (
            <p key={paragraph.slice(0, 24)} style={{ color: "var(--muted)" }}>
              {paragraph}
            </p>
          ))}
        </div>
      </section>

      <section className="section" aria-labelledby="book-heading">
        <div className="card" style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <span className="eyebrow">Book</span>
            <h2 id="book-heading" style={{ marginTop: 12 }}>Dongral i Kuli Phur Pa Diary</h2>
            <p style={{ marginTop: 8, color: "var(--muted)" }}>PDF, 153 pages</p>
          </div>
          <a
            className="btn btn-primary"
            href="/books/dongral-i-kuli-phur-pa-diary.pdf"
            target="_blank"
            rel="noopener noreferrer"
            data-pdf
            data-pdf-title="Dongral i Kuli Phur Pa Diary"
            aria-label="Open Dongral i Kuli Phur Pa Diary PDF"
          >
            <Icon name="book" /> Open PDF
          </a>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <h2>Core values</h2>
            <p>We commit to the following as a church family.</p>
          </div>
        </div>
        <div className="grid-3">
          {coreValues.map((v) => (
            <div key={v.title} className="value">
              <h3>{v.title}</h3>
              <p>{v.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <h2>Leadership</h2>
          </div>
        </div>
        <ul className="grid-3" style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {leadership.map((p) => (
            <li key={p.name} className="person">
              <span className="avatar" aria-hidden="true">
                {initials(p.name)}
              </span>
              <span>
                <b>{p.name}</b>
                <span>{p.role}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="section" style={{ paddingBottom: 8 }}>
        <div className="btn-row btn-pair">
          <a className="btn btn-primary" href="/contact/">
            Contact the church
          </a>
          <a className="btn btn-ghost" href="/live">
            Watch a service
          </a>
        </div>
      </section>
    </div>
  );
}
