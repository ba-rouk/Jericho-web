"use client";

import {useMemo,useState} from "react";
import Link from "next/link";
import {getYouTubeVideoId,getYouTubeThumbnailUrl,getYouTubeEmbedUrl} from "@/lib/youtube";

export type ChoirSong={
 id:string;title:string;musical_key:string|null;tempo:number|null;voice_notes:string;lyrics:string;
 audio_url:string|null;sheet_url:string|null;youtube_url:string|null;created_at:string;uploader_name:string;
};

export default function MemberSongs({songs,showAddLink=true}:{songs:ChoirSong[];showAddLink?:boolean}){
 const [search,setSearch]=useState("");
 const [playingSongId,setPlayingSongId]=useState<string|null>(null);
 const filtered=useMemo(()=>songs.filter(song=>
  [song.title,song.musical_key||"",song.voice_notes||"",song.uploader_name||""].join(" ").toLowerCase().includes(search.trim().toLowerCase())
 ),[songs,search]);
 const openOnYouTube=(url:string)=>window.open(url,"_blank","noopener,noreferrer");
 return <div className="member-songs-container">
  <header className="member-songs-hero">
   <span className="member-songs-kicker">JERICHO BREAKERS · REPERTOIRE</span>
   <h1>Our songs.</h1>
   <p>Listen, learn the lyrics and access the music shared by choir members.</p>
   <div className="member-songs-summary"><strong>{songs.length}</strong><span>{songs.length===1?"song":"songs"} in the choir library</span></div>
   {showAddLink&&<Link className="member-songs-add-link" href="/member/songs">Add a song to the repertoire ↗</Link>}
  </header>
  <div className="member-songs-toolbar">
   <label className="member-songs-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m16 16 5 5"/></svg><input value={search} onChange={event=>setSearch(event.target.value)} placeholder="Search songs, key or voice notes" aria-label="Search choir songs"/></label>
   <span>{filtered.length} shown</span>
  </div>
  {filtered.length?<div className="member-songs-grid">{filtered.map((song,index)=>{
   const videoId=getYouTubeVideoId(song.youtube_url);
   const isPlaying=playingSongId===song.id;
   return <article className="member-song-card" key={song.id} tabIndex={videoId?0:undefined}
    aria-label={videoId?`${song.title}. Double-click to open on YouTube.`:song.title}
    onDoubleClick={()=>{if(videoId&&song.youtube_url)openOnYouTube(song.youtube_url);}}
    onKeyDown={event=>{if(videoId&&(event.key==="Enter"||event.key===" ")){event.preventDefault();if(song.youtube_url)openOnYouTube(song.youtube_url);}}}>
    <div className="member-song-card-top"><span className="member-song-number">{String(index+1).padStart(2,"0")}</span><span className="member-song-note">♫</span></div>
    {videoId&&song.youtube_url?<div className="member-song-cover" title="Double-click the song card to open YouTube">
     <img src={getYouTubeThumbnailUrl(videoId)} alt={`${song.title} YouTube cover`} loading="lazy"/>
     <span className="member-song-cover-badge">YOUTUBE</span>
    </div>:null}
    <h2>{song.title}</h2>
    <div className="member-song-meta">{song.musical_key&&<span>{song.musical_key}</span>}{song.tempo&&<span>{song.tempo} BPM</span>}</div>
    {song.youtube_url&&videoId?<div className="member-song-actions">
     <button type="button" className="member-song-play-button" onClick={event=>{event.stopPropagation();setPlayingSongId(current=>current===song.id?null:song.id);}}>{isPlaying?"Stop playback":"▶ Play here"}</button>
     <a href={song.youtube_url} target="_blank" rel="noreferrer" onClick={event=>event.stopPropagation()}>Open on YouTube ↗</a>
    </div>:null}
    {isPlaying&&videoId?<div className="member-song-embed"><iframe src={getYouTubeEmbedUrl(videoId)} title={`Play ${song.title}`} allow="autoplay; encrypted-media; picture-in-picture; web-share" allowFullScreen loading="lazy"/></div>:null}
    {song.audio_url?<audio controls preload="none" src={song.audio_url}>Your browser does not support audio playback.</audio>:!videoId?<p className="member-song-no-audio">No audio recording attached yet.</p>:null}
    {song.voice_notes&&<p className="member-song-voice-notes">{song.voice_notes}</p>}
    {song.lyrics&&<details className="member-song-lyrics"><summary>View lyrics</summary><p>{song.lyrics}</p></details>}
    {videoId&&<p className="member-song-doubleclick-hint">Double-click this card to open the original YouTube video.</p>}
    <footer className="member-song-card-footer"><span>Added by <strong>{song.uploader_name||"Choir member"}</strong></span>{song.sheet_url&&<a href={song.sheet_url} target="_blank" rel="noreferrer" onClick={event=>event.stopPropagation()}>Sheet music ↗</a>}</footer>
   </article>;
  })}</div>:<div className="member-songs-empty"><span>♫</span><h2>{songs.length?"No matching songs":"The song library is ready"}</h2><p>{songs.length?"Try another song title or search term.":"Songs and rehearsal materials shared by the choir will appear here."}</p></div>}
 </div>;
}
