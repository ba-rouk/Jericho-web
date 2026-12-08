import type {Metadata} from "next";
import {createClient} from "@/lib/supabase/server";
import GalleryPostCarousel from "@/components/gallery-post-carousel";
export const metadata:Metadata={title:"Gallery"};
export const dynamic="force-dynamic";
export default async function GalleryPage(){
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 let isMember=false;
 if(user){const {data:profile}=await supabase.from("profiles").select("member_status").eq("id",user.id).maybeSingle();isMember=profile?.member_status==="active";}
 const {data:albums,error}=await supabase.from("gallery_albums").select("id,title,description,visibility,created_at").eq("is_published",true).in("visibility",isMember?["public","members"]:["public"]).order("created_at",{ascending:false});
 const albumCards=await Promise.all((albums??[]).map(async album=>{
  const {data:items}=await supabase.from("gallery_items").select("id,title,caption,media_url,media_type,sort_order,visibility").eq("album_id",album.id).eq("is_published",true).in("visibility",isMember?["public","members"]:["public"]).order("sort_order",{ascending:true}).order("created_at",{ascending:true});
  const photos=await Promise.all((items??[]).map(async item=>{
   const bucket=item.visibility==="public"?"jericho-public-gallery":"jericho-member-gallery";
   const url=item.visibility==="public"?supabase.storage.from(bucket).getPublicUrl(item.media_url).data.publicUrl:(await supabase.storage.from(bucket).createSignedUrl(item.media_url,3600)).data?.signedUrl;
   return {...item,url};
  }));
  return {...album,photos};
 }));
 const {data:legacyItems}=await supabase.from("gallery_items").select("id,title,caption,media_url,media_type,visibility").is("album_id",null).eq("is_published",true).in("visibility",isMember?["public","members"]:["public"]).order("created_at",{ascending:false});
 const legacyCards=await Promise.all((legacyItems??[]).map(async item=>{const bucket=item.visibility==="public"?"jericho-public-gallery":"jericho-member-gallery";const url=item.visibility==="public"?supabase.storage.from(bucket).getPublicUrl(item.media_url).data.publicUrl:(await supabase.storage.from(bucket).createSignedUrl(item.media_url,3600)).data?.signedUrl;return {id:item.id,title:item.title||"A choir memory",description:item.caption||"",visibility:item.visibility,photos:[{...item,url}]};}));
 const posts=[...albumCards,...legacyCards];
 return <main className="subpage"><section className="subpage-hero"><span className="eyebrow">MOMENTS WE SHARE</span><h1>Our gallery</h1><p>Memories of worship, performances, friendships and the moments that make our choir family special.</p></section>
  {error?<section className="empty-state"><h2>Gallery is temporarily unavailable.</h2><p>Please try again later.</p></section>:posts.length?posts.map(album=><section key={album.id} className="section" style={{paddingTop:28,paddingBottom:12}}><div className="section-heading"><span className="eyebrow">{album.visibility==="public"?"PUBLIC GALLERY POST":"MEMBERS GALLERY POST"}</span></div><div className="jericho-gallery-post-list"><GalleryPostCarousel images={album.photos.filter(photo=>photo.url).map(photo=>({url:photo.url!,alt:photo.title||album.title,media_type:photo.media_type}))} title={album.title} description={album.description}/></div></section>):<section className="empty-state"><div className="empty-symbol">▧</div><span className="eyebrow">COMING INTO VIEW</span><h2>Our memories belong here.</h2><p>Photos and albums published by the choir team will appear here.</p></section>}</main>;
}
