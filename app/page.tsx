import Link from "next/link";
import InstallAppPopup from "@/components/install-app-popup";
function Arrow() { return <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.5 10h12m-5-5 5 5-5 5" /></svg>; }

export default function HomePage() {
  return <main>
    <section className="hero-wrap"><div className="hero-shell">
      <div className="hero-copy">
        <div className="hero-kicker"><span className="pulse-dot" /> MUSIC · FAITH · FELLOWSHIP</div>
        <h1>Many voices.<br /><em>One purpose.</em></h1>
        <p className="hero-description">A place where voices come together, friendships grow, and every song carries a shared purpose.</p>
        <div className="hero-actions"><Link href="/#about" className="button button-light">Discover our choir <Arrow /></Link><Link href="/sign-in" className="button button-outline-light">Sign in</Link></div>
        <div className="hero-footnote"><span className="avatar-stack"><i>J</i><i>B</i><i>♫</i></span><span><strong>A community in harmony</strong><small>Connected by music and fellowship</small></span></div>
      </div>
      <div className="hero-art" aria-label="Abstract musical sound waves"><div className="hero-image-glow" /><div className="hero-image"><div className="image-caption"><span className="caption-icon">♫</span><span>Every voice matters<small>Sing together. Grow together.</small></span></div></div><div className="floating-note note-one">♪</div><div className="floating-note note-two">♫</div><div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" /></div>
      <div className="hero-index"><span>01</span><span className="index-line" /><span>WELCOME</span></div>
    </div></section>
    <section className="intro-strip" aria-label="Choir values">
      <div><span className="strip-icon">✳</span><strong>One community</strong><small>Growing together</small></div><div><span className="strip-icon">♫</span><strong>Many voices</strong><small>United in song</small></div><div><span className="strip-icon">♡</span><strong>Shared purpose</strong><small>Serving through music</small></div>
    </section>
    <section className="section section-about" id="about">
      <div className="section-heading"><span className="eyebrow">WHO WE ARE</span><h2>More than a choir.<br /><span>A family in harmony.</span></h2></div>
      <div className="about-grid"><div className="about-copy"><p className="lead">Jericho Breakers brings people together through the power of music, meaningful connection and service.</p><p>Whether you are discovering us for the first time or already part of the choir, this is your space to stay connected, celebrate our journey and be part of what comes next.</p><Link href="/sign-in" className="text-link">Explore the member community <Arrow /></Link></div>
        <div className="about-card"><div className="about-card-symbol">♫</div><span className="eyebrow">OUR HEART</span><h3>Different voices.<br />A shared song.</h3><p>Every singer has a part to play. Together, we create something greater than any one voice.</p><div className="about-card-lines"><i /><i /><i /><i /><i /><i /><i /><i /><i /></div></div>
      </div>
    </section>
    <section className="section section-community"><div className="community-top"><div><span className="eyebrow eyebrow-light">STAY CONNECTED</span><h2>Everything that brings<br />our community together.</h2></div><p>From upcoming gatherings to shared memories, find the information that keeps us moving as one.</p></div>
      <div className="feature-grid">
        <Link href="/events" className="feature-card"><span className="feature-icon">▦</span><span className="feature-number">01 / GATHER</span><h3>Events & rehearsals</h3><p>Keep up with choir activities, important dates and upcoming gatherings.</p><span className="feature-arrow"><Arrow /></span></Link>
        <Link href="/gallery" className="feature-card"><span className="feature-icon">▧</span><span className="feature-number">02 / REMEMBER</span><h3>Our gallery</h3><p>Celebrate performances, milestones and moments from our choir journey.</p><span className="feature-arrow"><Arrow /></span></Link>
        <Link href="/sign-in" className="feature-card"><span className="feature-icon">◎</span><span className="feature-number">03 / CONNECT</span><h3>Members' community</h3><p>A private space for choir members to connect and stay informed.</p><span className="feature-arrow"><Arrow /></span></Link>
      </div>
    </section>
    <section className="section section-events"><div className="events-callout"><div className="event-decoration">♫</div><div><span className="eyebrow">WHAT'S NEXT</span><h2>Good things happen<br />when we come together.</h2><p>Visit the events page for choir schedules and announcements as they are published.</p></div><Link href="/events" className="button button-primary">Explore events <Arrow /></Link></div></section>
    <section className="join-section"><div className="join-inner"><span className="eyebrow eyebrow-light">BE PART OF THE JOURNEY</span><h2>Your voice belongs<br />in the story.</h2><p>Already a member? Sign in to stay connected. Interested in joining? Send an application to the choir manager.</p><div className="join-actions"><Link href="/sign-in" className="button button-light">Sign in <Arrow /></Link><Link href="/staff/apply" className="button button-outline-light">Apply to join</Link></div></div></section>
    <InstallAppPopup />
  </main>;
}