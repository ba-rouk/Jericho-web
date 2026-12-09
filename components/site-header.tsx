"use client";
import Link from "next/link";
import Image from "next/image";
import {useEffect,useState} from "react";
import {usePathname} from "next/navigation";
import MemberNotificationBell from "@/components/member-notification-bell";
export function BrandMark({small=false}:{small?:boolean}) {return <span className={small?"brand-mark brand-mark-small":"brand-mark"} aria-hidden="true"><Image src="/brand/jericho-crest.svg" alt="" width={small?34:46} height={small?34:46} priority/></span>;}
export default function SiteHeader(){
 const [menuOpen,setMenuOpen]=useState(false);
 const [profileOnlyMode,setProfileOnlyMode]=useState(false);
 const [hasMemberShell,setHasMemberShell]=useState(false);
 const pathname=usePathname();
 const hasWorkspacePath=pathname==="/manager"||pathname.startsWith("/manager/")||pathname.startsWith("/member/");
 useEffect(()=>{
  const updateProfileOnlyMode=()=>{
   const shell=document.querySelector(".member-layout-shell");
   const status=shell?.getAttribute("data-member-status");
   document.body.classList.toggle("has-member-layout-shell",Boolean(shell));
   document.body.classList.toggle("member-status-visitor",status==="visitor");
   document.body.classList.toggle("member-status-pending",status==="pending");
   document.body.classList.toggle("has-member-messages-page",Boolean(document.querySelector(".member-messages-page")));
   document.body.classList.toggle("has-member-notifications-inbox",Boolean(document.querySelector(".member-notifications-inbox")));
   setHasMemberShell(Boolean(shell));
   setProfileOnlyMode(status==="pending");
  };
  updateProfileOnlyMode();
  const observer=new MutationObserver(updateProfileOnlyMode);
  observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["data-member-status"]});
  return()=>observer.disconnect();
 },[pathname]);
 const workspaceRoute=hasWorkspacePath&&hasMemberShell&&!profileOnlyMode;
 const closeMenu=()=>setMenuOpen(false);
 useEffect(()=>{setMenuOpen(false)},[pathname]);
 const toggleMenu=()=>{if(workspaceRoute){window.dispatchEvent(new CustomEvent("jericho:workspace-menu"));return;}setMenuOpen(value=>!value);};
 return <header className={workspaceRoute?"site-header workspace-site-header":"site-header"}><div className="header-inner">
 <Link href="/" className="brand" aria-label="Jericho Breakers home" onClick={closeMenu}><BrandMark/><span className="brand-copy"><strong>JERICHO BREAKERS</strong><small>BREAKING BARRIERS · BUILDING FAITH</small></span></Link>
 {!workspaceRoute&&<nav className={menuOpen?"main-nav nav-open":"main-nav"} aria-label="Main navigation"><Link href="/" onClick={closeMenu}>Home</Link><Link href="/#about" onClick={closeMenu}>Our story</Link><Link href="/events" onClick={closeMenu}>Events</Link><Link href="/gallery" onClick={closeMenu}>Gallery</Link></nav>}
 <div className="header-actions"><button className={workspaceRoute?"menu-toggle workspace-header-menu":"menu-toggle"} aria-label={workspaceRoute?"Open workspace sidebar":menuOpen?"Close navigation":"Open navigation"} aria-expanded={workspaceRoute?undefined:menuOpen} onClick={toggleMenu} type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button>{workspaceRoute?<MemberNotificationBell/>:<Link className="header-updates" href="/community" onClick={closeMenu} aria-label="Latest updates and notifications" title="Latest updates"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg><span>Updates</span></Link>}</div>
 </div></header>;
}
