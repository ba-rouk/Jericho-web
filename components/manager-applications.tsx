"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
type Application = { id:string; full_name:string; phone:string; voice_part:string; message:string; created_at:string; user_id:string };
export default function ManagerApplications({initial}:{initial:Application[]}) {
 const [items,setItems]=useState(initial); const [busy,setBusy]=useState(""); const [notice,setNotice]=useState("");
 async function review(id:string,status:"approved"|"rejected") {
  setBusy(id); setNotice("");
  try {
   const supabase=createClient(); const {data:{user}}=await supabase.auth.getUser();
   const {error}=await supabase.from("member_applications").update({status,approved_role:"singer",reviewed_by:user?.id,reviewed_at:new Date().toISOString()}).eq("id",id);
   if(error) throw error;
   setItems(prev=>prev.filter(item=>item.id!==id));
   setNotice(status==="approved"?"Member application approved.":"Application rejected.");
  } catch(e) { setNotice(e instanceof Error?e.message:"Could not update application."); }
  finally { setBusy(""); }
 }
 return <section className="dashboard-card"><h2>Pending member applications</h2>{items.length?items.map(item=><article className="announcement-item" key={item.id}><h3>{item.full_name}</h3><p>{item.phone} · {item.voice_part}</p>{item.message&&<p>{item.message}</p>}<div className="manager-actions"><button className="button button-primary" disabled={!!busy} onClick={()=>review(item.id,"approved")}>{busy===item.id?"Saving…":"Approve singer"}</button><button className="button button-secondary" disabled={!!busy} onClick={()=>review(item.id,"rejected")}>Reject</button></div></article>):<p>No pending applications.</p>}{notice&&<p role="status" className="auth-success">{notice}</p>}</section>;
}