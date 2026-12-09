"use client";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://jerichobreakers.onrender.com";

export default function AuthForm({mode}:{mode:"public"|"member"|"signup"}) {
  const [email,setEmail]=useState(""); const [password,setPassword]=useState("");
  const [fullName,setFullName]=useState(""); const [error,setError]=useState(""); const [notice,setNotice]=useState(""); const [busy,setBusy]=useState(false);
  const router=useRouter();
  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const supabase=createClient();
      if(mode==="signup") {
        const {data,error}=await supabase.auth.signUp({email,password,options:{emailRedirectTo:`${SITE_URL}/auth/callback?next=/community`,data:{full_name:fullName}}});
        if(error) throw error;
        if(data.session) router.push("/community");
        else setNotice("Check your email to confirm your account, then sign in.");
      } else {
        const {data,error}=await supabase.auth.signInWithPassword({email,password});
        if(error) throw error;
        const {data:profile,error:profileError}=await supabase.from("profiles").select("member_status").eq("id",data.user.id).maybeSingle();
        if(profileError)throw profileError;
        const memberStatus=profile?.member_status??"";
        if(memberStatus==="visitor"||memberStatus==="pending"){
          router.push("/member/profile");
        }else if(mode==="member"){
          if(memberStatus!=="active")throw new Error("This account is not eligible for choir member access. Contact the manager for assistance.");
          const {data:managerRole}=await supabase.from("user_roles").select("role_name").eq("user_id",data.user.id).eq("role_name","manager").maybeSingle();
          router.push(managerRole?"/manager":"/member/dashboard");
        }else{
          router.push("/community");
        }
        router.refresh();
      }
    } catch(err) { setError(err instanceof Error?err.message:"Unable to complete sign-in."); }
    finally { setBusy(false); }
  }
  async function google() {
    setBusy(true); setError("");
    try {
      const supabase=createClient();
      const next=mode==="member"?"/member/dashboard":"/community";
      const redirectTo=`${SITE_URL}/auth/callback?next=${encodeURIComponent(next)}`;
      const {error}=await supabase.auth.signInWithOAuth({provider:"google",options:{redirectTo,queryParams:{access_type:"offline",prompt:"select_account"}}});
      if(error) throw error;
    } catch(err) {setError(err instanceof Error?err.message:"Google sign-in could not start.");setBusy(false);}
  }
  return <div className="auth-form">
    <form onSubmit={submit}>
      {mode==="signup" && <label className="field-label">Full name<input className="form-field" required autoComplete="name" value={fullName} onChange={e=>setFullName(e.target.value)} /></label>}
      <label className="field-label">Email address<input className="form-field" required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label>
      <label className="field-label">Password<input className="form-field" required type="password" minLength={8} autoComplete={mode==="signup"?"new-password":"current-password"} value={password} onChange={e=>setPassword(e.target.value)} placeholder={mode==="signup"?"At least 8 characters":"Enter your password"}/></label>
      <button className="button button-primary button-full" disabled={busy}>{busy?"Please wait…":mode==="signup"?"Create public account":"Sign in"}</button>
    </form>
    <div className="form-divider"><span>OR</span></div>
    <button className="button button-google button-full" type="button" onClick={google} disabled={busy}>Continue with Google <svg className="google-mark" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.9c-.58 2.96-2.25 5.48-4.73 7.18l7.64 5.93c4.46-4.12 7.17-10.18 7.17-17.58Z"/><path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.88.93 7.55 2.56 10.78l7.97-6.19Z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.87l-7.64-5.93c-2.12 1.42-4.84 2.26-8.26 2.26-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z"/></svg></button>
    {error&&<p className="auth-error" role="alert">{error}</p>}
    {notice&&<p className="auth-success" role="status">{notice}</p>}
  </div>;
}