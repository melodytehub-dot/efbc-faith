import type { Metadata } from "next";
import { LeadershipView } from "@/components/PeopleViews";

export const metadata: Metadata = { title: "Leadership" };

export default function LeadershipPage() {
  return <LeadershipView />;
}
