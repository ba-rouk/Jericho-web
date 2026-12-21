"use client";

import Link from "next/link";
import {useCallback,useEffect,useMemo,useState} from "react";
import {createClient} from "@/lib/supabase/client";

type NotificationItem={
 id:string;
 title:string;
 body:string;
 kind:string;
 related_table:string|null;
 related_id:string|null;
 actor_name:string|null;
 link_url:string|null;
 read_at:string|null;
 created_at:string;
};

function fallbackLink(item:NotificationItem){
 if(item.link_url)return item.link_url;
 if(item.kind==="event")return "/events";
 if(item.kind==="announcement")return "/member/announcements";
 if(item.related_table==="choir_songs")return "/songs";
 if(item.kind==="application")return "/member/applications";
 return "/gallery";
}

export default function MemberNotifications({initial,userId}:{initial:NotificationItem[];userId:string}){
 const db=useMemo(()=>createClient() as any,[]);
 const [items,setItems]=useState(initial);
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 const unreadCount=items.filter(item=>!item.read_at).length;

 const refresh=useCallback(async()=>{
  const {data,error:loadError}=await db.from("notifications")
   .select("id,title,body,kind,related_table,related_id,actor_name,link_url,read_at,created_at")
   .eq("recipient_id",userId).order("created_at",{ascending:false});
  if(loadError){setError("Notifications could not be refreshed.");return;}
  setItems(data??[]);
 },[db,userId]);

 useEffect(()=>{
  const channel=db.channel("member-notifications-inbox-"+userId)
   .on("postgres_changes",{event:"*",schema:"public",table:"notifications",filter:"recipient_id=eq."+userId},()=>void refresh())
   .subscribe((status:string)=>{if(status==="SUBSCRIBED")void refresh();});
  return()=>{void db.removeChannel(channel);};
 },[db,refresh,userId]);

 const markRead=async(id:string)=>{
  setError("");
  const readAt=new Date().toISOString();
  const {error:saveError}=await db.from("notifications").update({read_at:readAt})
   .eq("id",id).eq("recipient_id",userId);
  if(saveError){setError("This notification could not be marked as read.");return;}
  setItems(current=>current.map(item=>item.id===id?{...item,read_at:readAt}:item));
 };

 const markAllRead=async()=>{
  if(busy||unreadCount===0)return;
  setBusy(true);setError("");
  const readAt=new Date().toISOString();
  const {error:saveError}=await db.from("notifications").update({read_at:readAt})
   .eq("recipient_id",userId).is("read_at",null);
  if(saveError)setError("Notifications could not all be marked as read.");
  else setItems(current=>current.map(item=>item.read_at?item:{...item,read_at:readAt}));
  setBusy(false);
 };

 return <section className="member-notifications-inbox" aria-label="Your notifications">
  <header className="member-notifications-heading">
   <div><span className="eyebrow">MEMBER INBOX</span><h2>Notifications</h2><p>New choir uploads, events and announcements.</p></div>
   <div className="member-notifications-heading-actions">
    <span className="member-notifications-total">{items.length} {items.length===1?"notification":"notifications"}</span>
    {unreadCount>0&&<button type="button" className="member-notifications-mark-all" onClick={()=>void markAllRead()} disabled={busy}>{busy?"Updating…":"Mark all as read"}</button>}
   </div>
  </header>
  {error&&<p className="member-notifications-error" role="alert">{error}</p>}
  {items.length?items.map(item=><article className={"member-notification-item"+(item.read_at?"":" unread")} key={item.id}>
   <div className="member-notification-marker" aria-hidden="true"/>
   <div className="member-notification-content">
    <div className="member-notification-meta"><span>{item.kind.replaceAll("_"," ").toUpperCase()}</span><time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString()}</time></div>
    <h3>{item.title}</h3>
    <p>{item.body}</p>
    {item.actor_name&&<p className="member-notification-actor">Posted by {item.actor_name}</p>}
    <div className="member-notification-actions">
     <Link href={fallbackLink(item)}>View item <span aria-hidden="true">→</span></Link>
     {!item.read_at&&<button type="button" onClick={()=>void markRead(item.id)}>Mark as read</button>}
    </div>
   </div>
  </article>):<div className="member-notifications-empty"><span aria-hidden="true">♧</span><h3>You are all caught up</h3><p>New choir notifications will appear here.</p></div>}
 </section>;
}
