import Link from "next/link";
import { BrandMark } from "@/components/site-header";

export default function SiteFooter() {
  return <footer className="site-footer"><div className="footer-main">
    <div className="footer-brand">
      <Link href="/" className="brand brand-inverted"><BrandMark /><span className="brand-copy"><strong>JERICHO BREAKERS</strong><small>ONE VOICE · ONE PURPOSE</small></span></Link>
      <p>A community brought together by music, fellowship and a shared purpose.</p>
    </div>
    <div className="footer-links"><strong>Explore</strong><Link href="/#about">Our story</Link><Link href="/events">Events</Link><Link href="/gallery">Gallery</Link></div>
    <div className="footer-links"><strong>Community</strong><Link href="/sign-in">Sign in</Link><Link href="/staff/apply">Apply to join</Link></div>
    <div className="footer-links footer-contact"><strong>Contact</strong><a href="mailto:jerichobreakersrw@gmail.com">jerichobreakersrw@gmail.com</a></div>
  </div><div className="footer-bottom"><span>© {new Date().getFullYear()} Jericho Breakers. All rights reserved.</span><span>Made for community, shaped by harmony.</span></div></footer>;
}