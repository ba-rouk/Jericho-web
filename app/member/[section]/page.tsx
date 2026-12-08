import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import ProfileSettings from "@/components/profile-settings";
import ManagerApplications from "@/components/manager-applications";
import MemberMessages from "@/components/member-messages";
import {canAccessWorkspaceSection,getWorkspaceSectionNotice,getWorkspaceSectionTitle} from "@/lib/role-permissions";

export const dynamic="force-dynamic";
const routeSections:Record<string,string>={updates:"announcements",contributions:"finance",settings:"profile"};
export default async function MemberSectionPage({params}:{params:Promise<{section:string}>}){
 const {section:slug}=await params;
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect(`/sign-in?next=/member/${slug}`);
 const {data:profile}=await supabase.from("profiles").select("full_name,phone,member_status").eq("id",user.id).maybeSingle();
 if(profile?.member_status==="pending"&&slug!=="chat")redirect("/member?pending=1");
 if(profile?.member_status==="suspended")redirect("/member?status=suspended");
 if(!profile||!["active","visitor","pending"].includes(profile.member_status))redirect("/member");
 const {data:roles}=await supabase.from("user_roles").select("role_name,choir_roles(display_name,description)").eq("user_id",user.id);
 const roleNames=profile.member_status==="visitor"||profile.member_status==="pending"?["visitor"]:(roles?.map(r=>r.role_name)??[]);
 if(roleNames.length===0)roleNames.push("singer");
 const section=slug==="contributions" && !roleNames.some(r=>["manager","vice_chairperson","treasurer","accountant"].includes(r)) ? "my-contributions" : (routeSections[slug]||slug);
 if(!canAccessWorkspaceSection(section,roleNames,profile.member_status))redirect("/member/dashboard?denied=1");
 const title=slug==="updates"?"Announcements":slug==="contributions"?"Contributions":slug==="settings"?"Profile settings":getWorkspaceSectionTitle(section);
 const notice=getWorkspaceSectionNotice(section,roleNames);
 if(section==="chat"){
  const {data:contacts}=profile.member_status==="active"
   ? await supabase.from("profiles").select("id,full_name,email,avatar_url").eq("member_status","active").neq("id",user.id).order("full_name",{ascending:true})
   : {data:[]};
  return <MemberMessages viewerId={user.id} viewerName={profile.full_name||user.email||"Choir member"} isVisitor={profile.member_status!=="active"} contacts={contacts??[]} backHref="/member/dashboard"/>;
 }
 if(section==="profile")return <main className="workspace-page member-workspace-page"><div className="workspace-content"><section className="dashboard-welcome"><span className="eyebrow">YOUR ACCOUNT</span><h1>Profile settings</h1><p>Manage your personal details and account password.</p></section><div className="member-profile-settings" style={{marginTop:20}}><ProfileSettings email={user.email??""} initialName={profile.full_name??""} initialPhone={profile.phone??""}/></div></div></main>;
 if(section==="applications"){
  if(!isChair(roleNames))redirect("/member/dashboard?denied=1");
  const [{data:roleOptions},{data:applications}]=await Promise.all([supabase.from("choir_roles").select("role_name,display_name,description").order("display_name"),supabase.from("member_applications").select("id,full_name,phone,voice_part,message,created_at,user_id").eq("status","pending").order("created_at",{ascending:true})]);
  const assignable=(roleOptions??[]).filter(r=>roleNames.includes("manager")||r.role_name!=="manager");
  return <main className="workspace-page member-workspace-page"><div className="workspace-content"><section className="dashboard-card"><span className="eyebrow">MEMBERSHIP</span><h1>Pending applications</h1><p>Review applications and approve eligible choir members.</p><ManagerApplications initial={applications??[]} roles={assignable}/></section></div></main>;
 }
 return <main className="workspace-page member-workspace-page"><div className="workspace-content"><section className="dashboard-welcome"><span className="eyebrow">MEMBER MANAGEMENT</span><h1>{title}</h1><p>{notice}</p></section><section className="dashboard-card" style={{marginTop:20}}><h2>{title}</h2><p>This area is restricted according to your assigned choir role. Authorized management tools for this section can be added here without exposing public-page editing routes.</p></section></div></main>;
}
function isChair(roles:string[]){return roles.some(role=>role==="manager"||role==="vice_chairperson");}
