import Link from "next/link";
import { BlogList } from "@/components/BlogList";
import { Bulletins } from "@/components/Bulletins";
import { EventsList } from "@/components/EventsList";
import { Greeting } from "@/components/Greeting";
import { Icon, type IconName } from "@/components/Icon";
import { HomeHeadline } from "@/components/SiteText";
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

const weeklyServices = [
  { name: "Sunday Service", schedule: "Sunday, 12:00–2:00 PM" },
  { name: "Church Prayer", schedule: "Tuesday, 5:00 PM" },
  { name: "Women’s Ministry Prayer", schedule: "Wednesday, 5:00 PM" },
  { name: "E & M Worship Service", schedule: "Thursday, 5:00 PM" },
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
          <HomeHeadline headline={church.name} subline={`Hope in Jesus Christ. Worship with us in ${church.city}.`} />
          <div className="btn-row btn-pair">
            <a href="#weekly-services" className="btn btn-primary">
              <Icon name="calendar" /> See service times
            </a>
            <Link href="/live/" className="btn btn-ghost">
              <Icon name="play" /> Watch live
            </Link>
          </div>
        </div>

        <div className="home-side">
          <nav className="tiles" aria-label="Explore">
            {tiles.map((tile) => (
              <Link key={tile.href} href={tile.href} className={`tile${tile.live ? " is-live" : ""}`}>
                <span className="tile-ic">
                  <Icon name={tile.icon} className="ic-lg" />
                </span>
                <span>
                  <span className="tile-label">{tile.label}</span>
                  <span className="tile-sub">{tile.sub}</span>
                </span>
              </Link>
            ))}
          </nav>

          <figure className="verse home-verse">
            <blockquote>
              <p>&ldquo;{verseOfTheDay.english}&rdquo;</p>
            </blockquote>
            <cite>{verseOfTheDay.reference}</cite>
            <p className="chin">{verseOfTheDay.chin}</p>
          </figure>
        </div>
      </section>

      <section className="section home-visit" aria-labelledby="weekly-services">
        <div className="home-visit-intro">
          <h2 id="weekly-services">Weekly service schedule</h2>
          <p className="lede">Join our Burmese Chin congregation for worship in English and Chin.</p>
          <address>{church.address.line1}<br />{church.address.cityLine}</address>
          <div className="btn-row btn-pair">
            <a href={church.mapsUrl} className="btn btn-ghost">
              <Icon name="pin" /> View on map
            </a>
            <Link href="/about/" className="btn btn-ghost">About our church</Link>
          </div>
        </div>
        <div className="card home-service-card">
          <p className="fine">All times are Central Time.</p>
          <dl className="home-services">
            {weeklyServices.map((service) => (
              <div key={service.name}>
                <dt>{service.name}</dt>
                <dd>{service.schedule}</dd>
              </div>
            ))}
          </dl>
        </div>
        <Bulletins />
      </section>

      <section className="section home-preview" aria-labelledby="home-events">
        <div className="section-head">
          <h2 id="home-events">Upcoming events</h2>
          <Link href="/events/" className="section-link">
            View all events <Icon name="arrow-right" />
          </Link>
        </div>
        <EventsList preview />
      </section>

      <section className="section home-preview" aria-labelledby="home-blog">
        <div className="section-head">
          <h2 id="home-blog">From the blog</h2>
          <Link href="/blog/" className="section-link">
            View all articles <Icon name="arrow-right" />
          </Link>
        </div>
        <BlogList preview />
      </section>
    </div>
  );
}
