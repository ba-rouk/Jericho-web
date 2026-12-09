"use client";

import Link from "next/link";
import {useCallback,useEffect,useMemo,useState} from "react";
import {createClient} from "@/lib/supabase/client";

type NotificationItem={id:string;title:string;body:string;kind:string;related_id:string|null;read_at:string|null;created_at:string};

export default function MemberNotifications({initial,userId}:{initial:NotificationItem[];userId:string}){
 const db=useMemo(()=>createClient() as any,[]);
 const [items,setItems]=useState(initial);
 const [error,setError]=useState("");

 const refresh=useCallback(async()=>{
  const {data,error:loadError}=await db.from("notifications")
   .select("id,title,body,kind,related_id,read_at,created_at")
   .eq("recipient_id",userId).order("created_at",{ascending:false}).limit(100);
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

 return <section className="member-notifications-inbox" aria-label="Your notifications">
  <header className="member-notifications-heading">
   <div><span className="eyebrow">MEMBER INBOX</span><h2>Notifications</h2><p>Application updates and messages from Jericho Breakers.</p></div>
   <span className="member-notifications-total">{items.length} {items.length===1?"notification":"notifications"}</span>
  </header>
  {error&&<p className="member-notifications-error" role="alert">{error}</p>}
  {items.length?items.map(item=><article className={"member-notification-item"+(item.read_at?"":" unread")} key={item.id}>
   <div className="member-notification-marker" aria-hidden="true"/>
   <div className="member-notification-content">
    <div className="member-notification-meta"><span>{item.kind==="application"?"MEMBERSHIP APPLICATION":item.kind.replaceAll("_"," ").toUpperCase()}</span><time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString()}</time></div>
    <h3>{item.title}</h3>
    <p>{item.body}</p>
    <div className="member-notification-actions">
     {item.kind==="application"&&<Link href="/member/applications">Review applications <span aria-hidden="true">→</span></Link>}
     {!item.read_at&&<button type="button" onClick={()=>void markRead(item.id)}>Mark read</button>}
    </div>
   </div>
  </article>):<div className="member-notifications-empty"><span aria-hidden="true">♧</span><h3>You are all caught up</h3><p>New choir notifications will appear here.</p></div>}
 </section>;
}
