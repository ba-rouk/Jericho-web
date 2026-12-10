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
 {href:"/gallery",label:"Gallery"},
 {href:"/songs",label:"Songs"},
 {href:"/messages",label:"Chat"},
 {href:"/#about",label:"About"},
 {href:"/#contact",label:"Contact"},
 {href:"/#our-story",label:"Our Story"},
];

const memberDestinations=[
 {href:"/member/overview",label:"Home"},
 {href:"/gallery",label:"Gallery"},
 {href:"/songs",label:"Songs"},
 {href:"/messages",label:"Chat"},
];

export default function SiteHeader(){
 const [memberStatus,setMemberStatus]=useState("");
 const [hasMemberShell,setHasMemberShell]=useState(false);
 const [menuOpen,setMenuOpen]=useState(false);
 const [workspaceMenuOpen,setWorkspaceMenuOpen]=useState(false);
 const pathname=usePathname();
 const hasWorkspacePath=pathname==="/manager"||pathname.startsWith("/manager/")||pathname.startsWith("/member/")||pathname==="/messages";

 useEffect(()=>{
  const updateShell=()=>{
   const shell=document.querySelector(".member-layout-shell");
   const globalShell=document.querySelector(".global-member-workspace");
   const status=globalShell?.getAttribute("data-member-status")||shell?.getAttribute("data-member-status")||"";
   document.body.classList.toggle("has-member-layout-shell",Boolean(shell));
   document.body.classList.toggle("member-status-visitor",status==="visitor");
   document.body.classList.toggle("member-status-pending",status==="pending");
   document.body.classList.toggle("has-member-messages-page",Boolean(document.querySelector(".member-messages-page")));
   document.body.classList.toggle("has-member-notifications-inbox",Boolean(document.querySelector(".member-notifications-inbox")));
   document.body.classList.toggle("has-member-songs-page",Boolean(document.querySelector(".member-layout-shell .member-songs-page")));
   document.body.classList.toggle("has-public-songs-page",Boolean(document.querySelector(".public-songs-page")));
   document.body.classList.toggle("has-public-gallery-page",Boolean(document.querySelector(".album-gallery-page")));
   setHasMemberShell(Boolean(shell||globalShell));
   setMemberStatus(status);
  };
  updateShell();
  const observer=new MutationObserver(updateShell);
  observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["data-member-status"]});
  return()=>observer.disconnect();
 },[pathname]);

 useEffect(()=>{setMenuOpen(false);},[pathname]);
 useEffect(()=>{
  const update=(event:Event)=>setWorkspaceMenuOpen(Boolean((event as CustomEvent<{open?:boolean}>).detail?.open));
  window.addEventListener("jericho:workspace-menu-state",update);
  return()=>window.removeEventListener("jericho:workspace-menu-state",update);
 },[]);
 useEffect(()=>{
  if(!menuOpen)return;
  const onKey=(event:KeyboardEvent)=>{if(event.key==="Escape")setMenuOpen(false);};
  document.addEventListener("keydown",onKey);
  return()=>document.removeEventListener("keydown",onKey);
 },[menuOpen]);

 const workspaceDrawerAvailable=hasMemberShell&&memberStatus==="active";
 const workspaceRoute=workspaceDrawerAvailable;
 const toggleMenu=()=>{
  if(workspaceDrawerAvailable){
   setMenuOpen(false);
   window.dispatchEvent(new CustomEvent("jericho:workspace-menu"));
  }else{
   setMenuOpen(open=>!open);
  }
 };

 return <header className={workspaceRoute?"site-header workspace-site-header":"site-header"}>
  <div className="header-inner">
   <Link href="/" className="brand" aria-label="Jericho Breakers home" onClick={()=>setMenuOpen(false)}>
    <BrandMark/>
    <span className="brand-copy"><strong>JERICHO BREAKERS</strong><small>BREAKING BARRIERS · BUILDING FAITH</small></span>
   </Link>
   {workspaceRoute&&memberStatus==="active"&&<nav className="desktop-member-nav" aria-label="Member navigation">
    {memberDestinations.map(item=>{
     const active=item.href==="/member/overview"
      ?pathname==="/member/overview"||pathname==="/member/dashboard"
      :item.href==="/songs"
       ?pathname==="/songs"||pathname==="/member/songs"
       :pathname===item.href||pathname.startsWith(item.href+"/");
     return <Link key={item.href} href={item.href} className={active?"desktop-nav-link is-active":"desktop-nav-link"} aria-current={active?"page":undefined}>{item.label}</Link>;
    })}
   </nav>}
   {!workspaceRoute&&<nav id="public-main-navigation" className={menuOpen?"main-nav nav-open":"main-nav"} aria-label="Main navigation">
    {publicDestinations.map(item=><Link key={item.href} href={item.href} className={pathname===item.href?"is-active":""} onClick={()=>setMenuOpen(false)}>{item.label}</Link>)}
   </nav>}
   <div className="header-actions">
    <button type="button" className={workspaceRoute?"menu-toggle workspace-header-menu":"menu-toggle"}
     onClick={toggleMenu}
     aria-label={(workspaceDrawerAvailable?workspaceMenuOpen:menuOpen)?"Close navigation menu":"Open navigation menu"}
     aria-expanded={workspaceDrawerAvailable?workspaceMenuOpen:menuOpen}
     aria-controls={workspaceDrawerAvailable?"member-workspace-navigation":workspaceRoute?"site-public-navigation":"public-main-navigation"}>
     <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
    </button>
    <MemberNotificationBell/>
    <Link className="member-profile-header-link" href={["active","visitor","pending"].includes(memberStatus)?"/member/profile":"/sign-in"} aria-label="Profile" title="Profile">
     <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M5 21v-1a7 7 0 0 1 14 0v1"/></svg>
    </Link>
   </div>
  </div>
  {!workspaceDrawerAvailable&&workspaceRoute&&menuOpen&&<>
   <button type="button" className="site-menu-backdrop" onClick={()=>setMenuOpen(false)} aria-label="Close navigation menu"/>
   <nav className="site-menu-panel" id="site-public-navigation" aria-label="Main navigation">
    <span className="site-menu-eyebrow">EXPLORE JERICHO BREAKERS</span>
    {publicDestinations.map(item=><Link key={item.href} href={item.href} className={(pathname===item.href||(item.href==="/"&&pathname==="/"))? "site-menu-link is-active":"site-menu-link"} onClick={()=>setMenuOpen(false)}>{item.label}</Link>)}
   </nav>
  </>}
 </header>;
}
