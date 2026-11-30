import type { Metadata } from "next";
import { MembersView } from "@/components/PeopleViews";

export const metadata: Metadata = { title: "Member directory" };

export default function MembersPage() {
  return (
    <div className="wrap">
      <header className="page-head">
        <span className="eyebrow">Church family</span>
        <h1>Member directory</h1>
      </header>
      <MembersView />
    </div>
  );
}
