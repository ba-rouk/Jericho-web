"use client";
import Link from "next/link";
import {useEffect,useMemo,useState} from "react";
import {createClient} from "@/lib/supabase/client";
type Notification={id:string;title:string;body:string;kind:string;related_id:string|null;read_at:string|null;created_at:string};
export default function MemberNotifications({initial}:{initial:Notification[]}){
 const supabase=useMemo(()=>createClient(),[]);
 const [items,setItems]=useState(initial);
 const [error,setError]=useState("");\n useEffect(()=>{\n  let channel:any=null;let mounted=true;\n  const start=async()=>{const {data:{user}}=await supabase.auth.getUser();if(!user||!mounted)return;channel=supabase.channel("member-inbox-"+user.id).on("postgres_changes",{event:"INSERT",schema:"public",table:"notifications",filter:"recipient_id=eq."+user.id},payload=>{const item=payload.new as Notification;setItems(current=>current.some(entry=>entry.id===item.id)?current:[item,...current].slice(0,20));}).subscribe();};\n  void start();return()=>{mounted=false;if(channel)void supabase.removeChannel(channel);};\n },[supabase]);
 const markRead=async(id:string)=>{
  const {error:saveError}=await supabase.from("notifications").update({read_at:new Date().toISOString()}).eq("id",id);
  if(saveError){setError(saveError.message);return;}
  setItems(current=>current.map(item=>item.id===id?{...item,read_at:new Date().toISOString()}:item));
 };
 return <section id="notifications" className="dashboard-card member-notifications-card" style={{marginTop:20}}>
  <span className="eyebrow">INBOX</span><h2>Notifications</h2>
  {items.length?items.map(item=><article className={item.read_at?"member-notification-item":"member-notification-item unread"} key={item.id}>
   <div><strong>{item.title}</strong><p>{item.body}</p><small>{new Date(item.created_at).toLocaleString()}</small>{item.kind==="application"&&<Link className="member-notification-review-link" href="/member/applications">Review application →</Link>}</div>
   {!item.read_at&&<button type="button" onClick={()=>void markRead(item.id)}>Mark read</button>}
  </article>):<p>You are all caught up. New event and choir notifications will appear here.</p>}
  {error&&<p role="alert" className="member-chat-error">{error}</p>}
 </section>;
}
