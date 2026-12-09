"use client";

import {useCallback,useEffect,useMemo,useRef,useState} from "react";

type Photo={id:string;url:string;alt?:string};
export type PublicAlbum={id:string;title:string;event_date:string|null;published_at:string|null;created_at:string;coverUrl:string|null;photos:Photo[]};

function ordinalDay(day:number){const mod100=day%100;if(mod100>=11&&mod100<=13)return day+"TH";switch(day%10){case 1:return day+"ST";case 2:return day+"ND";case 3:return day+"RD";default:return day+"TH";}}
function albumDate(album:PublicAlbum){
 const raw=album.event_date||album.published_at||album.created_at;
 if(!raw)return "JERICHO BREAKERS";
 const date=new Date(raw+"");
 if(Number.isNaN(date.getTime()))return "JERICHO BREAKERS";
 return `${date.toLocaleString("en-US",{month:"long"}).toUpperCase()} ${ordinalDay(date.getDate())}, ${date.getFullYear()}`;
}

export default function PublicAlbumGallery({albums}:{albums:PublicAlbum[]}){
 const heroTrack=useRef<HTMLDivElement>(null);
 const didReadAlbumLink=useRef(false);
 const [activeIndex,setActiveIndex]=useState(0);
 const [lightboxIndex,setLightboxIndex]=useState<number|null>(null);
 const [favorites,setFavorites]=useState<string[]>([]);
 const [shareNotice,setShareNotice]=useState("");
 const activeAlbum=albums[activeIndex]??null;
 const photos=activeAlbum?.photos??[];
 const currentPhoto=lightboxIndex===null?null:photos[lightboxIndex];

 const moveHero=useCallback((index:number)=>{
  const next=Math.max(0,Math.min(albums.length-1,index));
  heroTrack.current?.scrollTo({left:next*(heroTrack.current?.clientWidth||1),behavior:"smooth"});
  setActiveIndex(next);
 },[albums.length]);
 const onHeroScroll=useCallback(()=>{
  const node=heroTrack.current;if(!node)return;
  setActiveIndex(Math.max(0,Math.min(albums.length-1,Math.round(node.scrollLeft/Math.max(1,node.clientWidth)))));
 },[albums.length]);
 const movePhoto=useCallback((delta:number)=>{
  setLightboxIndex(index=>index===null?null:Math.max(0,Math.min(photos.length-1,index+delta)));
 },[photos.length]);
 const scrollToGrid=()=>document.getElementById("album-photo-grid")?.scrollIntoView({behavior:"smooth",block:"start"});
 const shareAlbum=async()=>{
  if(!activeAlbum)return;
  const url=window.location.origin+"/gallery?album="+encodeURIComponent(activeAlbum.id);
  try{
   if(navigator.share)await navigator.share({title:activeAlbum.title,url});
   else{await navigator.clipboard.writeText(url);setShareNotice("Album link copied.");setTimeout(()=>setShareNotice(""),2400);}
  }catch{/* User closed the share sheet. */}
 };
 const downloadPhoto=async(url:string,index:number)=>{
  try{
   const response=await fetch(url);if(!response.ok)throw new Error("download");
   const blob=await response.blob();const objectUrl=URL.createObjectURL(blob);
   const anchor=document.createElement("a");anchor.href=objectUrl;anchor.download=(activeAlbum?.title||"jericho-gallery").toLowerCase().replace(/[^a-z0-9]+/g,"-")+"-"+(index+1)+".jpg";document.body.appendChild(anchor);anchor.click();anchor.remove();URL.revokeObjectURL(objectUrl);
  }catch{window.open(url,"_blank","noopener,noreferrer");}
 };
 useEffect(()=>{
  if(!activeAlbum)return;
  const query=new URLSearchParams(window.location.search);const albumId=query.get("album");
  if(albumId){const index=albums.findIndex(album=>album.id===albumId);if(index>0)moveHero(index);}
 },[activeAlbum,albums,moveHero]);
 useEffect(()=>{
  if(lightboxIndex===null)return;
  const onKey=(event:KeyboardEvent)=>{if(event.key==="Escape")setLightboxIndex(null);if(event.key==="ArrowRight")movePhoto(1);if(event.key==="ArrowLeft")movePhoto(-1);};
  const previous=document.body.style.overflow;document.body.style.overflow="hidden";window.addEventListener("keydown",onKey);
  return()=>{document.body.style.overflow=previous;window.removeEventListener("keydown",onKey);};
 },[lightboxIndex,movePhoto]);

 if(!albums.length)return <section className="album-empty-state"><span>JERICHO BREAKERS MINISTRIES</span><h2>Our moments, together.</h2><p>Published choir albums will appear here.</p></section>;

 return <div className="pixieset-gallery">
  <section className="album-hero" aria-label="Published albums">
   <div className="album-hero-track" ref={heroTrack} onScroll={onHeroScroll}>
    {albums.map((album,index)=><article className="album-hero-slide" key={album.id}>
     {album.coverUrl?<img className="album-hero-cover" src={album.coverUrl} alt={album.title+" album cover"}/>:<div className="album-hero-placeholder" aria-hidden="true"><span>JERICHO BREAKERS</span><i>✦</i><small>MINISTRIES</small></div>}
     <div className="album-hero-shade"/>
     <div className="album-hero-copy">
      <span className="album-hero-kicker">JERICHO BREAKERS · PHOTO COLLECTION</span>
      <h1>{album.title}</h1>
      <p>{albumDate(album)}</p>
      <button type="button" className="album-view-button" onClick={()=>{setActiveIndex(index);scrollToGrid();}}>VIEW GALLERY</button>
     </div>
    </article>)}
   </div>
   {albums.length>1&&<>
    <button type="button" className="album-hero-arrow album-hero-prev" aria-label="Previous album" onClick={()=>moveHero(activeIndex-1)} disabled={activeIndex===0}>‹</button>
    <button type="button" className="album-hero-arrow album-hero-next" aria-label="Next album" onClick={()=>moveHero(activeIndex+1)} disabled={activeIndex===albums.length-1}>›</button>
    <div className="album-hero-dots" aria-label="Choose album">{albums.map((album,index)=><button key={album.id} type="button" className={index===activeIndex?"active":""} aria-label={album.title} aria-current={index===activeIndex?"true":undefined} onClick={()=>moveHero(index)}/>)}</div>
   </>}
  </section>

  {activeAlbum&&<div className="album-sticky-bar">
   <div className="album-sticky-title"><span>NOW VIEWING</span><strong>{activeAlbum.title}</strong></div>
   <div className="album-sticky-actions">
    <button type="button" className={favorites.includes(activeAlbum.id)?"is-favorite":""} aria-label="Favorite album" title="Favorite album" onClick={()=>setFavorites(list=>list.includes(activeAlbum.id)?list.filter(id=>id!==activeAlbum.id):[...list,activeAlbum.id])}>{favorites.includes(activeAlbum.id)?"♥":"♡"}</button>
    <details className="album-more-menu"><summary aria-label="More album actions" title="More">⋮</summary><div>
     <button type="button" onClick={shareAlbum}>Share album</button>
     <button type="button" onClick={()=>{if(activeAlbum.coverUrl)void downloadPhoto(activeAlbum.coverUrl,0);else if(photos[0])void downloadPhoto(photos[0].url,0);}}>Download album cover</button>
    </div></details>
   </div>
   {shareNotice&&<span className="album-share-notice" role="status">{shareNotice}</span>}
  </div>}

  <section className="album-photos-section" id="album-photo-grid">
   <div className="album-grid-heading"><span>THE COLLECTION</span><small>{photos.length} {photos.length===1?"PHOTO":"PHOTOS"}</small></div>
   {photos.length?<div className="album-masonry-grid">
    {photos.map((photo,index)=><button className="album-masonry-item" key={photo.id} type="button" onClick={()=>setLightboxIndex(index)} aria-label={"Open photo "+(index+1)}>
     <img src={photo.url} alt={photo.alt||activeAlbum.title+" photo "+(index+1)} loading={index>5?"lazy":"eager"}/>
    </button>)}
   </div>:<div className="album-no-photos"><span>✦</span><h2>This collection is being prepared.</h2><p>Photographs for this album have not been added yet.</p></div>}
  </section>

  {currentPhoto&&lightboxIndex!==null&&<div className="album-lightbox" role="dialog" aria-modal="true" aria-label="Photo viewer" onClick={event=>{if(event.target===event.currentTarget)setLightboxIndex(null);}}>
   <button type="button" className="album-lightbox-close" aria-label="Close viewer" onClick={()=>setLightboxIndex(null)}>×</button>
   <span className="album-lightbox-count">{lightboxIndex+1} / {photos.length}</span>
   {lightboxIndex>0&&<button type="button" className="album-lightbox-arrow prev" aria-label="Previous photo" onClick={()=>movePhoto(-1)}>‹</button>}
   <img className="album-lightbox-image" src={currentPhoto.url} alt={currentPhoto.alt||activeAlbum?.title||"Gallery photograph"}/>
   {lightboxIndex<photos.length-1&&<button type="button" className="album-lightbox-arrow next" aria-label="Next photo" onClick={()=>movePhoto(1)}>›</button>}
   <button type="button" className="album-lightbox-download" onClick={()=>void downloadPhoto(currentPhoto.url,lightboxIndex)}><span>↓</span> DOWNLOAD</button>
  </div>}
 </div>;
}
