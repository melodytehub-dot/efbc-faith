import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/Icon";

export const metadata: Metadata = { title: "More" };

const items = [
  { href: "/hymns", title: "Hymns", sub: "Hymn book" },
  { href: "/readings", title: "Readings", sub: "Scripture readings" },
  { href: "/bible-quiz", title: "Bible quiz", sub: "Questions from the Bible" },
  { href: "/sermons", title: "Sermons", sub: "Recent messages" },
  { href: "/events", title: "Events", sub: "Upcoming gatherings" },
  { href: "/blog", title: "Blog", sub: "Articles from the church" },
  { href: "/membership", title: "Membership", sub: "Join the church family" },
  { href: "/ministries", title: "Ministries", sub: "Groups and their leaders" },
  { href: "/leadership", title: "Leadership", sub: "Pastor and ministry leaders" },
  { href: "/members", title: "Members", sub: "Church family" },
  { href: "/give", title: "Give", sub: "Support the church" },
  { href: "/about", title: "About", sub: "Who we are" },
  { href: "/contact", title: "Contact", sub: "Address and phone" },
  { href: "/gallery", title: "Gallery", sub: "Photos from church life" },
];

export default function MorePage() {
  return (
    <div className="wrap">
      <header className="page-head">
        <h1>More</h1>
      </header>
      <ul className="more-grid">
        {items.map((it) => (
          <li key={it.href}>
            <Link href={it.href}>
              <span className="row-main">
                <span className="row-title" style={{ display: "block" }}>
                  {it.title}
                </span>
                <span className="row-sub">{it.sub}</span>
              </span>
              <Icon name="chevron-right" className="chev" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
