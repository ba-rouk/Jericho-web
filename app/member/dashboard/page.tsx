import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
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
type DashboardProps={searchParams:Promise<{section?:string;denied?:string}>};

export default async function MemberDashboard({searchParams}:DashboardProps){
 const {section:requestedSection,denied}=await searchParams;
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect("/member");

 const {data:profile}=await supabase.from("profiles")
  .select("full_name,phone,member_status")
  .eq("id",user.id).maybeSingle();

 if(profile?.member_status==="pending")redirect("/member?pending=1");
 if(profile?.member_status==="suspended")redirect("/member?status=suspended");
 if(!profile||!["active","visitor"].includes(profile.member_status))redirect("/member");

 const {data:roles}=await supabase.from("user_roles")
  .select("role_name,choir_roles(display_name,description)")
  .eq("user_id",user.id);
 const roleNames=profile.member_status==="visitor"?["visitor"]:(roles?.map((role)=>role.role_name)??[]);
 if(roleNames.length===0)roleNames.push("singer");

 if(isChairOrVice(roleNames))redirect("/manager");

 const section=requestedSection||"overview";
 if(!canAccessWorkspaceSection(section,roleNames,profile.member_status)){
  redirect("/member/dashboard?denied=1");
 }

 const {data:announcements}=await supabase.from("announcements")
  .select("id,title,body,published_at")
  .eq("status","published")
  .in("visibility",["public","members"])
  .order("published_at",{ascending:false})
  .limit(10);

 const items=getWorkspaceNavigation(roleNames,"/member/dashboard");
 const activeHref=section==="overview"?"/member/dashboard":`/member/dashboard?section=${section}`;
 const roleLabel=roles?.map((role)=>role.role_name==="manager"?"Chairperson":role.choir_roles?.[0]?.display_name||role.role_name.replaceAll("_"," ")).join(" · ")
  ||(profile.member_status==="visitor"?"Visitor":"Singer");
 const userLabel=profile.full_name||user.email||"Choir member";

 return <main className="workspace-page member-workspace-page">
  <WorkspaceDrawer variant="member" items={items} role={roleLabel} userLabel={userLabel} heading="MEMBER SPACE" activeHref={activeHref}/>
  <div className="workspace-content">
   {section==="overview"&&<>
    <section className="dashboard-welcome"><span className="eyebrow">MEMBER SPACE</span><h1>Welcome, {profile.full_name||user.email}</h1><p>Your choir updates, announcements and member tools.</p><div className="role-tags">{roleNames.map((role)=> <span key={role}>{role==="manager"?"Chairperson":role.replaceAll("_"," ")}</span>)}</div></section>
    {profile.member_status==="active"&&<section className="dashboard-card role-duties" style={{marginTop:20}}><span className="eyebrow">YOUR ASSIGNED RESPONSIBILITIES</span><h2>What your role includes</h2>{roles?.length?roles.map((role)=><article className="announcement-item" key={role.role_name}><h3>{role.choir_roles?.[0]?.display_name||role.role_name.replaceAll("_"," ")}</h3><p>{role.choir_roles?.[0]?.description||"Your duties are assigned by choir leadership."}</p></article>):<p>Your member access is ready.</p>}</section>}
    <section className="dashboard-card" style={{marginTop:20}}><span className="eyebrow">YOUR COMMUNITY</span><h2>Choir announcements</h2>{announcements?.length?announcements.map((announcement)=><div className="announcement-item" key={announcement.id}><h3>{announcement.title}</h3><p>{announcement.body}</p></div>):<p>No announcements have been published yet.</p>}</section>
   </>}
   {section==="chat"&&<><section className="dashboard-welcome"><span className="eyebrow">PRIVATE MEMBERS' SPACE</span><h1>Members' chat</h1><p>Your approved member space for choir conversations.</p></section><section className="dashboard-card" style={{marginTop:20}}><h2>Chat is being prepared.</h2><p>Private messaging is reserved for approved choir members. Section leaders are limited to their own section conversations.</p></section></>}
   {section==="events"&&<><section className="dashboard-welcome"><span className="eyebrow">PLAN · PREPARE · GATHER</span><h1>Events & rehearsals</h1><p>Stay up to date with rehearsals, performances, meetings and choir gatherings.</p></section><section className="dashboard-card" style={{marginTop:20}}><h2>Published dates will appear here.</h2><p>Your event access is view-only unless your role includes event and logistics management.</p></section></>}
   {section==="gallery"&&<><section className="dashboard-welcome"><span className="eyebrow">MOMENTS WE SHARE</span><h1>Choir gallery</h1><p>Memories of worship, performances, friendships and our choir family.</p></section><section className="dashboard-card" style={{marginTop:20}}><h2>Our memories belong here.</h2><p>The choir's photo and video collection will appear here as authorized committee members publish gallery albums.</p></section></>}
   {section==="profile"&&<><section className="dashboard-welcome"><span className="eyebrow">YOUR ACCOUNT</span><h1>Profile settings</h1><p>Manage your personal details and account password.</p></section><div className="member-profile-settings" style={{marginTop:20}}><ProfileSettings email={user.email??""} initialName={profile.full_name??""} initialPhone={profile.phone??""}/></div></>}
   {!["overview","chat","events","gallery","profile"].includes(section)&&<><section className="dashboard-welcome"><span className="eyebrow">ROLE-BASED WORKSPACE</span><h1>{getWorkspaceSectionTitle(section)}</h1><p>{getWorkspaceSectionNotice(section,roleNames)}</p></section><section className="dashboard-card" style={{marginTop:20}}><h2>{getWorkspaceSectionTitle(section)}</h2><p>This section is access-controlled and reserved for the roles shown in your workspace navigation. Its management tools are not yet available in the current website build.</p></section></>}
   {denied==="1"&&<p role="status" className="auth-success" style={{marginTop:18}}>That section is not available for your assigned role.</p>}
  </div>
 </main>;
}
