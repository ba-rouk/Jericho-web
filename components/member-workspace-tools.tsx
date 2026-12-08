"use client";
import {useCallback,useEffect,useMemo,useState,type FormEvent} from "react";
import {createClient} from "@/lib/supabase/client";
import {canWriteWorkspaceSection,getWorkspaceSectionNotice} from "@/lib/role-permissions";

type Row=Record<string,any>;
const input="form-field";
const card="dashboard-card";
const field=(label:string,el:React.ReactNode)=><label className="field-label">{label}{el}</label>;
const textInput=(value:string,onChange:(v:string)=>void,placeholder="")=><input className={input} value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder}/>;
const area=(value:string,onChange:(v:string)=>void,placeholder="")=><textarea className={input} rows={4} value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder}/>;
const btn="button button-primary";
const voice=["soprano","alto","tenor","bass"];
const roleOptions=["manager","vice_chairperson","secretary","music_director","publicity_media","events_logistics","discipline_welfare","chaplain","treasurer","soprano_leader","alto_leader","tenor_leader","bass_leader","singer"];
export default function MemberWorkspaceTools({section,userId,roles,initialName}:{section:string;userId:string;roles:string[];initialName:string}){
 const db=useMemo(()=>createClient() as any,[]);
 const [rows,setRows]=useState<Row[]>([]),[members,setMembers]=useState<Row[]>([]),[rolesByMember,setRolesByMember]=useState<Record<string,string[]>>({});
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[error,setError]=useState("");
 const [title,setTitle]=useState(""),[body,setBody]=useState(""),[category,setCategory]=useState("general"),[date,setDate]=useState(""),[time,setTime]=useState("18:00"),[venue,setVenue]=useState(""),[voicePart,setVoicePart]=useState("soprano"),[notes,setNotes]=useState(""),[amount,setAmount]=useState(""),[deadline,setDeadline]=useState(""),[currency,setCurrency]=useState("RWF"),[selected,setSelected]=useState(""),[file,setFile]=useState<File|null>(null),[filter,setFilter]=useState(""),[editId,setEditId]=useState("");
 const canWrite=canWriteWorkspaceSection(section,roles);
 const sectionRole=roles.find(x=>["soprano_leader","alto_leader","tenor_leader","bass_leader"].includes(x));
 const refresh=useCallback(async()=>{
  setLoading(true);setError("");
  try{
   if(section==="overview"){
    const [m,a,e,n]=await Promise.all([
     db.from("profiles").select("id",{count:"exact",head:true}).eq("member_status","active"),
     db.from("member_applications").select("id",{count:"exact",head:true}).eq("status","pending"),
     db.from("events").select("id,title,starts_at,location").eq("status","published").gte("starts_at",new Date().toISOString()).order("starts_at").limit(1),
     db.from("announcements").select("id,title,body,published_at").eq("status","published").order("published_at",{ascending:false}).limit(4)
    ]);
    setRows([{kind:"stats",members:m.count??0,pending:a.count??0,event:e.data?.[0]??null,announcements:n.data??[]}]);
   }else if(section==="members"){
    const [{data:p,error:pe},{data:r,error:re}]=await Promise.all([
     db.from("profiles").select("id,full_name,email,phone,avatar_url,voice_part,member_status").in("member_status",["active","visitor"]).order("full_name"),
     db.from("user_roles").select("user_id,role_name")
    ]);
    if(pe)throw pe;if(re)throw re;
    setMembers(p??[]);const map:Record<string,string[]>={};(r??[]).forEach((x:Row)=>(map[x.user_id]??=[]).push(x.role_name));setRolesByMember(map);setRows(p??[]);
   }else if(section==="applications"){
    const {data,error:e}=await db.from("member_applications").select("id,user_id,full_name,phone,voice_part,message,created_at,profiles:profiles!member_applications_user_id_fkey(email,avatar_url)").eq("status","pending").order("created_at");
    if(e)throw e;setRows(data??[]);
   }else if(section==="songs"){
    const {data,error:e}=await db.from("choir_songs").select("*").order("created_at",{ascending:false});if(e)throw e;const signed=await Promise.all((data??[]).map(async(x:Row)=>({ ...x,audioUrl:x.audio_path?(await db.storage.from("jericho-music").createSignedUrl(x.audio_path,3600)).data?.signedUrl:null })));setRows(signed);
   }else if(section==="schedule"){
    const {data,error:e}=await db.from("rehearsals").select("*").order("starts_at");if(e)throw e;setRows(data??[]);
   }else if(section==="attendance"){
    const [{data:p,error:pe},{data:a,error:ae}]=await Promise.all([
     db.from("profiles").select("id,full_name,voice_part,member_status").eq("member_status","active").order("full_name"),
     db.from("attendance_records").select("id,member_id,status,note,attendance_date,event_id").eq("attendance_date",date||new Date().toISOString().slice(0,10))
    ]);if(pe)throw pe;if(ae)throw ae;
    const visible=(p??[]).filter((x:Row)=>!sectionRole||x.voice_part===sectionRole.replace("_leader",""));
    setMembers(visible);setRows(a??[]);
   }else if(section==="announcements"){
    const {data,error:e}=await db.from("announcements").select("*").order("published_at",{ascending:false,nullsFirst:false});if(e)throw e;setRows(data??[]);
   }else if(section==="gallery"){
    const {data,error:e}=await db.from("gallery_items").select("*").eq("is_published",true).order("created_at",{ascending:false});if(e)throw e;
    const resolved=await Promise.all((data??[]).map(async(x:Row)=>{const bucket=x.visibility==="public"?"jericho-public-gallery":"jericho-member-gallery";const url=x.visibility==="public"?db.storage.from(bucket).getPublicUrl(x.media_url).data.publicUrl:(await db.storage.from(bucket).createSignedUrl(x.media_url,3600)).data?.signedUrl;return {...x,imageUrl:url};}));setRows(resolved);
   }else if(section==="finance"){
    const [{data:c,error:ce},{data:con,error:cone},{data:p,error:pe}]=await Promise.all([db.from("contribution_campaigns").select("*").order("created_at",{ascending:false}),db.from("contributors").select("id,full_name,profile_id"),db.from("contribution_payments").select("campaign_id,amount")]);if(ce)throw ce;if(cone)throw cone;if(pe)throw pe;setRows((c??[]).map((campaign:Row)=>{const paid=(p??[]).filter((payment:Row)=>payment.campaign_id===campaign.id).reduce((sum:number,payment:Row)=>sum+Number(payment.amount),0);return {...campaign,paid,pending:Math.max(0,Number(campaign.amount_due)-paid)};}));setMembers(con??[]);
   }else if(section==="events"){
    const {data,error:e}=await db.from("events").select("*").eq("status","published").order("starts_at");if(e)throw e;setRows(data??[]);
   }else if(section==="rules"){
    const {data,error:e}=await db.from("choir_rules").select("*").order("created_at",{ascending:false});if(e)throw e;setRows(data??[]);
   }
  }catch(e){setError(e instanceof Error?e.message:"Unable to load this section.");}
  setLoading(false);
 },[db,section,date,sectionRole]);
 useEffect(()=>{void refresh();},[refresh]);
 const save=async(e:FormEvent)=>{e.preventDefault();if(busy)return;setBusy(true);setError("");setNotice("");
 try{
  let result:any;
  if(section==="songs"){
   let media_url=null;if(file){const path=`${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,"-")}`;const {error}=await db.storage.from("jericho-music").upload(path,file,{upsert:false});if(error)throw error;media_url=path;}
   result=await db.from("choir_songs").insert({title:title.trim(),musical_key:category,tempo:amount?Number(amount):null,voice_notes:notes,lyrics:body,audio_path:file?.type.startsWith("audio/")?media_url:null,sheet_path:file&&!file.type.startsWith("audio/")?media_url:null,created_by:userId});
  }else if(section==="schedule"){
   result=await db.from("rehearsals").insert({title:title.trim()||"Choir rehearsal",starts_at:new Date(date+"T"+time).toISOString(),venue,focus_songs:body.split(",").map(x=>x.trim()).filter(Boolean),notes,created_by:userId});
  }else if(section==="announcements"){
   const paymentOnly=roles.includes("treasurer")&&!roles.some(x=>["manager","vice_chairperson","secretary","music_director","publicity_media","events_logistics","chaplain"].includes(x));
   if(paymentOnly&&category!=="payment")throw new Error("Treasurer announcements must be payment notices.");
   result=editId?await db.from("announcements").update({title,body,category,updated_by:userId,updated_at:new Date().toISOString()}).eq("id",editId):await db.from("announcements").insert({title,body,category,visibility:"members",status:"published",published_at:new Date().toISOString(),created_by:userId});
  }else if(section==="gallery"){
   if(!file)throw new Error("Choose a photo or video first.");if(file.size>50*1024*1024)throw new Error("Media must be 50 MB or smaller.");
   const path=`gallery/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,"-")}`;const bucket="jericho-public-gallery";const {error}=await db.storage.from(bucket).upload(path,file,{upsert:false});if(error)throw error;
   result=await db.from("gallery_items").insert({title:title||null,caption:body,media_url:path,media_type:file.type.startsWith("video/")?"video":"image",visibility:"public",is_published:true,uploaded_by:userId});
  }else if(section==="finance"){
   result=await db.from("contribution_campaigns").insert({title,description:body,amount_due:Number(amount),currency,deadline:deadline||null,visibility:"members",status:"open",created_by:userId});
  }else if(section==="events"){
   result=editId?await db.from("events").update({title,description:body,location:venue,starts_at:new Date(date+"T"+time).toISOString(),dress_code:category,equipment_checklist:notes,updated_by:userId,updated_at:new Date().toISOString()}).eq("id",editId):await db.from("events").insert({title,description:body,location:venue,starts_at:new Date(date+"T"+time).toISOString(),visibility:"public",status:"published",dress_code:category,equipment_checklist:notes,created_by:userId,updated_by:userId});
  }else if(section==="rules"){
   let pdf_path=null;if(file){if(file.type!=="application/pdf")throw new Error("Upload a PDF rulebook.");const path=`rulebooks/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,"-")}`;const {error}=await db.storage.from("jericho-rules").upload(path,file,{upsert:false,contentType:"application/pdf"});if(error)throw error;pdf_path=path;}
   result=await db.from("choir_rules").insert({title,body,pdf_path,created_by:userId});
  }
  if(result?.error)throw result.error;
  setTitle("");setBody("");setCategory("general");setDate("");setTime("18:00");setVenue("");setNotes("");setAmount("");setDeadline("");setFile(null);setEditId("");setNotice("Saved successfully.");await refresh();
 }catch(e){setError(e instanceof Error?e.message:"Could not save changes.");}finally{setBusy(false);}
 };
 const remove=async(table:string,id:string)=>{if(!canWrite)return;setBusy(true);setError("");const {error:e}=await db.from(table).delete().eq("id",id);if(e)setError(e.message);else{setNotice("Item deleted.");await refresh();}setBusy(false);};
 const download=async(bucket:string,path:string)=>{const {data,error:e}=await db.storage.from(bucket).createSignedUrl(path,3600);if(e){setError(e.message);return;}if(data?.signedUrl)window.open(data.signedUrl,"_blank","noopener,noreferrer");};
 const updateAttendance=async(memberId:string,status:string)=>{const current=rows.find(x=>x.member_id===memberId);const payload={member_id:memberId,attendance_date:date||new Date().toISOString().slice(0,10),status,recorded_by:userId};const r=current?await db.from("attendance_records").update(payload).eq("id",current.id):await db.from("attendance_records").insert(payload);if(r.error)setError(r.error.message);else await refresh();};
 const setRole=async(memberId:string,role:string,enabled:boolean)=>{if(roles.includes("vice_chairperson")&&["manager","chairperson"].includes(role))return;const q=enabled?db.from("user_roles").insert({user_id:memberId,role_name:role,assigned_by:userId}):db.from("user_roles").delete().eq("user_id",memberId).eq("role_name",role);const {error:e}=await q;if(e)setError(e.message);else await refresh();};
 const approve=async(id:string,role:string)=>{const {error:e}=await db.from("member_applications").update({status:"approved",approved_role:role,reviewed_by:userId,reviewed_at:new Date().toISOString()}).eq("id",id);if(e)setError(e.message);else{setNotice("Application approved.");await refresh();}};
 const reject=async(id:string)=>{const {error:e}=await db.from("member_applications").update({status:"rejected",reviewed_by:userId,reviewed_at:new Date().toISOString()}).eq("id",id);if(e)setError(e.message);else await refresh();};
 const heading=({overview:"Overview",applications:"Pending applications",members:"Members & roles",songs:"Songs & repertoire",schedule:"Rehearsal schedule",attendance:"Attendance",announcements:"Announcements",gallery:"Gallery",finance:"Contributions & finance",events:"Events & logistics",rules:"Choir rules"} as Record<string,string>)[section]||section;
 return <main className="workspace-page member-workspace-page"><div className="workspace-content">
  <section className="dashboard-welcome"><span className="eyebrow">JERICHO BREAKERS · MEMBER SPACE</span><h1>{heading}</h1><p>{getWorkspaceSectionNotice(section,roles)}</p></section>
  {error&&<p className="auth-error" role="alert">{error}</p>}{notice&&<p className="profile-status" role="status">{notice}</p>}
  {section==="overview"&&<>{rows[0]&&<div className="dashboard-grid" style={{marginTop:20}}><article className={card}><span className="eyebrow">APPROVED MEMBERS</span><h2>{rows[0].members}</h2></article>{roles.some(x=>["manager","vice_chairperson"].includes(x))&&<article className={card}><span className="eyebrow">PENDING APPLICATIONS</span><h2>{rows[0].pending}</h2></article>}<article className={card}><span className="eyebrow">NEXT EVENT / REHEARSAL</span><h2>{rows[0].event?.title||"Not scheduled"}</h2><p>{rows[0].event?new Date(rows[0].event.starts_at).toLocaleString()+" · "+(rows[0].event.location||"Venue to be confirmed"):"Add a rehearsal or event to publish the next date."}</p></article></div>}<section className={card} style={{marginTop:18}}><h2>Recent announcements</h2>{rows[0]?.announcements?.length?rows[0].announcements.map((x:Row)=><article className="announcement-item" key={x.id}><h3>{x.title}</h3><p>{x.body}</p></article>):<p>No announcements yet.</p>}</section></>}
  {section==="applications"&&<section className={card}><h2>Applications awaiting review</h2>{rows.map(x=><article className="announcement-item" key={x.id}><div style={{display:"flex",gap:12,alignItems:"center"}}>{x.profiles?.avatar_url&&<img src={x.profiles.avatar_url} alt="" width="52" height="52" style={{borderRadius:50,objectFit:"cover"}}/>}<div><h3>{x.full_name}</h3><p>{x.profiles?.email||"No email"} · {x.phone} · {x.voice_part}</p></div></div><p>{x.message}</p><select className={input} id={"role-"+x.id} defaultValue="singer">{roleOptions.filter(r=>roles.includes("manager")||r!=="manager").map(r=><option key={r} value={r}>{r.replaceAll("_"," ")}</option>)}</select><div className="manager-actions"><button className={btn} onClick={()=>{const el=document.getElementById("role-"+x.id) as HTMLSelectElement;void approve(x.id,el.value);}}>Approve</button><button className="button button-secondary" onClick={()=>void reject(x.id)}>Reject</button></div></article>)}{!rows.length&&!loading&&<p>No pending applications.</p>}</section>}
  {section==="members"&&<><section className={card}><h2>Member directory</h2>{field("Search members",textInput(filter,setFilter,"Name, email or voice part"))}{members.filter(x=>(x.full_name+" "+x.email+" "+x.voice_part).toLowerCase().includes(filter.toLowerCase())).map(x=><article className="announcement-item" key={x.id}><div style={{display:"flex",gap:12,alignItems:"center"}}>{x.avatar_url&&<img src={x.avatar_url} alt="" width="44" height="44" style={{borderRadius:50,objectFit:"cover"}}/>}<div><h3>{x.full_name}</h3><p>{x.email} · {x.phone||"No phone"} · {x.voice_part||"No voice part"}</p><small>{(rolesByMember[x.id]||[]).join(", ")}</small></div></div><div className="manager-actions"><button className="button button-secondary" onClick={()=>{setSelected(x.id);setTitle(x.full_name||"");setVenue(x.phone||"");setVoicePart(x.voice_part||"soprano");}}>Edit details</button><button className="button button-secondary" onClick={async()=>{if(!confirm("Suspend this member and revoke choir roles?"))return;const {error:e}=await db.from("profiles").update({member_status:"suspended"}).eq("id",x.id);if(e)setError(e.message);else{await db.from("user_roles").delete().eq("user_id",x.id);await refresh();}}}>Remove member</button></div>{selected===x.id&&<div className="manager-tool-form">{field("Full name",textInput(title,setTitle))}{field("Phone",textInput(venue,setVenue))}{field("Voice part",<select className={input} value={voicePart} onChange={e=>setVoicePart(e.target.value)}>{voice.map(v=><option key={v}>{v}</option>)}</select>)}<button className={btn} onClick={async()=>{const {error:e}=await db.from("profiles").update({full_name:title,phone:venue,voice_part:voicePart}).eq("id",x.id);if(e)setError(e.message);else{setSelected("");await refresh();}}}>Save member</button><label className="field-label">Assign / remove roles{roleOptions.map(r=><span key={r} style={{display:"block"}}><input type="checkbox" checked={(rolesByMember[x.id]||[]).includes(r)} disabled={roles.includes("vice_chairperson")&&["manager","chairperson"].includes(r)} onChange={e=>void setRole(x.id,r,e.target.checked)}/> {r.replaceAll("_"," ")}</span>)}</label></div>}</article>)}</section></>}
  {["songs","schedule","announcements","gallery","finance","events","rules"].includes(section)&&canWrite&&<form className={card+" manager-tool-form"} onSubmit={save}><h2>{editId?"Edit":"Add"} {heading.toLowerCase()}</h2>{field("Title",textInput(title,setTitle,"Title"))}
   {section==="songs"&&<>{field("Key / tempo",textInput(category,setCategory,"e.g. G major"))}{field("Tempo (BPM)",textInput(amount,setAmount,"e.g. 96"))}{field("Voice-part notes",area(notes,setNotes,"Soprano, alto, tenor and bass notes"))}{field("Lyrics",area(body,setBody,"Song lyrics"))}{field("Audio or sheet music",<input className={input} type="file" accept="audio/*,.pdf,image/*" onChange={e=>setFile(e.target.files?.[0]||null)}/>)}</>}
   {section==="schedule"&&<>{field("Date",<input className={input} type="date" required value={date} onChange={e=>setDate(e.target.value)}/>)}{field("Time",<input className={input} type="time" value={time} onChange={e=>setTime(e.target.value)}/>)}{field("Venue",textInput(venue,setVenue))}{field("Focus songs (comma separated)",textInput(body,setBody))}{field("Notes",area(notes,setNotes))}</>}
   {section==="announcements"&&<>{field("Category",<select className={input} value={category} onChange={e=>setCategory(e.target.value)}>{["general","rehearsal","event","payment","urgent"].map(x=><option key={x}>{x}</option>)}</select>)}{field("Message",area(body,setBody,"Announcement details"))}</>}
   {section==="gallery"&&<>{field("Caption",area(body,setBody))}{field("Photo or video",<input className={input} type="file" accept="image/*,video/*" onChange={e=>setFile(e.target.files?.[0]||null)}/>)}</>}
   {section==="finance"&&<>{field("Description",area(body,setBody))}{field("Amount due",textInput(amount,setAmount,"Amount"))}{field("Currency",textInput(currency,setCurrency,"RWF"))}{field("Deadline",<input className={input} type="date" value={deadline} onChange={e=>setDeadline(e.target.value)}/>)}</>}
   {section==="events"&&<>{field("Description",area(body,setBody))}{field("Date",<input className={input} type="date" required value={date} onChange={e=>setDate(e.target.value)}/>)}{field("Time",<input className={input} type="time" value={time} onChange={e=>setTime(e.target.value)}/>)}{field("Location",textInput(venue,setVenue))}{field("Dress code / uniform",textInput(category,setCategory))}{field("Equipment checklist",area(notes,setNotes))}</>}
   {section==="rules"&&<>{field("Rule / bylaw text",area(body,setBody))}{field("PDF rulebook (optional)",<input className={input} type="file" accept="application/pdf" onChange={e=>setFile(e.target.files?.[0]||null)}/>)}</>}
   <button className={btn} disabled={busy}>{busy?"Saving…":"Save and publish"}</button></form>}
  {section==="songs"&&<section className={card}><h2>Song library</h2>{rows.map(x=><article className="announcement-item" key={x.id}><h3>{x.title}</h3><p>{x.musical_key||""} · {x.tempo?x.tempo+" BPM":""}</p><p>{x.voice_notes}</p><p>{x.lyrics}</p>{x.audio_path&&<audio controls src={x.audioUrl}/>}{x.sheet_path&&<button className="button button-secondary" onClick={()=>void download("jericho-music",x.sheet_path)}>Download sheet</button>}{canWrite&&<button className="button button-secondary" onClick={()=>void remove("choir_songs",x.id)}>Delete</button>}</article>)}{!rows.length&&!loading&&<p>No songs have been added yet.</p>}</section>}
  {section==="schedule"&&<section className={card}><h2>Upcoming rehearsals</h2>{rows.map(x=><article className="announcement-item" key={x.id}><h3>{x.title}</h3><p>{new Date(x.starts_at).toLocaleString()} · {x.venue}</p><p>{(x.focus_songs||[]).join(", ")} · {x.notes}</p>{canWrite&&<button className="button button-secondary" onClick={()=>void remove("rehearsals",x.id)}>Delete</button>}</article>)}{!rows.length&&!loading&&<p>No rehearsals scheduled.</p>}</section>}
  {section==="attendance"&&<section className={card}><h2>Record attendance</h2>{field("Session date",<input className={input} type="date" value={date||new Date().toISOString().slice(0,10)} onChange={e=>setDate(e.target.value)}/>)}{members.map(m=><div key={m.id} className="announcement-item"><strong>{m.full_name}</strong><span> · {m.voice_part}</span><select className={input} value={rows.find(x=>x.member_id===m.id)?.status||"absent"} onChange={e=>void updateAttendance(m.id,e.target.value)}>{["present","late","excused","absent"].map(s=><option key={s}>{s}</option>)}</select></div>)}</section>}
  {section==="announcements"&&<section className={card}><h2>Published announcements</h2>{rows.map(x=><article className="announcement-item" key={x.id}><h3>{x.title}</h3><small>{x.category||"general"} · {x.status}</small><p>{x.body}</p>{canWrite&&<button className="button button-secondary" onClick={()=>{setEditId(x.id);setTitle(x.title);setBody(x.body);setCategory(x.category||"general");window.scrollTo({top:0,behavior:"smooth"});}}>Edit</button><button className="button button-secondary" onClick={()=>void remove("announcements",x.id)}>Delete</button>}</article>)}</section>}
  {section==="gallery"&&<section className={card}><h2>Choir gallery</h2><div className="gallery-grid">{rows.map(x=><article key={x.id} className="gallery-item">{x.media_type==="video"?<video controls src={x.imageUrl} style={{width:"100%"}}/>:<img src={x.imageUrl} alt={x.caption||x.title||"Choir gallery"} style={{width:"100%",borderRadius:12}}/>}<p>{x.caption}</p>{canWrite&&<button className="button button-secondary" onClick={()=>void remove("gallery_items",x.id)}>Delete</button>}</article>)}</div>{!rows.length&&!loading&&<p>No gallery items yet.</p>}</section>}
  {section==="finance"&&<section className={card}><h2>Campaigns & collections</h2>{rows.map(x=><article className="announcement-item" key={x.id}><h3>{x.title}</h3><p>{x.description}</p><p>Expected: {x.amount_due} {x.currency} · Collected: {x.paid} {x.currency} · Pending: {x.pending} {x.currency}</p><p>Deadline: {x.deadline||"Not set"} · {x.status}</p><button className="button button-secondary" onClick={async()=>{const {data:people,error:e}=await db.from("profiles").select("id").eq("member_status","active");if(e){setError(e.message);return;}const payload=(people??[]).map((p:Row)=>({recipient_id:p.id,title:"Contribution reminder: "+x.title,body:"Please review the contribution campaign deadline "+(x.deadline||"shown in your member portal")+".",kind:"contribution",related_table:"contribution_campaigns",related_id:x.id}));const {error:ie}=await db.from("notifications").insert(payload);if(ie)setError(ie.message);else setNotice("Payment reminders sent to "+payload.length+" active members.");}}>Send reminders</button><button className="button button-secondary" onClick={()=>void remove("contribution_campaigns",x.id)}>Delete</button></article>)}</section>}
  {section==="events"&&<section className={card}><h2>Upcoming events</h2>{rows.map(x=><article className="announcement-item" key={x.id}><h3>{x.title}</h3><p>{new Date(x.starts_at).toLocaleString()} · {x.location}</p><p>{x.description}</p><p>Dress code: {x.dress_code||"Not specified"} · Equipment: {x.equipment_checklist||"Not specified"}</p></article>)}</section>}
  {section==="rules"&&<section className={card}><h2>Choir rules and bylaws</h2>{rows.map(x=><article className="announcement-item" key={x.id}><h3>{x.title}</h3><p>{x.body}</p>{x.pdf_path&&<button className="button button-secondary" onClick={()=>void download("jericho-rules",x.pdf_path)}>Download PDF rulebook</button>}{canWrite&&<button className="button button-secondary" onClick={()=>void remove("choir_rules",x.id)}>Delete</button>}</article>)}</section>}
  {loading&&<p>Loading {heading.toLowerCase()}…</p>}
 </div></main>;
}
