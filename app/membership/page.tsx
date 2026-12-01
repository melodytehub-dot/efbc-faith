import type { Metadata } from "next";
import { MembershipForm } from "@/components/MembershipForm";

export const metadata: Metadata = { title: "Membership" };

export default function MembershipPage() {
  return (
    <div className="wrap">
      <header className="page-head">
        <h1>Membership form</h1>
        <p className="lede">Emmanuel Farm Baptist Church</p>
      </header>

      <section className="section" style={{ paddingTop: 28 }}>
        <MembershipForm />
      </section>
    </div>
  );
}
