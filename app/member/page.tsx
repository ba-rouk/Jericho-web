import type {Metadata} from "next";
import Link from "next/link";
import {redirect} from "next/navigation";
import AuthForm from "@/components/auth-form";
import {createClient} from "@/lib/supabase/server";

export const metadata:Metadata={title:"Choir member access"};

export default async function MemberSignInPage(){
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(user){
  const {data:profile}=await supabase.from("profiles").select("member_status").eq("id",user.id).maybeSingle();
  if(profile?.member_status==="visitor"||profile?.member_status==="pending")redirect("/member/profile");
  if(profile?.member_status==="active")redirect("/member/dashboard");
 }
 return <main className="auth-page"><div className="auth-aside"><span className="eyebrow eyebrow-light">THE JERICHO BREAKERS FAMILY</span><h1>Your choir.<br/><em>Your community.</em></h1><p>A private space for approved singers, committee members and choir leadership to stay connected and work together.</p><div className="auth-aside-mark">♫</div></div><section className="auth-panel"><div className="auth-panel-inner"><span className="eyebrow">CHOIR MEMBER ACCESS</span><h2>Choir member access</h2><p className="auth-muted">Sign in to access your choir profile and the workspace assigned to your membership status.</p><AuthForm mode="member"/><p className="auth-small">Not approved yet? <Link href="/staff/apply">Apply to join the choir</Link>.</p><p className="auth-small"><Link href="/sign-in">Go to public sign in</Link></p></div></section></main>;
}
