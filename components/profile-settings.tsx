"use client";
import {FormEvent,useState} from "react";
import {createClient} from "@/lib/supabase/client";
export default function ProfileSettings({email,initialName,initialPhone}:{email:string;initialName:string;initialPhone:string}){
 const [name,setName]=useState(initialName),[phone,setPhone]=useState(initialPhone);
 const [password,setPassword]=useState(""),[confirm,setConfirm]=useState("");
 const [status,setStatus]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 async function saveProfile(e:FormEvent<HTMLFormElement>){
  e.preventDefault();setBusy(true);setStatus("");setError("");
  try{const supabase=createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)throw new Error("Please sign in again.");
   const {data:savedProfile,error}=await supabase.from("profiles").update({full_name:name.trim(),phone:phone.trim()||null,updated_at:new Date().toISOString()}).eq("id",user.id).select("id,full_name,phone").maybeSingle();
   if(error)throw error;
   if(!savedProfile)throw new Error("Your profile was not updated. The database did not return your account row; please sign out and back in, then try again.");
   setName(savedProfile.full_name);setPhone(savedProfile.phone??"");setStatus("Your profile details have been saved.");
  }catch(e){setError(e instanceof Error?e.message:"Unable to save profile.");}finally{setBusy(false);}
 }
 async function changePassword(e:FormEvent<HTMLFormElement>){
  e.preventDefault();setBusy(true);setStatus("");setError("");
  try{if(password.length<8)throw new Error("Use at least 8 characters for your new password.");if(password!==confirm)throw new Error("The passwords do not match.");
   const {error}=await createClient().auth.updateUser({password});if(error)throw error;setPassword("");setConfirm("");setStatus("Your password has been updated.");
  }catch(e){setError(e instanceof Error?e.message:"Unable to update password.");}finally{setBusy(false);}
 }
 return <><section className="profile-card"><h2>Personal information</h2><p>Your email address is used for sign-in. Contact the choir manager if it needs to be changed.</p><form onSubmit={saveProfile}><label className="field-label">Full name<input className="form-field" value={name} onChange={e=>setName(e.target.value)} required maxLength={120}/></label><label className="field-label">Email address<input className="form-field" value={email} disabled readOnly/></label><label className="field-label">Phone number<input className="form-field" value={phone} onChange={e=>setPhone(e.target.value)} maxLength={30}/></label><button className="button button-primary" disabled={busy}>{busy?"Saving…":"Save profile"}</button></form></section><section className="profile-card"><h2>Change password</h2><p>Choose a private password with at least eight characters.</p><form onSubmit={changePassword}><div className="profile-grid"><label className="field-label">New password<input className="form-field" type="password" minLength={8} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} required/></label><label className="field-label">Confirm new password<input className="form-field" type="password" minLength={8} autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} required/></label></div><button className="button button-primary" disabled={busy}>{busy?"Updating…":"Update password"}</button></form></section>{status&&<p className="profile-status" role="status">{status}</p>}{error&&<p className="auth-error" role="alert">{error}</p>}</>;
}