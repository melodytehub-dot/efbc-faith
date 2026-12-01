"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Icon, type IconName } from "./Icon";
import { church } from "@/lib/church";
import { api } from "@/lib/api";

const SEEN_EVENTS_KEY = "efbc-seen-events";

// Counts upcoming events this browser has not seen. Visiting the Events page marks them as seen.
function useNewEventCount(pathname: string) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (pathname.startsWith("/admin")) return;
    let active = true;
    api<{ events: { id: string }[] }>("/api/events")
      .then(({ events }) => {
        if (!active) return;
        const ids = events.map((event) => event.id);
        let seen: string[] = [];
        try {
          const saved: unknown = JSON.parse(window.localStorage.getItem(SEEN_EVENTS_KEY) || "[]");
          if (Array.isArray(saved)) seen = saved.filter((id): id is string => typeof id === "string");
        } catch {
          seen = [];
        }
        if (pathname.startsWith("/events")) {
          try {
            window.localStorage.setItem(SEEN_EVENTS_KEY, JSON.stringify(Array.from(new Set([...ids, ...seen])).slice(0, 300)));
          } catch {
            // Storage can be unavailable in private browsing; the dot then shows on the next visit.
          }
          setCount(0);
        } else {
          setCount(ids.filter((id) => !seen.includes(id)).length);
        }
      })
      .catch(() => active && setCount(0));
    return () => {
      active = false;
    };
  }, [pathname]);

  return count;
}

function NewDot({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <>
      <span className="new-dot" aria-hidden="true" />
      <span className="sr-only"> (new)</span>
    </>
  );
}

const navStart: { href: string; label: string }[] = [
  { href: "/", label: "Home" },
  { href: "/bible", label: "Bible" },
  { href: "/hymns", label: "Hymns" },
  { href: "/sermons", label: "Sermons" },
  { href: "/live", label: "Live" },
  { href: "/events", label: "Events" },
];

const churchItems: { href: string; label: string }[] = [
  { href: "/ministries", label: "Ministries" },
  { href: "/leadership", label: "Leadership" },
  { href: "/members", label: "Members" },
];

const navEnd: { href: string; label: string }[] = [
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

const menuItems: { href: string; label: string }[] = [
  { href: "/", label: "Home" },
  { href: "/bible", label: "Bible" },
  { href: "/hymns", label: "Hymns" },
  { href: "/readings", label: "Readings" },
  { href: "/sermons", label: "Sermons" },
  { href: "/live", label: "Live" },
  { href: "/events", label: "Events" },
  { href: "/ministries", label: "Ministries" },
  { href: "/leadership", label: "Leadership" },
  { href: "/members", label: "Members" },
  { href: "/prayer", label: "Prayer" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

const tabs: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/bible", label: "Bible", icon: "book" },
  { href: "/live", label: "Live", icon: "live" },
  { href: "/prayer", label: "Prayer", icon: "pray" },
  { href: "/more", label: "More", icon: "more" },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function Logo({ size = "sm" }: { size?: "sm" | "lg" }) {
  return (
    <img
      className={`brand-logo brand-logo-${size}`}
      src="/images/logo-full.png"
      alt={church.name}
      width={1500}
      height={508}
    />
  );
}

function NavDropdown({ label, items, pathname }: { label: string; items: { href: string; label: string }[]; pathname: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const active = items.some((item) => isActive(pathname, item.href));

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="nav-drop" ref={ref}>
      <button
        type="button"
        className="nav-drop-btn"
        aria-expanded={open}
        data-active={active || undefined}
        onClick={() => setOpen((v) => !v)}
      >
        {label}
        <Icon name="chevron-down" />
      </button>
      {open && (
        <div className="nav-drop-menu">
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(pathname, item.href) ? "page" : undefined}
            >
              {item.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function SiteHeader() {
  const pathname = usePathname() || "/";
  const [open, setOpen] = useState(false);
  const newEvents = useNewEventCount(pathname);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  if (pathname.startsWith("/admin")) return null;

  return (
    <>
    <header className="topbar">
      <div className="wrap topbar-inner">
        <Link href="/" className="brand" aria-label={`${church.name} home`}>
          <Logo />
        </Link>
        <nav className="nav" aria-label="Main">
          {navStart.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(pathname, item.href) ? "page" : undefined}
            >
              {item.label}
              <NewDot show={item.href === "/events" && newEvents > 0} />
            </Link>
          ))}
          <NavDropdown label="Church" items={churchItems} pathname={pathname} />
          {navEnd.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(pathname, item.href) ? "page" : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="top-actions">
          <Link href="/give" className="btn btn-primary btn-sm top-give">
            Give
          </Link>
          <button
            type="button"
            className="menu-btn"
            aria-expanded={open}
            aria-controls="site-drawer"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((v) => !v)}
          >
            <Icon name={open ? "close" : "menu"} />
          </button>
        </div>
      </div>
    </header>

    <div className="drawer" id="site-drawer" data-open={open}>
        <button type="button" className="drawer-scrim" tabIndex={open ? 0 : -1} aria-label="Close menu" onClick={() => setOpen(false)} />
        <nav className="drawer-panel" aria-label="Site menu" inert={!open}>
          <div className="drawer-head">
            <Logo />
          </div>
          {menuItems.map((item, i) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(pathname, item.href) ? "page" : undefined}
              style={{ "--i": i } as CSSProperties}
            >
              {item.label}
              <NewDot show={item.href === "/events" && newEvents > 0} />
              <Icon name="chevron-right" />
            </Link>
          ))}
          <Link href="/give" className="drawer-give" style={{ "--i": menuItems.length } as CSSProperties}>
            Give
          </Link>
        </nav>
    </div>
    </>
  );
}

export function TabBar() {
  const pathname = usePathname() || "/";
  if (pathname.startsWith("/admin")) return null;
  return (
    <nav className="tabbar" aria-label="App">
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={isActive(pathname, tab.href) ? "page" : undefined}
        >
          <span className="tab-ic">
            <Icon name={tab.icon} />
          </span>
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}

export function SiteFooter() {
  const pathname = usePathname() || "/";
  if (pathname.startsWith("/admin")) return null;
  return (
    <footer className="footer">
      <div className="wrap">
        <div className="footer-grid">
          <div>
            <Logo size="lg" />
            <p className="muted" style={{ marginTop: 16, maxWidth: "44ch" }}>
              A Burmese Chin congregation in Star City, Arkansas. Worship in English and Chin.
            </p>
          </div>
          <div>
            <h4>Visit</h4>
            <ul>
              <li>
                <a href={church.mapsUrl} target="_blank" rel="noopener noreferrer">
                  {church.address.line1}, {church.address.cityLine}
                </a>
              </li>
              {church.phones.map((p, i) => (
                <li key={p}>
                  <a href={`tel:${church.phoneLinks[i]}`}>{p}</a>
                </li>
              ))}
              {church.emails.slice(1).map((e) => (
                <li key={e}>
                  <a href={`mailto:${e}`}>{e}</a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4>Explore</h4>
            <ul>
              <li>
                <Link href="/bible">Bible</Link>
              </li>
              <li>
                <Link href="/hymns">Hymns and readings</Link>
              </li>
              <li>
                <Link href="/sermons">Sermons</Link>
              </li>
              <li>
                <Link href="/live">Watch live</Link>
              </li>
              <li>
                <Link href="/ministries">Ministries</Link>
              </li>
              <li>
                <Link href="/give">Give</Link>
              </li>
              <li>
                <Link href="/prayer">Prayer request</Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} {church.name}</span>
        </div>
      </div>
    </footer>
  );
}
