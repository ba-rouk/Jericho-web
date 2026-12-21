"use client";
import {useState,type FormEvent} from "react";
import {createClient} from "@/lib/supabase/client";
import PhoneNumberField from "@/components/phone-number-field";
import CustomSelect from "@/components/custom-select";
import {disableManagerBrowserAlerts,enableManagerBrowserAlerts} from "@/lib/push-client";
import PasswordField from "@/components/password-field";
import {uploadOptimizedImage} from "@/lib/image-upload-client";

type Props={
 email:string;initialName:string;initialPhone:string;initialPhoneNumber?:string;initialWhatsappNumber?:string;
 initialVoicePart:string;initialAvatarUrl:string;initialAvatarThumbUrl?:string;initialBio?:string;initialScriptureVerse?:string;
 initialAlertsEnabled?:boolean;canManageAlerts?:boolean;compact?:boolean;onClose?:()=>void;
};
export default function ProfileSettings({email,initialName,initialPhone,initialPhoneNumber,initialWhatsappNumber,initialVoicePart,initialAvatarUrl,initialAvatarThumbUrl="",initialBio="",initialScriptureVerse="",initialAlertsEnabled=false,canManageAlerts=false,compact=false,onClose}:Props){
 const [name,setName]=useState(initialName),[phone,setPhone]=useState(initialPhoneNumber??initialPhone),[whatsapp,setWhatsapp]=useState(initialWhatsappNumber??""),[sameAsPhone,setSameAsPhone]=useState(Boolean(initialPhoneNumber&&initialPhoneNumber===initialWhatsappNumber)),[voicePart,setVoicePart]=useState(initialVoicePart),[avatar,setAvatar]=useState(initialAvatarUrl),[avatarThumb,setAvatarThumb]=useState(initialAvatarThumbUrl||initialAvatarUrl),[photo,setPhoto]=useState<File|null>(null);
 const [bio,setBio]=useState(initialBio),[verse,setVerse]=useState(initialScriptureVerse);
 const [alertsEnabled,setAlertsEnabled]=useState(initialAlertsEnabled),[alertBusy,setAlertBusy]=useState(false);
 const [password,setPassword]=useState(""),[confirm,setConfirm]=useState("");
 const [status,setStatus]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 async function saveProfile(e:FormEvent<HTMLFormElement>){
  e.preventDefault();setBusy(true);setStatus("");setError("");
  try{
   const supabase=createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)throw new Error("Please sign in again.");
   if(phone&&!/^\+\d{7,15}$/.test(phone))throw new Error("Enter a valid phone number with its country calling code.");
   if(whatsapp&&!/^\+\d{7,15}$/.test(whatsapp))throw new Error("Enter a valid WhatsApp number with its country calling code.");
   let avatarUrl=avatar;
   let avatarThumbUrl=avatarThumb;
   if(photo){
    if(photo.size>50*1024*1024)throw new Error("Images must be 50 MB or smaller.");
    const uploaded=await uploadOptimizedImage(photo,"jericho-avatars",user.id);
    avatarUrl=supabase.storage.from("jericho-avatars").getPublicUrl(uploaded.path).data.publicUrl;
    avatarThumbUrl=supabase.storage.from("jericho-avatars").getPublicUrl(uploaded.thumbnailPath).data.publicUrl;
   }
   const phoneValue=phone.trim()||null,whatsappValue=(sameAsPhone?phone:whatsapp).trim()||null;
   const {data:savedProfile,error}=await supabase.from("profiles").update({
    full_name:name.trim(),phone:phoneValue,phone_number:phoneValue,whatsapp_number:whatsappValue,
    voice_part:voicePart||null,avatar_url:avatarUrl||null,avatar_thumb_url:avatarThumbUrl||null,bio:bio.trim()||null,scripture_verse:verse.trim()||null,updated_at:new Date().toISOString()
   }).eq("id",user.id).select("id,full_name,phone,phone_number,whatsapp_number,voice_part,avatar_url,avatar_thumb_url,bio,scripture_verse").maybeSingle();
   if(error)throw error;if(!savedProfile)throw new Error("Your profile was not updated. Please sign out and back in, then try again.");
   setName(savedProfile.full_name);setPhone(savedProfile.phone_number??savedProfile.phone??"");setWhatsapp(savedProfile.whatsapp_number??"");setVoicePart(savedProfile.voice_part??"");setAvatar(savedProfile.avatar_url??"");setAvatarThumb(savedProfile.avatar_thumb_url??savedProfile.avatar_url??"");setBio(savedProfile.bio??"");setVerse(savedProfile.scripture_verse??"");setPhoto(null);
   setStatus("Your profile details have been saved.");if(onClose)onClose();
  }catch(e){setError(e instanceof Error?e.message:"Unable to save profile.");}finally{setBusy(false);}
 }
 async function changePassword(e:FormEvent<HTMLFormElement>){
  e.preventDefault();setBusy(true);setStatus("");setError("");
  try{if(password.length<8)throw new Error("Use at least 8 characters for your new password.");if(password!==confirm)throw new Error("The passwords do not match.");const {error}=await createClient().auth.updateUser({password});if(error)throw error;setPassword("");setConfirm("");setStatus("Your password has been updated.");}
  catch(e){setError(e instanceof Error?e.message:"Unable to update password.");}finally{setBusy(false);}
 }
 async function toggleAlerts(){
  setAlertBusy(true);setError("");setStatus("");
  try{
   const supabase=createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)throw new Error("Please sign in again.");
   if(alertsEnabled){await disableManagerBrowserAlerts(supabase,user.id);setAlertsEnabled(false);window.dispatchEvent(new CustomEvent("jericho:alerts-updated",{detail:{enabled:false}}));setStatus("Manager alerts are disabled for this account.");}
   else{const result=await enableManagerBrowserAlerts(supabase,user.id);setAlertsEnabled(true);window.dispatchEvent(new CustomEvent("jericho:alerts-updated",{detail:{enabled:true}}));setStatus(result.pushReady?"Background browser push is enabled on this device.":"Browser alerts are enabled. Background push delivery becomes available when VAPID server keys are configured.");}
  }catch(e){setError(e instanceof Error?e.message:"Could not update notification settings.");}
  finally{setAlertBusy(false);}
 }
 return <div className="profile-settings-stack">
  <section className="profile-card profile-settings-card"><div className="profile-settings-heading"><div><span className="eyebrow">PERSONAL DETAILS</span><h2>Profile information</h2><p>Your email address is used for sign-in. Contact the choir manager if it needs to be changed.</p></div>{compact&&onClose&&<button className="profile-modal-close" type="button" onClick={onClose} aria-label="Close editor">×</button>}</div>
   <form onSubmit={saveProfile} className="profile-settings-form">
    <div className="profile-photo-editor">{avatar?<img src={avatarThumb||avatar} alt="Profile photo preview" width="92" height="92" loading="lazy" decoding="async"/>:<span className="profile-photo-placeholder">{(name||"J").trim().slice(0,1).toUpperCase()}</span>}<label className="profile-photo-upload">Change photo<input type="file" onChange={e=>setPhoto(e.target.files?.[0]||null)}/></label></div>
    <label className="field-label">Full name<input className="form-field" value={name} onChange={e=>setName(e.target.value)} required maxLength={120}/></label>
    <label className="field-label">Email address<input className="form-field" value={email} disabled readOnly/></label>
    <div className="profile-settings-two-col"><PhoneNumberField label="Phone number" value={phone} onChange={value=>{setPhone(value);if(sameAsPhone)setWhatsapp(value);}} placeholder="Phone number"/><PhoneNumberField label="WhatsApp number" value={whatsapp} onChange={value=>{setWhatsapp(value);setSameAsPhone(false);}} placeholder="WhatsApp number"/></div>
    <label className="same-phone-option"><input type="checkbox" checked={sameAsPhone} onChange={e=>{setSameAsPhone(e.target.checked);if(e.target.checked)setWhatsapp(phone);}}/><span>Same as phone number</span></label>
    <label className="field-label">Voice part<CustomSelect value={voicePart} onChange={setVoicePart} placeholder="Not assigned" options={[{value:"",label:"Not assigned"},...["soprano","alto","tenor","bass","other"].map(x=>({value:x,label:x[0].toUpperCase()+x.slice(1)}))]}/></label>
    <label className="field-label">Short bio<textarea className="form-field" rows={3} maxLength={500} value={bio} onChange={e=>setBio(e.target.value)} placeholder="A short introduction about you…"/></label>
    <label className="field-label">Scripture verse (optional)<input className="form-field" maxLength={240} value={verse} onChange={e=>setVerse(e.target.value)} placeholder="Your favourite verse or scripture reference"/></label>
    <button className="button button-primary" disabled={busy}>{busy?"Saving…":"Save profile"}</button>
   </form>
  </section>
  {!compact&&<>{canManageAlerts&&<section className="profile-card profile-alert-settings"><span className="eyebrow">MANAGER NOTIFICATIONS</span><h2>Application alerts</h2><p>Receive a browser alert when a new membership application is submitted. Enable notifications in Chrome to receive alerts on this device.</p><div className="profile-alert-toggle-row"><span><strong>{alertsEnabled?"Alerts enabled":"Alerts disabled"}</strong><small>{alertsEnabled?"New applications can alert this browser.":"No browser application alerts are sent to this device."}</small></span><button type="button" className={alertsEnabled?"button button-secondary":"button button-primary"} onClick={()=>void toggleAlerts()} disabled={alertBusy}>{alertBusy?"Updating…":alertsEnabled?"Disable alerts":"Enable alerts"}</button></div></section>}
   <section className="profile-card"><h2>Change password</h2><p>Choose a private password with at least eight characters.</p><form onSubmit={changePassword}><div className="profile-grid"><PasswordField label="New password" value={password} onChange={setPassword} autoComplete="new-password" minLength={8}/><PasswordField label="Confirm new password" value={confirm} onChange={setConfirm} autoComplete="new-password" minLength={8}/></div><button className="button button-primary" disabled={busy}>{busy?"Updating…":"Update password"}</button></form></section></>}
  {status&&<p className="profile-status" role="status">{status}</p>}{error&&<p className="auth-error" role="alert">{error}</p>}
 </div>;
}
