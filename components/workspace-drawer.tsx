"use client";
import Link from "next/link";
import {useEffect,useMemo,useRef,useState} from "react";
import {useRouter,usePathname} from "next/navigation";
import {createClient} from "@/lib/supabase/client";
import type {WorkspaceNavItem} from "@/lib/role-permissions";
import {disableManagerBrowserAlerts,enableManagerBrowserAlerts} from "@/lib/push-client";

function NavIcon({name}:{name:string}) {
 const common={width:24,height:24,viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:1.75,strokeLinecap:"round" as const,strokeLinejoin:"round" as const,"aria-hidden":true as const};
 switch(name) {
  case "overview": return <svg {...common}><path d="m3 10 9-7 9 7"/><path d="M5 9v11h14V9M9 20v-6h6v6"/></svg>;
  case "applications": return <svg {...common}><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h4"/></svg>;
  case "members": return <svg {...common}><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20v-1.5a6.5 6.5 0 0 1 13 0V20M16 5a3.5 3.5 0 0 1 0 6.8M18 14a5 5 0 0 1 3.5 4.8V20"/></svg>;
  case "songs": return <svg {...common}><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>;
  case "schedule": return <svg {...common}><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M8 14h3M14 14h2M8 17h3"/></svg>;
  case "attendance": return <svg {...common}><path d="m5 12 4 4L19 6"/><rect x="3" y="3" width="18" height="18" rx="3"/></svg>;
  case "updates": return <svg {...common}><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>;
  case "events": return <svg {...common}><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M8 14h3M14 14h2M8 17h3"/></svg>;
  case "gallery": return <svg {...common}><rect x="3" y="4" width="18" height="16" rx="2"/><path d="m3 16 5-5 4 4 3-3 6 6"/><circle cx="8.5" cy="8.5" r="1.5"/></svg>;
  case "finance": return <svg {...common}><rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h3M16 3H6"/></svg>;
  case "rules": return <svg {...common}><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 12h7M9 16h7"/></svg>;
  default: return <svg {...common}><circle cx="12" cy="8" r="4"/><path d="M5 21v-1a7 7 0 0 1 14 0v1"/></svg>;
 }
}

export default function WorkspaceDrawer({items,role,userLabel,heading="WORKSPACE",activeHref,variant="manager",userId="",isManager=false,canReceiveAlerts=false,initialAlertsEnabled=false}:{
 items:WorkspaceNavItem[];role:string;userLabel:string;heading?:string;activeHref:string;variant?:"member"|"manager";
 userId?:string;isManager?:boolean;canReceiveAlerts?:boolean;initialAlertsEnabled?:boolean;
}) {
 const [open,setOpen]=useState(false);
 const [expandedGroup,setExpandedGroup]=useState("");
 const [alertsEnabled,setAlertsEnabled]=useState(initialAlertsEnabled);
 const [permissionState,setPermissionState]=useState<"default"|"granted"|"denied">("default");
 const [alertBusy,setAlertBusy]=useState(false);
 const [alertMessage,setAlertMessage]=useState("");\n const autoSubscribeAttempted=useRef(false);
 const supabase=useMemo(()=>createClient(),[]);
 const router=useRouter();
 const pathname=usePathname();
 const groups=items.reduce<Array<{group:string;items:WorkspaceNavItem[]}>>((all,item)=>{const last=all[all.length-1];if(last&&last.group===item.group)last.items.push(item);else all.push({group:item.group,items:[item]});return all;},[]);
 const hasAccordion=items.length>9;
 useEffect(()=>{if(hasAccordion&&groups.length)setExpandedGroup(groups[0].group);},[hasAccordion,items]);
 const renderItem=(item:WorkspaceNavItem)=><div className="workspace-nav-entry" key={item.href}><Link href={item.href} aria-current={(activeHref===item.href||(!activeHref&&pathname===item.href))?"page":undefined} onClick={()=>setOpen(false)}><span className="workspace-nav-icon"><NavIcon name={item.icon}/></span><span>{item.label}</span></Link></div>;
 useEffect(()=>{const show=()=>setOpen(true);window.addEventListener("jericho:workspace-menu",show);return()=>window.removeEventListener("jericho:workspace-menu",show)},[]);
 useEffect(()=>{const update=(event:Event)=>{const detail=(event as CustomEvent<{enabled?:boolean}>).detail;setAlertsEnabled(Boolean(detail?.enabled));};window.addEventListener("jericho:alerts-updated",update);return()=>window.removeEventListener("jericho:alerts-updated",update)},[]);
 useEffect(()=>{if(!canReceiveAlerts||!("Notification" in window)){setPermissionState("denied");return;}setPermissionState(Notification.permission);},[canReceiveAlerts]);
 useEffect(()=>{if(!canReceiveAlerts||!userId||permissionState!=="granted")return;
  const channel=supabase.channel("manager-application-alerts-"+userId)
   .on("postgres_changes",{event:"INSERT",schema:"public",table:"notifications",filter:"recipient_id=eq."+userId},(payload)=>{
    const item=payload.new as {title?:string;body?:string;kind?:string;related_id?:string};
    if(item.kind==="application"&&!isManager)return;
    if(!["application","event","announcement"].includes(item.kind||""))return;
    const options={body:item.body||"A new membership application is waiting for review.",icon:"/brand/jericho-crest.svg",badge:"/brand/jericho-crest.svg",tag:"jericho-"+(item.kind||"update")+"-"+(item.related_id||"new"),data:{url:item.kind==="application"?"/member/applications":item.kind==="event"?"/events":"/member/announcements"}};
    if("serviceWorker" in navigator)void navigator.serviceWorker.ready.then(registration=>registration.showNotification(item.title||"Jericho Breakers — New Member Application",options)).catch(()=>new Notification(item.title||"Jericho Breakers — New Member Application",options));
    else new Notification(item.title||"Jericho Breakers — New Member Application",options);
   }).subscribe();
  return()=>{void supabase.removeChannel(channel)};
 },[isManager,canReceiveAlerts,userId,permissionState,supabase]);
 useEffect(()=>{\n  if(!canReceiveAlerts||!userId||permissionState!=="granted"||alertsEnabled||autoSubscribeAttempted.current)return;\n  const optedOut=window.localStorage.getItem("jericho-push-opt-out:"+userId)==="1";\n  if(optedOut)return;\n  autoSubscribeAttempted.current=true;\n  void enableManagerBrowserAlerts(supabase,userId).then(result=>{setAlertsEnabled(true);setAlertMessage(result.pushReady?"Notifications are now enabled on this device.":"Notifications permission is granted, but browser push setup is incomplete.");}).catch(error=>{setAlertMessage(error instanceof Error?error.message:"Could not register this device for notifications.");});\n },[canReceiveAlerts,userId,permissionState,alertsEnabled,supabase]);\n useEffect(()=>{if(!open)return;const onKey=(e:KeyboardEvent)=>{if(e.key==="Escape")setOpen(false)};document.addEventListener("keydown",onKey);document.body.style.overflow="hidden";return()=>{document.removeEventListener("keydown",onKey);document.body.style.overflow=""}},[open]);
 const toggleAlerts=async()=>{
  if(alertBusy)return;setAlertBusy(true);setAlertMessage("");
  try{
   if(alertsEnabled){await disableManagerBrowserAlerts(supabase,userId);window.localStorage.setItem("jericho-push-opt-out:"+userId,"1");setAlertsEnabled(false);setAlertMessage("Website notifications disabled.");}
   else{window.localStorage.removeItem("jericho-push-opt-out:"+userId);const result=await enableManagerBrowserAlerts(supabase,userId);setAlertsEnabled(true);setPermissionState("granted");setAlertMessage(result.pushReady?"Website push notifications are enabled on this device.":"Notifications enabled. Background delivery requires the site VAPID keys to be configured.");}
  }catch(error){setAlertMessage(error instanceof Error?error.message:"Could not update manager alerts.");}
  finally{setAlertBusy(false);}
 };
 const signOut=async()=>{await supabase.auth.signOut();router.replace("/member");router.refresh()};
 return <>
  <div className={open?"workspace-drawer-backdrop is-open":"workspace-drawer-backdrop"} onClick={()=>setOpen(false)} aria-hidden="true"/>
  <aside className={`workspace-drawer ${variant==="member"?"member-workspace-drawer":""} ${open?"is-open":""}`} aria-label="Workspace navigation" aria-hidden={!open}>
   <div className="workspace-drawer-head"><span>{heading}</span><button type="button" className="workspace-drawer-close" onClick={()=>setOpen(false)} aria-label="Close menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></div>
   <nav className={hasAccordion?"workspace-drawer-nav has-accordion":"workspace-drawer-nav"}>
    {hasAccordion?groups.map(group=><section className="workspace-nav-group" key={group.group}>
      <button type="button" className="workspace-nav-group-toggle" aria-expanded={expandedGroup===group.group} onClick={()=>setExpandedGroup(current=>current===group.group?"":group.group)}>
       <span>{group.group}</span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7 5 5 5-5"/></svg>
      </button>
      {expandedGroup===group.group&&<div className="workspace-nav-group-items">{group.items.map(renderItem)}</div>}
     </section>):groups.map(group=><section className="workspace-nav-group" key={group.group}>
      <div className="workspace-nav-group-label">{group.group}</div>
      <div className="workspace-nav-group-items">{group.items.map(renderItem)}</div>
     </section>)}
   </nav>
   <div className="workspace-drawer-footer">
    <div className="workspace-user"><span className="workspace-user-avatar">{(userLabel||"J").trim().slice(0,1).toUpperCase()}</span><span><strong>{userLabel}</strong><small>{role}</small></span></div>
    {canReceiveAlerts&&<><button type="button" className="workspace-alert-button" onClick={()=>void toggleAlerts()} disabled={alertBusy}><i className={alertsEnabled?"is-enabled":""}/>{alertBusy?"Updating…":alertsEnabled?"Alerts enabled":permissionState==="denied"?"Enable alerts":"Enable alerts"}</button>{alertMessage&&<small className="workspace-alert-message" role="status">{alertMessage}</small>}</>}
    <button type="button" className="workspace-signout-button" onClick={()=>void signOut()}>Sign out <span aria-hidden="true">↗</span></button>
   </div>
  </aside>
 </>;
}
