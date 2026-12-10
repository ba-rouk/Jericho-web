import Link from "next/link";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import MemberSongs,{type ChoirSong} from "@/components/member-songs";

export const dynamic="force-dynamic";

export default async function SongsPage(){
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect("/sign-in?next=%2Fsongs");
 const {data:profile}=await supabase.from("profiles").select("full_name,member_status").eq("id",user.id).maybeSingle();
 if(profile?.member_status!=="active"){
  return <main className="member-songs-page"><div className="member-songs-container">
   <section className="member-songs-restricted"><span className="member-songs-kicker">JERICHO BREAKERS · REPERTOIRE</span><h1>Our songs.</h1>
    <p>The choir song library is available to approved members. Your membership profile shows the current approval status.</p><Link href="/member/profile">View membership profile</Link>
   </section>
  </div></main>;
 }
 const {data:songs,error}=await supabase.from("choir_songs")
  .select("id,title,musical_key,tempo,voice_notes,lyrics,audio_path,sheet_path,created_by,created_at")
  .order("created_at",{ascending:false});
 if(error)throw new Error("The choir song library could not be loaded.");

 const uploaderIds=[...new Set((songs??[]).map(song=>song.created_by).filter(Boolean))];
 const {data:uploaders}=uploaderIds.length
  ?await supabase.from("profiles").select("id,full_name").in("id",uploaderIds)
  :{data:[]};
 const names=new Map<string,string>((uploaders??[]).map(row=>[row.id,row.full_name] as [string,string]));
 const library:ChoirSong[]=await Promise.all((songs??[]).map(async song=>{
  const [audio,sheet]=await Promise.all([
   song.audio_path?supabase.storage.from("jericho-music").createSignedUrl(song.audio_path,3600):Promise.resolve({data:null}),
   song.sheet_path?supabase.storage.from("jericho-music").createSignedUrl(song.sheet_path,3600):Promise.resolve({data:null})
  ]);
  return {
   id:song.id,title:song.title,musical_key:song.musical_key,tempo:song.tempo,
   voice_notes:song.voice_notes||"",lyrics:song.lyrics||"",
   audio_url:audio.data?.signedUrl??null,sheet_url:sheet.data?.signedUrl??null,
   created_at:song.created_at,uploader_name:names.get(song.created_by)||"Choir member"
  };
 }));
 return <main className="member-songs-page"><MemberSongs songs={library}/></main>;
}
