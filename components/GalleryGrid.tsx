"use client";

import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";

type Photo = { id: string; url: string; description: string | null; year: number | null };
type Album = { name: string | null; photos: Photo[] };

const ALL = "all";

export function GalleryGrid() {
  const [albums, setAlbums] = useState<Album[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<Photo | null>(null);
  const [year, setYear] = useState(ALL);
  const [albumName, setAlbumName] = useState(ALL);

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

  const years = useMemo(() => {
    const found = new Set<number>();
    for (const album of albums ?? []) for (const photo of album.photos) if (photo.year) found.add(photo.year);
    return [...found].sort((a, b) => b - a);
  }, [albums]);

  const albumNames = useMemo(
    () => (albums ?? []).map((album) => album.name ?? "").filter(Boolean).sort((a, b) => a.localeCompare(b)),
    [albums],
  );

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

  const shown = albums
    .filter((album) => albumName === ALL || (album.name ?? "") === albumName)
    .map((album) => ({ ...album, photos: album.photos.filter((photo) => year === ALL || String(photo.year) === year) }))
    .filter((album) => album.photos.length > 0);

  return (
    <div className="stack gallery">
      {(years.length > 0 || albumNames.length > 1) && (
        <div className="gallery-filters">
          {years.length > 0 && (
            <div className="field">
              <label htmlFor="gallery-filter-year">Year</label>
              <select id="gallery-filter-year" value={year} onChange={(e) => setYear(e.target.value)}>
                <option value={ALL}>All years</option>
                {years.map((value) => (
                  <option key={value} value={String(value)}>
                    {value}
                  </option>
                ))}
              </select>
            </div>
          )}
          {albumNames.length > 1 && (
            <div className="field">
              <label htmlFor="gallery-filter-album">Album</label>
              <select id="gallery-filter-album" value={albumName} onChange={(e) => setAlbumName(e.target.value)}>
                <option value={ALL}>All albums</option>
                {albumNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {shown.length === 0 && (
        <div className="empty">
          <h3>No photos match these filters</h3>
          <p>Try another year or album.</p>
        </div>
      )}

      {shown.map((album) => (
        <section key={album.name ?? "photos"} className="gallery-album">
          <h2>{album.name ?? "More photos"}</h2>
          <ul className="gallery-grid">
            {album.photos.map((photo) => (
              <li key={photo.id}>
                <button
                  type="button"
                  className="gallery-tile"
                  onClick={() => setOpen(photo)}
                  aria-label={photo.description ? `View photo: ${photo.description}` : "View photo"}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.url} alt={photo.description ?? ""} loading="lazy" />
                </button>
                {photo.description && <p className="gallery-caption">{photo.description}</p>}
              </li>
            ))}
          </ul>
        </section>
      ))}

      {open && (
        <div className="gallery-lightbox" role="dialog" aria-modal="true" aria-label="Photo" onClick={() => setOpen(null)}>
          <figure className="gallery-figure">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={open.url} alt={open.description ?? ""} />
            {open.description && <figcaption>{open.description}</figcaption>}
          </figure>
          <button type="button" className="gallery-close" onClick={() => setOpen(null)} aria-label="Close photo">
            Close
          </button>
        </div>
      )}
    </div>
  );
}
