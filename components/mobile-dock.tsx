"use client";
import Link from "next/link";
import {usePathname} from "next/navigation";
const items=[
 {href:"/",label:"Home",icon:<><path d="m3 10 9-7 9 7"/><path d="M5 9v11h14V9M9 20v-6h6v6"/></>},
 {href:"/gallery",label:"Gallery",icon:<><rect x="3" y="4" width="18" height="16" rx="2"/><path d="m3 16 5-5 4 4 3-3 6 6"/><circle cx="8.5" cy="8.5" r="1.5"/></>},
 {href:"/messages",label:"Chat",icon:<><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z"/></>},
 {href:"/songs",label:"Songs",icon:<><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></>},
 {href:"/profile",label:"Profile",icon:<><circle cx="12" cy="8" r="4"/><path d="M5 21v-1a7 7 0 0 1 14 0v1"/></>}
];
export default function MobileDock(){
 const pathname=usePathname();
 return <nav className="mobile-dock" aria-label="Quick navigation">{items.map(item=>{
  const active=item.href==="/"
   ? pathname==="/"||pathname==="/member/dashboard"||pathname==="/member/overview"
   : pathname===item.href||(item.href==="/profile"&&pathname.startsWith("/member/profile"))||(item.href==="/gallery"&&pathname.startsWith("/member/gallery"));
  return <Link key={item.href} href={item.href} className={active?"dock-item dock-active":"dock-item"} aria-current={active?"page":undefined}>
   <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{item.icon}</svg><span>{item.label}</span>
  </Link>;
 })}</nav>;
}
