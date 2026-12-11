"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Icon, type IconName } from "./Icon";
import { FooterCopy, useSiteSettings } from "./SiteText";
import { church, socialLinks } from "@/lib/church";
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

type NavItem = { href: string; label: string };
type NavEntry = { label: string; href: string } | { label: string; items: NavItem[] };

const worshipItems: NavItem[] = [
  { href: "/bible", label: "Bible" },
  { href: "/hymns", label: "Hymns" },
  { href: "/readings", label: "Readings" },
  { href: "/sermons", label: "Sermons" },
  { href: "/live", label: "Live" },
  { href: "/prayer", label: "Prayer" },
];

const churchItems: NavItem[] = [
  { href: "/membership", label: "Membership" },
  { href: "/leadership", label: "Leadership" },
  { href: "/ministries", label: "Ministries" },
  { href: "/gallery", label: "Gallery" },
  { href: "/members", label: "Members" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

// Header menu. Categories are dropdowns on desktop and expandable groups in the mobile menu.
const navEntries: NavEntry[] = [
  { label: "Home", href: "/" },
  { label: "Worship", items: worshipItems },
  { label: "Events", href: "/events" },
  { label: "Church", items: churchItems },
  { label: "Blog", href: "/blog" },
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
  const settings = useSiteSettings();
  return (
    <img
      className={`brand-logo brand-logo-${size}`}
      src={settings?.logoUrl || "/images/logo-full.png"}
      alt={church.name}
      width={1500}
      height={508}
    />
  );
}

function FooterLogo() {
  const settings = useSiteSettings();
  return (
    <img
      className="footer-logo"
      src={settings?.footerLogoUrl || "/images/logo-footer.png"}
      alt={church.name}
      width={727}
      height={309}
    />
  );
}

// Keeps a menu mounted long enough to play its close animation.
function usePresence(open: boolean, ms = 170) {
  const [mounted, setMounted] = useState(open);
  useEffect(() => {
    if (open) {
      setMounted(true);
      return;
    }
    const timer = setTimeout(() => setMounted(false), ms);
    return () => clearTimeout(timer);
  }, [open, ms]);
  return open || mounted;
}

function NavDropdown({ label, items, pathname }: { label: string; items: { href: string; label: string }[]; pathname: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const active = items.some((item) => isActive(pathname, item.href));
  const present = usePresence(open);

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
      {present && (
        <div className="nav-drop-menu" data-state={open ? "open" : "closed"}>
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

function DrawerGroup({ label, items, pathname, index }: { label: string; items: NavItem[]; pathname: string; index: number }) {
  const active = items.some((item) => isActive(pathname, item.href));
  const [open, setOpen] = useState(active);
  const present = usePresence(open);

  useEffect(() => {
    if (active) setOpen(true);
  }, [active]);

  return (
    <div className="drawer-group" data-active={active || undefined} style={{ "--i": index } as CSSProperties}>
      <button type="button" className="drawer-group-btn" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {label}
        <Icon name="chevron-down" />
      </button>
      {present && (
        <div className="drawer-sub" data-state={open ? "open" : "closed"}>
          {items.map((item) => (
            <Link key={item.href} href={item.href} aria-current={isActive(pathname, item.href) ? "page" : undefined}>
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
          {navEntries.map((entry) =>
            "items" in entry ? (
              <NavDropdown key={entry.label} label={entry.label} items={entry.items} pathname={pathname} />
            ) : (
              <Link key={entry.href} href={entry.href} aria-current={isActive(pathname, entry.href) ? "page" : undefined}>
                {entry.label}
                <NewDot show={entry.href === "/events" && newEvents > 0} />
              </Link>
            ),
          )}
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
          {navEntries.map((entry, i) =>
            "items" in entry ? (
              <DrawerGroup key={entry.label} label={entry.label} items={entry.items} pathname={pathname} index={i} />
            ) : (
              <Link
                key={entry.href}
                href={entry.href}
                aria-current={isActive(pathname, entry.href) ? "page" : undefined}
                style={{ "--i": i } as CSSProperties}
              >
                {entry.label}
                <NewDot show={entry.href === "/events" && newEvents > 0} />
                <Icon name="chevron-right" />
              </Link>
            ),
          )}
          <Link href="/give" className="drawer-give" style={{ "--i": navEntries.length } as CSSProperties}>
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

const footerPages = [
  { title: "Pages", links: [["Our Team", "/leadership/"], ["Sermons", "/sermons/"], ["About Us", "/about/"], ["Our Ministries", "/ministries/"]] },
  { title: "Quick Access", links: [["Give", "/give/"], ["Prayer request", "/prayer/"], ["Contact us", "/contact/"]] },
  { title: "Resources", links: [["Church events", "/events/"], ["Blog", "/blog/"]] },
] as const;

function FooterCross() {
  return (
    <svg className="footer-cross" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M7 1h2v6h6v2H9v6H7V9H1V7h6z" />
    </svg>
  );
}

export function SiteFooter() {
  const pathname = usePathname() || "/";
  if (pathname.startsWith("/admin")) return null;
  return (
    <footer className="footer">
      <div className="wrap">
        <FooterLogo />
        <FooterCopy
          title="A Sacred Place of Worship, Faith, Deep Connection."
          message="Reach out for prayer requests, service times, or general questions. You can contact us by phone or email, or stop by the church."
        />
        <div className="footer-follow">
          <span>Follow us</span>
          <a href={socialLinks.facebook} target="_blank" rel="noopener noreferrer" aria-label="Facebook" title="Facebook">
            <Icon name="facebook" />
          </a>
          <a href={socialLinks.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram" title="Instagram">
            <Icon name="instagram" />
          </a>
        </div>

        <div className="footer-sections">
          <details className="footer-acc">
            <summary>
              Contact us
              <FooterCross />
            </summary>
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
              {church.emails.map((e) => (
                <li key={e}>
                  <a href={`mailto:${e}`}>{e}</a>
                </li>
              ))}
            </ul>
          </details>
          {footerPages.map((group) => (
            <details className="footer-acc" key={group.title}>
              <summary>
                {group.title}
                <FooterCross />
              </summary>
              <ul>
                {group.links.map(([label, href]) => (
                  <li key={href}>
                    <a href={href}>{label}</a>
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </div>

        <div className="footer-legal">
          <span>
            © {new Date().getFullYear()} {church.name}. All rights reserved.
          </span>
        </div>
      </div>
    </footer>
  );
}
