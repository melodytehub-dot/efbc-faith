import type { Metadata } from "next";
import { MinistryGroupView } from "@/components/PeopleViews";

// Ministries are managed in the dashboard after the site is built, so every group URL
// is served by one prerendered shell (see worker/index.ts) that loads the group itself.
export const dynamicParams = false;

export function generateStaticParams() {
  return [{ id: "_" }];
}

export const metadata: Metadata = { title: "Ministry" };

export default function MinistryGroupPage() {
  return <MinistryGroupView />;
}
