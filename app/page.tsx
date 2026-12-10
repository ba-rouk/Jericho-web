import Link from "next/link";
import {createClient} from "@/lib/supabase/server";
function Arrow() { return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14m-7-7 7 7-7 7"/></svg>; }
function LineIcon({name}:{name:string}) { const common={viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:1.75,strokeLinecap:"round" as const,strokeLinejoin:"round" as const, "aria-hidden":true as const}; switch(name){case "calendar":return <svg {...common}><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M8 14h3M14 14h2M8 17h3"/></svg>;case "image":return <svg {...common}><rect x="3" y="4" width="18" height="16" rx="2"/><path d="m3 16 5-5 4 4 3-3 6 6"/><circle cx="8.5" cy="8.5" r="1.5"/></svg>;case "users":return <svg {...common}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M20 8v6M23 11h-6"/></svg>;case "music":return <svg {...common}><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>;case "sparkles":return <svg {...common}><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3ZM19 16l.9 2.1L22 19l-2.1.9L19 22l-.9-2.1L16 19l2.1-.9L19 16ZM5 2l.7 1.3L7 4l-1.3.7L5 6l-.7-1.3L3 4l1.3-.7L5 2Z"/></svg>;case "heart":return <svg {...common}><path d="M20.8 8.7c0 5.5-8.8 11-8.8 11s-8.8-5.5-8.8-11A4.7 4.7 0 0 1 12 6a4.7 4.7 0 0 1 8.8 2.7Z"/></svg>;default:return <svg {...common}><path d="M4 12h16M12 4l8 8-8 8"/></svg>;}}

export const dynamic = "force-dynamic";
export default async function HomePage() {
  const supabase = await createClient();
  const {data:upcomingEvents} = await supabase.from("events").select("id,title,description,location,starts_at,cover_image_url").eq("status","published").eq("visibility","public").gte("starts_at",new Date().toISOString()).order("starts_at",{ascending:true}).limit(3);
  return <main>
    <section className="hero-wrap"><div className="hero-shell">
      <div className="hero-copy">
        <div className="hero-kicker"><span className="pulse-dot" /> MUSIC · FAITH · FELLOWSHIP</div>
        <h1>Many voices.<br /><em>One purpose.</em></h1>
        <p className="hero-description">A place where voices come together, friendships grow, and every song carries a shared purpose.</p>
        <div className="hero-actions"><Link href="/#about" className="button button-light">Discover our choir <Arrow /></Link><Link href="/sign-in" className="button button-outline-light">Sign in</Link></div>
        <div className="hero-footnote"><span className="avatar-stack"><i>J</i><i>B</i><i>♫</i></span><span><strong>A community in harmony</strong><small>Connected by music and fellowship</small></span></div>
      </div>
      <div className="hero-art" aria-label="Abstract musical sound waves"><div className="hero-image-glow" /><div className="hero-image"><div className="image-caption"><span className="caption-icon"><LineIcon name="music"/></span><span>Every voice matters<small>Sing together. Grow together.</small></span></div></div><div className="floating-note note-one"><LineIcon name="music"/></div><div className="floating-note note-two"><LineIcon name="music"/></div><div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" /></div>
      <div className="hero-index"><span>01</span><span className="index-line" /><span>WELCOME</span></div>
    </div></section>
    <section className="intro-strip" aria-label="Choir values">
      <div><span className="strip-icon"><LineIcon name="sparkles"/></span><strong>One community</strong><small>Growing together</small></div><div><span className="strip-icon"><LineIcon name="music"/></span><strong>Many voices</strong><small>United in song</small></div><div><span className="strip-icon"><LineIcon name="heart"/></span><strong>Shared purpose</strong><small>Serving through music</small></div>
    </section>
    <section className="section section-about" id="about">
      <div className="section-heading"><span className="eyebrow">WHO WE ARE</span><h2>More than a choir.<br /><span>A family in harmony.</span></h2></div>
      <div className="about-grid"><div className="about-copy" id="our-story"><p className="lead">Jericho Breakers brings people together through the power of music, meaningful connection and service.</p><p>Whether you are discovering us for the first time or already part of the choir, this is your space to stay connected, celebrate our journey and be part of what comes next.</p><Link href="/sign-in" className="text-link">Explore the member community <Arrow /></Link></div>
        <div className="about-card"><div className="about-card-symbol"><LineIcon name="music"/></div><span className="eyebrow">OUR HEART</span><h3>Different voices.<br />A shared song.</h3><p>Every singer has a part to play. Together, we create something greater than any one voice.</p><div className="about-card-lines"><i /><i /><i /><i /><i /><i /><i /><i /><i /></div></div>
      </div>
    </section>
    <section className="section section-community"><div className="community-top"><div><span className="eyebrow eyebrow-light">STAY CONNECTED</span><h2>Everything that brings<br />our community together.</h2></div><p>From upcoming gatherings to shared memories, find the information that keeps us moving as one.</p></div>
      <div className="feature-grid">
        <Link href="/events" className="feature-card"><span className="feature-icon"><LineIcon name="calendar"/></span><span className="feature-number">01 / GATHER</span><h3>Events & rehearsals</h3><p>Keep up with choir activities, important dates and upcoming gatherings.</p><span className="feature-arrow"><Arrow /></span></Link>
        <Link href="/gallery" className="feature-card"><span className="feature-icon"><LineIcon name="image"/></span><span className="feature-number">02 / REMEMBER</span><h3>Our gallery</h3><p>Celebrate performances, milestones and moments from our choir journey.</p><span className="feature-arrow"><Arrow /></span></Link>
        <Link href="/sign-in" className="feature-card"><span className="feature-icon"><LineIcon name="users"/></span><span className="feature-number">03 / CONNECT</span><h3>Members' community</h3><p>A private space for choir members to connect and stay informed.</p><span className="feature-arrow"><Arrow /></span></Link>
      </div>
    </section>
    <section className="section section-events"><div className="events-callout"><div className="event-decoration">♫</div><div><span className="eyebrow">WHAT'S NEXT</span><h2>Good things happen<br />when we come together.</h2><p>Discover the next moments bringing our choir family together.</p></div><Link href="/events" className="button button-primary">Explore events <Arrow /></Link></div>{upcomingEvents?.length?<div className="landing-upcoming-events">{upcomingEvents.map(event=><Link href="/events" className="landing-event-card" key={event.id}>{event.cover_image_url&&<img src={event.cover_image_url} alt={event.title}/>}<span><small>{new Date(event.starts_at).toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"})} · {event.location||"Location to be announced"}</small><strong>{event.title}</strong><p>{event.description}</p></span></Link>)}</div>:null}</section>
    <section className="join-section" id="contact"><div className="join-inner"><span className="eyebrow eyebrow-light">BE PART OF THE JOURNEY</span><h2>Your voice belongs<br />in the story.</h2><p>Already a member? Sign in to stay connected. Interested in joining? Send an application to the choir manager.</p><div className="join-actions"><Link href="/sign-in" className="button button-light">Sign in <Arrow /></Link><Link href="/staff/apply" className="button button-outline-light">Apply to join</Link></div></div></section>
  </main>;
}