"use client";

import Link from "next/link";
import {useEffect,useState} from "react";
import {createClient} from "@/lib/supabase/client";
import {ensureManagerBrowserAlerts} from "@/lib/push-client";
import {isManagerAccount} from "@/lib/role-permissions";

export default function MemberNotificationBell(){
 const [unread,setUnread]=useState(0);
 const [destination,setDestination]=useState("/sign-in");

 useEffect(()=>{
  let cancelled=false;
  let channel:any=null;
  let db:any;
  try{db=createClient() as any;}catch(error){console.error("Notification client is unavailable:",error);return;}
  const start=async()=>{
   const {data:{user}}=await db.auth.getUser();
   if(!user||cancelled){if(!cancelled)setDestination("/sign-in");return;}
   const {data:profile}=await db.from("profiles").select("member_status").eq("id",user.id).maybeSingle();
   if(cancelled)return;
   if(profile?.member_status==="pending"){
    setDestination("/member/profile");
    return;
   }
   if(!profile){setDestination("/member/profile");return;}
   setDestination("/member/notifications");
   if(!["active","visitor"].includes(profile.member_status))return;
   const refreshCount=async()=>{
    const {count,error}=await db.from("notifications").select("id",{count:"exact",head:true})
     .eq("recipient_id",user.id).is("read_at",null);
    if(!cancelled&&!error)setUnread(count??0);
   };
   channel=db.channel("member-notification-bell-"+user.id)
    .on("postgres_changes",{event:"*",schema:"public",table:"notifications",filter:"recipient_id=eq."+user.id},()=>void refreshCount())
    .subscribe((status:string)=>{if(status==="SUBSCRIBED")void refreshCount();});
   await refreshCount();
   const {data:roles}=await db.from("user_roles").select("role_name").eq("user_id",user.id);
   const canReceivePush=profile.member_status==="active"&&(isManagerAccount(user.email)||(roles??[]).some((row:any)=>["manager","vice_chairperson"].includes(row.role_name)));
   if(canReceivePush&&"Notification" in window&&Notification.permission==="granted"){
    void ensureManagerBrowserAlerts(db,user.id).catch(error=>console.error("Manager push registration failed:",error));
   }
  };
  void start().catch(error=>console.error("Notification badge failed to load:",error));
  return()=>{cancelled=true;if(channel)void db.removeChannel(channel);};
 },[]);

 return <Link className="member-notification-bell" href={destination} aria-label={unread?"Notifications, "+unread+" unread":"Notifications"} title="Notifications">
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>
  {unread>0&&<span className="member-notification-badge" aria-hidden="true">{unread>99?"99+":unread}</span>}
 </Link>;
}
