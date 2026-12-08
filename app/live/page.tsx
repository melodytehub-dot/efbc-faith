import type { Metadata } from "next";
import { LiveStream } from "@/components/LiveStream";

export const metadata: Metadata = { title: "Live stream" };

export default function LivePage() {
  return (
    <div className="wrap">
      <header className="page-head">
        <span className="pill stream-pill">
          <span className="stream-dot" /> Watch online
        </span>
        <h1>Join us online</h1>
        <p className="lede">Our services stream here when we are live.</p>
      </header>

      <LiveStream />

      <section className="section" style={{ paddingTop: 28 }}>
        <p className="fine">Join the chat on YouTube during broadcasts.</p>
      </section>
    </div>
  );
}
