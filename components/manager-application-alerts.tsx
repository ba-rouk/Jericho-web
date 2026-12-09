"use client";

import Link from "next/link";
import {useCallback,useEffect,useMemo,useState} from "react";
import {createClient} from "@/lib/supabase/client";
import {ensureManagerBrowserAlerts} from "@/lib/push-client";

type ApplicationAlert={
 id:string;
 title:string;
 body:string;
 kind:string;
 related_id:string|null;
 read_at:string|null;
 created_at:string;
};

function showNativeApplicationAlert(userId:string,item:ApplicationAlert){
 if(typeof window==="undefined"||!("Notification" in window)||Notification.permission!=="granted")return;
 const key="jericho:application-alert-shown:"+userId+":"+item.id;
 try{
  if(window.localStorage.getItem(key)==="true")return;
  window.localStorage.setItem(key,"true");
 }catch{}
 const title=item.title||"Jericho Breakers — New Member Application";
 const options:NotificationOptions={
  body:item.body||"A new membership application is waiting for review.",
  icon:"/brand/jericho-crest.svg",
  badge:"/brand/jericho-crest.svg",
  tag:"jericho-member-application-"+item.id,
  data:{url:"/member/applications"}
 };
 const fallback=()=>{try{new Notification(title,options);}catch{}};
 if("serviceWorker" in navigator){
  void navigator.serviceWorker.ready.then(registration=>registration.showNotification(title,options)).catch(fallback);
 }else fallback();
}

export default function ManagerApplicationAlerts({userId}:{userId:string}){
 const db=useMemo(()=>createClient() as any,[]);
 const [alerts,setAlerts]=useState<ApplicationAlert[]>([]);
 const [dismissed,setDismissed]=useState<string[]>([]);
 const [error,setError]=useState("");
 const visibleAlerts=alerts.filter(item=>!dismissed.includes(item.id));

 const markRead=useCallback(async(id:string)=>{
  const {error:updateError}=await db.from("notifications").update({read_at:new Date().toISOString()}).eq("id",id).eq("recipient_id",userId);
  if(updateError){setError("The alert could not be marked as read.");return;}
  setAlerts(current=>current.filter(item=>item.id!==id));
 },[db,userId]);

 useEffect(()=>{
  let active=true;
  const loadUnread=async()=>{
   const {data,error:loadError}=await db.from("notifications")
    .select("id,title,body,kind,related_id,read_at,created_at")
    .eq("recipient_id",userId).eq("kind","application").is("read_at",null)
    .order("created_at",{ascending:false}).limit(5);
   if(!active)return;
   if(loadError){setError("New application alerts are temporarily unavailable.");return;}
   const unread=(data??[]) as ApplicationAlert[];
   setAlerts(current=>{
    const byId=new Map<string,ApplicationAlert>();
    for(const item of unread)byId.set(item.id,item);
    for(const item of current)byId.set(item.id,item);
    return [...byId.values()].sort((a,b)=>new Date(b.created_at).getTime()-new Date(a.created_at).getTime()).slice(0,5);
   });
   if(unread[0])showNativeApplicationAlert(userId,unread[0]);
  };
  void loadUnread();

  if("Notification" in window&&Notification.permission==="granted"){
   void ensureManagerBrowserAlerts(db,userId).catch(error=>console.error("Manager push registration failed:",error));
  }

  const channel=db.channel("manager-application-inbox-"+userId)
   .on("postgres_changes",{event:"INSERT",schema:"public",table:"notifications",filter:"recipient_id=eq."+userId},(payload:any)=>{
    const item=payload.new as ApplicationAlert;
    if(item.kind!=="application"||!item.id)return;
    setAlerts(current=>[item,...current.filter(existing=>existing.id!==item.id)].slice(0,5));
    showNativeApplicationAlert(userId,item);
   }).subscribe();

  return()=>{
   active=false;
   void db.removeChannel(channel);
  };
 },[db,userId]);

 if(!visibleAlerts.length&&!error)return null;
 return <section className="manager-application-alert-stack" aria-label="Membership application notifications" aria-live="polite" aria-relevant="additions">
  {visibleAlerts.map(item=><article className="manager-application-alert" key={item.id}>
   <div className="manager-application-alert-content">
    <span className="eyebrow">NEW MEMBERSHIP APPLICATION</span>
    <h2>{item.title}</h2>
    <p>{item.body}</p>
    <small>{new Date(item.created_at).toLocaleString()}</small>
    <Link href="/member/applications">Review applications</Link>
   </div>
   <div className="manager-application-alert-actions">
    <button type="button" aria-label="Dismiss application alert" onClick={()=>setDismissed(current=>[...current,item.id])}>×</button>
    <button type="button" onClick={()=>void markRead(item.id)}>Mark read</button>
   </div>
  </article>)}
  {error&&<p role="status" className="manager-application-alert-error">{error}</p>}
 </section>;
}
