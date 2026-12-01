import type { Metadata } from "next";
import { LeadershipView } from "@/components/PeopleViews";

export const metadata: Metadata = { title: "Leadership" };

export default function LeadershipPage() {
  return (
    <div className="wrap">
      <header className="page-head">
        <h1>Leadership</h1>
      </header>
      <LeadershipView />
    </div>
  );
}
