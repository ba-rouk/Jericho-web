import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import ManagerApplications from "@/components/manager-applications";
import WorkspaceDrawer from "@/components/workspace-drawer";
import ProfileSettings from "@/components/profile-settings";
import {
 canAccessWorkspaceSection,
 getWorkspaceNavigation,
 getWorkspaceSectionNotice,
 getWorkspaceSectionTitle,
 isChairOrVice,
} from "@/lib/role-permissions";

export const dynamic="force-dynamic";
type ManagerPageProps={searchParams:Promise<{section?:string;denied?:string}>};

export default async function ManagerPage({searchParams}:ManagerPageProps){
 const {section:requestedSection,denied}=await searchParams;
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect("/member");

 const {data:profile}=await supabase.from("profiles").select("full_name,phone,member_status").eq("id",user.id).maybeSingle();
 if(profile?.member_status!=="active")redirect("/member");
 const {data:roles}=await supabase.from("user_roles")
  .select("role_name,choir_roles(display_name)")
  .eq("user_id",user.id);
 const roleNames=roles?.map((role)=>role.role_name)??[];
 if(!isChairOrVice(roleNames))redirect("/member/dashboard");

 const section=requestedSection||"overview";
 if(!canAccessWorkspaceSection(section,roleNames,"active"))redirect("/manager?denied=1");

 const [{data:roleOptions},{data:applications}]=await Promise.all([
  supabase.from("choir_roles").select("role_name,display_name,description").order("display_name"),
  section==="applications"
   ?supabase.from("member_applications").select("id,full_name,phone,voice_part,message,created_at,user_id").eq("status","pending").order("created_at",{ascending:true})
   :Promise.resolve({data:[] as Array<{id:string;full_name:string;phone:string;voice_part:string;message:string;created_at:string;user_id:string}>}),
 ]);
 const assignableRoles=(roleOptions??[]).filter((role)=>roleNames.includes("manager")||role.role_name!=="manager");
 const items=getWorkspaceNavigation(roleNames,"/manager");
 const activeHref=section==="overview"?"/manager":`/manager?section=${section}`;
 const roleLabel=roles?.map((role)=>role.role_name==="manager"?"Chairperson":role.choir_roles?.[0]?.display_name||role.role_name.replaceAll("_"," ")).join(" · ")||"Chairperson";
 const userLabel=profile?.full_name||user.email||"Choir leader";

 return <main className="workspace-page manager-workspace-page">
  <WorkspaceDrawer items={items} role={roleLabel} userLabel={userLabel} heading="LEADERSHIP" activeHref={activeHref}/>
  <div className="workspace-content">
   {section==="overview"&&<><section className="dashboard-welcome"><span className="eyebrow">CHAIRPERSON / VICE CHAIRPERSON</span><h1>Leadership workspace</h1><p>Welcome, {profile?.full_name||user.email}. Your workspace shows the tools and information permitted by your leadership role.</p></section><section className="dashboard-card" style={{marginTop:20}}><span className="eyebrow">MEMBERSHIP</span><h2>Choir administration</h2><p>Use the categorized sidebar to review applications, access the member directory and manage the areas assigned to your role.</p></section></>}
   {section==="applications"&&<section id="applications" className="dashboard-card"><span className="eyebrow">MEMBERSHIP</span><h1>Pending applications</h1><p>Review applications and approve eligible choir members.</p><ManagerApplications initial={applications??[]} roles={assignableRoles}/></section>}
   {section==="profile"&&<><section className="dashboard-welcome"><span className="eyebrow">YOUR ACCOUNT</span><h1>Profile settings</h1><p>Manage your personal details and account password.</p></section><div className="member-profile-settings" style={{marginTop:20}}><ProfileSettings email={user.email??""} initialName={profile?.full_name??""} initialPhone={profile?.phone??""}/></div></>}
   {!["overview","applications","profile"].includes(section)&&<><section className="dashboard-welcome"><span className="eyebrow">LEADERSHIP WORKSPACE</span><h1>{getWorkspaceSectionTitle(section)}</h1><p>{getWorkspaceSectionNotice(section,roleNames)}</p></section><section className="dashboard-card" style={{marginTop:20}}><h2>{getWorkspaceSectionTitle(section)}</h2><p>This section is access-controlled and reserved for your assigned leadership permissions. Its management tools are not yet available in the current website build.</p></section></>}
   {denied==="1"&&<p role="status" className="auth-success" style={{marginTop:18}}>That section is not available for your assigned role.</p>}
  </div>
 </main>;
}
