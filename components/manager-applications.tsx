"use client";
import {useState} from "react";
import {createClient} from "@/lib/supabase/client";
import RoleCheckboxPicker from "@/components/role-checkbox-picker";
import ConfirmDialog,{useConfirmDialog} from "@/components/confirm-dialog";

type Application={id:string;full_name:string;phone:string;voice_part:string;message:string;created_at:string;user_id:string};
type Role={role_name:string;display_name:string;description:string};
export default function ManagerApplications({initial,roles}:{initial:Application[];roles:Role[]}){
 const [items,setItems]=useState(initial),[busy,setBusy]=useState(""),[notice,setNotice]=useState("");
 const [selected,setSelected]=useState<Record<string,string[]>>({});
 const {dialog,confirm,onResolve}=useConfirmDialog();
 const canAssignManager=roles.some(role=>role.role_name==="manager");
 async function review(item:Application,status:"approved"|"rejected"){
  setBusy(item.id);setNotice("");
  try{
   const supabase=createClient();const {data:{user}}=await supabase.auth.getUser();
   if(!user)throw new Error("Please sign in again.");
   const update:Record<string,any>={status,reviewed_by:user.id,reviewed_at:new Date().toISOString()};
   if(status==="approved"){
    const chosen=selected[item.id]||["singer"];
    if(!chosen.length)throw new Error("Select at least one role.");
    if(!canAssignManager&&chosen.includes("manager"))throw new Error("Only the chairperson can assign the chairperson role.");
    update.approved_roles=chosen;update.approved_role=chosen[0];
   }
   const {error}=await supabase.from("member_applications").update(update).eq("id",item.id);
   if(error)throw error;
   setItems(previous=>previous.filter(entry=>entry.id!==item.id));
   setNotice(status==="approved"?"Member approved and assigned the selected roles.":"Application rejected.");
  }catch(error){setNotice(error instanceof Error?error.message:"Could not update application.");}
  finally{setBusy("");}
 }
 return <section className="dashboard-card"><h2>Pending member applications</h2>
  {items.length?items.map(item=><article className="announcement-item" key={item.id}><h3>{item.full_name}</h3><p>{item.phone} · {item.voice_part}</p>{item.message&&<p>{item.message}</p>}
   <label className="field-label">Assign member roles</label>
   <RoleCheckboxPicker options={roles.map(role=>({value:role.role_name,label:role.display_name,description:role.description}))} value={selected[item.id]||["singer"]} disabledValues={canAssignManager?[]:["manager"]} onChange={value=>setSelected(previous=>({...previous,[item.id]:value}))}/>
   <div className="manager-actions"><button className="button button-primary" disabled={!!busy||!(selected[item.id]||["singer"]).length} onClick={()=>void review(item,"approved")}>{busy===item.id?"Saving…":"Approve and assign roles"}</button><button className="button button-secondary" disabled={!!busy} onClick={async()=>{if(await confirm("Reject this membership application?",{title:"Reject application",confirmLabel:"Reject application"}))await review(item,"rejected");}}>Reject</button></div>
  </article>):<p>No pending applications.</p>}
  {notice&&<p role="status" className="auth-success">{notice}</p>}
  <ConfirmDialog dialog={dialog} onResolve={onResolve}/>
 </section>;
}
