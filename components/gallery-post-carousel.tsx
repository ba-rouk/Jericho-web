"use client";
import {useEffect,useRef,useState} from "react";

type GalleryImage={url:string;thumbnailUrl?:string;alt?:string;media_type?:string};
export default function GalleryPostCarousel({images,title,description}:{images:GalleryImage[];title:string;description?:string}){
 const track=useRef<HTMLDivElement>(null);
 const [active,setActive]=useState(0);
 const scrollTo=(index:number)=>track.current?.scrollTo({left:Math.max(0,index)*((track.current?.clientWidth)||1),behavior:"smooth"});
 const onScroll=()=>{const el=track.current;if(!el)return;setActive(Math.min(images.length-1,Math.round(el.scrollLeft/Math.max(1,el.clientWidth))));};
 useEffect(()=>{setActive(0);if(track.current)track.current.scrollLeft=0;},[images.length]);
 return <article className="jericho-gallery-post">
  <div className="jericho-gallery-carousel-wrap">
   <div className="jericho-gallery-carousel" ref={track} onScroll={onScroll}>
    {images.map((image,i)=><div className="jericho-gallery-slide" key={image.url+i}>{image.media_type==="video"?<video src={image.url} controls playsInline preload="metadata"/>:<img src={image.thumbnailUrl||image.url} alt={image.alt||title||"Choir gallery photo"} width={640} height={480} loading="lazy" decoding="async"/>}</div>)}
   </div>
   {images.length>1&&<><span className="jericho-gallery-counter">{active+1}/{images.length}</span><button type="button" className="jericho-gallery-arrow prev" aria-label="Previous photo" onClick={()=>scrollTo(Math.max(0,active-1))} disabled={active===0}>‹</button><button type="button" className="jericho-gallery-arrow next" aria-label="Next photo" onClick={()=>scrollTo(Math.min(images.length-1,active+1))} disabled={active===images.length-1}>›</button></>}
  </div>
  {images.length>1&&<div className="jericho-gallery-dots" aria-label={`Photo ${active+1} of ${images.length}`}>{images.map((_,i)=><button type="button" key={i} aria-label={`Show photo ${i+1}`} aria-current={i===active?"true":undefined} className={i===active?"active":""} onClick={()=>scrollTo(i)}/>)}</div>}
  <div className="jericho-gallery-caption"><strong>{title||"A choir memory"}</strong>{description&&<p>{description}</p>}</div>
 </article>;
}
