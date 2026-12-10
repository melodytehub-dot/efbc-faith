"use client";

import { defaultServices } from "@/lib/site";
import { useSiteSettings } from "./SiteText";

// The home page schedule is managed in the admin so times can change with the season.
export function WeeklyServices() {
  const settings = useSiteSettings();
  const services = settings ? (settings.services ?? defaultServices()) : defaultServices();

  if (services.length === 0) return <p className="fine">No weekly services are listed right now.</p>;

  return (
    <>
      <p className="fine">All times are Central Time.</p>
      <dl className="home-services">
        {services.map((service) => (
          <div key={service.id}>
            <dt>{service.name}</dt>
            <dd>{[service.day, service.time].filter(Boolean).join(", ")}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
