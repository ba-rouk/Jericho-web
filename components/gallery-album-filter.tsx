"use client";
import {useMemo,useState} from "react";
import GalleryPostCarousel from "@/components/gallery-post-carousel";
import CustomSelect from "@/components/custom-select";

type GalleryPhoto={id:string;title:string|null;media_type:string|null;url:string|null};
type GalleryAlbum={id:string;title:string;description:string;visibility:string;photos:GalleryPhoto[]};
export default function GalleryAlbumFilter({albums}:{albums:GalleryAlbum[]}) {
 const [selected,setSelected]=useState("all");
 const options=useMemo(()=>albums.map(album=>({id:album.id,title:album.title})),[albums]);
 const visible=selected==="all"?albums:albums.filter(album=>album.id===selected);
 return <>
  <div className="gallery-album-filter">
   <label htmlFor="gallery-album-select">Filter by album</label>
   <CustomSelect theme="public" ariaLabel="Filter gallery by album" value={selected} onChange={setSelected} options={[{value:"all",label:"All albums"},...options.map(album=>({value:album.id,label:album.title}))]}/>
   <span>{visible.length} {visible.length===1?"album":"albums"}</span>
  </div>
  {visible.length?visible.map(album=><section key={album.id} className="section" style={{paddingTop:28,paddingBottom:12}}>
   <div className="section-heading"><span className="eyebrow">{album.visibility==="public"?"PUBLIC GALLERY POST":"MEMBERS GALLERY POST"}</span></div>
   <div className="jericho-gallery-post-list">
    <GalleryPostCarousel images={album.photos.filter(photo=>photo.url).map(photo=>({url:photo.url!,alt:photo.title||album.title,media_type:photo.media_type??undefined}))} title={album.title} description={album.description}/>
   </div>
  </section>):<section className="empty-state"><h2>No photos in this album yet.</h2></section>}
 </>;
}
