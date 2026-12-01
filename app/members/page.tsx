import type { Metadata } from "next";
import { MembersView } from "@/components/PeopleViews";

export const metadata: Metadata = { title: "Members" };

export default function MembersPage() {
  return (
    <div className="wrap">
      <header className="page-head">
        <h1>Members</h1>
      </header>
      <MembersView />
    </div>
  );
}
