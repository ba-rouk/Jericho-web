import {createClient} from "@/lib/supabase/server";
import MemberSongs,{type ChoirSong} from "@/components/member-songs";

export const dynamic="force-dynamic";

export default async function SongsPage(){
 const supabase=await createClient();
 const {data:songs,error}=await supabase.from("public_choir_songs")
  .select("id,title,musical_key,tempo,voice_notes,lyrics,youtube_url,created_at")
  .order("created_at",{ascending:false});
 if(error)throw new Error("The public choir song library could not be loaded.");
 const library:ChoirSong[]=(songs??[]).map(song=>({
  id:song.id,title:song.title,musical_key:song.musical_key,tempo:song.tempo,
  voice_notes:song.voice_notes||"",lyrics:song.lyrics||"",
  audio_url:null,sheet_url:null,youtube_url:song.youtube_url??null,
  created_at:song.created_at,uploader_name:"Choir member"
 }));
 return <main className="member-songs-page public-songs-page"><MemberSongs songs={library} showAddLink={false}/></main>;
}
