"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type Photo = { id: string; url: string };
type Album = { name: string | null; photos: Photo[] };

export function GalleryGrid() {
  const [albums, setAlbums] = useState<Album[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<Photo | null>(null);

  useEffect(() => {
    api<{ albums: Album[] }>("/api/gallery")
      .then((data) => setAlbums(data.albums))
      .catch(() => setFailed(true));
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (failed) {
    return (
      <div className="empty">
        <h3>The gallery could not be loaded</h3>
        <p>Please refresh the page and try again.</p>
      </div>
    );
  }

  if (albums === null) return <p className="quiz-status">Loading photos…</p>;

  if (albums.length === 0) {
    return (
      <div className="empty">
        <h3>Photos are coming soon</h3>
        <p>Check back after the next service or event.</p>
      </div>
    );
  }

  return (
    <div className="stack gallery">
      {albums.map((album) => (
        <section key={album.name ?? "photos"} className="gallery-album">
          <h2>{album.name ?? "More photos"}</h2>
          <ul className="gallery-grid">
            {album.photos.map((photo) => (
              <li key={photo.id}>
                <button type="button" className="gallery-tile" onClick={() => setOpen(photo)} aria-label="View photo">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.url} alt="" loading="lazy" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {open && (
        <div className="gallery-lightbox" role="dialog" aria-modal="true" aria-label="Photo" onClick={() => setOpen(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={open.url} alt="" />
          <button type="button" className="gallery-close" onClick={() => setOpen(null)} aria-label="Close photo">
            Close
          </button>
        </div>
      )}
    </div>
  );
}
