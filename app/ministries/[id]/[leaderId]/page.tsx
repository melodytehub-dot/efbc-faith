import type { Metadata } from "next";
import { LeaderProfileView } from "@/components/PeopleViews";

// Profiles are managed in the dashboard after the site is built, so every profile URL
// is served by one prerendered shell (see worker/index.ts) that loads the person itself.
export const dynamicParams = false;

export function generateStaticParams() {
  return [{ id: "_", leaderId: "_" }];
}

export const metadata: Metadata = { title: "Profile" };

export default function MinistryProfilePage() {
  return <LeaderProfileView />;
}
