"use client";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {useEffect,useState} from "react";
import {createClient} from "@/lib/supabase/client";

const items=[
 {href:"/",label:"Home",icon:<><path d="m3 10 9-7 9 7"/><path d="M5 9v11h14V9M9 20v-6h6v6"/></>},
 {href:"/member/gallery",label:"Gallery",icon:<><rect x="3" y="4" width="18" height="16" rx="2"/><path d="m3 16 5-5 4 4 3-3 6 6"/><circle cx="8.5" cy="8.5" r="1.5"/></>},
 {href:"/messages",label:"Chat",icon:<><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z"/></>},
 {href:"/member/songs",label:"Songs",icon:<><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></>},
 {href:"/member/profile",label:"Profile",icon:<><circle cx="12" cy="8" r="4"/><path d="M5 21v-1a7 7 0 0 1 14 0v1"/></>}
];

export default function MobileDock(){
 const pathname=usePathname();

 const [unread,setUnread]=useState(0);
 useEffect(()=>{
  let cancelled=false;
  let channel:any=null;
  let db:any;
  try{db=createClient() as any;}catch(error){console.error("Chat unread client is unavailable:",error);return;}
  const refresh=async()=>{
   try{
    const {data:{user}}=await db.auth.getUser();
    if(!user||cancelled){if(!cancelled)setUnread(0);return;}
    const {data,error}=await db.rpc("get_my_unread_message_count");
    if(!cancelled&&!error)setUnread(Number(data)||0);
   }catch(error){console.error("Chat unread badge failed to load:",error);}
  };
  const onRefresh=()=>void refresh();
  const onVisibility=()=>{if(document.visibilityState==="visible")void refresh();};
  void refresh();
  channel=db.channel("chat-unread-badge").on("postgres_changes",{event:"INSERT",schema:"public",table:"messages"},()=>void refresh()).subscribe();
  window.addEventListener("jericho:chat-unread-refresh",onRefresh);
  document.addEventListener("visibilitychange",onVisibility);
  return()=>{cancelled=true;window.removeEventListener("jericho:chat-unread-refresh",onRefresh);document.removeEventListener("visibilitychange",onVisibility);if(channel)void db.removeChannel(channel);};
 },[]);
 return <nav className="mobile-dock" aria-label="Quick navigation">{items.map(item=>{
  const active=item.href==="/"
   ?pathname==="/"||pathname==="/member/dashboard"||pathname==="/member/overview"
   :pathname===item.href||(item.href==="/member/profile"&&pathname.startsWith("/member/profile"))||(item.href==="/member/gallery"&&pathname.startsWith("/member/gallery"))||(item.href==="/member/songs"&&(pathname.startsWith("/member/songs")||pathname==="/songs"))||(item.href==="/messages"&&pathname.startsWith("/messages"));
  return <Link key={item.href} href={item.href} className={active?"dock-item dock-active":"dock-item"} aria-current={active?"page":undefined}>
   <span className="dock-icon-wrap"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{item.icon}</svg>{item.href==="/messages"&&unread>0&&<span className="dock-unread-badge" aria-label={unread+" unread messages"}>{unread>99?"99+":unread}</span>}</span>
   <span>{item.label}</span>
  </Link>;
 })}</nav>;
}
