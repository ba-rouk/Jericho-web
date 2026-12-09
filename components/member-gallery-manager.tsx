"use client";

import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {createClient} from "@/lib/supabase/client";
import MemberActionMenu from "@/components/member-action-menu";

type Row=Record<string,any>;
type Album={id:string;title:string;event_date:string|null;visibility:"public"|"members";cover_url:string|null;is_published:boolean;created_at:string;coverUrl:string|null};
type Photo={id:string;album_id:string;media_url:string;visibility:"public"|"members";sort_order:number;created_at:string;url:string|null};

const input="form-field";
const rolesCanManage=["manager","vice_chairperson","publicity_media"];

async function optimizePhoto(file:File):Promise<File>{
 if(file.size<850*1024)return file;
 try{
  const bitmap=await createImageBitmap(file);
  const scale=Math.min(1,2200/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement("canvas");
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const context=canvas.getContext("2d");if(!context){bitmap.close();return file;}
  context.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
  const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/jpeg",.84));
  return blob?new File([blob],file.name.replace(/\.[^.]+$/,"")+".jpg",{type:"image/jpeg",lastModified:Date.now()}):file;
 }catch{return file;}
}

export default function MemberGalleryManager({userId,roles}:{userId:string;roles:string[]}){
 const db=useMemo(()=>createClient() as any,[]);
 const canManage=roles.some(role=>rolesCanManage.includes(role));
 const [albums,setAlbums]=useState<Album[]>([]);
 const [photos,setPhotos]=useState<Photo[]>([]);
 const [selectedAlbumId,setSelectedAlbumId]=useState("");
 const [creatingAlbum,setCreatingAlbum]=useState(false);
 const [newTitle,setNewTitle]=useState("");
 const [newDate,setNewDate]=useState("");
 const [newVisibility,setNewVisibility]=useState<"public"|"members">("public");
 const [newCover,setNewCover]=useState<File|null>(null);
 const [files,setFiles]=useState<File[]>([]);
 const [urlText,setUrlText]=useState("");
 const [albumEditId,setAlbumEditId]=useState("");
 const [albumEditTitle,setAlbumEditTitle]=useState("");
 const [albumEditDate,setAlbumEditDate]=useState("");
 const [albumEditCover,setAlbumEditCover]=useState<File|null>(null);
 const [movePhotoId,setMovePhotoId]=useState("");
 const [moveAlbumId,setMoveAlbumId]=useState("");
 const [busy,setBusy]=useState(false);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const replaceInput=useRef<HTMLInputElement>(null);
 const [replacePhotoId,setReplacePhotoId]=useState("");
 const previews=useMemo(()=>files.map(file=>({file,url:URL.createObjectURL(file)})),[files]);
 useEffect(()=>()=>previews.forEach(item=>URL.revokeObjectURL(item.url)),[previews]);

 const activeAlbum=albums.find(album=>album.id===selectedAlbumId)??null;
 const albumPhotos=photos.filter(photo=>photo.album_id===selectedAlbumId);
 const getBucket=(visibility:string)=>visibility==="public"?"jericho-public-gallery":"jericho-member-gallery";

 const refresh=useCallback(async(preferredAlbumId?:string)=>{
  setLoading(true);setError("");
  try{
   const {data:albumRows,error:albumError}=await db.from("gallery_albums")
    .select("id,title,event_date,visibility,cover_url,is_published,created_at")
    .order("event_date",{ascending:false,nullsFirst:false}).order("created_at",{ascending:false});
   if(albumError)throw albumError;
   const {data:photoRows,error:photoError}=await db.from("gallery_photos")
    .select("id,album_id,media_url,visibility,sort_order,created_at")
    .order("sort_order",{ascending:true}).order("created_at",{ascending:true});
   if(photoError)throw photoError;
   const resolvedAlbums=(albumRows??[]).map((album:Row)=>({...album,coverUrl:null})) as Album[];
   const resolvedPhotos=await Promise.all((photoRows??[]).map(async(photo:Row)=>{
    const bucket=getBucket(photo.visibility);
    const url=photo.visibility==="public"
     ?db.storage.from(bucket).getPublicUrl(photo.media_url).data.publicUrl
     :(await db.storage.from(bucket).createSignedUrl(photo.media_url,3600)).data?.signedUrl??null;
    return {...photo,url} as Photo;
   }));
   for(const album of resolvedAlbums){
    if(album.cover_url){
     const bucket=getBucket(album.visibility);
     album.coverUrl=album.visibility==="public"
      ?db.storage.from(bucket).getPublicUrl(album.cover_url).data.publicUrl
      :(await db.storage.from(bucket).createSignedUrl(album.cover_url,3600)).data?.signedUrl??null;
    }else album.coverUrl=resolvedPhotos.find(photo=>photo.album_id===album.id)?.url??null;
   }
   setAlbums(resolvedAlbums);setPhotos(resolvedPhotos);
   setSelectedAlbumId(current=>{
    const wanted=preferredAlbumId||current;
    return resolvedAlbums.some(album=>album.id===wanted)?wanted:(resolvedAlbums[0]?.id||"");
   });
  }catch(e){setError(e instanceof Error?e.message:"Gallery data could not be loaded.");}
  finally{setLoading(false);}
 },[db]);
 useEffect(()=>{void refresh();},[refresh]);

 const uploadImage=async(albumId:string,visibility:"public"|"members",file:File,pathPrefix="photos")=>{
  const optimized=await optimizePhoto(file);
  const extension=optimized.type==="image/png"?"png":optimized.type==="image/webp"?"webp":optimized.type==="image/avif"?"avif":"jpg";
  const path=`albums/${albumId}/${pathPrefix}-${Date.now()}-${Math.random().toString(36).slice(2,8)}.${extension}`;
  const {error:uploadError}=await db.storage.from(getBucket(visibility)).upload(path,optimized,{upsert:false,contentType:optimized.type||"image/jpeg"});
  if(uploadError)throw uploadError;
  return path;
 };

 const createAlbum=async()=>{
  if(!newTitle.trim())throw new Error("Enter an album title.");
  const {data:album,error:insertError}=await db.from("gallery_albums").insert({
   title:newTitle.trim(),description:"",event_date:newDate||null,visibility:newVisibility,
   is_published:true,published_at:new Date().toISOString(),created_by:userId
  }).select("id").single();
  if(insertError)throw insertError;
  if(newCover){
   try{
    const coverPath=await uploadImage(album.id,newVisibility,newCover,"cover");
    const {error:updateError}=await db.from("gallery_albums").update({cover_url:coverPath}).eq("id",album.id);
    if(updateError)throw updateError;
   }catch(e){await db.from("gallery_albums").delete().eq("id",album.id);throw e;}
  }
  setNewTitle("");setNewDate("");setNewCover(null);setCreatingAlbum(false);
  setNotice("Album created.");await refresh(album.id);
  return album.id as string;
 };

 const uploadSelectedPhotos=async()=>{
  if(!canManage||busy)return;
  setBusy(true);setError("");setNotice("");
  try{
   const wasCreatingAlbum=creatingAlbum;
   const albumId=wasCreatingAlbum?await createAlbum():selectedAlbumId;
   if(!albumId)throw new Error("Select an album or create a new one first.");
   if(!files.length){if(wasCreatingAlbum){setNotice("Album created. You can add its photos at any time.");return;}throw new Error("Choose one or more images to upload.");}
   if(files.some(file=>!file.type.startsWith("image/")))throw new Error("Only image files are accepted.");
   if(files.some(file=>file.size>50*1024*1024))throw new Error("Each image must be 50 MB or smaller.");
   const targetAlbum=albums.find(album=>album.id===albumId);
   const visibility=wasCreatingAlbum?newVisibility:(targetAlbum?.visibility||"public");
   const hadAlbumCover=wasCreatingAlbum?Boolean(newCover):Boolean(targetAlbum?.cover_url);
   const firstOrder=photos.filter(photo=>photo.album_id===albumId).reduce((max,photo)=>Math.max(max,photo.sort_order),-1)+1;
   const uploaded:string[]=[];
   const errors:string[]=[];
   for(let start=0;start<files.length;start+=3){
    const batch=await Promise.allSettled(files.slice(start,start+3).map(file=>uploadImage(albumId,visibility,file)));
    for(const result of batch){if(result.status==="fulfilled")uploaded.push(result.value);else errors.push(result.reason instanceof Error?result.reason.message:"An image failed to upload.");}
   }
   if(uploaded.length){
    const rows=uploaded.map((path,index)=>({album_id:albumId,media_url:path,visibility,is_published:true,sort_order:firstOrder+index,uploaded_by:userId}));
    const {error:insertError}=await db.from("gallery_photos").insert(rows);
    if(insertError){await db.storage.from(getBucket(visibility)).remove(uploaded);throw insertError;}
    if(!hadAlbumCover)await db.from("gallery_albums").update({cover_url:uploaded[0]}).eq("id",albumId);
   }
   if(errors.length)throw new Error(`${uploaded.length} photos uploaded; ${errors.length} failed. ${errors[0]}`);
   setFiles([]);setNotice(`${uploaded.length} independent photo${uploaded.length===1?"":"s"} added to the album.`);
   setCreatingAlbum(false);await refresh(albumId);
  }catch(e){setError(e instanceof Error?e.message:"Photos could not be uploaded.");}
  finally{setBusy(false);}
 };

 const saveAlbumEdit=async()=>{
  if(!albumEditId||!albumEditTitle.trim())return;
  setBusy(true);setError("");
  try{
   const album=albums.find(item=>item.id===albumEditId);if(!album)throw new Error("Album not found.");
   const updates:Row={title:albumEditTitle.trim(),event_date:albumEditDate||null};
   let newCoverPath:string|null=null;
   if(albumEditCover){newCoverPath=await uploadImage(album.id,album.visibility,albumEditCover,"cover");updates.cover_url=newCoverPath;}
   const {error:updateError}=await db.from("gallery_albums").update(updates).eq("id",album.id);
   if(updateError){if(newCoverPath)await db.storage.from(getBucket(album.visibility)).remove([newCoverPath]);throw updateError;}
   if(newCoverPath&&album.cover_url)await db.storage.from(getBucket(album.visibility)).remove([album.cover_url]);
   setAlbumEditId("");setAlbumEditCover(null);setNotice("Album details updated.");await refresh(album.id);
  }catch(e){setError(e instanceof Error?e.message:"Album details could not be saved.");}
  finally{setBusy(false);}
 };

 const deleteAlbum=async(album:Album)=>{
  if(!confirm(`Delete "${album.title}" and all of its photos? This cannot be undone.`))return;
  setBusy(true);setError("");
  try{
   const {data:photoRows,error:photoError}=await db.from("gallery_photos").select("media_url,visibility").eq("album_id",album.id);
   if(photoError)throw photoError;
   const {data:legacyRows,error:legacyError}=await db.from("gallery_items").select("media_url,visibility").eq("album_id",album.id);
   if(legacyError)throw legacyError;
   for(const visibility of ["public","members"]){
    const bucket=getBucket(visibility);
    const paths=[...(photoRows??[]),...(legacyRows??[])].filter((row:Row)=>row.visibility===visibility).map((row:Row)=>row.media_url);
    if(album.cover_url&&album.visibility===visibility)paths.push(album.cover_url);
    const unique=[...new Set(paths)];
    if(unique.length){const {error:removeError}=await db.storage.from(bucket).remove(unique);if(removeError)throw removeError;}
   }
   const {error:legacyDeleteError}=await db.from("gallery_items").delete().eq("album_id",album.id);if(legacyDeleteError)throw legacyDeleteError;
   const {error:deleteError}=await db.from("gallery_albums").delete().eq("id",album.id);if(deleteError)throw deleteError;
   setNotice("Album and its photos were deleted.");setSelectedAlbumId("");await refresh();
  }catch(e){setError(e instanceof Error?e.message:"Album could not be deleted.");}
  finally{setBusy(false);}
 };

 const replacePhoto=async(file:File)=>{
  if(!replacePhotoId)return;
  setBusy(true);setError("");
  try{
   const photo=photos.find(item=>item.id===replacePhotoId);if(!photo)throw new Error("Photo not found.");
   const path=await uploadImage(photo.album_id,photo.visibility,file,"replacement");
   const {error:updateError}=await db.from("gallery_photos").update({media_url:path,updated_at:new Date().toISOString()}).eq("id",photo.id);
   if(updateError){await db.storage.from(getBucket(photo.visibility)).remove([path]);throw updateError;}
   const {error:legacyUpdateError}=await db.from("gallery_items").update({media_url:path}).eq("album_id",photo.album_id).eq("media_url",photo.media_url);
   if(legacyUpdateError)throw legacyUpdateError;
   const parent=albums.find(album=>album.id===photo.album_id);
   if(parent?.cover_url===photo.media_url)await db.from("gallery_albums").update({cover_url:path}).eq("id",parent.id);
   await db.storage.from(getBucket(photo.visibility)).remove([photo.media_url]);
   setNotice("Photo replaced.");await refresh(photo.album_id);
  }catch(e){setError(e instanceof Error?e.message:"Photo could not be replaced.");}
  finally{setBusy(false);setReplacePhotoId("");}
 };

 const deletePhoto=async(photo:Photo)=>{
  if(!confirm("Delete this photo from the album?"))return;
  setBusy(true);setError("");
  try{
   const {error:legacyDeleteError}=await db.from("gallery_items").delete().eq("album_id",photo.album_id).eq("media_url",photo.media_url);
   if(legacyDeleteError)throw legacyDeleteError;
   const {error:deleteError}=await db.from("gallery_photos").delete().eq("id",photo.id);
   if(deleteError)throw deleteError;
   const {error:removeError}=await db.storage.from(getBucket(photo.visibility)).remove([photo.media_url]);
   if(removeError)throw removeError;
   const parent=albums.find(album=>album.id===photo.album_id);
   if(parent?.cover_url===photo.media_url){
    const replacement=photos.find(item=>item.album_id===photo.album_id&&item.id!==photo.id);
    await db.from("gallery_albums").update({cover_url:replacement?.media_url||null}).eq("id",photo.album_id);
   }
   setNotice("Photo deleted.");await refresh(photo.album_id);
  }catch(e){setError(e instanceof Error?e.message:"Photo could not be deleted.");}
  finally{setBusy(false);}
 };

 const movePhoto=async()=>{
  if(!movePhotoId||!moveAlbumId)return;
  setBusy(true);setError("");
  try{
   const photo=photos.find(item=>item.id===movePhotoId);const target=albums.find(item=>item.id===moveAlbumId);
   if(!photo||!target)throw new Error("Select a valid destination album.");
   let nextPath=photo.media_url;
   if(target.visibility!==photo.visibility){
    const {data:blob,error:downloadError}=await db.storage.from(getBucket(photo.visibility)).download(photo.media_url);
    if(downloadError||!blob)throw downloadError||new Error("Photo could not be transferred.");
    nextPath=await uploadImage(target.id,target.visibility,new File([blob],"moved-photo.jpg",{type:blob.type||"image/jpeg"}),"moved");
   }
   const lastOrder=photos.filter(item=>item.album_id===target.id).reduce((max,item)=>Math.max(max,item.sort_order),-1)+1;
   const {error:updateError}=await db.from("gallery_photos").update({album_id:target.id,visibility:target.visibility,media_url:nextPath,sort_order:lastOrder,updated_at:new Date().toISOString()}).eq("id",photo.id);
   if(updateError){if(nextPath!==photo.media_url)await db.storage.from(getBucket(target.visibility)).remove([nextPath]);throw updateError;}
   const {error:legacyMoveError}=await db.from("gallery_items").update({album_id:target.id,media_url:nextPath,visibility:target.visibility,sort_order:lastOrder}).eq("album_id",photo.album_id).eq("media_url",photo.media_url);
   if(legacyMoveError)throw legacyMoveError;
   if(nextPath!==photo.media_url)await db.storage.from(getBucket(photo.visibility)).remove([photo.media_url]);
   const sourceAlbum=albums.find(album=>album.id===photo.album_id);
   if(sourceAlbum?.cover_url===photo.media_url){const replacement=photos.find(item=>item.album_id===photo.album_id&&item.id!==photo.id);await db.from("gallery_albums").update({cover_url:replacement?.media_url||null}).eq("id",photo.album_id);}
   if(!target.cover_url)await db.from("gallery_albums").update({cover_url:nextPath}).eq("id",target.id);
   setMovePhotoId("");setMoveAlbumId("");setNotice("Photo moved to the selected album.");await refresh(target.id);
  }catch(e){setError(e instanceof Error?e.message:"Photo could not be moved.");}
  finally{setBusy(false);}
 };

 const importUrls=async()=>{
  if(!selectedAlbumId)return setError("Select an album before importing image URLs.");
  const urls=urlText.split(/\r?\n/).map(url=>url.trim()).filter(Boolean);
  if(!urls.length)return setError("Paste one direct image URL per line.");
  setBusy(true);setError("");setNotice("");
  try{
   const response=await fetch("/api/member/gallery/import-urls",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({albumId:selectedAlbumId,urls})});
   const result=await response.json();
   if(!response.ok)throw new Error(result.error||"The image URLs could not be imported.");
   setUrlText("");setNotice(`${result.uploaded} image${result.uploaded===1?"":"s"} imported.${result.failed? ` ${result.failed} failed.`:""}`);
   await refresh(selectedAlbumId);
  }catch(e){setError(e instanceof Error?e.message:"URL import failed.");}
  finally{setBusy(false);}
 };

 const beginAlbumEdit=(album:Album)=>{
  setAlbumEditId(album.id);setAlbumEditTitle(album.title);setAlbumEditDate(album.event_date||"");setAlbumEditCover(null);
 };

 return <section className="member-gallery-manager">
  {error&&<p className="auth-error" role="alert">{error}</p>}{notice&&<p className="profile-status" role="status">{notice}</p>}
  {canManage&&<div className="member-gallery-upload-panel">
   <div className="member-gallery-panel-head"><div><span className="eyebrow">GALLERY STUDIO</span><h2>Add photographs</h2><p>Each uploaded image is stored as an independent photo in its album.</p></div></div>
   <div className="member-gallery-album-choice">
    <label className="field-label">Album<select className={input} value={creatingAlbum?"new":selectedAlbumId} onChange={event=>{if(event.target.value==="new"){setCreatingAlbum(true);}else{setCreatingAlbum(false);setSelectedAlbumId(event.target.value);}}}><option value="">Select an existing album</option>{albums.map(album=><option key={album.id} value={album.id}>{album.title}</option>)}<option value="new">＋ Create new album</option></select></label>
   </div>
   {creatingAlbum&&<div className="member-gallery-create-fields">
    <label className="field-label">Album title<input className={input} value={newTitle} onChange={event=>setNewTitle(event.target.value)} placeholder="Album title"/></label>
    <label className="field-label">Event date<input className={input} type="date" value={newDate} onChange={event=>setNewDate(event.target.value)}/></label>
    <label className="field-label">Album visibility<select className={input} value={newVisibility} onChange={event=>setNewVisibility(event.target.value as "public"|"members")}><option value="public">Public</option><option value="members">Members only</option></select></label>
    <label className="field-label">Album cover image<input className={input} type="file" accept="image/*" onChange={event=>setNewCover(event.target.files?.[0]||null)}/></label>
   </div>}
   <p className="member-gallery-upload-hint">Select an album, then add as many images as you need. Large files are optimized before upload to make publishing faster.</p>
   <label className="field-label">Choose photos<input className={input} type="file" accept="image/*" multiple onChange={event=>setFiles(Array.from(event.target.files||[]))}/></label>
   {previews.length>0&&<div className="member-gallery-upload-previews">{previews.map((item,index)=><div key={item.url}><img src={item.url} alt={item.file.name}/><span>{index+1}. {item.file.name}</span><button type="button" onClick={()=>setFiles(current=>current.filter((_,i)=>i!==index))}>Remove</button></div>)}</div>}
   {creatingAlbum&&<button type="button" className="button button-secondary" disabled={busy} onClick={async()=>{setBusy(true);setError("");try{await createAlbum();setNotice("Album created. You can add photos whenever they are ready.");}catch(e){setError(e instanceof Error?e.message:"Album could not be created.");}finally{setBusy(false);}}}>Create album without photos</button>}
   <button type="button" className="button button-primary" disabled={busy} onClick={()=>void uploadSelectedPhotos()}>{busy?"Uploading…":"Upload photos to album"}</button>
   {!creatingAlbum&&<div className="member-gallery-url-import"><label className="field-label">Import direct image URLs (one per line)<textarea className={input} rows={3} value={urlText} onChange={event=>setUrlText(event.target.value)} placeholder={"https://.../concert-photo-01.jpg\nhttps://.../concert-photo-02.jpg"}/></label><button type="button" className="button button-secondary" disabled={busy||!urlText.trim()} onClick={()=>void importUrls()}>{busy?"Importing…":"Import image URLs"}</button><small>Use direct public image-file links, not the Pixieset album-page URL. Imported images are copied into Jericho storage.</small></div>}
  </div>}

  <div className="member-gallery-album-toolbar">
   <div><span className="eyebrow">ALBUMS</span><h2>Manage gallery</h2></div>
   <label className="member-gallery-album-picker"><span className="sr-only">Select album</span><select className={input} value={selectedAlbumId} onChange={event=>setSelectedAlbumId(event.target.value)}><option value="">Choose an album</option>{albums.map(album=><option key={album.id} value={album.id}>{album.title}</option>)}</select></label>
   {canManage&&activeAlbum&&<MemberActionMenu items={[{label:"Edit album",onSelect:()=>beginAlbumEdit(activeAlbum)},{label:"Delete album and photos",destructive:true,onSelect:()=>void deleteAlbum(activeAlbum)}]}/>}
  </div>

  {albumEditId&&<div className="member-gallery-edit-panel"><h3>Edit album</h3><label className="field-label">Album title<input className={input} value={albumEditTitle} onChange={event=>setAlbumEditTitle(event.target.value)}/></label><label className="field-label">Event date<input className={input} type="date" value={albumEditDate} onChange={event=>setAlbumEditDate(event.target.value)}/></label><label className="field-label">Replace cover image<input className={input} type="file" accept="image/*" onChange={event=>setAlbumEditCover(event.target.files?.[0]||null)}/></label><div className="manager-actions"><button className="button button-primary" type="button" disabled={busy} onClick={()=>void saveAlbumEdit()}>Save album</button><button className="button button-secondary" type="button" onClick={()=>setAlbumEditId("")}>Cancel</button></div></div>}

  {activeAlbum&&<div className="member-gallery-selected-album">
   <div className="member-gallery-selected-heading">{activeAlbum.coverUrl?<img src={activeAlbum.coverUrl} alt=""/>:<div className="member-gallery-cover-empty">✦</div>}<div><span className="eyebrow">{activeAlbum.visibility==="public"?"PUBLIC ALBUM":"MEMBERS ALBUM"}</span><h3>{activeAlbum.title}</h3><p>{activeAlbum.event_date?new Date(activeAlbum.event_date+"T00:00:00").toLocaleDateString():"No event date"} · {albumPhotos.length} photos</p></div></div>
   {albumPhotos.length?<div className="member-gallery-photo-grid">{albumPhotos.map(photo=><article className="member-gallery-photo-card" key={photo.id}>{photo.url&&<img src={photo.url} alt={activeAlbum.title+" photo"}/> }{canManage&&<div className="member-gallery-photo-menu"><MemberActionMenu items={[{label:"Replace image",onSelect:()=>{setReplacePhotoId(photo.id);replaceInput.current?.click();}},{label:"Move to another album",onSelect:()=>{setMovePhotoId(photo.id);setMoveAlbumId(albums.find(album=>album.id!==photo.album_id)?.id||"");}},{label:"Delete photo",destructive:true,onSelect:()=>void deletePhoto(photo)}]}/></div>}</article>)}</div>:<div className="member-gallery-no-photos"><h3>No individual photos in this album yet.</h3><p>Use the uploader above to add multiple photos together.</p></div>}
  </div>}
  {!albums.length&&!loading&&<div className="member-gallery-no-photos"><h3>No albums yet.</h3><p>Create the first album to start building the choir gallery.</p></div>}
  {loading&&<p>Loading gallery albums…</p>}

  <input ref={replaceInput} type="file" accept="image/*" hidden onChange={event=>{const file=event.target.files?.[0];if(file)void replacePhoto(file);event.currentTarget.value="";}}/>
  {movePhotoId&&<div className="member-management-modal-backdrop" role="presentation" onClick={event=>{if(event.target===event.currentTarget)setMovePhotoId("");}}><div className="member-management-form member-management-modal" role="dialog" aria-modal="true" aria-label="Move photo to another album"><h3>Move photo</h3><label className="field-label">Destination album<select className={input} value={moveAlbumId} onChange={event=>setMoveAlbumId(event.target.value)}>{albums.filter(album=>album.id!==photos.find(photo=>photo.id===movePhotoId)?.album_id).map(album=><option key={album.id} value={album.id}>{album.title}</option>)}</select></label><div className="manager-actions"><button type="button" className="button button-primary" disabled={busy||!moveAlbumId} onClick={()=>void movePhoto()}>Move photo</button><button type="button" className="button button-secondary" onClick={()=>setMovePhotoId("")}>Cancel</button></div></div></div>}
 </section>;

}
