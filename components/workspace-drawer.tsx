"use client";
import Link from "next/link";
import {useEffect,useMemo,useState} from "react";
import {useRouter,usePathname} from "next/navigation";
import {createClient} from "@/lib/supabase/client";
import {WORKSPACE_NAV_GROUPS,type WorkspaceNavItem} from "@/lib/role-permissions";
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

export default function WorkspaceDrawer({items,role,userLabel,heading="WORKSPACE",activeHref,variant="manager",userId="",canReceiveAlerts=false,initialAlertsEnabled=false}:{
 items:WorkspaceNavItem[];role:string;userLabel:string;heading?:string;activeHref:string;variant?:"member"|"manager";
 userId?:string;isManager?:boolean;canReceiveAlerts?:boolean;initialAlertsEnabled?:boolean;
}) {
 const [open,setOpen]=useState(false);
 const [expandedGroups,setExpandedGroups]=useState<string[]>(["MAIN & OVERVIEW"]);
 const [alertsEnabled,setAlertsEnabled]=useState(initialAlertsEnabled);
 const [permissionState,setPermissionState]=useState<"default"|"granted"|"denied">("default");
 const [alertBusy,setAlertBusy]=useState(false);
 const [alertMessage,setAlertMessage]=useState("");
 const supabase=useMemo(()=>createClient(),[]);
 const router=useRouter();
 const pathname=usePathname();
 const groups=variant==="member"
  ?WORKSPACE_NAV_GROUPS.map(group=>({group,items:items.filter(item=>item.group===group)}))
  :items.reduce<Array<{group:string;items:WorkspaceNavItem[]}>>((all,item)=>{const last=all[all.length-1];if(last&&last.group===item.group)last.items.push(item);else all.push({group:item.group,items:[item]});return all;},[]);
 const hasAccordion=variant==="member";
 useEffect(()=>{
  if(!hasAccordion)return;
  const activeGroup=pathname==="/member/notifications"?"ACCOUNT":groups.find(group=>group.items.some(item=>pathname===item.href||pathname.startsWith(item.href+"/")) )?.group;
  setExpandedGroups([...new Set(["MAIN & OVERVIEW",...(activeGroup?[activeGroup]:[])])]);
 },[hasAccordion,pathname,items]);
 const renderItem=(item:WorkspaceNavItem)=><div className="workspace-nav-entry" key={item.href}><Link href={item.href} aria-current={(activeHref===item.href||(!activeHref&&pathname===item.href))?"page":undefined} onClick={()=>setOpen(false)}><span className="workspace-nav-icon"><NavIcon name={item.icon}/></span><span>{item.label}</span></Link></div>;
 useEffect(()=>{const show=()=>setOpen(true);window.addEventListener("jericho:workspace-menu",show);return()=>window.removeEventListener("jericho:workspace-menu",show)},[]);
 useEffect(()=>{const toggle=()=>setOpen(current=>!current);window.addEventListener("jericho:workspace-menu-toggle",toggle);return()=>window.removeEventListener("jericho:workspace-menu-toggle",toggle)},[]);
 useEffect(()=>{window.dispatchEvent(new CustomEvent("jericho:workspace-menu-state",{detail:{open}}));},[open]);
 useEffect(()=>{const update=(event:Event)=>{const detail=(event as CustomEvent<{enabled?:boolean}>).detail;setAlertsEnabled(Boolean(detail?.enabled));};window.addEventListener("jericho:alerts-updated",update);return()=>window.removeEventListener("jericho:alerts-updated",update)},[]);
 useEffect(()=>{if(!canReceiveAlerts||!("Notification" in window)){setPermissionState("denied");return;}setPermissionState(Notification.permission);},[canReceiveAlerts]);
 useEffect(()=>{if(!open)return;const onKey=(e:KeyboardEvent)=>{if(e.key==="Escape")setOpen(false)};document.addEventListener("keydown",onKey);document.body.style.overflow="hidden";return()=>{document.removeEventListener("keydown",onKey);document.body.style.overflow=""}},[open]);
 const toggleAlerts=async()=>{
  if(alertBusy)return;setAlertBusy(true);setAlertMessage("");
  try{
   if(alertsEnabled){await disableManagerBrowserAlerts(supabase,userId);setAlertsEnabled(false);setAlertMessage("Website notifications disabled.");}
   else{const result=await enableManagerBrowserAlerts(supabase,userId);setAlertsEnabled(true);setPermissionState("granted");setAlertMessage(result.pushReady?"Website push notifications are enabled on this device.":"Notifications enabled. Background delivery requires the site VAPID keys to be configured.");}
  }catch(error){setAlertMessage(error instanceof Error?error.message:"Could not update manager alerts.");}
  finally{setAlertBusy(false);}
 };
 const signOut=async()=>{await supabase.auth.signOut();router.replace("/member");router.refresh()};
 return <>
  <div className={open?"workspace-drawer-backdrop is-open":"workspace-drawer-backdrop"} onClick={()=>setOpen(false)} aria-hidden="true"/>
  <aside id={variant==="member"?"member-workspace-navigation":undefined} className={`workspace-drawer ${variant==="member"?"member-workspace-drawer":""} ${open?"is-open":""}`} aria-label="Workspace navigation" aria-hidden={!open}>
   <div className="workspace-drawer-head"><span>{heading}</span><button type="button" className="workspace-drawer-close" onClick={()=>setOpen(false)} aria-label="Close menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></div>
   {variant==="member"&&<nav className="workspace-public-nav" aria-label="Public site navigation">
    <Link href="/" onClick={()=>setOpen(false)}>Home</Link>
    <Link href="/#about" onClick={()=>setOpen(false)}>About</Link>
    <Link href="/#contact" onClick={()=>setOpen(false)}>Contact</Link>
    <Link href="/#our-story" onClick={()=>setOpen(false)}>Our Story</Link>
   </nav>}
   <nav className={hasAccordion?"workspace-drawer-nav has-accordion":"workspace-drawer-nav"}>
    {groups.map(group=>{
     const expanded=expandedGroups.includes(group.group);
     return <section className="workspace-nav-group" key={group.group}>
      {hasAccordion?<button type="button" className="workspace-nav-group-toggle" aria-expanded={expanded} onClick={()=>setExpandedGroups(current=>expanded?current.filter(value=>value!==group.group):[...current,group.group])}>
       <span>{group.group}</span><span className="workspace-nav-chevron" aria-hidden="true">{expanded?"⌄":"›"}</span>
      </button>:<div className="workspace-nav-group-label">{group.group}</div>}
      {(!hasAccordion||expanded)&&<div className="workspace-nav-group-items">{group.items.map(renderItem)}</div>}
     </section>;
    })}
   </nav>
   <div className="workspace-drawer-footer">
    <div className="workspace-user"><span className="workspace-user-avatar">{(userLabel||"J").trim().slice(0,1).toUpperCase()}</span><span><strong>{userLabel}</strong><small>{role}</small></span></div>
    {canReceiveAlerts&&<><button type="button" className="workspace-alert-button" onClick={()=>void toggleAlerts()} disabled={alertBusy}><i className={alertsEnabled?"is-enabled":""}/>{alertBusy?"Updating…":alertsEnabled?"Alerts enabled":permissionState==="denied"?"Enable alerts":"Enable alerts"}</button>{alertMessage&&<small className="workspace-alert-message" role="status">{alertMessage}</small>}</>}
    <button type="button" className="workspace-signout-button" onClick={()=>void signOut()}>Sign out <span aria-hidden="true">↗</span></button>
   </div>
  </aside>
 </>;
}
