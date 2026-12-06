import type { Metadata } from "next";
import Link from "next/link";
import { EventsList } from "@/components/EventsList";
import { church } from "@/lib/church";

export const metadata: Metadata = { title: "Events" };

export default function EventsPage() {
  return (
    <div className="wrap">
      <header className="page-head">
        <h1>Upcoming events</h1>
        <p className="lede">Questions about an event? Call {church.phones[0]}.</p>
        <Link href="/#weekly-services" className="section-link">View weekly service times</Link>
      </header>

      <section className="section" style={{ paddingTop: 36 }}>
        <EventsList />
      </section>
    </div>
  );
}
