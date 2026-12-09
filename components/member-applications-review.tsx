"use client";
import {useEffect,useState,type KeyboardEvent} from "react";
import {createClient} from "@/lib/supabase/client";
import RoleCheckboxPicker,{type RoleChoice} from "@/components/role-checkbox-picker";
import ConfirmDialog,{useConfirmDialog} from "@/components/confirm-dialog";

type Application={
 id:string;user_id:string;full_name:string;phone:string|null;phone_number?:string|null;whatsapp_number?:string|null;
 email?:string|null;voice_part:string|null;message:string|null;rules_agreed?:boolean;rules_agreement?:string|null;created_at:string;
 profiles?:{email?:string|null;avatar_url?:string|null}|null;
};
const roleOptions=["singer","soprano_leader","alto_leader","tenor_leader","bass_leader","music_director","secretary","publicity_media","events_logistics","discipline_welfare","chaplain","treasurer","accountant","committee","vice_chairperson","manager"];
function roleName(role:string){return role==="manager"?"Chairperson":role.replaceAll("_"," ").replace(/\b\w/g,value=>value.toUpperCase());}
const roleChoices:RoleChoice[]=roleOptions.map(role=>({value:role,label:roleName(role)}));
function applicationEmail(item:Application){return item.email||item.profiles?.email||"Not provided";}
function applicantPhone(item:Application){return item.phone_number||item.phone||"Not provided";}

export default function MemberApplicationsReview({initial,roles}:{initial:Application[];roles:string[]}){
 const [items,setItems]=useState(initial),[selectedRoles,setSelectedRoles]=useState<Record<string,string[]>>({}),[busy,setBusy]=useState(""),[notice,setNotice]=useState("");
 const [preview,setPreview]=useState<Application|null>(null),[assigning,setAssigning]=useState<Application|null>(null),[autoPrint,setAutoPrint]=useState(false);
 const {dialog:confirmDialog,confirm,onResolve:resolveConfirm}=useConfirmDialog();
 useEffect(()=>{if(autoPrint&&preview){setAutoPrint(false);requestAnimationFrame(()=>window.print());}},[autoPrint,preview]);
 async function review(item:Application,status:"approved"|"rejected",roleSelection:string[]=[]){
  setBusy(item.id);setNotice("");
  try{
   const supabase=createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)throw new Error("Please sign in again.");
   const update:Record<string,any>={status,reviewed_by:user.id,reviewed_at:new Date().toISOString()};
   if(status==="approved"){
    const chosen=[...new Set(roleSelection.length?roleSelection:(selectedRoles[item.id]||["singer"]))];
    if(!chosen.length)throw new Error("Select at least one choir role.");
    if(!roles.includes("manager")&&chosen.includes("manager"))throw new Error("Only the chairperson can assign the chairperson role.");
    update.approved_roles=chosen;
    update.approved_role=chosen[0];
   }
   const {error}=await supabase.from("member_applications").update(update).eq("id",item.id);
   if(error)throw error;
   setItems(previous=>previous.filter(application=>application.id!==item.id));
   setPreview(current=>current?.id===item.id?null:current);
   setAssigning(current=>current?.id===item.id?null:current);
   setNotice(status==="approved"?"Application approved. The selected roles have been assigned.":"Application rejected.");
  }catch(error){setNotice(error instanceof Error?error.message:"Could not update the application.");}
  finally{setBusy("");}
 }
 function rowKeyDown(event:KeyboardEvent<HTMLTableRowElement>,item:Application){if(event.key==="Enter"||event.key===" "){event.preventDefault();setPreview(item);}}
 return <section className="dashboard-card member-applications-card">
  <div className="member-applications-heading"><div><span className="eyebrow">MEMBERSHIP REVIEW</span><h2>Pending applications</h2></div><span className="member-applications-count">{items.length} pending</span></div>
  <div className="member-management-table-wrap"><table className="member-management-table member-applications-table"><thead><tr><th>Applicant</th><th>Voice Part</th><th>Submitted</th><th>Status</th><th className="member-action-cell">Actions</th></tr></thead><tbody>
   {items.map(item=><tr key={item.id} tabIndex={0} role="button" aria-label={"View application for "+item.full_name} onClick={()=>setPreview(item)} onKeyDown={event=>rowKeyDown(event,item)}>
    <td><div className="member-directory-person">{item.profiles?.avatar_url?<img src={item.profiles.avatar_url} alt=""/>:<span className="member-directory-avatar">{(item.full_name||"A").trim().slice(0,1).toUpperCase()}</span>}<div><strong title={item.full_name}>{item.full_name}</strong><small title={applicationEmail(item)}>{applicationEmail(item)}</small></div></div></td>
    <td>{item.voice_part||"—"}</td><td>{new Date(item.created_at).toLocaleDateString()}</td><td><span className="application-status-pill">Pending</span></td>
    <td className="member-action-cell" onClick={event=>event.stopPropagation()}><details className="member-application-actions-menu"><summary aria-label={"Actions for "+item.full_name}>⋮</summary><div className="member-action-menu-popover member-application-actions-popover"><button type="button" disabled={!!busy} onClick={()=>{setSelectedRoles(current=>({...current,[item.id]:current[item.id]||["singer"]}));setAssigning(item);}}>Approve & assign roles</button><button type="button" className="is-destructive" disabled={!!busy} onClick={async()=>{if(await confirm("Reject this membership application?",{title:"Reject application",confirmLabel:"Reject application"}))await review(item,"rejected");}}>Reject application</button><button type="button" disabled={!!busy} onClick={()=>{setPreview(item);setAutoPrint(true);}}>Download PDF</button></div></details></td>
   </tr>)}
  </tbody></table></div>
  {!items.length&&<p className="member-applications-empty">No pending applications. New applications will appear here automatically.</p>}
  {notice&&<p role="status" className="profile-status">{notice}</p>}
  {preview&&<div className="member-application-modal-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setPreview(null);}}>
   <div className="member-application-preview-modal" role="dialog" aria-modal="true" aria-label="Membership application preview">
    <div className="member-application-preview-toolbar"><div><span className="eyebrow">APPLICATION DOCUMENT</span><strong>Membership application</strong></div><div><button type="button" className="button button-primary" onClick={()=>window.print()}>Download PDF</button><button type="button" className="button button-secondary" onClick={()=>setPreview(null)}>Close</button></div></div>
    <article className="member-application-pdf-sheet">
     <header className="member-application-pdf-header"><img src="/brand/jericho-crest.svg" alt="Jericho Breakers crest"/><div><span>JERICHO BREAKERS MINISTRIES</span><h1>CHOIR MEMBERSHIP APPLICATION</h1><small>Official membership record · Leadership review copy</small></div></header>
     <div className="member-application-pdf-status">APPLICATION STATUS: PENDING REVIEW</div>
     <section className="member-application-pdf-applicant">{preview.profiles?.avatar_url?<img src={preview.profiles.avatar_url} alt="Applicant"/>:<span className="member-application-pdf-initial">{(preview.full_name||"A").trim().slice(0,1).toUpperCase()}</span>}<div><h2>{preview.full_name}</h2><p>Submitted {new Date(preview.created_at).toLocaleString()}</p></div></section>
     <h3>Applicant details</h3><div className="member-application-pdf-details">
      <div><small>Full name</small><strong>{preview.full_name}</strong></div><div><small>Email address</small><strong>{applicationEmail(preview)}</strong></div>
      <div><small>Phone number</small><strong>{applicantPhone(preview)}</strong></div><div><small>WhatsApp number</small><strong>{preview.whatsapp_number||"Not provided"}</strong></div>
      <div><small>Voice part</small><strong>{preview.voice_part||"Not specified"}</strong></div><div><small>Submitted on</small><strong>{new Date(preview.created_at).toLocaleString()}</strong></div>
     </div>
     <h3>About the applicant</h3><p className="member-application-pdf-message">{preview.message?.split("\n\nApplicant confirms agreement to the choir rules:")[0]||"No additional message was provided."}</p>
     <h3>Choir rules agreement</h3><div className="member-application-pdf-agreement"><p>{preview.rules_agreed?"The applicant confirmed that they have read, understood and agreed to the Jericho Breakers choir rules.":"Agreement record from the application:"}</p><pre>{preview.rules_agreement||preview.message?.match(/Applicant confirms agreement to the choir rules:[\s\S]*/)?.[0]||"This application was submitted before the digital rules confirmation was recorded."}</pre><strong>{preview.rules_agreed?"AGREED BY APPLICANT":"LEGACY APPLICATION RECORD"}</strong></div>
     <footer className="member-application-pdf-footer"><span>Jericho Breakers Ministries</span><span>Application reference: {preview.id.slice(0,8).toUpperCase()}</span></footer>
    </article>
   </div>
  </div>}
  {assigning&&<div className="member-role-modal-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setAssigning(null);}}>
   <section className="member-role-assignment-modal" role="dialog" aria-modal="true" aria-labelledby="application-role-heading">
    <span className="eyebrow">MEMBERSHIP APPROVAL</span><h2 id="application-role-heading">Assign roles</h2><p>{assigning.full_name}</p>
    <RoleCheckboxPicker options={roleChoices} value={selectedRoles[assigning.id]||["singer"]} onChange={value=>setSelectedRoles(current=>({...current,[assigning.id]:value}))} disabledValues={roles.includes("manager")?[]:["manager"]}/>
    <div className="member-role-assignment-actions"><button type="button" className="button button-secondary" onClick={()=>setAssigning(null)}>Cancel</button><button type="button" className="button button-primary" disabled={!!busy||!(selectedRoles[assigning.id]||["singer"]).length} onClick={()=>void review(assigning,"approved",selectedRoles[assigning.id]||["singer"])}>{busy===assigning.id?"Approving…":"Approve member"}</button></div>
   </section>
  </div>}
  <ConfirmDialog dialog={confirmDialog} onResolve={resolveConfirm}/>
 </section>;
}
