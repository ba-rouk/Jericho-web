import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import ProfileSettings from "@/components/profile-settings";
export const dynamic="force-dynamic";
export default async function ProfilePage(){
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user) redirect("/member?next=%2Fprofile");
 const {data:profile}=await supabase.from("profiles").select("full_name,phone,voice_part,avatar_url,member_status").eq("id",user.id).maybeSingle();
 return <main className="profile-page"><span className="eyebrow">YOUR ACCOUNT</span><h1>Profile settings</h1><p className="auth-muted">Manage your personal details and account password.</p><ProfileSettings email={user.email??""} initialName={profile?.full_name??""} initialPhone={profile?.phone??""} initialVoicePart={profile?.voice_part??""} initialAvatarUrl={profile?.avatar_url??""}/></main>;
}