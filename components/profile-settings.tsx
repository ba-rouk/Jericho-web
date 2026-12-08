"use client";
import {useState,type FormEvent} from "react";
import {createClient} from "@/lib/supabase/client";
export default function ProfileSettings({email,initialName,initialPhone,initialVoicePart,initialAvatarUrl}:{email:string;initialName:string;initialPhone:string;initialVoicePart:string;initialAvatarUrl:string}){
 const [name,setName]=useState(initialName),[phone,setPhone]=useState(initialPhone),[voicePart,setVoicePart]=useState(initialVoicePart),[avatar,setAvatar]=useState(initialAvatarUrl),[photo,setPhoto]=useState<File|null>(null);
 const [password,setPassword]=useState(""),[confirm,setConfirm]=useState("");
 const [status,setStatus]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 async function saveProfile(e:FormEvent<HTMLFormElement>){
  e.preventDefault();setBusy(true);setStatus("");setError("");
  try{const supabase=createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)throw new Error("Please sign in again.");
   let avatarUrl=avatar;
   if(photo){if(!photo.type.startsWith("image/"))throw new Error("Choose an image file.");if(photo.size>5*1024*1024)throw new Error("Profile photos must be 5 MB or smaller.");const path=`${user.id}/${Date.now()}-${photo.name.replace(/[^a-zA-Z0-9._-]/g,"-")}`;const {error:uploadError}=await supabase.storage.from("jericho-avatars").upload(path,photo,{upsert:true});if(uploadError)throw uploadError;avatarUrl=supabase.storage.from("jericho-avatars").getPublicUrl(path).data.publicUrl;}
   const {data:savedProfile,error}=await supabase.from("profiles").update({full_name:name.trim(),phone:phone.trim()||null,voice_part:voicePart||null,avatar_url:avatarUrl||null,updated_at:new Date().toISOString()}).eq("id",user.id).select("id,full_name,phone,voice_part,avatar_url").maybeSingle();
   if(error)throw error;if(!savedProfile)throw new Error("Your profile was not updated. Please sign out and back in, then try again.");
   setName(savedProfile.full_name);setPhone(savedProfile.phone??"");setVoicePart(savedProfile.voice_part??"");setAvatar(savedProfile.avatar_url??"");setPhoto(null);setStatus("Your profile details have been saved.");
  }catch(e){setError(e instanceof Error?e.message:"Unable to save profile.");}finally{setBusy(false);}
 }
 async function changePassword(e:FormEvent<HTMLFormElement>){
  e.preventDefault();setBusy(true);setStatus("");setError("");
  try{if(password.length<8)throw new Error("Use at least 8 characters for your new password.");if(password!==confirm)throw new Error("The passwords do not match.");const {error}=await createClient().auth.updateUser({password});if(error)throw error;setPassword("");setConfirm("");setStatus("Your password has been updated.");}
  catch(e){setError(e instanceof Error?e.message:"Unable to update password.");}finally{setBusy(false);}
 }
 return <><section className="profile-card"><h2>Personal information</h2><p>Your email address is used for sign-in. Contact the choir manager if it needs to be changed.</p><form onSubmit={saveProfile}>
  {avatar&&<img src={avatar} alt="Profile" width="88" height="88" style={{borderRadius:"50%",objectFit:"cover"}}/>}
  <label className="field-label">Profile photo<input className="form-field" type="file" accept="image/*" onChange={e=>setPhoto(e.target.files?.[0]||null)}/></label>
  <label className="field-label">Full name<input className="form-field" value={name} onChange={e=>setName(e.target.value)} required maxLength={120}/></label>
  <label className="field-label">Email address<input className="form-field" value={email} disabled readOnly/></label>
  <label className="field-label">Phone number<input className="form-field" value={phone} onChange={e=>setPhone(e.target.value)} maxLength={30}/></label>
  <label className="field-label">Voice part<select className="form-field" value={voicePart} onChange={e=>setVoicePart(e.target.value)}><option value="">Not assigned</option>{["soprano","alto","tenor","bass","other"].map(x=><option key={x} value={x}>{x}</option>)}</select></label>
  <button className="button button-primary" disabled={busy}>{busy?"Saving…":"Save profile"}</button></form></section>
  <section className="profile-card"><h2>Change password</h2><p>Choose a private password with at least eight characters.</p><form onSubmit={changePassword}><div className="profile-grid"><label className="field-label">New password<input className="form-field" type="password" minLength={8} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} required/></label><label className="field-label">Confirm new password<input className="form-field" type="password" minLength={8} autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} required/></label></div><button className="button button-primary" disabled={busy}>{busy?"Updating…":"Update password"}</button></form></section>
  {status&&<p className="profile-status" role="status">{status}</p>}{error&&<p className="auth-error" role="alert">{error}</p>}</>;
}
