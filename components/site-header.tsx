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

const destinations=[
 {href:"/",label:"Home"},
 {href:"/gallery",label:"Gallery"},
 {href:"/messages",label:"Chat"},
 {href:"/songs",label:"Songs"},
 {href:"/profile",label:"Profile"},
];

export default function SiteHeader(){
 const [profileOnlyMode,setProfileOnlyMode]=useState(false);
 const [hasMemberShell,setHasMemberShell]=useState(false);
 const pathname=usePathname();
 const hasWorkspacePath=pathname==="/manager"||pathname.startsWith("/manager/")||pathname.startsWith("/member/");

 useEffect(()=>{
  const updateShell=()=>{
   const shell=document.querySelector(".member-layout-shell");
   const status=shell?.getAttribute("data-member-status");
   document.body.classList.toggle("has-member-layout-shell",Boolean(shell));
   document.body.classList.toggle("member-status-visitor",status==="visitor");
   document.body.classList.toggle("member-status-pending",status==="pending");
   document.body.classList.toggle("has-member-messages-page",Boolean(document.querySelector(".member-messages-page")));
   document.body.classList.toggle("has-member-notifications-inbox",Boolean(document.querySelector(".member-notifications-inbox")));
   document.body.classList.toggle("has-member-songs-page",Boolean(document.querySelector(".member-songs-page")));
   setHasMemberShell(Boolean(shell));
   setProfileOnlyMode(status==="pending");
  };
  updateShell();
  const observer=new MutationObserver(updateShell);
  observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["data-member-status"]});
  return()=>observer.disconnect();
 },[pathname]);

 const workspaceRoute=hasWorkspacePath&&hasMemberShell&&!profileOnlyMode;
 return <header className={workspaceRoute?"site-header workspace-site-header":"site-header"}>
  <div className="header-inner">
   <Link href="/" className="brand" aria-label="Jericho Breakers home">
    <BrandMark/>
    <span className="brand-copy"><strong>JERICHO BREAKERS</strong><small>BREAKING BARRIERS · BUILDING FAITH</small></span>
   </Link>
   <nav className="desktop-member-nav" aria-label="Main navigation">
    {destinations.map(item=>{
     const active=item.href==="/"
      ? pathname==="/"||pathname==="/member"||pathname==="/member/dashboard"||pathname==="/member/overview"
      : item.href==="/profile"
       ? pathname==="/profile"||pathname==="/member/profile"
       : pathname===item.href||(item.href==="/gallery"&&pathname.startsWith("/member/gallery"));
     return <Link key={item.href} href={item.href} className={active?"desktop-nav-link is-active":"desktop-nav-link"} aria-current={active?"page":undefined}>{item.label}</Link>;
    })}
   </nav>
   <div className="header-actions">{workspaceRoute?<MemberNotificationBell/>:null}</div>
  </div>
 </header>;
}
