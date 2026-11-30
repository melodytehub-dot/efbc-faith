import type { Metadata } from "next";
import { MinistriesList } from "@/components/PeopleViews";

export const metadata: Metadata = { title: "Ministries" };

export default function MinistriesPage() {
  return (
    <div className="wrap">
      <header className="page-head">
        <span className="eyebrow">Community</span>
        <h1>Ministries for every generation</h1>
        <p className="lede">Contact the church office to join or ask about a ministry.</p>
      </header>
      <MinistriesList />
    </div>
  );
}
