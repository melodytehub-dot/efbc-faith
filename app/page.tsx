import Link from "next/link";
import { Greeting } from "@/components/Greeting";
import { Icon, type IconName } from "@/components/Icon";
import { church, verseOfTheDay } from "@/lib/church";

// Cross-fades every 7 seconds in the hero (see .hero-slides in globals.css).
const heroImages = [
  "/images/hero-sunrise.jpg",
  "/images/hero-hills-church.jpg",
  "/images/hero-stone-church.jpg",
  "/images/hero-cross-meadow.jpg",
];

const tiles: { href: string; label: string; sub: string; icon: IconName; live?: boolean }[] = [
  { href: "/bible", label: "Bible", sub: "Read and search", icon: "book" },
  { href: "/prayer", label: "Prayer", sub: "Send a request", icon: "pray" },
  { href: "/about", label: "Church", sub: "Mission and leaders", icon: "church" },
  { href: "/ministries", label: "Ministries", sub: "Groups and their leaders", icon: "community" },
  { href: "/live", label: "Live stream", sub: "Watch on YouTube", icon: "live", live: true },
  { href: "/more", label: "More", sub: "Hymns, events, giving", icon: "more" },
];

export default function Home() {
  return (
    <div className="wrap">
      <section className="home-top" aria-label="Welcome">
        <div className="hero">
          <div className="hero-slides" aria-hidden="true">
            {heroImages.map((src, i) => (
              <img key={src} src={src} alt="" style={{ animationDelay: `${i * 7}s` }} />
            ))}
          </div>
          <Greeting />
          <h1>Hope in Jesus Christ</h1>
          <p>
            Experience God&apos;s love and grace, uniting you through hope and healing. Come as you
            are, and leave with hope.
          </p>
          <div className="btn-row btn-pair">
            <Link href="/live" className="btn btn-primary">
              <Icon name="play" /> Watch live
            </Link>
            <Link href="/bible" className="btn btn-ghost">
              Read the Bible
            </Link>
          </div>
        </div>

        <div className="home-side">
          <nav className="tiles" aria-label="Explore">
            {tiles.map((t) => (
              <Link key={t.href} href={t.href} className={`tile${t.live ? " is-live" : ""}`}>
                <span className="tile-ic">
                  <Icon name={t.icon} className="ic-lg" />
                </span>
                <span>
                  <span className="tile-label" style={{ display: "block" }}>
                    {t.label}
                  </span>
                  <span className="tile-sub">{t.sub}</span>
                </span>
              </Link>
            ))}
          </nav>

          <figure className="verse" style={{ margin: 0 }}>
            <blockquote>
              <p>&ldquo;{verseOfTheDay.english}&rdquo;</p>
            </blockquote>
            <cite>{verseOfTheDay.reference}</cite>
            <p className="chin">{verseOfTheDay.chin}</p>
          </figure>
        </div>
      </section>

      <section className="section welcome-band reveal">
        <div className="stack">
          <h2>Welcome to our church family</h2>
          <p className="lede">
            We are a Burmese Chin church in Star City, Arkansas. Whether you are visiting for the first
            time or have been with us for years, you are welcome here.
          </p>
          <p className="muted">
            &ldquo;He heals the brokenhearted and binds up their wounds.&rdquo; Psalm 147:3
          </p>
          <div className="btn-row btn-pair" style={{ marginTop: 22 }}>
            <Link href="/about" className="btn btn-ghost">
              About our church
            </Link>
            <Link href="/contact" className="btn btn-ghost">
              Plan a visit
            </Link>
          </div>
        </div>
        <div className="photo" style={{ aspectRatio: "4 / 3" }}>
          <img src="/images/congregation.jpg" alt="Members of the congregation gathered together" />
        </div>
      </section>

      <section className="section reveal" aria-label="At a glance">
        <div className="stat-row">
          <div className="stat">
            <b>514</b>
            <span>Hymns</span>
          </div>
          <div className="stat">
            <b>51</b>
            <span>Readings</span>
          </div>
          <div className="stat">
            <b>66</b>
            <span>Books of the Bible</span>
          </div>
        </div>
      </section>

      <section className="section reveal">
        <div className="section-head">
          <div>
            <h2>Our mission</h2>
            <p>
              We gather to worship God and grow together in faith as Burmese Chin believers.
            </p>
          </div>
          <Link href="/about" className="btn btn-ghost">
            Read our story
          </Link>
        </div>
      </section>

      <section className="section reveal" style={{ paddingBottom: 8 }}>
        <div className="card" style={{ display: "grid", gap: 18 }}>
          <div className="info-item">
            <span className="tile-ic">
              <Icon name="pin" />
            </span>
            <div>
              <b>Visit us</b>
              <span className="muted">
                {church.address.line1}, {church.address.cityLine}
              </span>
            </div>
          </div>
          <div className="btn-row btn-pair">
            <a className="btn btn-primary" href={`tel:${church.phoneLinks[0]}`}>
              <Icon name="phone" /> Call us
            </a>
            <a className="btn btn-ghost" href="/contact/">
              <Icon name="mail" /> Contact us
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
