"use client";

import Link from "next/link";
import {useEffect,useState} from "react";
import {useRouter} from "next/navigation";
import {createClient} from "@/lib/supabase/client";

type Item={href:string;label:string;icon:string};
export default function WorkspaceDrawer({items,role,userLabel,heading="WORKSPACE",activeHref}:{items:Item[];role:string;userLabel:string;heading?:string;activeHref:string}){
  const [open,setOpen]=useState(false);
  const [alertState,setAlertState]=useState<"default"|"enabled"|"denied">("default");
  const router=useRouter();
  useEffect(()=>{if("Notification" in window){if(Notification.permission==="granted")setAlertState("enabled");else if(Notification.permission==="denied")setAlertState("denied");}},[]);
  useEffect(()=>{if(!open)return;const onKey=(e:KeyboardEvent)=>{if(e.key==="Escape")setOpen(false)};document.addEventListener("keydown",onKey);document.body.style.overflow="hidden";return()=>{document.removeEventListener("keydown",onKey);document.body.style.overflow=""}},[open]);
  const enableAlerts=async()=>{if(!("Notification" in window)){setAlertState("denied");return;}const permission=await Notification.requestPermission();setAlertState(permission==="granted"?"enabled":"denied");};
  const signOut=async()=>{const supabase=createClient();await supabase.auth.signOut();router.replace("/member");router.refresh();};
  return <>
    <div className="workspace-toolbar"><button type="button" className="workspace-menu-button" aria-label="Open workspace menu" aria-expanded={open} onClick={()=>setOpen(true)}><span/><span/><span/></button></div>
    <div className={open?"workspace-drawer-backdrop is-open":"workspace-drawer-backdrop"} onClick={()=>setOpen(false)} aria-hidden="true"/>
    <aside className={open?"workspace-drawer is-open":"workspace-drawer"} aria-label="Workspace navigation" aria-hidden={!open}>
      <div className="workspace-drawer-head"><span>{heading}</span><button type="button" className="workspace-drawer-close" onClick={()=>setOpen(false)} aria-label="Close menu">×</button></div>
      <nav className="workspace-drawer-nav">{items.map(item=><Link key={item.href} href={item.href} aria-current={activeHref===item.href?"page":undefined} onClick={()=>setOpen(false)}><span className="workspace-nav-icon" aria-hidden="true">{item.icon}</span><span>{item.label}</span><span className="workspace-nav-arrow" aria-hidden="true">›</span></Link>)}</nav>
      <div className="workspace-drawer-footer">
        <div className="workspace-user"><span className="workspace-user-avatar">{(userLabel||"J").trim().slice(0,1).toUpperCase()}</span><span><strong>{userLabel}</strong><small>{role}</small></span></div>
        <button type="button" className="workspace-alert-button" onClick={enableAlerts}><i className={alertState==="enabled"?"is-enabled":""}/>{alertState==="enabled"?"Alerts enabled":alertState==="denied"?"Alerts unavailable":"Enable alerts"}</button>
        <button type="button" className="workspace-signout-button" onClick={signOut}>Sign out <span aria-hidden="true">↗</span></button>
      </div>
    </aside>
  </>;
}
