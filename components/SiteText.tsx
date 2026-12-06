"use client";

import { useEffect, useState } from "react";
import { siteSettings, type SiteSettings } from "@/lib/site";

export function useSiteSettings(): SiteSettings | null {
  const [settings, setSettings] = useState<SiteSettings | null>(null);

  useEffect(() => {
    let active = true;
    siteSettings().then((next) => active && setSettings(next));
    return () => {
      active = false;
    };
  }, []);

  return settings;
}

export function HomeHeadline({ headline, subline }: { headline: string; subline: string }) {
  const settings = useSiteSettings();
  return (
    <>
      <h1>{settings?.copy?.headline || headline}</h1>
      <p>{settings?.copy?.subline || subline}</p>
    </>
  );
}

export function FooterCopy({ title, message }: { title: string; message: string }) {
  const settings = useSiteSettings();
  return (
    <>
      <h2 className="footer-title">{settings?.copy?.footerTitle || title}</h2>
      <p className="footer-lede">{settings?.copy?.footerMessage || message}</p>
    </>
  );
}
