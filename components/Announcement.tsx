"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { usePathname } from "next/navigation";
import { api } from "@/lib/api";

type Notice = { active: boolean; text?: string; link?: string | null };

export function Announcement() {
  const pathname = usePathname() || "/";
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(() => {
    if (pathname.startsWith("/admin")) return;
    let active = true;
    api<Notice>("/api/announcement")
      .then((data) => active && setNotice(data))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pathname]);

  if (pathname.startsWith("/admin") || !notice?.active || !notice.text) return null;

  // Scroll at a steady pace: about 50px per second over two copies of the text.
  const duration = Math.max(12, (notice.text.length * 8.5 * 2) / 50);

  return (
    <div className="announcement" role="region" aria-label="Church announcement">
      <div className="announcement-ticker">
        <div className="announcement-track" style={{ "--ticker-duration": `${duration}s` } as CSSProperties}>
          <span>{notice.text}</span>
          <span aria-hidden="true">{notice.text}</span>
          <span aria-hidden="true">{notice.text}</span>
          <span aria-hidden="true">{notice.text}</span>
        </div>
      </div>
      {notice.link && (
        <a href={notice.link} target={notice.link.startsWith("/") ? undefined : "_blank"} rel={notice.link.startsWith("/") ? undefined : "noopener noreferrer"}>
          Learn more
        </a>
      )}
    </div>
  );
}
