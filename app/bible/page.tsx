import type { Metadata } from "next";
import Link from "next/link";
import { BibleReader } from "@/components/BibleReader";

export const metadata: Metadata = { title: "Bible" };

export default function BiblePage() {
  return (
    <div className="wrap">
      <header className="page-head">
        <span className="eyebrow">Baibal Thiang</span>
        <h1>Bible</h1>
      </header>
      <nav className="tabs" aria-label="Bible and quiz" style={{ marginBottom: 22 }}>
        <Link href="/bible" aria-current="page">Bible</Link>
        <Link href="/bible-quiz">Bible quiz</Link>
      </nav>
      <BibleReader />
    </div>
  );
}
