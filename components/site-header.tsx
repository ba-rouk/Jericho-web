"use client";
import Link from "next/link";
import Image from "next/image";
import {useEffect,useState} from "react";
import {createClient} from "@/lib/supabase/client";

export function BrandMark({small=false}:{small?:boolean}) {
  return <span className={small?"brand-mark brand-mark-small":"brand-mark"} aria-hidden="true"><Image src="/brand/jericho-crest.svg" alt="" width={small?34:46} height={small?34:46} priority/></span>;
}
export default function SiteHeader() {
  const [menuOpen,setMenuOpen]=useState(false);
  const [profileHref,setProfileHref]=useState("/member");
  const closeMenu=()=>setMenuOpen(false);
  useEffect(()=>{
    const supabase=createClient();
    const sync=async()=>{
      const {data:{user}}=await supabase.auth.getUser();
      setProfileHref(user?"/profile":"/member");
    };
    void sync();
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{
      setProfileHref(session?.user?"/profile":"/member");
    });
    return ()=>subscription.unsubscribe();
  },[]);
  return <header className="site-header"><div className="header-inner">
    <Link href="/" className="brand" aria-label="Jericho Breakers home" onClick={closeMenu}>
      <BrandMark/><span className="brand-copy"><strong>JERICHO BREAKERS</strong><small>ONE VOICE · ONE PURPOSE</small></span>
    </Link>
    <button className="menu-toggle" aria-label={menuOpen?"Close navigation":"Open navigation"} aria-expanded={menuOpen} onClick={()=>setMenuOpen(!menuOpen)} type="button">{menuOpen?"×":"☰"}</button>
    <nav className={menuOpen?"main-nav nav-open":"main-nav"} aria-label="Main navigation">
      <Link href="/" onClick={closeMenu}>Home</Link><Link href="/#about" onClick={closeMenu}>Our story</Link><Link href="/events" onClick={closeMenu}>Events</Link><Link href="/gallery" onClick={closeMenu}>Gallery</Link>
    </nav>
    <div className="header-actions">
      <Link className="header-updates" href="/community" onClick={closeMenu} aria-label="Latest updates and notifications" title="Latest updates"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg><span>Updates</span></Link>
      <Link className="header-profile" href={profileHref} onClick={closeMenu} aria-label="Profile settings" title="Profile settings"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M4.5 20c.8-4 3.3-6 7.5-6s6.7 2 7.5 6"/></svg><span>Profile</span></Link>
    </div>
  </div></header>;
}