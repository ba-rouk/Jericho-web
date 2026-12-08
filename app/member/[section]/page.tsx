import {notFound,redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import ProfileSettings from "@/components/profile-settings";
import MemberWorkspaceTools from "@/components/member-workspace-tools";
import {canAccessWorkspaceSection,getWorkspaceSectionTitle,isManagerAccount} from "@/lib/role-permissions";

export const dynamic="force-dynamic";
const aliases:Record<string,string>={updates:"announcements",contributions:"finance",settings:"profile",dashboard:"overview"};
const removed=new Set(["landing","landing-editor","chat","minutes","my-contributions","discipline","welfare"]);
export default async function MemberSectionPage({params}:{params:Promise<{section:string}>}){
 const {section:slug}=await params;
 if(removed.has(slug))notFound();
 const section=aliases[slug]||slug;
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect(`/sign-in?next=/member/${slug}`);
 const {data:profile}=await supabase.from("profiles").select("full_name,phone,voice_part,avatar_url,member_status").eq("id",user.id).maybeSingle();
 if(profile?.member_status==="suspended")redirect("/member?status=suspended");
 if(!profile||!["active","visitor","pending"].includes(profile.member_status??""))redirect("/member");
 const {data:roles}=await supabase.from("user_roles").select("role_name").eq("user_id",user.id);
 const roleNames=profile.member_status==="visitor"?["visitor"]:(roles?.map(r=>r.role_name).filter(Boolean)??[]);
 if(isManagerAccount(user.email)&&!roleNames.includes("manager"))roleNames.push("manager");
 if(profile.member_status==="pending"&&section!=="profile")redirect("/member/settings");
 if(profile.member_status==="active"&&roleNames.length===0&&section!=="profile")redirect("/member/settings");
 if(!canAccessWorkspaceSection(section,roleNames,profile.member_status))notFound();
 if(section==="profile")return <main className="workspace-page member-workspace-page"><div className="workspace-content"><section className="dashboard-welcome"><span className="eyebrow">YOUR ACCOUNT</span><h1>Profile settings</h1><p>Update your personal details and account security.</p></section><div className="member-profile-settings" style={{marginTop:20}}><ProfileSettings email={user.email??""} initialName={profile.full_name??""} initialPhone={profile.phone??""} initialVoicePart={profile.voice_part??""} initialAvatarUrl={profile.avatar_url??""}/></div></div></main>;
 return <MemberWorkspaceTools section={section} userId={user.id} roles={roleNames} initialName={profile.full_name||user.email||"Choir member"}/>;
}
