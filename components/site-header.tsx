"use client";
import Link from "next/link";
import Image from "next/image";
import {useEffect,useState} from "react";
import {usePathname} from "next/navigation";
import MemberNotificationBell from "@/components/member-notification-bell";

export function BrandMark({small=false}:{small?:boolean}) {
 return <span className={small?"brand-mark brand-mark-small":"brand-mark"} aria-hidden="true">
  <Image src="/brand/jericho-crest.svg" alt="" width={small?34:46} height={small?34:46} priority/>
 </span>;
}

const publicDestinations=[
 {href:"/",label:"Home"},
 {href:"/#about",label:"About"},
 {href:"/#contact",label:"Contact"},
 {href:"/#our-story",label:"Our Story"},
];

// Keep these destinations aligned with the approved-member mobile navigation.
const memberQuickDestinations=[
 {href:"/member/overview",label:"Home"},
 {href:"/member/gallery",label:"Gallery"},
 {href:"/member/songs",label:"Song"},
 {href:"/messages",label:"Chat"},
 {href:"/member/profile",label:"Profile"},
];

export default function SiteHeader(){
 const [memberStatus,setMemberStatus]=useState("");
 const [hasMemberShell,setHasMemberShell]=useState(false);
 const [menuOpen,setMenuOpen]=useState(false);
 const [workspaceMenuOpen,setWorkspaceMenuOpen]=useState(false);
 const pathname=usePathname();
 const hasWorkspacePath=pathname==="/manager"||pathname.startsWith("/manager/")||pathname.startsWith("/member/")||pathname==="/songs"||pathname==="/messages";

 useEffect(()=>{
  const updateShell=()=>{
   const shell=document.querySelector(".member-layout-shell");
   const status=shell?.getAttribute("data-member-status")||"";
   document.body.classList.toggle("has-member-layout-shell",Boolean(shell));
   document.body.classList.toggle("member-status-visitor",status==="visitor");
   document.body.classList.toggle("member-status-pending",status==="pending");
   document.body.classList.toggle("has-member-messages-page",Boolean(document.querySelector(".member-messages-page")));
   document.body.classList.toggle("has-member-notifications-inbox",Boolean(document.querySelector(".member-notifications-inbox")));
   document.body.classList.toggle("has-member-songs-page",Boolean(document.querySelector(".member-songs-page")));
   setHasMemberShell(Boolean(shell));
   setMemberStatus(status);
  };
  updateShell();
  const observer=new MutationObserver(updateShell);
  observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["data-member-status"]});
  return()=>observer.disconnect();
 },[pathname]);

 useEffect(()=>{setMenuOpen(false);},[pathname]);
 useEffect(()=>{const update=(event:Event)=>setWorkspaceMenuOpen(Boolean((event as CustomEvent<{open?:boolean}>).detail?.open));window.addEventListener("jericho:workspace-menu-state",update);return()=>window.removeEventListener("jericho:workspace-menu-state",update);},[]);
 useEffect(()=>{
  if(!menuOpen)return;
  const onKey=(event:KeyboardEvent)=>{if(event.key==="Escape")setMenuOpen(false);};
  document.addEventListener("keydown",onKey);
  return()=>document.removeEventListener("keydown",onKey);
 },[menuOpen]);

 const workspaceDrawerAvailable=hasWorkspacePath&&hasMemberShell&&memberStatus==="active";
 const workspaceRoute=hasWorkspacePath&&hasMemberShell&&memberStatus!=="pending";
 const toggleMenu=()=>{
  if(workspaceDrawerAvailable){
   setMenuOpen(false);
   window.dispatchEvent(new CustomEvent("jericho:workspace-menu-toggle"));
  }else{
   setMenuOpen(open=>!open);
  }
 };

 return <><header className={workspaceRoute?"site-header workspace-site-header":"site-header"}>
  <div className="header-inner">
   <Link href="/" className="brand" aria-label="Jericho Breakers home">
    <BrandMark/>
    <span className="brand-copy"><strong>JERICHO BREAKERS</strong><small>BREAKING BARRIERS · BUILDING FAITH</small></span>
   </Link>
   <nav className="desktop-member-nav" aria-label={workspaceDrawerAvailable?"Member navigation":"Main navigation"}>
    {(workspaceDrawerAvailable?memberQuickDestinations:publicDestinations).map(item=>{
     const active=pathname===item.href||(item.href==="/member/overview"&&(pathname==="/member/dashboard"||pathname==="/member/overview"))||(item.href==="/member/songs"&&pathname==="/songs");
     return <Link key={item.href} className="desktop-nav-link" href={item.href} aria-current={active?"page":undefined}>{item.label}</Link>;
    })}
   </nav>
   <div className="header-actions"><MemberNotificationBell/><button type="button" className="menu-toggle workspace-header-menu" onClick={toggleMenu}
    aria-label={(workspaceDrawerAvailable?workspaceMenuOpen:menuOpen)?"Close navigation menu":"Open navigation menu"} aria-expanded={workspaceDrawerAvailable?workspaceMenuOpen:menuOpen}
    aria-controls={workspaceDrawerAvailable?"member-workspace-navigation":"site-public-navigation"}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
   </button></div>
  </div>
  {!workspaceDrawerAvailable&&menuOpen&&<>
   <button type="button" className="site-menu-backdrop" onClick={()=>setMenuOpen(false)} aria-label="Close navigation menu"/>
   <nav className="site-menu-panel" id="site-public-navigation" aria-label="Main navigation">
    <span className="site-menu-eyebrow">EXPLORE JERICHO BREAKERS</span>
    {publicDestinations.map(item=>{
     const active=item.href==="/"&&pathname==="/";
     return <Link key={item.href} href={item.href} className={active?"site-menu-link is-active":"site-menu-link"} onClick={()=>setMenuOpen(false)}>{item.label}</Link>;
    })}
   </nav>
  </>}
 </header>
  <nav className={`mobile-bottom-nav ${workspaceDrawerAvailable?"mobile-bottom-nav-member":""}`} aria-label="Quick navigation">
   {(workspaceDrawerAvailable?memberQuickDestinations:publicDestinations).map(item=>{
    const active=pathname===item.href||(item.href==="/member/overview"&&(pathname==="/member/dashboard"||pathname==="/member/overview"))||(item.href==="/member/songs"&&pathname==="/songs");
    return <Link key={item.href} href={item.href} className="mobile-bottom-nav-link" aria-current={active?"page":undefined}>
     <span className="mobile-bottom-nav-label">{item.label}</span>
    </Link>;
   })}
  </nav></>;
}
