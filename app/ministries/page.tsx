import type { Metadata } from "next";
import { MinistriesList } from "@/components/PeopleViews";

export const metadata: Metadata = { title: "Ministries" };

export default function MinistriesPage() {
  return (
    <div className="wrap">
      <header className="page-head">
        <h1>Ministries</h1>
        <p className="lede">Contact the church office to join or ask about a ministry.</p>
      </header>
      <MinistriesList />
    </div>
  );
}
