"use client";
import {useCallback,useEffect,useMemo,useState,type FormEvent} from "react";
import {createClient} from "@/lib/supabase/client";
import {canWriteWorkspaceSection,getWorkspaceSectionNotice} from "@/lib/role-permissions";
import MemberGalleryManager from "@/components/member-gallery-manager";
import MemberActionMenu from "@/components/member-action-menu";
import MemberApplicationsReview from "@/components/member-applications-review";
import MemberNotifications from "@/components/member-notifications";
import CustomSelect from "@/components/custom-select";
import ConfirmDialog,{useConfirmDialog} from "@/components/confirm-dialog";
import RoleCheckboxPicker from "@/components/role-checkbox-picker";
import {uploadOptimizedImage} from "@/lib/image-upload-client";
import CustomDatePicker from "@/components/custom-date-picker";
import CustomTimePicker from "@/components/custom-time-picker";
import {getYouTubeVideoId,getYouTubeThumbnailUrl} from "@/lib/youtube";

type Row=Record<string,any>;
const input="form-field";
const card="dashboard-card";
const field=(label:string,el:React.ReactNode)=><label className="field-label">{label}{el}</label>;
const textInput=(value:string,onChange:(v:string)=>void,placeholder="")=><input className={input} value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder}/>;
const area=(value:string,onChange:(v:string)=>void,placeholder="")=><textarea className={input} rows={4} value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder}/>;
const btn="button button-primary";
const voice=["soprano","alto","tenor","bass"];

async function uploadGalleryImage(file:File,folder:string):Promise<string>{
 const uploaded=await uploadOptimizedImage(file,"jericho-public-gallery",folder);
 return uploaded.path;
}


const roleOptions=["manager","vice_chairperson","secretary","music_director","publicity_media","events_logistics","discipline_welfare","chaplain","treasurer","soprano_leader","alto_leader","tenor_leader","bass_leader","singer","accountant","committee"];
const roleLabel=(role:string)=>role==="manager"?"Chairperson":role.replaceAll("_"," ").replace(/\b\w/g,value=>value.toUpperCase());
const roleChoices=roleOptions.map(role=>({value:role,label:roleLabel(role)}));
const rolePriority=(role:string)=>{const index=roleOptions.indexOf(role);return index<0?roleOptions.length:index;};
export default function MemberWorkspaceTools({section,userId,roles,initialName}:{section:string;userId:string;roles:string[];initialName:string}){
 const db=useMemo(()=>createClient() as any,[]);
 const {dialog:confirmDialog,confirm,onResolve:resolveConfirm}=useConfirmDialog();
 const [rows,setRows]=useState<Row[]>([]),[members,setMembers]=useState<Row[]>([]),[sessions,setSessions]=useState<Row[]>([]),[attendanceDraft,setAttendanceDraft]=useState<Record<string,string>>({}),[memberStatuses,setMemberStatuses]=useState<Row[]>([]),[rolesByMember,setRolesByMember]=useState<Record<string,string[]>>({});
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[error,setError]=useState("");
 const [title,setTitle]=useState(""),[youtubeUrl,setYoutubeUrl]=useState(""),[body,setBody]=useState(""),[category,setCategory]=useState("general"),[date,setDate]=useState(""),[time,setTime]=useState("18:00"),[venue,setVenue]=useState(""),[voicePart,setVoicePart]=useState("soprano"),[notes,setNotes]=useState(""),[amount,setAmount]=useState(""),[deadline,setDeadline]=useState(""),[currency,setCurrency]=useState("RWF"),[selected,setSelected]=useState(""),[memberModalMode,setMemberModalMode]=useState<"approve"|"roles"|"details"|null>(null),[memberRoleDraft,setMemberRoleDraft]=useState<Record<string,string[]>>({}),[pendingApplicationsByUser,setPendingApplicationsByUser]=useState<Record<string,Row>>({}),[whatsappNumber,setWhatsappNumber]=useState(""),[newMemberOpen,setNewMemberOpen]=useState(false),[newMemberName,setNewMemberName]=useState(""),[newMemberEmail,setNewMemberEmail]=useState(""),[newMemberPassword,setNewMemberPassword]=useState(""),[newMemberVoicePart,setNewMemberVoicePart]=useState("soprano"),[newMemberRoles,setNewMemberRoles]=useState<string[]>(["singer"]),[eventImage,setEventImage]=useState<File|null>(null),[ruleActive,setRuleActive]=useState(true),[file,setFile]=useState<File|null>(null),[galleryFiles,setGalleryFiles]=useState<File[]>([]),[filter,setFilter]=useState(""),[voiceFilter,setVoiceFilter]=useState("all"),[editId,setEditId]=useState(""),[editingContribution,setEditingContribution]=useState(false),[editingCampaign,setEditingCampaign]=useState(false);
 const canWrite=canWriteWorkspaceSection(section,roles);
 const canSubmitSongLink=section==="songs";
 const canManageMemberDirectory=roles.some(role=>["manager","vice_chairperson","secretary"].includes(role));
 const canCreateMember=canManageMemberDirectory;
 const canManageAllAnnouncements=roles.some(role=>["manager","vice_chairperson","secretary","music_director","publicity_media","events_logistics","chaplain"].includes(role));
 const galleryPreviews=useMemo(()=>galleryFiles.map(file=>({file,url:URL.createObjectURL(file)})),[galleryFiles]);
 const eventImagePreview=useMemo(()=>eventImage?URL.createObjectURL(eventImage):"",[eventImage]);
 useEffect(()=>()=>galleryPreviews.forEach(item=>URL.revokeObjectURL(item.url)),[galleryPreviews]);
 useEffect(()=>()=>{if(eventImagePreview)URL.revokeObjectURL(eventImagePreview);},[eventImagePreview]);
 const sectionRole=roles.find(x=>["soprano_leader","alto_leader","tenor_leader","bass_leader"].includes(x));
 const refresh=useCallback(async()=>{
  setLoading(true);setError("");
  try{
   if(section==="overview"){
    const [m,a,e,n,rehearsal]=await Promise.all([
     db.from("profiles").select("id",{count:"exact",head:true}).eq("member_status","active"),
     db.from("member_applications").select("id",{count:"exact",head:true}).eq("status","pending"),
     db.from("events").select("id,title,starts_at,location").eq("status","published").gte("starts_at",new Date().toISOString()).order("starts_at").limit(1),
     db.from("announcements").select("id,title,body,published_at").eq("status","published").order("published_at",{ascending:false}).limit(4),
     db.from("rehearsals").select("id,title,starts_at,venue").order("starts_at").limit(1),
    ]);
    const candidates=[...(e.data??[]).map((x:Row)=>({...x,session_type:"event"})),...(rehearsal.data??[]).map((x:Row)=>({...x,location:x.venue,session_type:"rehearsal"}))].sort((x:Row,y:Row)=>new Date(x.starts_at).getTime()-new Date(y.starts_at).getTime());
    setRows([{kind:"stats",members:m.count??0,pending:a.count??0,event:candidates[0]??null,announcements:n.data??[]}]);
   }else if(section==="notifications"){
     const {data,error:e}=await db.from("notifications").select("id,title,body,kind,related_table,related_id,actor_name,link_url,read_at,created_at")
      .eq("recipient_id",userId).order("created_at",{ascending:false});
     if(e)throw e;setRows(data??[]);
    }else if(section==="members"){
    const [{data:p,error:pe},{data:r,error:re},{data:a,error:ae}]=await Promise.all([
     db.from("profiles").select("id,full_name,email,phone,phone_number,whatsapp_number,avatar_url,voice_part,member_status,roles").in("member_status",["active","visitor","pending"]).order("full_name"),
     db.from("user_roles").select("user_id,role_name"),
     db.from("member_applications").select("id,user_id,status,approved_roles,approved_role").order("created_at",{ascending:false})
    ]);
    if(pe)throw pe;if(re)throw re;if(ae)throw ae;
    setMembers(p??[]);const map:Record<string,string[]>={};(p??[]).forEach((member:Row)=>{map[member.id]=Array.isArray(member.roles)?member.roles:[];});(r??[]).forEach((x:Row)=>{map[x.user_id]=[...new Set([...(map[x.user_id]||[]),x.role_name])];});
    const applications:Record<string,Row>={};(a??[]).forEach((application:Row)=>{if(!applications[application.user_id])applications[application.user_id]=application;});
    setRolesByMember(map);setPendingApplicationsByUser(applications);setRows(p??[]);
   }else if(section==="applications"){
    const {data,error:e}=await db.from("member_applications").select("id,user_id,full_name,phone,phone_number,whatsapp_number,email,voice_part,message,rules_agreed,rules_agreement,created_at,profiles:profiles!member_applications_user_id_fkey(email,avatar_url)").eq("status","pending").order("created_at",{ascending:false});
    if(e)throw e;setRows(data??[]);
   }else if(section==="songs"){
    const {data,error:e}=await db.from("choir_songs").select("*").order("created_at",{ascending:false});if(e)throw e;const signed=await Promise.all((data??[]).map(async(x:Row)=>({ ...x,audioUrl:x.audio_path?(await db.storage.from("jericho-music").createSignedUrl(x.audio_path,3600)).data?.signedUrl:null })));setRows(signed);
   }else if(section==="schedule"){
    const {data,error:e}=await db.from("rehearsals").select("*").order("starts_at");if(e)throw e;setRows(data??[]);
   }else if(section==="attendance"){
    const [{data:p,error:pe},{data:a,error:ae},{data:s,error:se},{data:rehearsals,error:re}]=await Promise.all([
     db.from("profiles").select("id,full_name,voice_part,member_status").eq("member_status","active").order("full_name"),
     db.from("attendance_records").select("id,member_id,status,note,attendance_date,event_id,rehearsal_id").eq("attendance_date",date||new Date().toISOString().slice(0,10)),
     db.from("events").select("id,title,starts_at").eq("status","published").order("starts_at",{ascending:false}),
     db.from("rehearsals").select("id,title,starts_at").order("starts_at",{ascending:false})
    ]);
    if(pe)throw pe;if(ae)throw ae;if(se)throw se;if(re)throw re;
    const visible=(p??[]).filter((x:Row)=>!sectionRole||x.voice_part===sectionRole.replace("_leader",""));
    setMembers(visible);
    setSessions([...(s??[]).map((x:Row)=>({...x,session_type:"event"})),...(rehearsals??[]).map((x:Row)=>({...x,session_type:"rehearsal"}))]);
    setRows((a??[]).filter((x:Row)=>editId.startsWith("event:")?x.event_id===editId.slice(6):editId.startsWith("rehearsal:")?x.rehearsal_id===editId.slice(9):!x.event_id&&!x.rehearsal_id));
    setAttendanceDraft({});
  }else if(section==="announcements"){
    const {data,error:e}=await db.from("announcements").select("*").order("published_at",{ascending:false,nullsFirst:false});if(e)throw e;setRows(data??[]);
   }else if(section==="gallery"){
    setRows([]);
   }else if(section==="finance"){
    const [{data:c,error:ce},{data:con,error:cone},{data:p,error:pe},{data:st,error:ste}]=await Promise.all([db.from("contribution_campaigns").select("*").order("created_at",{ascending:false}),db.from("contributors").select("id,full_name,profile_id"),db.from("contribution_payments").select("campaign_id,amount"),db.from("contribution_member_status").select("*")]);if(ce)throw ce;if(cone)throw cone;if(pe)throw pe;if(ste)throw ste;const totalMembers=(con??[]).length;setRows((c??[]).map((campaign:Row)=>{const paid=(st??[]).filter((status:Row)=>status.campaign_id===campaign.id).reduce((sum:number,status:Row)=>sum+Number(status.amount_paid||0),0);const expected=Number(campaign.amount_due)*totalMembers;return {...campaign,paid,expected,pending:Math.max(0,expected-paid)};}));setMembers(con??[]);setMemberStatuses(st??[]);
   }else if(section==="events"){
    const {data,error:e}=await db.from("events").select("*").eq("status","published").order("starts_at");if(e)throw e;setRows(data??[]);
   }else if(section==="rules"){
    const {data,error:e}=await db.from("choir_rules").select("*").order("sort_order",{ascending:true}).order("created_at",{ascending:false});if(e)throw e;setRows(data??[]);
   }
  }catch(e){setError(e instanceof Error?e.message:"Unable to load this section.");}
  setLoading(false);
 },[db,section,date,sectionRole,editId]);
 useEffect(()=>{void refresh();},[refresh]);
 const save=async(e:FormEvent)=>{e.preventDefault();if(busy)return;if((section==="schedule"||section==="events")&&!date){setError("Choose a date before saving.");return;}if((section==="schedule"||section==="events")&&!/^\d{2}:\d{2}$/.test(time)){setError("Choose a valid time before saving.");return;}setBusy(true);setError("");setNotice("");
 let newlyUploadedEventPath:string|null=null;let previousEventCoverUrl:string|null=null;let newlyUploadedRulePath:string|null=null;let previousRulePdfPath:string|null=null;
 try{
  let result:any;
  if(section==="songs"){
   if(!title.trim())throw new Error("Enter a song title.");
   const videoId=youtubeUrl.trim()?getYouTubeVideoId(youtubeUrl):null;
   if(youtubeUrl.trim()&&!videoId)throw new Error("Enter a valid YouTube video link.");
   if(!canWrite&&!videoId)throw new Error("Add a YouTube link before submitting the song.");
   const uploadName=file?.name.toLowerCase()||"";
   const selectedIsAudio=Boolean(file&&(file.type.startsWith("audio/")||/\.(mp3|m4a|aac|wav|ogg|oga|opus|flac|aiff|aif|wma)$/i.test(uploadName)));
   const selectedIsPdf=Boolean(file&&(file.type==="application/pdf"||uploadName.endsWith(".pdf")));
   let mediaUrl:string|null=null;
   if(canWrite&&file){
    if(!selectedIsAudio&&!selectedIsPdf){
     const optimized=await uploadOptimizedImage(file,"jericho-music","repertoire");
     mediaUrl=optimized.path;
    }else{
     const storagePath=Date.now()+"-"+file.name.replace(/[^a-zA-Z0-9._-]/g,"-");
     const {error}=await db.storage.from("jericho-music").upload(storagePath,file,{upsert:false,contentType:file.type||"application/octet-stream",cacheControl:"31536000"});
     if(error)throw error;
     mediaUrl=storagePath;
    }
   }
   const song:Row={title:title.trim(),youtube_url:youtubeUrl.trim()||null};
   if(canWrite){song.musical_key=category;song.tempo=amount?Number(amount):null;song.voice_notes=notes;song.lyrics=body;}
   if(canWrite&&file){if(selectedIsAudio)song.audio_path=mediaUrl;else song.sheet_path=mediaUrl;}
   if(editId&&canWrite){
    if(file){const {data:old}=await db.from("choir_songs").select("audio_path,sheet_path").eq("id",editId).maybeSingle();const oldPath=selectedIsAudio?old?.audio_path:old?.sheet_path;result=await db.from("choir_songs").update(song).eq("id",editId);if(!result.error&&oldPath)await db.storage.from("jericho-music").remove([oldPath]);}
    else result=await db.from("choir_songs").update(song).eq("id",editId);
   }else result=await db.from("choir_songs").insert({...song,audio_path:song.audio_path||null,sheet_path:song.sheet_path||null,created_by:userId}).select("id").single();
  }else if(section==="schedule"){
   const rehearsal={title:title.trim()||"Choir rehearsal",starts_at:new Date(date+"T"+time).toISOString(),venue,focus_songs:body.split(",").map(x=>x.trim()).filter(Boolean),notes};result=editId?await db.from("rehearsals").update(rehearsal).eq("id",editId):await db.from("rehearsals").insert({...rehearsal,created_by:userId});
  }else if(section==="announcements"){
   const paymentOnly=roles.includes("treasurer")&&!roles.some(x=>["manager","vice_chairperson","secretary","music_director","publicity_media","events_logistics","chaplain"].includes(x));
   if(paymentOnly&&category!=="payment")throw new Error("Treasurer announcements must be payment notices.");
   result=editId?await db.from("announcements").update({title,body,category,updated_by:userId,updated_at:new Date().toISOString()}).eq("id",editId):await db.from("announcements").insert({title,body,category,visibility:"members",status:"published",published_at:new Date().toISOString(),created_by:userId}).select("id").single();
  }else if(section==="gallery"){
   if(!title.trim())throw new Error("Enter a title for this gallery post.");
   if(galleryFiles.some(f=>f.size>50*1024*1024))throw new Error("Each image must be 50 MB or smaller.");
   if(editId){
    const isLegacy=editId.startsWith("legacy:");
    const albumId=isLegacy?editId.slice(7):editId;
    const {error:metaError}=isLegacy
     ?await db.from("gallery_items").update({title:title.trim(),caption:body}).eq("id",albumId)
     :await db.from("gallery_albums").update({title:title.trim(),description:body,updated_at:new Date().toISOString()}).eq("id",albumId);
    if(metaError)throw metaError;
    if(galleryFiles.length){
     const {data:oldItems,error:oldError}=isLegacy?await db.from("gallery_items").select("id,media_url,visibility,album_id").eq("id",albumId):await db.from("gallery_items").select("id,media_url,visibility,album_id").eq("album_id",albumId);
     if(oldError)throw oldError;
     const prepared=galleryFiles;const uploaded:string[]=[];
     try{
      for(let i=0;i<prepared.length;i+=3){const batch=await Promise.all(prepared.slice(i,i+3).map(async(file,index)=>{const n=i+index;const path=await uploadGalleryImage(file,`posts/${albumId}/replace-${Date.now()}-${n}`);return path;}));uploaded.push(...batch);}
      let targetAlbumId=albumId;
      if(isLegacy){const {data:newAlbum,error:newAlbumError}=await db.from("gallery_albums").insert({title:title.trim(),description:body,visibility:"public",is_published:true,published_at:new Date().toISOString(),created_by:userId}).select("id").single();if(newAlbumError)throw newAlbumError;targetAlbumId=newAlbum.id;}
      const payload=uploaded.map((path,i)=>({album_id:targetAlbumId,title:title.trim(),caption:body,media_url:path,media_type:"image",visibility:"public",is_published:true,sort_order:i,uploaded_by:userId,event_category:category}));
      const {data:uploadedRows,error:insertError}=await db.from("gallery_items").insert(payload).select("id");if(insertError)throw insertError;for(const item of uploadedRows??[]){void fetch("/api/member/push/dispatch",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({kind:"media",relatedTable:"gallery_items",relatedId:item.id})}).catch(()=>{});}
      const oldIds=(oldItems??[]).map((item:Row)=>item.id);if(oldIds.length){const {error:deleteError}=await db.from("gallery_items").delete().in("id",oldIds);if(deleteError)throw deleteError;const oldPaths=(oldItems??[]).filter((item:Row)=>item.visibility==="public").map((item:Row)=>item.media_url);if(oldPaths.length){const {error:storageError}=await db.storage.from("jericho-public-gallery").remove(oldPaths);if(storageError)throw storageError;}}
      if(!isLegacy){const {error:coverError}=await db.from("gallery_albums").update({cover_url:uploaded[0]}).eq("id",targetAlbumId);if(coverError)throw coverError;}
     }catch(uploadFailure){if(uploaded.length)await db.storage.from("jericho-public-gallery").remove(uploaded);throw uploadFailure;}
    }
   }else{
    if(!galleryFiles.length)throw new Error("Choose at least one image for this post.");
    const {data:album,error:albumError}=await db.from("gallery_albums").insert({title:title.trim(),description:body,visibility:"public",is_published:true,published_at:new Date().toISOString(),created_by:userId}).select("id").single();if(albumError)throw albumError;
    const uploaded:string[]=[];
    try{
     const prepared=galleryFiles;
     for(let i=0;i<prepared.length;i+=3){const batch=await Promise.all(prepared.slice(i,i+3).map(async(file,index)=>{const n=i+index;const path=await uploadGalleryImage(file,`posts/${album.id}/${n+1}-${Date.now()}`);return path;}));uploaded.push(...batch);}
     const payload=uploaded.map((path,i)=>({album_id:album.id,title:title.trim(),caption:body,media_url:path,media_type:"image",visibility:"public",is_published:true,sort_order:i,uploaded_by:userId,event_category:category}));
     const {data:uploadedRows,error:insertError}=await db.from("gallery_items").insert(payload).select("id");if(insertError)throw insertError;for(const item of uploadedRows??[]){void fetch("/api/member/push/dispatch",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({kind:"media",relatedTable:"gallery_items",relatedId:item.id})}).catch(()=>{});}
     const {error:coverError}=await db.from("gallery_albums").update({cover_url:uploaded[0]}).eq("id",album.id);if(coverError)throw coverError;
    }catch(uploadFailure){if(uploaded.length)await db.storage.from("jericho-public-gallery").remove(uploaded);await db.from("gallery_albums").delete().eq("id",album.id);throw uploadFailure;}
   }
  }else if(section==="finance"){
   const campaign={title,description:body,amount_due:Number(amount),currency,deadline:deadline||null,visibility:"members",status:"open"};result=editId?await db.from("contribution_campaigns").update(campaign).eq("id",editId):await db.from("contribution_campaigns").insert({...campaign,created_by:userId});
  }else if(section==="events"){
   if(eventImage&&eventImage.size>50*1024*1024)throw new Error("Images must be 50 MB or smaller.");
   const currentEvent=editId?rows.find(item=>item.id===editId):null;
   previousEventCoverUrl=currentEvent?.cover_image_url||null;
   let cover_image_url=previousEventCoverUrl;
   if(eventImage){
    const uploaded=await uploadOptimizedImage(eventImage,"jericho-event-covers","events");
    newlyUploadedEventPath=uploaded.path;
    cover_image_url=db.storage.from("jericho-event-covers").getPublicUrl(newlyUploadedEventPath).data.publicUrl;
   }
   const eventPayload={title:title.trim(),description:body,location:venue,starts_at:new Date(date+"T"+time).toISOString(),dress_code:category,equipment_checklist:notes,cover_image_url,updated_by:userId,updated_at:new Date().toISOString()};
   result=editId?await db.from("events").update(eventPayload).eq("id",editId):await db.from("events").insert({...eventPayload,visibility:"public",status:"published",created_by:userId}).select("id").single();
  }else if(section==="rules"){
   if(!title.trim())throw new Error("Enter a rule title.");
   const currentRule=editId?rows.find(item=>item.id===editId):null;
   previousRulePdfPath=currentRule?.pdf_path||null;
   let pdf_path:string|undefined;
   if(file){if(file.type!=="application/pdf")throw new Error("Upload a PDF rulebook.");if(file.size>20*1024*1024)throw new Error("Rulebook PDFs must be 20 MB or smaller.");const path=`rulebooks/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,"-")}`;const {error}=await db.storage.from("jericho-rules").upload(path,file,{upsert:false,contentType:"application/pdf"});if(error)throw error;pdf_path=path;newlyUploadedRulePath=path;}
   const rule:Row={title:title.trim(),body,is_active:ruleActive};
   if(pdf_path)rule.pdf_path=pdf_path;
   result=editId?await db.from("choir_rules").update(rule).eq("id",editId).select("id").single():await db.from("choir_rules").insert({...rule,pdf_path:pdf_path||null,created_by:userId}).select("id").single();
  }
  if(result?.error)throw result.error;
  if(!result.error&&section==="events"&&!editId){const saved=(result.data?.[0]||result.data);if(saved?.id)await fetch("/api/member/push/dispatch",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({kind:"event",relatedId:saved.id})}).catch(()=>{});}
  if(!result.error&&section==="announcements"&&!editId){const saved=(result.data?.[0]||result.data);if(saved?.id)await fetch("/api/member/push/dispatch",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({kind:"announcement",relatedId:saved.id})}).catch(()=>{});}
  if(!result.error&&section==="songs"&&file){const saved=(result.data?.[0]||result.data);const id=saved?.id||editId;if(id)await fetch("/api/member/push/dispatch",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({kind:"media",relatedTable:"choir_songs",relatedId:id})}).catch(()=>{});}
  if(!result.error&&section==="rules"&&newlyUploadedRulePath){const saved=(result.data?.[0]||result.data);const id=saved?.id||editId;if(id)await fetch("/api/member/push/dispatch",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({kind:"media",relatedTable:"choir_rules",relatedId:id})}).catch(()=>{});}
  if(newlyUploadedEventPath&&previousEventCoverUrl){const marker="/storage/v1/object/public/jericho-event-covers/";const oldPath=previousEventCoverUrl.split(marker)[1];if(oldPath)await db.storage.from("jericho-event-covers").remove([decodeURIComponent(oldPath)]);}
  if(newlyUploadedRulePath&&previousRulePdfPath)await db.storage.from("jericho-rules").remove([previousRulePdfPath]);
  setTitle("");setYoutubeUrl("");setBody("");setCategory("general");setDate("");setTime("18:00");setVenue("");setWhatsappNumber("");setNotes("");setAmount("");setDeadline("");setFile(null);setEventImage(null);setRuleActive(true);setGalleryFiles([]);setEditId("");setSelected("");setEditingContribution(false);setEditingCampaign(false);setNotice("Saved successfully.");await refresh();
 }catch(e){if(newlyUploadedEventPath)await db.storage.from("jericho-event-covers").remove([newlyUploadedEventPath]);if(newlyUploadedRulePath)await db.storage.from("jericho-rules").remove([newlyUploadedRulePath]);setError(e instanceof Error?e.message:"Could not save changes.");}finally{setBusy(false);}
 };
 const remove=async(table:string,id:string)=>{if(!canWrite)return;setBusy(true);setError("");try{
  if(table==="gallery_albums"){const {data:items,error:e}=await db.from("gallery_items").select("media_url,visibility").eq("album_id",id);if(e)throw e;for(const bucket of ["jericho-public-gallery","jericho-member-gallery"]){const paths=(items??[]).filter((item:Row)=>item.visibility==="public"?bucket==="jericho-public-gallery":bucket==="jericho-member-gallery").map((item:Row)=>item.media_url);if(paths.length){const {error:se}=await db.storage.from(bucket).remove(paths);if(se)throw se;}}const {error:ie}=await db.from("gallery_items").delete().eq("album_id",id);if(ie)throw ie;}
  if(table==="gallery_items"){const {data:item,error:e}=await db.from(table).select("media_url,visibility").eq("id",id).maybeSingle();if(e)throw e;if(item?.media_url){const {error:se}=await db.storage.from(item.visibility==="public"?"jericho-public-gallery":"jericho-member-gallery").remove([item.media_url]);if(se)throw se;}}
  if(table==="choir_songs"){const {data:item,error:e}=await db.from(table).select("audio_path,sheet_path").eq("id",id).maybeSingle();if(e)throw e;const paths:string[]=[item?.audio_path,item?.sheet_path].filter((path):path is string=>Boolean(path));if(paths.length){const {error:se}=await db.storage.from("jericho-music").remove(paths);if(se)throw se;}}
  if(table==="choir_rules"){const {data:item,error:e}=await db.from(table).select("pdf_path").eq("id",id).maybeSingle();if(e)throw e;if(item?.pdf_path){const {error:se}=await db.storage.from("jericho-rules").remove([item.pdf_path]);if(se)throw se;}}
  if(table==="events"){const {data:item,error:e}=await db.from("events").select("cover_image_url").eq("id",id).maybeSingle();if(e)throw e;if(item?.cover_image_url){const marker="/storage/v1/object/public/jericho-event-covers/";const path=item.cover_image_url.split(marker)[1];if(path){const {error:se}=await db.storage.from("jericho-event-covers").remove([decodeURIComponent(path)]);if(se)throw se;}}}
  const {error:e}=await db.from(table).delete().eq("id",id);if(e)throw e;setNotice("Item and its uploaded file were deleted.");await refresh();
 }catch(e){setError(e instanceof Error?e.message:"Unable to delete this item.");}finally{setBusy(false);}};
 const download=async(bucket:string,path:string)=>{const {data,error:e}=await db.storage.from(bucket).createSignedUrl(path,3600);if(e){setError(e.message);return;}if(data?.signedUrl)window.open(data.signedUrl,"_blank","noopener,noreferrer");};
 const updateAttendance=(memberId:string,status:string)=>setAttendanceDraft(current=>({...current,[memberId]:status}));
 const saveAttendance=async()=>{setBusy(true);setError("");try{for(const member of members){const status=attendanceDraft[member.id]||rows.find(x=>x.member_id===member.id)?.status;if(!status)continue;const current=rows.find(x=>x.member_id===member.id);const payload={member_id:member.id,attendance_date:date||new Date().toISOString().slice(0,10),event_id:editId.startsWith("event:")?editId.slice(6):null,rehearsal_id:editId.startsWith("rehearsal:")?editId.slice(9):null,status,recorded_by:userId};const result=current?await db.from("attendance_records").update(payload).eq("id",current.id):await db.from("attendance_records").insert(payload);if(result.error)throw result.error;}setNotice("Attendance saved.");setAttendanceDraft({});await refresh();}catch(e){setError(e instanceof Error?e.message:"Attendance could not be saved.");}finally{setBusy(false);}};
 const setContributionStatus=async(campaignId:string,contributorId:string,status:"paid"|"unpaid")=>{const campaign=rows.find(x=>x.id===campaignId);const amount_paid=status==="paid"?Number(campaign?.amount_due||0):0;const {error:e}=await db.from("contribution_member_status").upsert({campaign_id:campaignId,contributor_id:contributorId,status,amount_paid,updated_by:userId,updated_at:new Date().toISOString()},{onConflict:"campaign_id,contributor_id"});if(e)setError(e.message);else{setNotice("Contribution status updated.");await refresh();}};
 const setMemberRoles=async(memberId:string,nextRoles:string[])=>{
  const existing=rolesByMember[memberId]||[];
  let desired=[...new Set(nextRoles)];
  if(!roles.includes("manager")){
   desired=desired.filter(role=>role!=="manager"||existing.includes("manager"));
   if(existing.includes("manager")&&!desired.includes("manager"))desired.push("manager");
  }
  if(!desired.length){setError("Select at least one choir role.");return false;}
  setBusy(true);setError("");
  try{
   for(const role of existing.filter(role=>!desired.includes(role))){const {error:e}=await db.from("user_roles").delete().eq("user_id",memberId).eq("role_name",role);if(e)throw e;}
   for(const role of desired.filter(role=>!existing.includes(role))){const {error:e}=await db.from("user_roles").insert({user_id:memberId,role_name:role,assigned_by:userId});if(e)throw e;}
   setNotice("Member roles updated.");await refresh();return true;
  }catch(e){setError(e instanceof Error?e.message:"Member roles could not be updated.");return false;}
  finally{setBusy(false);}
 };
 const openMemberRoleModal=(member:Row,mode:"approve"|"roles")=>{
  setSelected(member.id);setMemberModalMode(mode);
  const existing=rolesByMember[member.id]||[];
  setMemberRoleDraft(current=>({...current,[member.id]:existing.length?existing:["singer"]}));
 };
 const openMemberDetailsModal=(member:Row)=>{
  setSelected(member.id);setMemberModalMode("details");setTitle(member.full_name||"");setVoicePart(member.voice_part||"soprano");setVenue(member.phone_number||member.phone||"");setWhatsappNumber(member.whatsapp_number||"");
 };
 const saveMemberRoleDraft=async()=>{
  const member=members.find(item=>item.id===selected);if(!member)return;
  const desired=memberRoleDraft[selected]||rolesByMember[selected]||["singer"];
  if(!desired.length){setError("Select at least one role.");return;}
  if(!roles.includes("manager")&&desired.includes("manager")&&!(rolesByMember[selected]||[]).includes("manager")){setError("Only the Chairperson can assign the Chairperson role.");return;}
  if(memberModalMode==="approve"){
   setBusy(true);setError("");
   try{
    const application=pendingApplicationsByUser[selected];
    if(application&&application.status!=="approved"){
     const {error:e}=await db.from("member_applications").update({status:"approved",approved_roles:desired,approved_role:desired[0],reviewed_by:userId,reviewed_at:new Date().toISOString()}).eq("id",application.id);
     if(e)throw e;
    }else{
     const existing=rolesByMember[selected]||[];
     let finalRoles=[...new Set(desired)];
     if(!roles.includes("manager")&&existing.includes("manager")&&!finalRoles.includes("manager"))finalRoles.push("manager");
     if(!roles.includes("manager"))finalRoles=finalRoles.filter(role=>role!=="manager"||existing.includes("manager"));
     for(const role of existing.filter(role=>!finalRoles.includes(role))){const {error:e}=await db.from("user_roles").delete().eq("user_id",selected).eq("role_name",role);if(e)throw e;}
     for(const role of finalRoles.filter(role=>!existing.includes(role))){const {error:e}=await db.from("user_roles").insert({user_id:selected,role_name:role,assigned_by:userId});if(e)throw e;}
     const {error:e}=await db.from("profiles").update({member_status:"active"}).eq("id",selected);if(e)throw e;
    }
    setNotice("Member approved and assigned the selected roles.");setSelected("");setMemberModalMode(null);await refresh();
   }catch(e){setError(e instanceof Error?e.message:"Could not approve this member.");}
   finally{setBusy(false);}
  }else{
   const saved=await setMemberRoles(selected,desired);
   if(saved){setSelected("");setMemberModalMode(null);}
  }
 };
 const createNewMember=async()=>{
  if(!newMemberName.trim()||!newMemberEmail.trim()||newMemberPassword.length<8){setError("Enter the member's name, a valid email address and an initial password of at least 8 characters.");return;}
  if(!newMemberRoles.length){setError("Assign at least one role.");return;}
  setBusy(true);setError("");setNotice("");
  try{
   const response=await fetch("/api/member/members",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({fullName:newMemberName.trim(),email:newMemberEmail.trim(),password:newMemberPassword,voicePart:newMemberVoicePart,roles:newMemberRoles})});
   const result=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(result.error||"Could not create the member account.");
   setNewMemberOpen(false);setNewMemberName("");setNewMemberEmail("");setNewMemberPassword("");setNewMemberVoicePart("soprano");setNewMemberRoles(["singer"]);
   setNotice("Member account created. They can now sign in with their email and initial password.");await refresh();
  }catch(e){setError(e instanceof Error?e.message:"Could not create the member account.");}
  finally{setBusy(false);}
 };
 const removeMember=async(member:Row)=>{
  if(!(await confirm("Remove "+(member.full_name||"this member")+" from the choir directory? Their choir roles will be revoked and their membership access suspended.",{title:"Remove member",confirmLabel:"Remove member"})))return;
  setBusy(true);setError("");
  try{
   const {error:e}=await db.from("profiles").update({member_status:"suspended"}).eq("id",member.id);if(e)throw e;
   const {error:re}=await db.from("user_roles").delete().eq("user_id",member.id);if(re)throw re;
   setNotice("Member removed from the active choir directory.");await refresh();
  }catch(e){setError(e instanceof Error?e.message:"Member could not be removed.");}
  finally{setBusy(false);}
 };
 const heading=({overview:"Overview",applications:"Pending applications",members:"Members & roles",songs:"Songs & repertoire",schedule:"Rehearsal schedule",attendance:"Attendance",announcements:"Announcements",gallery:"Gallery",notifications:"Notifications",finance:"Contributions & finance",events:"Events & logistics",rules:"Choir rules"} as Record<string,string>)[section]||section;
 return <main className="workspace-page member-workspace-page"><div className="workspace-content">
  <section className={"dashboard-welcome"+(section==="gallery"?" is-gallery-welcome":"")}><span className="eyebrow">JERICHO BREAKERS · MEMBER SPACE</span><h1>{section==="gallery"&&<svg className="member-gallery-heading-icon" viewBox="0 0 48 48" aria-hidden="true"><rect x="5" y="6" width="38" height="36" rx="6" fill="none" stroke="currentColor" strokeWidth="2.8"/><circle cx="31" cy="17" r="4" fill="none" stroke="currentColor" strokeWidth="2.8"/><path d="m8 36 11-11 8 8 5-5 8 9" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/></svg>}<span>{heading}</span></h1>{section!=="gallery"&&<p>{getWorkspaceSectionNotice(section,roles)}</p>}{section==="songs"&&<a className="member-songs-open-page-link" href="/songs">Open song page and playback ↗</a>}</section>
  {error&&<p className="auth-error" role="alert">{error}</p>}{notice&&<p className="profile-status" role="status">{notice}</p>}
  {section==="overview"&&<>{rows[0]&&<div className="dashboard-grid" style={{marginTop:20}}><article className={card}><span className="eyebrow">APPROVED MEMBERS</span><h2>{rows[0].members}</h2></article>{roles.some(x=>["manager","vice_chairperson"].includes(x))&&<article className={card}><span className="eyebrow">PENDING APPLICATIONS</span><h2>{rows[0].pending}</h2></article>}<article className={card}><span className="eyebrow">NEXT EVENT / REHEARSAL</span><h2>{rows[0].event?.title||"Not scheduled"}</h2><p>{rows[0].event?new Date(rows[0].event.starts_at).toLocaleString()+" · "+(rows[0].event.location||"Venue to be confirmed"):"Add a rehearsal or event to publish the next date."}</p></article></div>}<section className={card} style={{marginTop:18}}><h2>Recent announcements</h2>{rows[0]?.announcements?.length?rows[0].announcements.map((x:Row)=><article className="announcement-item" key={x.id}><h3>{x.title}</h3><p>{x.body}</p></article>):<p>No announcements yet.</p>}</section></>}
  {section==="notifications"&&(loading?<p>Loading notifications…</p>:<MemberNotifications initial={rows as any[]} userId={userId}/>)}
  {section==="applications"&&<MemberApplicationsReview initial={rows as any[]} roles={roles}/>}
  {section==="members"&&<section className={card}>
   <div className="member-directory-heading"><h2>Member directory</h2>{canCreateMember&&<button type="button" className="button button-primary" onClick={()=>{setError("");setNewMemberOpen(true);}}>＋ Add Member</button>}</div>
   <div className="member-directory-filters">{field("Search members",textInput(filter,setFilter,"Name or email"))}{field("Voice part",<CustomSelect value={voiceFilter} onChange={setVoiceFilter} options={[{value:"all",label:"All voice parts"},...voice.map(v=>({value:v,label:roleLabel(v)}))]}/>)}</div>
   <div className="member-management-table-wrap"><table className="member-management-table"><thead><tr><th>Member</th><th>Voice Part</th><th>Role</th><th>Status</th><th>Phone</th><th className="member-action-cell">Actions</th></tr></thead><tbody>
    {members.filter(x=>(voiceFilter==="all"||x.voice_part===voiceFilter)&&(x.full_name+" "+x.email).toLowerCase().includes(filter.toLowerCase())).map(x=>{const assigned=rolesByMember[x.id]||[];const orderedAssigned=[...assigned].sort((a,b)=>rolePriority(a)-rolePriority(b));const protectedMember=assigned.includes("manager")&&!roles.includes("manager");return <tr key={x.id}>
     <td><div className="member-directory-person">{x.avatar_url?<img src={x.avatar_url} alt=""/>:<span className="member-directory-avatar">{(x.full_name||"M").slice(0,1).toUpperCase()}</span>}<div><strong>{x.full_name||"Unnamed member"}</strong><small>{x.email||"No email"}</small></div></div></td>
     <td>{x.voice_part||"—"}</td><td>{orderedAssigned.length>1?<details className="member-role-details"><summary><span className="member-role-badge member-role-primary">{roleLabel(orderedAssigned[0])}</span><span className="member-role-extra-count">+{orderedAssigned.length-1} more</span><span className="member-role-chevron" aria-hidden="true">⌄</span></summary><div className="member-role-dropdown-list">{orderedAssigned.slice(1).map(role=><span className="member-role-badge" key={role}>{roleLabel(role)}</span>)}</div></details>:<div className="member-role-badges">{orderedAssigned.length?<span className="member-role-badge">{roleLabel(orderedAssigned[0])}</span>:<span className="member-role-badge is-muted">{x.member_status==="visitor"?"Visitor":x.member_status==="pending"?"Pending":"No role"}</span>}</div>}</td>
     <td><span className={"member-status-pill "+(x.member_status==="active"?"is-active":"is-pending")}>{x.member_status==="active"?"Active":x.member_status==="pending"?"Pending":x.member_status==="visitor"?"Visitor":x.member_status}</span></td>
     <td>{x.phone_number||x.phone||"—"}</td>
     <td className="member-action-cell">{canManageMemberDirectory?<MemberActionMenu items={[
      ...(x.member_status!=="active"?[{label:"Approve as Member",onSelect:()=>openMemberRoleModal(x,"approve")}]:[]),
      {label:"Edit Roles",onSelect:()=>openMemberRoleModal(x,"roles")},
      ...(!protectedMember?[
       {label:"Edit Details",onSelect:()=>openMemberDetailsModal(x)},
       {label:"Remove Member",destructive:true,onSelect:()=>void removeMember(x)}
      ]:[])
     ]}/>:<span aria-label="Read only">—</span>}</td>
    </tr>;})}
   </tbody></table></div>
   {selected&&members.some(x=>x.id===selected)&&memberModalMode&&<div className="member-management-modal-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget){setSelected("");setMemberModalMode(null);}}}><section className="member-management-form member-management-modal member-role-assignment-modal" role="dialog" aria-modal="true" aria-label={memberModalMode==="approve"?"Approve member":memberModalMode==="roles"?"Edit member roles":"Edit member details"}>
    <h3>{memberModalMode==="approve"?"Approve as Member":memberModalMode==="roles"?"Edit Roles":"Edit Member Details"}</h3><p>{members.find(x=>x.id===selected)?.full_name}</p>
    {memberModalMode==="details"?<>{field("Full Name",textInput(title,setTitle))}{field("Phone Number",textInput(venue,setVenue))}{field("WhatsApp Number",textInput(whatsappNumber,setWhatsappNumber))}{field("Voice Part",<CustomSelect value={voicePart} onChange={setVoicePart} options={voice.map(v=>({value:v,label:roleLabel(v)}))}/>)}
     <div className="manager-actions"><button type="button" className="button button-secondary" onClick={()=>{setSelected("");setMemberModalMode(null);}}>Cancel</button><button type="button" className={btn} disabled={busy} onClick={async()=>{setBusy(true);setError("");try{const {error:e}=await db.from("profiles").update({full_name:title.trim(),phone:venue.trim(),phone_number:venue.trim(),whatsapp_number:whatsappNumber.trim()||null,voice_part:voicePart}).eq("id",selected);if(e)throw e;setNotice("Member details updated.");setSelected("");setMemberModalMode(null);await refresh();}catch(e){setError(e instanceof Error?e.message:"Member details could not be updated.");}finally{setBusy(false);}}}>Save Details</button></div>
    </>:<>
     <RoleCheckboxPicker options={roleChoices} value={memberRoleDraft[selected]||rolesByMember[selected]||["singer"]} onChange={value=>setMemberRoleDraft(current=>({...current,[selected]:value}))} disabledValues={roles.includes("manager")?[]:["manager"]}/>
     <div className="manager-actions"><button type="button" className="button button-secondary" onClick={()=>{setSelected("");setMemberModalMode(null);}}>Cancel</button><button type="button" className={btn} disabled={busy||!(memberRoleDraft[selected]||rolesByMember[selected]||["singer"]).length} onClick={()=>void saveMemberRoleDraft()}>{busy?"Saving…":memberModalMode==="approve"?"Approve Member":"Save Roles"}</button></div>
    </>}
   </section></div>}
   {newMemberOpen&&<div className="member-management-modal-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget&&!busy)setNewMemberOpen(false);}}><section className="member-management-form member-management-modal member-create-account-modal" role="dialog" aria-modal="true" aria-label="Add a new member">
    <span className="eyebrow">MEMBER ACCOUNT</span><h3>Add Member</h3>
    {field("Full Name",<input className={input} value={newMemberName} onChange={event=>setNewMemberName(event.target.value)} autoComplete="name" required/>)}{field("Email Address",<input className={input} type="email" value={newMemberEmail} onChange={event=>setNewMemberEmail(event.target.value)} autoComplete="email" required/>)}{field("Temporary / Initial Password",<input className={input} type="password" value={newMemberPassword} onChange={event=>setNewMemberPassword(event.target.value)} minLength={8} autoComplete="new-password" required/>)}{field("Voice Part",<CustomSelect value={newMemberVoicePart} onChange={setNewMemberVoicePart} options={voice.map(v=>({value:v,label:roleLabel(v)}))}/>)}
    <div className="field-label"><span>Assigned Role(s)</span><RoleCheckboxPicker options={roleChoices} value={newMemberRoles} onChange={setNewMemberRoles} disabledValues={roles.includes("manager")?[]:["manager"]}/></div>
    <div className="manager-actions"><button type="button" className="button button-secondary" disabled={busy} onClick={()=>setNewMemberOpen(false)}>Cancel</button><button type="button" className={btn} disabled={busy||!newMemberRoles.length} onClick={()=>void createNewMember()}>{busy?"Creating…":"Create Member Account"}</button></div>
   </section></div>}
   {!members.length&&!loading&&<p>No members found.</p>}
  </section>}
  {["songs","schedule","announcements","finance","events","rules"].includes(section)&&(canWrite||canSubmitSongLink)&&(section!=="finance"||!editId||editingCampaign)&&!(section==="finance"&&editingContribution)&&<form className={card+" manager-tool-form"} onSubmit={save}><h2>{section==="songs"?(editId?"Edit song":"Add to the repertoire"):`${editId?"Edit":"Add"} ${heading.toLowerCase()}`}</h2>{field("Title",textInput(title,setTitle,"Song title"))}
   {section==="songs"&&<>{field("YouTube link",textInput(youtubeUrl,setYoutubeUrl,"https://www.youtube.com/watch?v=..."))}{!canWrite?<p className="member-youtube-submit-note">Share a song from YouTube. It will appear with its cover image in the choir song library.</p>:<>{field("Key / tempo",textInput(category,setCategory,"e.g. G major"))}{field("Tempo (BPM)",textInput(amount,setAmount,"e.g. 96"))}{field("Voice-part notes",area(notes,setNotes,"Soprano, alto, tenor and bass notes"))}{field("Lyrics",area(body,setBody,"Song lyrics"))}{field("Audio or sheet music",<input className={input} type="file" onChange={e=>setFile(e.target.files?.[0]||null)}/>)}</>}</>}
   {section==="schedule"&&<>{field("Date",<CustomDatePicker value={date} onChange={setDate} theme="member" required placeholder="Choose date"/>)}{field("Time",<CustomTimePicker value={time} onChange={setTime} theme="member" placeholder="Choose time"/>)}{field("Venue",textInput(venue,setVenue))}{field("Focus songs (comma separated)",textInput(body,setBody))}{field("Notes",area(notes,setNotes))}</>}
   {section==="announcements"&&<>{field("Category",<CustomSelect value={category} onChange={setCategory} options={["general","rehearsal","event","payment","urgent"].map(x=>({value:x,label:roleLabel(x)}))}/>)}{field("Message",area(body,setBody,"Announcement details"))}</>}
   {section==="finance"&&<>{field("Description",area(body,setBody))}{field("Amount due",textInput(amount,setAmount,"Amount"))}{field("Currency",textInput(currency,setCurrency,"RWF"))}{field("Deadline",<CustomDatePicker value={deadline} onChange={setDeadline} theme="member" placeholder="Choose deadline"/>)}</>}
   {section==="events"&&<>{field("Description",area(body,setBody))}{field("Date",<CustomDatePicker value={date} onChange={setDate} theme="member" required placeholder="Choose date"/>)}{field("Time",<CustomTimePicker value={time} onChange={setTime} theme="member" placeholder="Choose time"/>)}{field("Location",textInput(venue,setVenue))}{field("Dress code / uniform",textInput(category,setCategory))}{field("Equipment checklist",area(notes,setNotes))}{field("Event Poster / Cover Photo",<input className={input} type="file" onChange={event=>setEventImage(event.target.files?.[0]||null)}/>)}{eventImagePreview&&<div className="member-event-image-preview"><div className="member-event-preview-card" style={{backgroundImage:"url("+JSON.stringify(eventImagePreview)+")"}}><div className="member-event-preview-shade"/><div className="member-event-preview-copy"><span>{date?new Date(date+"T00:00:00").toLocaleDateString(undefined,{weekday:"long",day:"numeric",month:"long",year:"numeric"}):"EVENT DATE"}</span><strong>{title||"Event title"}</strong><p>{body||"Event description"}</p><small>{time} · {venue||"Location"}</small></div></div><button type="button" className="button button-secondary" onClick={()=>setEventImage(null)}>Remove image</button></div>}</>}
   {section==="rules"&&<>{field("Rule / bylaw text",area(body,setBody))}{field("PDF rulebook (optional)",<input className={input} type="file" accept="application/pdf" onChange={e=>setFile(e.target.files?.[0]||null)}/>)}<label className="member-rule-active-toggle"><input type="checkbox" checked={ruleActive} onChange={event=>setRuleActive(event.target.checked)}/><span>Active rule (shown on the public application checklist)</span></label></>}
   <button className={btn} disabled={busy}>{busy?"Saving…":"Save and publish"}</button></form>}
  {section==="songs"&&<section className={card}><h2>Song library</h2><div className="member-management-table-wrap"><table className="member-management-table"><thead><tr><th>Title</th><th>Voice Notes / Key</th><th>YouTube</th><th>Files</th><th className="member-action-cell">Actions</th></tr></thead><tbody>{rows.map(x=><tr key={x.id}><td><strong>{x.title}</strong><small style={{display:"block",color:"#A3B8AE"}}>{x.tempo?x.tempo+" BPM":""}</small></td><td>{x.voice_notes||x.musical_key||"—"}</td><td>{(()=>{const videoId=getYouTubeVideoId(x.youtube_url);return videoId?<a className="member-song-youtube-thumbnail" href={x.youtube_url} target="_blank" rel="noreferrer"><img src={getYouTubeThumbnailUrl(videoId)} alt="" width={120} height={68} loading="lazy" decoding="async"/><span>Open video ↗</span></a>:"—";})()}</td><td>{x.audio_path?<audio controls src={x.audioUrl} style={{maxWidth:170}}/>:null}{x.sheet_path?<button className="button button-secondary" onClick={()=>void download("jericho-music",x.sheet_path)}>Download sheet</button>:null}{!x.audio_path&&!x.sheet_path?"—":null}</td><td className="member-action-cell">{canWrite?<MemberActionMenu items={[{label:"Edit song",onSelect:()=>{setEditId(x.id);setTitle(x.title);setCategory(x.musical_key||"");setAmount(String(x.tempo||""));setNotes(x.voice_notes||"");setBody(x.lyrics||"");setYoutubeUrl(x.youtube_url||"");window.scrollTo({top:0,behavior:"smooth"});}},{label:"Replace audio / sheet",onSelect:()=>{setEditId(x.id);setTitle(x.title);setCategory(x.musical_key||"");setAmount(String(x.tempo||""));setNotes(x.voice_notes||"");setBody(x.lyrics||"");setYoutubeUrl(x.youtube_url||"");window.scrollTo({top:0,behavior:"smooth"});}},{label:"Delete song",destructive:true,onSelect:async()=>{if(await confirm("Delete this song and its files?",{title:"Delete song",confirmLabel:"Delete song"}))await remove("choir_songs",x.id);}}]}/>:null}</td></tr>)}</tbody></table></div>{!rows.length&&!loading&&<p>No songs have been added yet.</p>}</section>}
  {section==="schedule"&&<section className={card}><h2>Upcoming rehearsals</h2><div className="member-management-table-wrap"><table className="member-management-table"><thead><tr><th>Date & Time</th><th>Venue</th><th>Focus Songs</th><th className="member-action-cell">Actions</th></tr></thead><tbody>{rows.map(x=><tr key={x.id}><td><strong>{new Date(x.starts_at).toLocaleDateString()}</strong><small style={{display:"block",color:"#A3B8AE"}}>{new Date(x.starts_at).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}</small></td><td>{x.venue||"—"}</td><td>{(x.focus_songs||[]).join(", ")||"—"}</td><td className="member-action-cell">{canWrite?<MemberActionMenu items={[{label:"Edit rehearsal",onSelect:()=>{setEditId(x.id);setTitle(x.title);setDate(new Date(x.starts_at).toISOString().slice(0,10));setTime(new Date(x.starts_at).toTimeString().slice(0,5));setVenue(x.venue||"");setBody((x.focus_songs||[]).join(", "));setNotes(x.notes||"");window.scrollTo({top:0,behavior:"smooth"});}},{label:"Cancel / Delete",destructive:true,onSelect:async()=>{if(await confirm("Cancel and delete this rehearsal?",{title:"Delete rehearsal",confirmLabel:"Delete rehearsal"}))await remove("rehearsals",x.id);}}]}/>:null}</td></tr>)}</tbody></table></div>{!rows.length&&!loading&&<p>No rehearsals scheduled.</p>}</section>}
  {section==="attendance"&&<section className={card}><h2>Record attendance</h2>{field("Session date",<CustomDatePicker value={date||new Date().toISOString().slice(0,10)} onChange={setDate} theme="member" placeholder="Choose session date"/>)}{field("Rehearsal / event session",<CustomSelect value={editId} onChange={setEditId} placeholder="General session" options={[{value:"",label:"General session"},...sessions.map(s=>({value:s.session_type+":"+s.id,label:s.title+" · "+s.session_type+" · "+new Date(s.starts_at).toLocaleDateString()}))]}/>)}<div className="member-management-table-wrap"><table className="member-management-table"><thead><tr><th>Member</th><th>Voice Part</th><th>Attendance</th></tr></thead><tbody>{members.map(m=><tr key={m.id}><td>{m.full_name}</td><td>{m.voice_part||"—"}</td><td><CustomSelect value={attendanceDraft[m.id]||rows.find(x=>x.member_id===m.id)?.status||"absent"} onChange={value=>updateAttendance(m.id,value)} options={["present","late","excused","absent"].map(status=>({value:status,label:roleLabel(status)}))}/></td></tr>)}</tbody></table></div><button className={btn} disabled={busy} onClick={()=>void saveAttendance()}>{busy?"Saving…":"Save attendance"}</button></section>}
  {section==="announcements"&&<section className={card}><h2>Published announcements</h2><div className="member-management-table-wrap"><table className="member-management-table"><thead><tr><th>Announcement</th><th>Category</th><th>Published</th><th className="member-action-cell">Actions</th></tr></thead><tbody>{rows.map(x=><tr key={x.id}><td><strong className="member-announcement-title">{x.title}</strong><small className="member-announcement-body">{x.body}</small></td><td>{x.category||"general"}</td><td>{x.published_at?new Date(x.published_at).toLocaleDateString():x.status}</td><td className="member-action-cell">{canWrite&&(canManageAllAnnouncements||x.category==="payment")?<MemberActionMenu items={[{label:"Edit announcement",onSelect:()=>{setEditId(x.id);setTitle(x.title);setBody(x.body);setCategory(x.category||"general");window.scrollTo({top:0,behavior:"smooth"});}},{label:"Delete announcement",destructive:true,onSelect:async()=>{if(await confirm("Delete this announcement?",{title:"Delete announcement",confirmLabel:"Delete"}))await remove("announcements",x.id);}}]}/>:null}</td></tr>)}</tbody></table></div>{!rows.length&&!loading&&<p>No announcements have been published.</p>}</section>}
  {section==="gallery"&&<MemberGalleryManager userId={userId} roles={roles}/>}
  {section==="finance"&&<section className={card}><h2>Campaigns & collections</h2><div className="member-management-table-wrap"><table className="member-management-table"><thead><tr><th>Campaign</th><th>Expected</th><th>Collected</th><th>Pending</th><th>Status</th><th className="member-action-cell">Actions</th></tr></thead><tbody>{rows.map(x=><tr key={x.id}><td><strong>{x.title}</strong><small style={{display:"block",color:"#A3B8AE"}}>{x.deadline||"No deadline"}</small></td><td>{x.expected} {x.currency}</td><td>{x.paid} {x.currency}</td><td>{x.pending} {x.currency}</td><td>{x.status}</td><td className="member-action-cell">{canWrite?<MemberActionMenu items={[{label:"Edit campaign",onSelect:()=>{setEditingContribution(false);setEditingCampaign(true);setEditId(x.id);setTitle(x.title);setBody(x.description||"");setAmount(String(x.amount_due||""));setCurrency(x.currency||"RWF");setDeadline(x.deadline||"");window.scrollTo({top:0,behavior:"smooth"});}},{label:"Send reminders",onSelect:async()=>{const unpaid=members.filter((contributor:Row)=>memberStatuses.find((status:Row)=>status.campaign_id===x.id&&status.contributor_id===contributor.id)?.status!=="paid"&&contributor.profile_id);const payload=unpaid.map((contributor:Row)=>({recipient_id:contributor.profile_id,title:"Contribution reminder: "+x.title,body:"Please review the contribution campaign deadline "+(x.deadline||"shown in your member portal")+".",kind:"contribution",related_table:"contribution_campaigns",related_id:x.id}));if(!payload.length){setNotice("There are no unpaid members for this campaign.");return;}const {error:ie}=await db.from("notifications").insert(payload);if(ie)setError(ie.message);else setNotice("Payment reminders sent to "+payload.length+" unpaid members.");}},{label:"Delete campaign",destructive:true,onSelect:async()=>{if(await confirm("Delete this campaign?",{title:"Delete campaign",confirmLabel:"Delete campaign"}))await remove("contribution_campaigns",x.id);}}]}/>:null}</td></tr>)}</tbody></table></div><h3 style={{marginTop:20}}>Member payment status</h3><div className="member-management-table-wrap"><table className="member-management-table"><thead><tr><th>Member</th><th>Campaign</th><th>Amount</th><th>Status</th><th className="member-action-cell">Actions</th></tr></thead><tbody>{rows.flatMap(campaign=>members.map(contributor=>{const st=memberStatuses.find(s=>s.campaign_id===campaign.id&&s.contributor_id===contributor.id);const status=st?.status||"unpaid";return <tr key={campaign.id+":"+contributor.id}><td>{contributor.full_name}</td><td>{campaign.title}</td><td>{Number(st?.amount_paid||0)} {campaign.currency}</td><td>{status==="paid"?"Paid":"Unpaid"}</td><td className="member-action-cell">{canWrite?<MemberActionMenu items={[{label:"Mark "+(status==="paid"?"Unpaid":"Paid"),onSelect:()=>void setContributionStatus(campaign.id,contributor.id,status==="paid"?"unpaid":"paid")},{label:"Edit record",onSelect:()=>{setEditId(campaign.id);setSelected(contributor.id);setAmount(String(st?.amount_paid||campaign.amount_due||""));setEditingCampaign(false);setEditingContribution(true);window.scrollTo({top:0,behavior:"smooth"});}},{label:"Send reminder",onSelect:async()=>{if(!contributor.profile_id){setError("This contributor has no linked profile.");return;}const {error:e}=await db.from("notifications").insert({recipient_id:contributor.profile_id,title:"Contribution reminder: "+campaign.title,body:"Please review your contribution status.",kind:"contribution",related_table:"contribution_campaigns",related_id:campaign.id});if(e)setError(e.message);else setNotice("Reminder sent.");}},{label:"Delete record",destructive:true,onSelect:async()=>{if(!(await confirm("Delete this contribution status record?",{title:"Delete contribution record",confirmLabel:"Delete record"})))return;const {error:e}=await db.from("contribution_member_status").delete().eq("campaign_id",campaign.id).eq("contributor_id",contributor.id);if(e)setError(e.message);else await refresh();}}]}/>:null}</td></tr>;}))}</tbody></table></div></section>}
  {section==="finance"&&canWrite&&<section className={card} style={{marginTop:16}}><h2>{selected?"Update member payment record":"Record a member payment"}</h2><label className="field-label">Campaign<CustomSelect value={editId} onChange={setEditId} placeholder="Choose campaign" searchable options={[{value:"",label:"Choose campaign"},...rows.map(x=>({value:x.id,label:x.title}))]}/></label><label className="field-label">Contributor<CustomSelect value={selected} onChange={setSelected} placeholder="Choose member" searchable options={[{value:"",label:"Choose member"},...members.map(x=>({value:x.id,label:x.full_name}))]}/></label><label className="field-label">Amount<input className={input} type="number" min="1" value={amount} onChange={e=>setAmount(e.target.value)}/></label><button className={btn} disabled={busy||!editId||!selected||!amount} onClick={async()=>{setBusy(true);try{if(editingContribution){const campaign=rows.find(x=>x.id===editId);const value=Number(amount);const {error:e}=await db.from("contribution_member_status").upsert({campaign_id:editId,contributor_id:selected,status:value>=Number(campaign?.amount_due||0)?"paid":"unpaid",amount_paid:value,updated_by:userId,updated_at:new Date().toISOString()},{onConflict:"campaign_id,contributor_id"});if(e)throw e;setNotice("Contribution record updated.");setEditingContribution(false);}else{const {error:e}=await db.from("contribution_payments").insert({campaign_id:editId,contributor_id:selected,amount:Number(amount),currency,recorded_by:userId});if(e)throw e;const [{data:history,error:he},{data:campaign,error:ce}]=await Promise.all([db.from("contribution_payments").select("amount").eq("campaign_id",editId).eq("contributor_id",selected),db.from("contribution_campaigns").select("amount_due").eq("id",editId).maybeSingle()]);if(he)throw he;if(ce)throw ce;const total=(history??[]).reduce((sum:number,p:Row)=>sum+Number(p.amount),0);const {error:se}=await db.from("contribution_member_status").upsert({campaign_id:editId,contributor_id:selected,status:total>=Number(campaign?.amount_due||0)?"paid":"unpaid",amount_paid:total,updated_by:userId,updated_at:new Date().toISOString()},{onConflict:"campaign_id,contributor_id"});if(se)throw se;setNotice("Payment recorded and member status updated.");}setAmount("");setSelected("");await refresh();}catch(e){setError(e instanceof Error?e.message:"Could not save the contribution record.");}finally{setBusy(false);}}}>{editingContribution?"Save changes":"Record payment"}</button></section>}
  {section==="events"&&<section className={card}><h2>Upcoming events</h2><div className="member-management-table-wrap"><table className="member-management-table"><thead><tr><th>Event</th><th>Date & Location</th><th>Dress Code / Logistics</th><th className="member-action-cell">Actions</th></tr></thead><tbody>{rows.map(x=><tr key={x.id}><td><div className="member-event-row">{x.cover_image_url&&<img src={x.cover_image_url.replace(/\.webp$/i,".thumb.webp")} alt={x.title+" poster"} width={164} height={120} loading="lazy" decoding="async"/>}<div><strong>{x.title}</strong><small>{x.description}</small></div></div></td><td>{new Date(x.starts_at).toLocaleString()}<small style={{display:"block",color:"#A3B8AE"}}>{x.location||"Venue TBC"}</small></td><td>{x.dress_code||"—"}<small style={{display:"block",color:"#A3B8AE"}}>{x.equipment_checklist||""}</small></td><td className="member-action-cell">{canWrite?<MemberActionMenu items={[{label:"Edit event",onSelect:()=>{setEditId(x.id);setTitle(x.title);setBody(x.description||"");setVenue(x.location||"");setDate(new Date(x.starts_at).toISOString().slice(0,10));setTime(new Date(x.starts_at).toTimeString().slice(0,5));setCategory(x.dress_code||"");setNotes(x.equipment_checklist||"");setEventImage(null);window.scrollTo({top:0,behavior:"smooth"});}},{label:"Delete event",destructive:true,onSelect:async()=>{if(await confirm("Delete this event?",{title:"Delete event",confirmLabel:"Delete event"}))await remove("events",x.id);}}]}/>:null}</td></tr>)}</tbody></table></div></section>}
  {section==="rules"&&<section className={card}><h2>Choir rules and bylaws</h2><div className="member-management-table-wrap"><table className="member-management-table"><thead><tr><th>Rule / Document</th><th>Details</th><th>File</th><th>Application</th><th className="member-action-cell">Actions</th></tr></thead><tbody>{rows.map(x=><tr key={x.id}><td><strong>{x.title}</strong></td><td>{x.body||"—"}</td><td>{x.pdf_path?<button className="button button-secondary" onClick={()=>void download("jericho-rules",x.pdf_path)}>Download PDF</button>:"—"}</td><td><span className={"member-status-pill "+(x.is_active?"is-active":"is-pending")}>{x.is_active?"Active":"Inactive"}</span></td><td className="member-action-cell">{canWrite?<MemberActionMenu items={[{label:"Edit rule",onSelect:()=>{setEditId(x.id);setTitle(x.title);setBody(x.body||"");setRuleActive(x.is_active!==false);setFile(null);window.scrollTo({top:0,behavior:"smooth"});}},{label:x.is_active?"Deactivate rule":"Activate rule",onSelect:async()=>{const {error:e}=await db.from("choir_rules").update({is_active:!x.is_active}).eq("id",x.id);if(e)setError(e.message);else{setNotice("Rule visibility updated.");await refresh();}}},{label:"Delete rule",destructive:true,onSelect:async()=>{if(await confirm("Delete this rule and its PDF?",{title:"Delete choir rule",confirmLabel:"Delete rule"}))await remove("choir_rules",x.id);}}]}/>:null}</td></tr>)}</tbody></table></div></section>}
  {loading&&<p>Loading {heading.toLowerCase()}…</p>}
  <ConfirmDialog dialog={confirmDialog} onResolve={resolveConfirm}/>
 </div></main>;
}
