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
        if(mode==="member") {
          const {data:profile,error:profileError}=await supabase.from("profiles").select("member_status").eq("id",data.user.id).single();
          if(profileError) throw profileError;
          if(profile?.member_status!=="active") {
            await supabase.auth.signOut();
            throw new Error("This account is not yet an approved choir member. Apply to join or contact the manager.");
          }
          router.push("/member/dashboard");
        } else router.push("/community");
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
    <button className="button button-google button-full" type="button" onClick={google} disabled={busy}>Continue with Google <span>G</span></button>
    {error&&<p className="auth-error" role="alert">{error}</p>}
    {notice&&<p className="auth-success" role="status">{notice}</p>}
  </div>;
}