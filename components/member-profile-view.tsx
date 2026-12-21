"use client";
import Link from "next/link";
import {useMemo,useState} from "react";
import {useRouter} from "next/navigation";
import {createClient} from "@/lib/supabase/client";
import ProfileSettings from "@/components/profile-settings";

type Profile={
 full_name:string;avatar_url:string|null;avatar_thumb_url?:string|null;phone:string|null;phone_number?:string|null;whatsapp_number?:string|null;
 voice_part:string|null;bio?:string|null;scripture_verse?:string|null;member_status:string;alerts_enabled?:boolean;
};
export default function MemberProfileView({profile,email,roles}:{profile:Profile;email:string;roles:string[]}){
 const [editing,setEditing]=useState(false),[shareMessage,setShareMessage]=useState("");
 const router=useRouter();
 const handle=useMemo(()=>profile.full_name.toLowerCase().trim().normalize("NFKD").replace(/[^a-zA-Z0-9]+/g,"").slice(0,22)||email.split("@")[0]||"member",[profile.full_name,email]);
 const roleLabel=roles.map(role=>role==="manager"?"Chairperson":role.replaceAll("_"," ")).join(" · ")||(profile.member_status==="visitor"?"Visitor":"Choir member");
 const phone=profile.phone_number??profile.phone??"";
 const whatsapp=profile.whatsapp_number??"";
 async function shareProfile(){
  const url=typeof window!=="undefined"?window.location.origin+"/member/profile":"https://jerichobreakers.onrender.com/member/profile";
  const shareData={title:profile.full_name+" · Jericho Breakers",text:"View my Jericho Breakers choir profile.",url};
  try{
   if(navigator.share)await navigator.share(shareData);
   else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(url);setShareMessage("Profile link copied.");}
   else setShareMessage(url);
  }catch(error){if(error instanceof Error&&error.name!=="AbortError")setShareMessage("Could not share this profile.");}
 }
 async function signOut(){
  const {error}=await createClient().auth.signOut();
  if(error){setShareMessage(error.message);return;}
  router.replace("/member");router.refresh();
 }
 return <main className="workspace-page member-profile-page"><div className="workspace-content">
  <header className="member-profile-topbar"><div><span className="eyebrow">JERICHO BREAKERS</span><strong>@{handle}</strong></div><details className="member-profile-menu"><summary aria-label="Profile settings menu" title="Settings">⋮</summary><div className="member-profile-menu-popover"><Link href="/member/settings">Account Settings</Link><button type="button" className="is-destructive" onClick={()=>void signOut()}>Log out</button></div></details></header>
  {profile.member_status==="pending"&&<section className="member-profile-pending-banner" role="status"><span className="eyebrow">APPLICATION RECEIVED</span><strong>Your application is awaiting approval</strong><p>Your profile is ready. You can update your details while the choir manager reviews your membership application.</p></section>}
  <section className="member-profile-hero">
   <div className="member-profile-identity">
    <div className="member-profile-avatar-wrap">{profile.avatar_url?<img src={profile.avatar_thumb_url||profile.avatar_url} alt={profile.full_name+" profile photo"} width={112} height={112} loading="lazy" decoding="async"/>:<span>{(profile.full_name||"J").trim().slice(0,1).toUpperCase()}</span>}<button type="button" aria-label="Change profile photo" onClick={()=>setEditing(true)}>+</button></div>
    <div className="member-profile-summary">
     <h1>{profile.full_name||"Choir member"} {profile.member_status==="active"&&<span className="member-approved-badge" title="Approved member" aria-label="Approved member">✓</span>}</h1>
     <div className="member-profile-role-badges">{(roles.length?roles:[roleLabel]).map((role,index)=><span className="member-profile-role-badge" key={role+index}>{role}</span>)}</div>
     <div className="member-profile-stats"><div><strong>{profile.voice_part?profile.voice_part[0].toUpperCase()+profile.voice_part.slice(1):"—"}</strong><small>Voice part</small></div><div><strong>{roles.length||"—"}</strong><small>Assigned roles</small></div><div><strong>{profile.member_status==="active"?"Approved":profile.member_status==="pending"?"Pending":"Visitor"}</strong><small>Membership</small></div></div>
    </div>
   </div>
   <div className="member-profile-bio">
    {profile.bio&&<p>{profile.bio}</p>}
    {profile.scripture_verse&&<blockquote>{profile.scripture_verse}</blockquote>}
    <div className="member-profile-contact"><span><small>Email</small><strong>{email}</strong></span><span><small>Phone</small><strong>{phone||"Not saved"}</strong></span><span><small>WhatsApp</small><strong>{whatsapp||"Not saved"}</strong>{whatsapp&&<a href={"https://wa.me/"+whatsapp.replace(/\D/g,"")} target="_blank" rel="noreferrer">Message</a>}</span></div>
   </div>
   <div className="member-profile-actions"><button type="button" className="button button-primary" onClick={()=>setEditing(true)}>Edit profile</button><button type="button" className="button button-secondary" onClick={()=>void shareProfile()}>Share profile</button></div>
   {shareMessage&&<p className="profile-status" role="status">{shareMessage}</p>}
  </section>
  <section className="member-profile-lower"><span className="eyebrow">YOUR CHOIR ACCOUNT</span><h2>Connected to the Jericho Breakers family</h2><p>Keep your contact information current so choir leadership can reach you with important updates, rehearsals and membership information.</p></section>
 </div>
 {editing&&<div className="member-profile-modal-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setEditing(false);}}><div className="member-profile-edit-modal" role="dialog" aria-modal="true" aria-label="Edit member profile"><ProfileSettings email={email} initialName={profile.full_name} initialPhone={profile.phone??""} initialPhoneNumber={profile.phone_number??profile.phone??""} initialWhatsappNumber={profile.whatsapp_number??""} initialVoicePart={profile.voice_part??""} initialAvatarUrl={profile.avatar_url??""} initialAvatarThumbUrl={profile.avatar_thumb_url??profile.avatar_url??""} initialBio={profile.bio??""} initialScriptureVerse={profile.scripture_verse??""} initialAlertsEnabled={profile.alerts_enabled??false} compact onClose={()=>{setEditing(false);router.refresh();}}/></div></div>}
 </main>;
}
