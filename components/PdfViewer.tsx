"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";

type OpenPdf = { src: string; title: string };

// Opens local PDF links in a full-screen reader with an explicit close button.
// Links keep their normal href and target, so they still work without JavaScript.
export function PdfViewer() {
  const [pdf, setPdf] = useState<OpenPdf | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLAnchorElement | null>(null);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target as Element | null;
      const link = target?.closest?.("a[data-pdf]") as HTMLAnchorElement | null;
      if (!link) return;
      const src = link.getAttribute("href") || "";
      if (!src.startsWith("/")) return;
      event.preventDefault();
      triggerRef.current = link;
      setPdf({ src, title: link.dataset.pdfTitle || link.textContent?.trim() || "PDF" });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  useEffect(() => {
    if (!pdf) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPdf(null);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
      triggerRef.current?.focus();
    };
  }, [pdf]);

  if (!pdf) return null;

  return (
    <div className="pdf-overlay" role="dialog" aria-modal="true" aria-labelledby="pdf-viewer-title">
      <header className="pdf-bar">
        <p className="pdf-bar-title" id="pdf-viewer-title">
          <Icon name="book" />
          <span>{pdf.title}</span>
        </p>
        <div className="pdf-bar-actions">
          <a className="pdf-open" href={pdf.src} target="_blank" rel="noopener noreferrer">
            Open in new tab
          </a>
          <button ref={closeRef} type="button" className="pdf-close" aria-label="Close PDF" onClick={() => setPdf(null)}>
            <Icon name="close" />
          </button>
        </div>
      </header>
      <iframe className="pdf-frame" src={pdf.src} title={pdf.title} />
    </div>
  );
}
