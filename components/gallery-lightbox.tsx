"use client";

import {useEffect,useMemo,useRef,useState} from "react";
import {getGallerySwipeDelta,getNextGalleryPhotoIndex} from "@/lib/gallery-viewer";

export type GalleryLightboxPhoto={id:string;url:string;alt?:string};

type Props={
 photos:GalleryLightboxPhoto[];
 initialIndex:number;
 title:string;
 favoriteScope:string;
 onClose:()=>void;
};

function favoriteStorageKey(scope:string){return "jericho:gallery-favorites:"+scope;}

export default function GalleryLightbox({photos,initialIndex,title,favoriteScope,onClose}:Props){
 const [index,setIndex]=useState(()=>getNextGalleryPhotoIndex(initialIndex,0,photos.length));
 const [favorites,setFavorites]=useState<string[]>([]);
 const [favoritesReady,setFavoritesReady]=useState(false);
 const [notice,setNotice]=useState("");
 const touchStartX=useRef<number|null>(null);
 const current=photos[index]??null;
 const favoriteIds=useMemo(()=>new Set(favorites),[favorites]);
 const isFavorite=Boolean(current&&favoriteIds.has(current.id));

 useEffect(()=>{
  try{
   const stored=window.localStorage.getItem(favoriteStorageKey(favoriteScope));
   const parsed=stored?JSON.parse(stored):[];
   if(Array.isArray(parsed))setFavorites(parsed.filter((value):value is string=>typeof value==="string"));
  }catch{setFavorites([]);}
  finally{setFavoritesReady(true);}
 },[favoriteScope]);

 useEffect(()=>{
  if(!favoritesReady)return;
  try{window.localStorage.setItem(favoriteStorageKey(favoriteScope),JSON.stringify(favorites));}catch{}
 },[favorites,favoritesReady,favoriteScope]);

 useEffect(()=>{
  const previous=document.body.style.overflow;
  document.body.style.overflow="hidden";
  const onKey=(event:KeyboardEvent)=>{
   if(event.key==="Escape"){event.preventDefault();onClose();}
   else if(event.key==="ArrowRight"){event.preventDefault();setIndex(current=>getNextGalleryPhotoIndex(current,1,photos.length));}
   else if(event.key==="ArrowLeft"){event.preventDefault();setIndex(current=>getNextGalleryPhotoIndex(current,-1,photos.length));}
  };
  window.addEventListener("keydown",onKey);
  return()=>{document.body.style.overflow=previous;window.removeEventListener("keydown",onKey);};
 },[onClose,photos.length]);

 const toggleFavorite=()=>{
  if(!current)return;
  setFavorites(values=>values.includes(current.id)?values.filter(value=>value!==current.id):[...values,current.id]);
 };
 const download=async()=>{
  if(!current)return;
  try{
   const response=await fetch(current.url);
   if(!response.ok)throw new Error("Image download failed.");
   const blob=await response.blob();
   const objectUrl=URL.createObjectURL(blob);
   const anchor=document.createElement("a");
   anchor.href=objectUrl;
   const extension=blob.type.split("/")[1]?.replace("jpeg","jpg")||"jpg";
   anchor.download=(title||"jericho-gallery").toLowerCase().replace(/[^a-z0-9]+/g,"-")+"-"+(index+1)+"."+extension;
   document.body.appendChild(anchor);anchor.click();anchor.remove();
   window.setTimeout(()=>URL.revokeObjectURL(objectUrl),1000);
  }catch{
   window.open(current.url,"_blank","noopener,noreferrer");
   setNotice("Opened the original image. Use your browser's download action to save it.");
  }
 };
 const share=async()=>{
  if(!current)return;
  try{
   if(navigator.share)await navigator.share({title:title||"Jericho Breakers gallery",text:current.alt||title,url:current.url});
   else if(navigator.clipboard?.writeText){
    await navigator.clipboard.writeText(current.url);
    setNotice("Photo link copied.");
   }else{
    setNotice("Sharing is unavailable in this browser.");
   }
  }catch(error){
   if(error instanceof Error&&error.name!=="AbortError")setNotice("The photo link could not be shared.");
  }
 };
 const swipeEnd=(endX:number)=>{
  if(touchStartX.current===null)return;
  const delta=getGallerySwipeDelta(touchStartX.current,endX);
  touchStartX.current=null;
  if(delta!==0)setIndex(value=>getNextGalleryPhotoIndex(value,delta,photos.length));
 };

 if(!current)return null;
 return <div className="gallery-lightbox" role="dialog" aria-modal="true" aria-label="Full-screen photo viewer" onClick={event=>{if(event.target===event.currentTarget)onClose();}}>
  <header className="gallery-lightbox-header">
   <button className="gallery-lightbox-icon back" type="button" onClick={onClose} aria-label="Back / close photo viewer"><span aria-hidden="true">←</span><small>Back</small></button>
   <div className="gallery-lightbox-actions">
    <button className={isFavorite?"is-favorite":""} type="button" onClick={toggleFavorite} aria-label={isFavorite?"Remove favorite":"Add favorite"} aria-pressed={isFavorite}><span aria-hidden="true">{isFavorite?"♥":"♡"}</span></button>
    <button type="button" onClick={()=>void download()} aria-label="Download photo"><span aria-hidden="true">↓</span></button>
    <button type="button" onClick={()=>void share()} aria-label="Share photo"><span aria-hidden="true">↪</span></button>
   </div>
  </header>
  <div className="gallery-lightbox-stage" onTouchStart={event=>{touchStartX.current=event.changedTouches[0]?.clientX??null;}} onTouchEnd={event=>swipeEnd(event.changedTouches[0]?.clientX??0)}>
   <button className="gallery-lightbox-arrow prev" type="button" onClick={()=>setIndex(value=>getNextGalleryPhotoIndex(value,-1,photos.length))} disabled={index<=0} aria-label="Previous photo">‹</button>
   <img className="gallery-lightbox-image" src={current.url} alt={current.alt||title||"Gallery photograph"} width={1600} height={1200} loading="eager" decoding="async" draggable={false}/>
   <button className="gallery-lightbox-arrow next" type="button" onClick={()=>setIndex(value=>getNextGalleryPhotoIndex(value,1,photos.length))} disabled={index>=photos.length-1} aria-label="Next photo">›</button>
  </div>
  <div className="gallery-lightbox-footer"><span>{title}</span><small>{index+1} / {photos.length}</small></div>
  {notice&&<div className="gallery-lightbox-notice" role="status">{notice}<button type="button" onClick={()=>setNotice("")} aria-label="Dismiss message">×</button></div>}
 </div>;
}
