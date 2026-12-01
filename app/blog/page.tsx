import type { Metadata } from "next";
import { BlogList } from "@/components/BlogList";

export const metadata: Metadata = { title: "Blog" };

export default function BlogPage() {
  return (
    <div className="wrap">
      <header className="page-head">
        <h1>Blog</h1>
        <p className="lede">Articles and updates from Emmanuel Farm Baptist Church.</p>
      </header>

      <section className="section" style={{ paddingTop: 36 }}>
        <BlogList />
      </section>
    </div>
  );
}
