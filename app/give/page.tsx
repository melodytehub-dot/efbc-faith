import type { Metadata } from "next";
import Image from "next/image";
import { Icon } from "@/components/Icon";
import { church } from "@/lib/church";

export const metadata: Metadata = {
  title: "Give",
  description: "Ways to give to Emmanuel Farm Baptist Church, including offerings, tithes, missions, the church building, and ministries.",
};

const ways = [
  {
    name: "Offering",
    text: "Give an offering during worship as an expression of thanks to God.",
  },
  {
    name: "Tithe",
    text: "A tenth of your income, given to God as an act of worship and trust.",
  },
  {
    name: "Mission",
    text: "Support mission work and outreach beyond our congregation.",
  },
  {
    name: "Building",
    text: "Give toward the church building and its upkeep.",
  },
  {
    name: "Donate for ministries",
    text: "Support the work of our church ministries, including music, youth, children, and women’s ministries.",
  },
];

export default function GivePage() {
  return (
    <div className="wrap">
      <header className="page-head">
        <h1>Give</h1>
        <a className="give-jump" href="#giving-zelle">Find the Zelle QR code</a>
      </header>

      <div className="give-layout">
        <section aria-labelledby="giving-ways">
          <h2 id="giving-ways">Ways to give</h2>
          <dl className="give-ways">
            {ways.map((way) => (
              <div key={way.name}>
                <dt>{way.name}</dt>
                <dd>{way.text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="card give-zelle" aria-labelledby="giving-zelle">
          <h2 id="giving-zelle">Give through Zelle</h2>
          <p>Scan this QR code to give to {church.name}.</p>
          <Image
            className="give-qr"
            src="/images/giving-zelle.jpg"
            alt={`Zelle giving QR code for ${church.name}`}
            width={1290}
            height={1715}
          />
          <p>Questions about giving or where to direct your gift?</p>
          <a className="btn btn-ghost" href={`tel:${church.phoneLinks[0]}`}>
            <Icon name="phone" /> Call the church office
          </a>
        </section>
      </div>
    </div>
  );
}
