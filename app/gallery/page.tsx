import type { Metadata } from "next";
import { GalleryGrid } from "@/components/GalleryGrid";

export const metadata: Metadata = { title: "Gallery" };

export default function GalleryPage() {
  return (
    <div className="wrap">
      <header className="page-head">
        <h1>Gallery</h1>
        <p className="lede">Moments from worship, fellowship, and the life of our church family.</p>
      </header>
      <GalleryGrid />
    </div>
  );
}
