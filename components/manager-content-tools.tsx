"use client";

import {useEffect,useMemo,useState,type FormEvent} from "react";
import {createClient} from "@/lib/supabase/client";
import CustomSelect from "@/components/custom-select";
import CustomDatePicker from "@/components/custom-date-picker";
import CustomTimePicker from "@/components/custom-time-picker";
import {uploadOptimizedImage,thumbnailPathFor} from "@/lib/image-upload-client";

type Album={id:string;title:string;description:string;visibility:"public"|"members";is_published:boolean;created_at:string};
type GalleryItem={id:string;album_id:string|null;title:string|null;caption:string;media_url:string;visibility:"public"|"members";created_at:string;imageUrl?:string;thumbnailUrl?:string};
type EventRow={id:string;title:string;description:string;location:string|null;starts_at:string;ends_at:string|null;visibility:"public"|"members";status:string;cover_image_url:string|null};

const inputStyle={width:"100%",padding:"12px 14px",borderRadius:12,border:"1px solid var(--line, rgba(255,255,255,.14))",background:"var(--surface, rgba(255,255,255,.04))",color:"inherit",font:"inherit"};
const labelStyle={display:"grid",gap:7,fontSize:13,fontWeight:600 as const};
const buttonStyle={border:0,borderRadius:12,padding:"11px 16px",fontWeight:700 as const,cursor:"pointer",background:"var(--accent, #10b981)",color:"#07130f"};

export default function ManagerContentTools({userId,section}:{userId:string;section:"gallery"|"events"}){
 const supabase=useMemo(()=>createClient(),[]);
 const [albums,setAlbums]=useState<Album[]>([]);
 const [items,setItems]=useState<GalleryItem[]>([]);
 const [events,setEvents]=useState<EventRow[]>([]);
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const [error,setError]=useState("");
 const [albumTitle,setAlbumTitle]=useState("");
 const [albumDescription,setAlbumDescription]=useState("");
 const [albumVisibility,setAlbumVisibility]=useState<"public"|"members">("public");
 const [selectedAlbum,setSelectedAlbum]=useState("");
 const [galleryFile,setGalleryFile]=useState<File|null>(null);
 const [galleryCaption,setGalleryCaption]=useState("");
 const [galleryTitle,setGalleryTitle]=useState("");
 const [eventTitle,setEventTitle]=useState("");
 const [eventDescription,setEventDescription]=useState("");
 const [eventLocation,setEventLocation]=useState("");
 const [eventStart,setEventStart]=useState("");
 const [eventEnd,setEventEnd]=useState("");
 const [eventFile,setEventFile]=useState<File|null>(null);

 async function refresh(){
  setLoading(true);
  if(section==="gallery"){
   const [{data:a,error:ae},{data:i,error:ie}]=await Promise.all([
    supabase.from("gallery_albums").select("id,title,description,visibility,is_published,created_at").order("created_at",{ascending:false}),
    supabase.from("gallery_items").select("id,album_id,title,caption,media_url,visibility,created_at").order("created_at",{ascending:false})
   ]);
   if(ae||ie)setError(ae?.message||ie?.message||"Could not load gallery.");
   const albumRows=(a??[]) as Album[];
   const itemRows=(i??[]) as GalleryItem[];
   const resolved=await Promise.all(itemRows.map(async item=>{
    const bucket=item.visibility==="public"?"jericho-public-gallery":"jericho-member-gallery";
    const imageUrl=item.visibility==="public"
      ? supabase.storage.from(bucket).getPublicUrl(item.media_url).data.publicUrl
      : (await supabase.storage.from(bucket).createSignedUrl(item.media_url,3600)).data?.signedUrl;
    const thumbPath=thumbnailPathFor(item.media_url);
    const thumbnailUrl=item.visibility==="public"
      ?supabase.storage.from(bucket).getPublicUrl(thumbPath).data.publicUrl
      :(await supabase.storage.from(bucket).createSignedUrl(thumbPath,3600)).data?.signedUrl||imageUrl;
    return {...item,imageUrl,thumbnailUrl:thumbnailUrl||imageUrl};
   }));
   setAlbums(albumRows);setItems(resolved);
   if(!selectedAlbum&&albumRows[0])setSelectedAlbum(albumRows[0].id);
  }else{
   const {data,error:loadError}=await supabase.from("events").select("id,title,description,location,starts_at,ends_at,visibility,status,cover_image_url").order("starts_at",{ascending:false});
   if(loadError)setError(loadError.message);
   setEvents((data??[]) as EventRow[]);
  }
  setLoading(false);
 }
 useEffect(()=>{void refresh();},[section]);

 const uploadImage=async(file:File,bucket:"jericho-public-gallery"|"jericho-member-gallery",folder:string)=>{
  if(file.size>50*1024*1024)throw new Error("Images must be 50 MB or smaller.");
  const optimized=await uploadOptimizedImage(file,bucket,folder);
  return optimized.path;
 };

 const createAlbum=async(e:FormEvent)=>{
  e.preventDefault();if(busy)return;
  setBusy(true);setError("");setMessage("");
  const {data,error:insertError}=await supabase.from("gallery_albums").insert({
   title:albumTitle.trim(),description:albumDescription.trim(),visibility:albumVisibility,
   is_published:true,published_at:new Date().toISOString(),created_by:userId
  }).select("id").single();
  if(insertError){setError(insertError.message);setBusy(false);return;}
  setAlbumTitle("");setAlbumDescription("");setSelectedAlbum(data.id);
  setMessage("Album published. You can now add photos to it.");
  await refresh();setSelectedAlbum(data.id);setBusy(false);
 };

 const uploadGalleryItem=async(e:FormEvent)=>{
  e.preventDefault();if(busy||!galleryFile||!selectedAlbum)return;
  setBusy(true);setError("");setMessage("");
  const album=albums.find(a=>a.id===selectedAlbum);
  if(!album){setError("Choose an album first.");setBusy(false);return;}
  try{
   const bucket=album.visibility==="public"?"jericho-public-gallery":"jericho-member-gallery";
   const path=await uploadImage(galleryFile,bucket,"gallery");
   const {data:insertedItem,error:insertError}=await supabase.from("gallery_items").insert({
    album_id:album.id,title:galleryTitle.trim()||null,caption:galleryCaption.trim(),media_url:path,
    media_type:"image",visibility:album.visibility,is_published:true,uploaded_by:userId
   }).select("id").single();
   if(insertError)throw insertError;
   if(insertedItem?.id)void fetch("/api/member/push/dispatch",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({kind:"media",relatedTable:"gallery_items",relatedId:insertedItem.id})}).catch(()=>{});
   setGalleryFile(null);setGalleryTitle("");setGalleryCaption("");
   setMessage("Photo uploaded and added to the selected album.");await refresh();
  }catch(err){setError(err instanceof Error?err.message:"Photo upload failed.");}
  setBusy(false);
 };

 const createEvent=async(e:FormEvent)=>{
  e.preventDefault();if(busy)return;
  setBusy(true);setError("");setMessage("");
  try{
   let coverUrl:string|null=null;
   if(eventFile){
    if(eventFile.size>50*1024*1024)throw new Error("Images must be 50 MB or smaller.");
    const uploaded=await uploadOptimizedImage(eventFile,"jericho-event-covers","events");
    coverUrl=supabase.storage.from("jericho-event-covers").getPublicUrl(uploaded.path).data.publicUrl;
   }
   const {data,error:insertError}=await supabase.from("events").insert({
    title:eventTitle.trim(),description:eventDescription.trim(),location:eventLocation.trim()||null,
    starts_at:new Date(eventStart).toISOString(),ends_at:eventEnd?new Date(eventEnd).toISOString():null,
    visibility:"public",status:"published",cover_image_url:coverUrl,created_by:userId,updated_by:userId
   }).select("id").single();
   if(insertError)throw insertError;
   if(data?.id)void fetch("/api/member/push/dispatch",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({kind:"event",relatedId:data.id})}).catch(()=>{});
   setEventTitle("");setEventDescription("");setEventLocation("");setEventStart("");setEventEnd("");setEventFile(null);
   setMessage("Event published. Members have been notified automatically.");
   await refresh();
  }catch(err){setError(err instanceof Error?err.message:"Event could not be published.");}
  setBusy(false);
 };



 return <div className="manager-content-tools">
  {section==="gallery"?<>
   <section className="dashboard-card manager-tool-card">
    <span className="eyebrow">GALLERY MANAGEMENT</span><h2>Create a photo album</h2>
    <form onSubmit={createAlbum} className="manager-tool-form">
     <label style={labelStyle}>Album title<input required maxLength={100} value={albumTitle} onChange={e=>setAlbumTitle(e.target.value)} style={inputStyle} placeholder="e.g. Christmas concert 2026"/></label>
     <label style={labelStyle}>Description<textarea value={albumDescription} onChange={e=>setAlbumDescription(e.target.value)} maxLength={500} rows={3} style={inputStyle} placeholder="Describe the memories in this album"/></label>
     <label style={labelStyle}>Who can view it<CustomSelect value={albumVisibility} onChange={value=>setAlbumVisibility(value as "public"|"members")} options={[{value:"public",label:"Everyone (public website)"},{value:"members",label:"Approved members only"}]}/></label>
     <button type="submit" disabled={busy||!albumTitle.trim()} style={buttonStyle}>{busy?"Saving…":"Create and publish album"}</button>
    </form>
   </section>
   <section className="dashboard-card manager-tool-card">
    <span className="eyebrow">UPLOAD PHOTOS</span><h2>Add a photo and description</h2>
    <form onSubmit={uploadGalleryItem} className="manager-tool-form">
     <label style={labelStyle}>Album<CustomSelect value={selectedAlbum} onChange={setSelectedAlbum} placeholder="Choose an album" searchable options={[{value:"",label:"Choose an album"},...albums.map(album=>({value:album.id,label:album.title+" · "+album.visibility}))]}/></label>
     <label style={labelStyle}>Photo<input required type="file" onChange={e=>setGalleryFile(e.target.files?.[0]??null)} style={inputStyle}/></label>
     <label style={labelStyle}>Photo title<input value={galleryTitle} onChange={e=>setGalleryTitle(e.target.value)} maxLength={100} style={inputStyle} placeholder="Optional title"/></label>
     <label style={labelStyle}>Photo description<textarea value={galleryCaption} onChange={e=>setGalleryCaption(e.target.value)} rows={3} maxLength={500} style={inputStyle} placeholder="Add context or a caption"/></label>
     <button type="submit" disabled={busy||!galleryFile||!selectedAlbum} style={buttonStyle}>{busy?"Uploading…":"Upload photo"}</button>
    </form>
   </section>
   <section className="dashboard-card manager-tool-card"><h2>Published albums and photos</h2>
    {loading?<p>Loading gallery…</p>:albums.length?albums.map(album=><div className="manager-album-row" key={album.id}><div><strong>{album.title}</strong><p>{album.description||"No description"} · {album.visibility==="public"?"Public":"Members only"}</p><small>{items.filter(item=>item.album_id===album.id).length} photos</small></div></div>):<p>No albums yet. Create your first album above.</p>}
    <div className="manager-gallery-grid">{items.map(item=><article key={item.id} className="manager-gallery-item">{item.imageUrl&&<img src={item.thumbnailUrl||item.imageUrl} alt={item.title||item.caption||"Choir gallery photo"} width={320} height={320} loading="lazy" decoding="async"/>}<strong>{item.title||"Choir memory"}</strong><p>{item.caption}</p></article>)}</div>
   </section>
  </>:<>
   <section className="dashboard-card manager-tool-card"><span className="eyebrow">EVENT MANAGEMENT</span><h2>Publish a new event</h2>
    <form onSubmit={createEvent} className="manager-tool-form">
     <label style={labelStyle}>Event name<input required maxLength={120} value={eventTitle} onChange={e=>setEventTitle(e.target.value)} style={inputStyle} placeholder="e.g. Annual choir concert"/></label>
     <label style={labelStyle}>Description<textarea required rows={4} maxLength={1500} value={eventDescription} onChange={e=>setEventDescription(e.target.value)} style={inputStyle} placeholder="What should members and visitors know?"/></label>
     <label style={labelStyle}>Location<input value={eventLocation} onChange={e=>setEventLocation(e.target.value)} maxLength={200} style={inputStyle} placeholder="Venue or meeting point"/></label>
     <label style={labelStyle}>Event date<CustomDatePicker theme="member" required value={eventStart.slice(0,10)} onChange={date=>setEventStart(date?date+"T"+(eventStart.slice(11,16)||"18:00"):"")} placeholder="Choose event date"/></label><label style={labelStyle}>Event time<CustomTimePicker theme="member" value={eventStart.slice(11,16)} onChange={time=>setEventStart(time&&eventStart.slice(0,10)?eventStart.slice(0,10)+"T"+time:"")} placeholder="Choose event time"/></label>
     <label style={labelStyle}>End date (optional)<CustomDatePicker theme="member" value={eventEnd.slice(0,10)} min={eventStart.slice(0,10)||undefined} onChange={date=>setEventEnd(date?date+"T"+(eventEnd.slice(11,16)||"18:00"):"")} placeholder="Choose end date"/></label><label style={labelStyle}>End time (optional)<CustomTimePicker theme="member" value={eventEnd.slice(11,16)} onChange={time=>setEventEnd(time&&eventEnd.slice(0,10)?eventEnd.slice(0,10)+"T"+time:"")} placeholder="Choose end time"/></label>
     <label style={labelStyle}>Event picture<input type="file" onChange={e=>setEventFile(e.target.files?.[0]??null)} style={inputStyle}/></label>
     <button type="submit" disabled={busy||!eventTitle.trim()||!eventStart||!eventDescription.trim()} style={buttonStyle}>{busy?"Publishing…":"Publish event"}</button>
    </form>
   </section>
   <section className="dashboard-card manager-tool-card"><h2>Events and member notifications</h2>
    {loading?<p>Loading events…</p>:events.length?events.map(event=><article className="manager-event-row" key={event.id}>{event.cover_image_url&&<img src={event.cover_image_url.replace(/\.webp$/i,".thumb.webp")} alt={event.title} width={640} height={400} loading="lazy" decoding="async"/>}<div className="manager-event-copy"><strong>{event.title}</strong><p>{event.description}</p><small>{new Date(event.starts_at).toLocaleString()} · {event.location||"Location to be announced"} · {event.status}</small></div><div className="manager-event-actions"><span className={event.status==="published"?"manager-status-published":"manager-status-draft"}>{event.status}</span></div></article>):<p>No events have been created yet.</p>}
   </section>
  </>}
  {error&&<p role="alert" className="member-chat-error">{error}</p>}
  {message&&<p role="status" className="manager-tool-success">{message}</p>}
 </div>;
}
