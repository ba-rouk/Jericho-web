import {notFound,redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import ProfileSettings from "@/components/profile-settings";
import MemberProfileView from "@/components/member-profile-view";
import MemberWorkspaceTools from "@/components/member-workspace-tools";
import {canAccessWorkspaceSection,isManagerAccount} from "@/lib/role-permissions";

export const dynamic="force-dynamic";
const aliases:Record<string,string>={updates:"announcements",contributions:"finance",dashboard:"overview"};
const removed=new Set(["landing","landing-editor","chat","minutes","my-contributions","discipline","welfare"]);

export default async function MemberSectionPage({params}:{params:Promise<{section:string}>}){
 const {section:slug}=await params;
 if(removed.has(slug))notFound();
 const section=aliases[slug]||slug;
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect(`/sign-in?next=/member/${slug}`);
 const {data:profile}=await supabase.from("profiles").select("full_name,email,phone,phone_number,whatsapp_number,voice_part,avatar_url,avatar_thumb_url,bio,scripture_verse,alerts_enabled,member_status,roles").eq("id",user.id).maybeSingle();
 if(profile?.member_status==="suspended")redirect("/member?status=suspended");
 if(!profile||!["active","visitor","pending"].includes(profile.member_status??""))redirect("/member");
 const {data:roles}=await supabase.from("user_roles").select("role_name,choir_roles(display_name)").eq("user_id",user.id);
 const roleNames=profile.member_status==="visitor"?["visitor"]:[...new Set([...(Array.isArray(profile.roles)?profile.roles:[]),...(roles?.map(r=>r.role_name).filter(Boolean)??[])])];
 if(isManagerAccount(user.email)&&!roleNames.includes("manager"))roleNames.push("manager");
 const roleLabels=(roles??[]).map(r=>r.choir_roles?.[0]?.display_name||r.role_name.replaceAll("_"," "));
 if(Array.isArray(profile.roles))for(const role of profile.roles){const label=role==="manager"?"Chairperson":role.replaceAll("_"," ");if(!roleLabels.some(existing=>existing.toLowerCase()===label.toLowerCase()))roleLabels.push(label);}
 if(roleNames.includes("manager")&&!roleLabels.some(label=>label.toLowerCase()==="chairperson"))roleLabels.unshift("Chairperson");
 if(profile.member_status==="pending"&&section!=="profile"&&section!=="settings"&&section!=="notifications")redirect("/member/profile");
 if(profile.member_status==="active"&&roleNames.length===0&&!["profile","settings","songs","notifications"].includes(section))redirect("/member/settings");
 const canReadNotifications=section==="notifications"&&["active","visitor","pending"].includes(profile.member_status);
 if(!canReadNotifications&&!canAccessWorkspaceSection(section,roleNames,profile.member_status))notFound();
 if(section==="profile")return <MemberProfileView email={user.email??profile.email??""} roles={roleLabels} profile={{
  full_name:profile.full_name??"",avatar_url:profile.avatar_url??null,avatar_thumb_url:profile.avatar_thumb_url??null,phone:profile.phone??null,phone_number:profile.phone_number??profile.phone??null,
  whatsapp_number:profile.whatsapp_number??null,voice_part:profile.voice_part??null,bio:profile.bio??null,scripture_verse:profile.scripture_verse??null,
  member_status:profile.member_status??"visitor",alerts_enabled:profile.alerts_enabled??false
 }}/>;
 if(section==="settings")return <main className="workspace-page member-workspace-page"><div className="workspace-content"><section className="dashboard-welcome"><span className="eyebrow">YOUR ACCOUNT</span><h1>Account settings</h1><p>Manage your personal details, contact channels, password and notification alerts.</p></section><div className="member-profile-settings" style={{marginTop:20}}><ProfileSettings email={user.email??profile.email??""} initialName={profile.full_name??""} initialPhone={profile.phone??""} initialPhoneNumber={profile.phone_number??profile.phone??""} initialWhatsappNumber={profile.whatsapp_number??""} initialVoicePart={profile.voice_part??""} initialAvatarUrl={profile.avatar_url??""} initialAvatarThumbUrl={profile.avatar_thumb_url??profile.avatar_url??""} initialBio={profile.bio??""} initialScriptureVerse={profile.scripture_verse??""} initialAlertsEnabled={profile.alerts_enabled??false} canManageAlerts={roleNames.includes("manager")}/></div></div></main>;
 return <MemberWorkspaceTools section={section} userId={user.id} roles={roleNames} initialName={profile.full_name||user.email||"Choir member"}/>;
}
