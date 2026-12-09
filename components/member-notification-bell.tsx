"use client";
import Link from "next/link";
import {useEffect,useMemo,useState} from "react";
import {createClient} from "@/lib/supabase/client";

type NotificationItem={id:string;title:string;body:string;kind:string;related_id:string|null;read_at:string|null;created_at:string};
function targetFor(item:NotificationItem){
 if(item.kind==="application")return "/member/applications";
 if(item.kind==="event")return "/events";
 if(item.kind==="announcement")return "/member/announcements";
 return "/member/overview";
}
export default function MemberNotificationBell(){
 const supabase=useMemo(()=>createClient(),[]);
 const [items,setItems]=useState<NotificationItem[]>([]);
 const [ready,setReady]=useState(false);
 useEffect(()=>{
  let mounted=true;let channel:any=null;
  const start=async()=>{
   const {data:{user}}=await supabase.auth.getUser();
   if(!user||!mounted)return;
   const {data:profile}=await supabase.from("profiles").select("member_status").eq("id",user.id).maybeSingle();
   if(!mounted||profile?.member_status!=="active"){setReady(true);return;}
   const {data}=await supabase.from("notifications").select("id,title,body,kind,related_id,read_at,created_at").eq("recipient_id",user.id).order("created_at",{ascending:false}).limit(12);
   if(!mounted)return;
   setItems((data??[]) as NotificationItem[]);
   setReady(true);
   channel=supabase.channel("header-notification-bell-"+user.id)
    .on("postgres_changes",{event:"INSERT",schema:"public",table:"notifications",filter:"recipient_id=eq."+user.id},payload=>{
      const item=payload.new as NotificationItem;
      setItems(current=>current.some(row=>row.id===item.id)?current:[item,...current].slice(0,12));
    })
    .on("postgres_changes",{event:"UPDATE",schema:"public",table:"notifications",filter:"recipient_id=eq."+user.id},payload=>{
      const item=payload.new as NotificationItem;
      setItems(current=>current.map(row=>row.id===item.id?{...row,...item}:row));
    }).subscribe();
  };
  void start();
  return()=>{mounted=false;if(channel)void supabase.removeChannel(channel);};
 },[supabase]);
 const unread=items.filter(item=>!item.read_at).length;
 const markRead=async(item:NotificationItem)=>{
  if(item.read_at)return;
  const readAt=new Date().toISOString();
  const {error}=await supabase.from("notifications").update({read_at:readAt}).eq("id",item.id);
  if(!error)setItems(current=>current.map(row=>row.id===item.id?{...row,read_at:readAt}:row));
 };
 return <details className="member-notification-bell">
  <summary aria-label={unread?unread+" unread notifications":"Notifications"} title="Notifications">
   <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>
   {unread>0&&<span className="member-notification-bell-count">{unread>9?"9+":unread}</span>}
  </summary>
  <div className="member-notification-bell-popover">
   <div className="member-notification-bell-heading"><strong>Notifications</strong><span>{unread?unread+" new":"All caught up"}</span></div>
   {!ready&&<p className="member-notification-bell-empty">Loading notifications…</p>}
   {ready&&!items.length&&<p className="member-notification-bell-empty">No notifications yet.</p>}
   {items.map(item=><article key={item.id} className={item.read_at?"":"is-unread"}>
    <Link href={targetFor(item)} onClick={()=>void markRead(item)}>
     <strong>{item.title}</strong><span>{item.body}</span><small>{new Date(item.created_at).toLocaleString()}</small>
    </Link>
    {!item.read_at&&<button type="button" onClick={()=>void markRead(item)}>Mark read</button>}
   </article>)}
   <Link className="member-notification-bell-footer" href="/member/overview#notifications">Open notification inbox</Link>
  </div>
 </details>;
}
