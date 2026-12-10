"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { Icon } from "@/components/Icon";

type OpenPdf = { src: string; title: string };
type Status = "loading" | "ready" | "error";

// Opens local PDF links in a full-screen reader with an explicit close button.
// Pages are drawn to canvas by PDF.js so they fit the screen on iOS as well as desktop.
export function PdfViewer() {
  const [pdf, setPdf] = useState<OpenPdf | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const closeRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLAnchorElement | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const pagesRef = useRef<HTMLDivElement>(null);
  const docRef = useRef<PDFDocumentProxy | null>(null);
  const tasksRef = useRef<RenderTask[]>([]);
  const observerRef = useRef<IntersectionObserver | null>(null);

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
      setStatus("loading");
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

  useEffect(() => {
    if (!pdf) return;
    let cancelled = false;
    tasksRef.current = [];
    observerRef.current?.disconnect();
    const host = pagesRef.current;
    if (host) host.replaceChildren();

    (async () => {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      const doc = await pdfjs.getDocument({ url: pdf.src }).promise;
      if (cancelled) {
        void doc.destroy();
        return;
      }
      docRef.current = doc;
      setStatus("ready");
    })().catch(() => {
      if (!cancelled) setStatus("error");
    });

    return () => {
      cancelled = true;
      observerRef.current?.disconnect();
      observerRef.current = null;
      for (const task of tasksRef.current) {
        try {
          task.cancel();
        } catch {
          // already finished
        }
      }
      tasksRef.current = [];
      if (docRef.current) {
        void docRef.current.destroy();
        docRef.current = null;
      }
    };
  }, [pdf]);

  useEffect(() => {
    const doc = docRef.current;
    const host = pagesRef.current;
    const scroller = scrollRef.current;
    if (status !== "ready" || !doc || !host || !scroller) return;
    let cancelled = false;

    (async () => {
      const first = await doc.getPage(1);
      if (cancelled) return;
      const base = first.getViewport({ scale: 1 });
      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const holder = entry.target as HTMLElement;
            observer.unobserve(holder);
            const pageNumber = Number(holder.dataset.page);
            if (pageNumber) void renderPage(doc, pageNumber, holder, tasksRef).catch(() => undefined);
          }
        },
        { root: scroller, rootMargin: "800px 0px" },
      );
      observerRef.current = observer;

      for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
        const holder = document.createElement("div");
        holder.className = "pdf-page";
        holder.dataset.page = String(pageNumber);
        holder.style.aspectRatio = `${base.width} / ${base.height}`;
        host.appendChild(holder);
        observer.observe(holder);
      }
    })().catch(() => {
      if (!cancelled) setStatus("error");
    });

    return () => {
      cancelled = true;
      observerRef.current?.disconnect();
    };
  }, [status]);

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
      <div className="pdf-pages" ref={scrollRef} tabIndex={0} aria-label={`${pdf.title} pages`}>
        {status !== "ready" && (
          <div className="pdf-status">
            {status === "loading" ? (
              <p>Loading PDF…</p>
            ) : (
              <>
                <p>This PDF could not be displayed here.</p>
                <a className="btn btn-primary" href={pdf.src} target="_blank" rel="noopener noreferrer">
                  Open PDF in a new tab
                </a>
              </>
            )}
          </div>
        )}
        <div className="pdf-page-list" ref={pagesRef} />
      </div>
    </div>
  );
}

async function renderPage(doc: PDFDocumentProxy, pageNumber: number, holder: HTMLElement, tasks: { current: RenderTask[] }) {
  const page = await doc.getPage(pageNumber);
  const base = page.getViewport({ scale: 1 });
  const width = holder.clientWidth || 320;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const viewport = page.getViewport({ scale: (width / base.width) * dpr });
  const canvas = document.createElement("canvas");
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  canvas.style.width = "100%";
  canvas.style.height = "auto";
  canvas.style.display = "block";
  holder.replaceChildren(canvas);
  const task = page.render({ canvasContext: canvas.getContext("2d")!, viewport });
  tasks.current.push(task);
  await task.promise;
}
