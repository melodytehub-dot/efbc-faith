"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";

type Photo = { id: string; url: string; description: string | null; year: number | null };
type Album = { name: string | null; photos: Photo[] };

const ALL = "all";

export function GalleryGrid() {
  const [albums, setAlbums] = useState<Album[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [year, setYear] = useState(ALL);
  const [albumName, setAlbumName] = useState(ALL);

  useEffect(() => {
    api<{ albums: Album[] }>("/api/gallery")
      .then((data) => setAlbums(data.albums))
      .catch(() => setFailed(true));
  }, []);

  const years = useMemo(() => {
    const found = new Set<number>();
    for (const album of albums ?? []) for (const photo of album.photos) if (photo.year) found.add(photo.year);
    return [...found].sort((a, b) => b - a);
  }, [albums]);

  const albumNames = useMemo(
    () => (albums ?? []).map((album) => album.name ?? "").filter(Boolean).sort((a, b) => a.localeCompare(b)),
    [albums],
  );

  const shown = useMemo(
    () =>
      (albums ?? [])
        .filter((album) => albumName === ALL || (album.name ?? "") === albumName)
        .map((album) => ({ ...album, photos: album.photos.filter((photo) => year === ALL || String(photo.year) === year) }))
        .filter((album) => album.photos.length > 0),
    [albums, albumName, year],
  );

  const photos = useMemo(() => shown.flatMap((album) => album.photos), [shown]);

  const positions = useMemo(() => {
    const map = new Map<string, number>();
    photos.forEach((photo, index) => map.set(photo.id, index));
    return map;
  }, [photos]);

  const close = useCallback(() => setOpenIndex(null), []);

  const step = useCallback(
    (delta: number) => {
      setOpenIndex((current) => {
        if (current === null || photos.length === 0) return current;
        return (current + delta + photos.length) % photos.length;
      });
    },
    [photos.length],
  );

  useEffect(() => {
    if (openIndex === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
      else if (event.key === "ArrowRight") step(1);
      else if (event.key === "ArrowLeft") step(-1);
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [openIndex, close, step]);

  useEffect(() => {
    if (openIndex !== null && openIndex >= photos.length) setOpenIndex(null);
  }, [openIndex, photos.length]);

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

  const openPhoto = openIndex === null ? null : photos[openIndex];

  return (
    <div className="gallery">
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
                  onClick={() => setOpenIndex(positions.get(photo.id) ?? null)}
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

      {openPhoto && openIndex !== null && (
        <div className="gallery-lightbox" role="dialog" aria-modal="true" aria-label="Photo viewer" onClick={close}>
          <button type="button" className="gallery-close" onClick={close} aria-label="Close photo">
            Close
          </button>
          {photos.length > 1 && (
            <button
              type="button"
              className="gallery-nav gallery-prev"
              aria-label="Previous photo"
              onClick={(event) => {
                event.stopPropagation();
                step(-1);
              }}
            >
              <span aria-hidden="true">‹</span>
            </button>
          )}
          <figure className="gallery-figure" onClick={(event) => event.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={openPhoto.url} alt={openPhoto.description ?? ""} />
            <figcaption>
              {openPhoto.description && <span>{openPhoto.description}</span>}
              <span className="gallery-count">
                {openIndex + 1} of {photos.length}
              </span>
            </figcaption>
          </figure>
          {photos.length > 1 && (
            <button
              type="button"
              className="gallery-nav gallery-next"
              aria-label="Next photo"
              onClick={(event) => {
                event.stopPropagation();
                step(1);
              }}
            >
              <span aria-hidden="true">›</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
