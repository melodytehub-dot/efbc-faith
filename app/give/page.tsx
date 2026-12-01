import type { Metadata } from "next";
import { Icon } from "@/components/Icon";
import { church } from "@/lib/church";

export const metadata: Metadata = { title: "Give" };

export default function GivePage() {
  return (
    <div className="wrap">
      <header className="page-head">
        <h1>Give</h1>
        <p className="lede">
          Contact the church office to give or to ask how your gift is used.
        </p>
      </header>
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
