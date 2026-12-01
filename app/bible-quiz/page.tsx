import type { Metadata } from "next";
import Link from "next/link";
import { BibleQuiz } from "@/components/BibleQuiz";

export const metadata: Metadata = { title: "Bible quiz" };

export default function BibleQuizPage() {
  return (
    <div className="wrap">
      <header className="page-head">
        <h1>Bible quiz</h1>
      </header>
      <nav className="tabs" aria-label="Bible and quiz" style={{ marginBottom: 22 }}>
        <Link href="/bible">Bible</Link>
        <Link href="/bible-quiz" aria-current="page">Bible quiz</Link>
      </nav>
      <BibleQuiz />
    </div>
  );
}
