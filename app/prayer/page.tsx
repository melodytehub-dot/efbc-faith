import type { Metadata } from "next";
import { Icon } from "@/components/Icon";
import { PrayerRequests } from "@/components/PrayerRequests";
import { church } from "@/lib/church";

export const metadata: Metadata = { title: "Prayer" };

export default function PrayerPage() {
  return (
    <div className="wrap">
      <header className="page-head">
        <h1>Prayer</h1>
      </header>

      <div className="photo" style={{ aspectRatio: "16 / 6", marginBottom: 28 }}>
        <img src="/images/prayer-gathering.jpg" alt="Jesus praying with a group of people on a hillside at sunset" style={{ objectFit: "cover" }} />
      </div>

      <PrayerRequests />

      <section className="section">
        <div className="card" style={{ display: "grid", gap: 18, maxWidth: 640 }}>
          <h3>Prefer to talk?</h3>
          <p className="muted">Call the church office and we will pray with you.</p>
          <div className="btn-row btn-pair">
            <a className="btn btn-ghost" href={`tel:${church.phoneLinks[0]}`}>
              <Icon name="phone" /> {church.phones[0]}
            </a>
            <a className="btn btn-ghost" href={`tel:${church.phoneLinks[1]}`}>
              <Icon name="phone" /> {church.phones[1]}
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
