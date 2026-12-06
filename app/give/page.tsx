import type { Metadata } from "next";
import { Icon } from "@/components/Icon";
import { church } from "@/lib/church";

export const metadata: Metadata = { title: "Give" };

const ways = [
  {
    name: "Offering",
    text: "Gifts brought during worship, as a way of thanking God for his goodness.",
  },
  {
    name: "Tithe",
    text: "A tenth of your income, given to God as an act of worship and trust.",
  },
  {
    name: "Mission",
    text: "Support for mission work and outreach beyond our own congregation.",
  },
  {
    name: "Building",
    text: "Gifts toward the church building and its upkeep.",
  },
  {
    name: "Donate for ministries",
    text: "Support for the ministries of the church and the people they serve.",
  },
];

export default function GivePage() {
  return (
    <div className="wrap">
      <header className="page-head">
        <h1>Give</h1>
        <p className="lede">
          Five ways to support the church. Contact the church office to give or to ask how your gift is used.
        </p>
      </header>

      <section className="section" aria-label="Ways to give">
        <div className="give-grid">
          {ways.map((way, index) => (
            <article className="card give-card" key={way.name}>
              <span className="give-num">{String(index + 1).padStart(2, "0")}</span>
              <h2>{way.name}</h2>
              <p>{way.text}</p>
            </article>
          ))}
        </div>
      </section>

      <div className="card" style={{ maxWidth: 640, display: "grid", gap: 18 }}>
        <div className="info-item">
          <span className="tile-ic">
            <Icon name="heart" />
          </span>
          <div>
            <b>Church office</b>
          </div>
        </div>
        <div className="btn-row">
          <a className="btn btn-primary" href={`tel:${church.phoneLinks[0]}`}>
            <Icon name="phone" /> Call the office
          </a>
        </div>
      </div>
    </div>
  );
}
