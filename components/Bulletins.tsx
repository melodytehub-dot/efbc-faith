"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Icon } from "./Icon";

type PublicBulletin = { name: string; url: string; updatedAt: string };
type BulletinsData = { sunday: PublicBulletin | null; em: PublicBulletin | null };

const slots = [
  { key: "sunday", label: "Sunday Bulletin" },
  { key: "em", label: "E & M Bulletin" },
] as const;

export function Bulletins() {
  const [data, setData] = useState<BulletinsData | null>(null);

  useEffect(() => {
    let active = true;
    api<BulletinsData>("/api/bulletins")
      .then((found) => active && setData(found))
      .catch(() => active && setData({ sunday: null, em: null }));
    return () => {
      active = false;
    };
  }, []);

  const available = data ? slots.filter((slot) => data[slot.key]) : [];
  if (available.length === 0) return null;

  return (
    <div className="home-bulletins">
      {available.map((slot) => {
        const file = data![slot.key]!;
        return (
          <a
            key={slot.key}
            className="card bulletin-card"
            href={file.url}
            target="_blank"
            rel="noopener noreferrer"
            data-pdf
            data-pdf-title={slot.label}
            aria-label={`Open ${slot.label} PDF`}
          >
            <span className="bulletin-ic">
              <Icon name="book" />
            </span>
            <span className="bulletin-text">
              <span className="bulletin-label">{slot.label}</span>
              <span className="bulletin-action">Open PDF</span>
            </span>
          </a>
        );
      })}
    </div>
  );
}
