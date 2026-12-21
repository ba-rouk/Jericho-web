import type {Metadata} from "next";
import {createClient} from "@/lib/supabase/server";
import PublicAlbumGallery,{type PublicAlbum} from "@/components/public-album-gallery";

export const metadata:Metadata={title:"Choir Gallery | Jericho Breakers Ministries"};
export const dynamic="force-dynamic";

export default async function GalleryPage(){
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 let isMember=false;
 if(user){
  const {data:profile}=await supabase.from("profiles").select("member_status").eq("id",user.id).maybeSingle();
  isMember=profile?.member_status==="active";
 }
 const visibility=isMember?["public","members"]:["public"];
 const {data:albums,error}=await supabase.from("gallery_albums")
  .select("id,title,description,visibility,is_published,cover_url,event_date,published_at,created_at")
  .eq("is_published",true)
  .in("visibility",visibility)
  .order("event_date",{ascending:false,nullsFirst:false})
  .order("created_at",{ascending:false});
 if(error)console.error("Public gallery albums query failed:",error.message);

 const resolved:PublicAlbum[]=await Promise.all((albums??[]).map(async(album)=>{
  const {data:photoRows,error:photoError}=await supabase.from("gallery_photos")
   .select("id,media_url,visibility")
   .eq("album_id",album.id)
   .eq("is_published",true)
   .in("visibility",visibility)
   .order("sort_order",{ascending:true})
   .order("created_at",{ascending:true});
  if(photoError)console.error("Gallery photo query failed:",photoError.message);
  const photos=await Promise.all((photoRows??[]).map(async(photo)=> {
   const bucket=photo.visibility==="public"?"jericho-public-gallery":"jericho-member-gallery";
   const thumbPath=photo.media_url.replace(/\.webp$/i,".thumb.webp");
   let url:string|null=null,thumbnailUrl:string|null=null;
   if(photo.visibility==="public"){
    url=supabase.storage.from(bucket).getPublicUrl(photo.media_url).data.publicUrl;
    thumbnailUrl=supabase.storage.from(bucket).getPublicUrl(thumbPath).data.publicUrl;
   }else{
    const [full,thumb]=await Promise.all([
     supabase.storage.from(bucket).createSignedUrl(photo.media_url,3600),
     supabase.storage.from(bucket).createSignedUrl(thumbPath,3600)
    ]);
    url=full.data?.signedUrl??null;
    thumbnailUrl=thumb.data?.signedUrl??url;
   }
   return url?{id:photo.id,url,thumbnailUrl:thumbnailUrl||url,alt:album.title+" photograph"}:null;
  }));
  const validPhotos=photos.filter((photo):photo is NonNullable<typeof photo>=>Boolean(photo));
  const coverBucket=album.visibility==="public"?"jericho-public-gallery":"jericho-member-gallery";
  let ownCover:string|null=null;
  let ownCoverFull:string|null=null;
  if(album.cover_url){
   const thumbPath=album.cover_url.replace(/\.webp$/i,".thumb.webp");
   if(album.visibility==="public"){
    ownCover=supabase.storage.from(coverBucket).getPublicUrl(thumbPath).data.publicUrl;
    ownCoverFull=supabase.storage.from(coverBucket).getPublicUrl(album.cover_url).data.publicUrl;
   }else{
    const [thumb,full]=await Promise.all([
     supabase.storage.from(coverBucket).createSignedUrl(thumbPath,3600),
     supabase.storage.from(coverBucket).createSignedUrl(album.cover_url,3600)
    ]);
    ownCover=thumb.data?.signedUrl??null;
    ownCoverFull=full.data?.signedUrl??null;
   }
  }
  return {
   id:album.id,
   title:album.title,
   event_date:album.event_date,
   published_at:album.published_at,
   created_at:album.created_at,
   coverUrl:ownCover||validPhotos[0]?.thumbnailUrl||validPhotos[0]?.url||null,
   coverFullUrl:ownCoverFull||validPhotos[0]?.url||null,
   photos:validPhotos
  };
 }));
 return <main className="subpage album-gallery-page"><PublicAlbumGallery albums={resolved}/></main>;
}
