import type { Metadata } from "next";
import { ContactForm } from "@/components/ContactForm";
import { Icon } from "@/components/Icon";
import { church } from "@/lib/church";

export const metadata: Metadata = { title: "Contact" };

export default function ContactPage() {
  return (
    <div className="wrap">
      <header className="page-head">
        <h1>Contact</h1>
        <p className="lede">Call, email, or visit us in Star City.</p>
      </header>

      <div className="grid-2" style={{ alignItems: "start" }}>
        <div className="stack">
          <div className="card" style={{ display: "grid", gap: 22 }}>
            <div className="info-item">
              <span className="tile-ic">
                <Icon name="pin" />
              </span>
              <div>
                <b>Address</b>
                <a href={church.mapsUrl} target="_blank" rel="noopener noreferrer">
                  {church.address.line1}
                  <br />
                  {church.address.cityLine}
                </a>
              </div>
            </div>
            <div className="info-item">
              <span className="tile-ic">
                <Icon name="phone" />
              </span>
              <div>
                <b>Phone</b>
                {church.phones.map((p, i) => (
                  <a key={p} href={`tel:${church.phoneLinks[i]}`} style={{ display: "block" }}>
                    {p}
                  </a>
                ))}
              </div>
            </div>
            <div className="info-item">
              <span className="tile-ic">
                <Icon name="mail" />
              </span>
              <div>
                <b>Email</b>
                {church.emails.map((e) => (
                  <span key={e} style={{ display: "block" }}>
                    {e}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <div className="photo" style={{ aspectRatio: "4 / 3" }}>
            <img src="/images/contact.jpg" alt="A pastor speaking from the pulpit" style={{ objectPosition: "50% 10%" }} />
          </div>
        </div>

        <div className="stack">
          <h2>Send us a message</h2>
          <ContactForm />
        </div>
      </div>
    </div>
  );
}
