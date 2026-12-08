"use client";
import Link from "next/link";
import { useState } from "react";
import InstallApp from "@/components/install-app";

export function BrandMark({ small = false }: { small?: boolean }) {
  return <span className={small ? "brand-mark brand-mark-small" : "brand-mark"} aria-hidden="true">
    <svg viewBox="0 0 40 40"><path d="M20 5v30M5 20h30" className="brand-cross" /><path d="M8 27c3-5 5-5 8 0s5 5 8 0 5-5 8 0" className="brand-wave" /></svg>
  </span>;
}

export default function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);
  return <header className="site-header"><div className="header-inner">
    <Link href="/" className="brand" aria-label="Jericho Breakers home" onClick={closeMenu}>
      <BrandMark /><span className="brand-copy"><strong>JERICHO BREAKERS</strong><small>ONE VOICE · ONE PURPOSE</small></span>
    </Link>
    <button className="menu-toggle" aria-label={menuOpen ? "Close navigation" : "Open navigation"} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)} type="button">{menuOpen ? "×" : "☰"}</button>
    <nav className={menuOpen ? "main-nav nav-open" : "main-nav"} aria-label="Main navigation">
      <Link href="/" onClick={closeMenu}>Home</Link><Link href="/#about" onClick={closeMenu}>Our story</Link>
      <Link href="/events" onClick={closeMenu}>Events</Link><Link href="/gallery" onClick={closeMenu}>Gallery</Link>
      <Link href="/sign-in" className="mobile-member-link" onClick={closeMenu}>Member area</Link>
    </nav>
    <div className="header-actions"><Link className="member-link" href="/sign-in">Member sign in</Link><InstallApp compact /></div>
  </div></header>;
}