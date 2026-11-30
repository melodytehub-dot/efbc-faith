import type { Metadata } from "next";
import { LeadershipView } from "@/components/PeopleViews";

export const metadata: Metadata = { title: "Leadership" };

export default function LeadershipPage() {
  return (
    <div className="wrap">
      <header className="page-head">
        <span className="eyebrow">Leadership</span>
        <h1>Pastor and ministry leaders</h1>
      </header>
      <LeadershipView />
    </div>
  );
}
