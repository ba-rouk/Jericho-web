import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import WorkspaceDrawer from "@/components/workspace-drawer";
import ProfileSettings from "@/components/profile-settings";
export const dynamic="force-dynamic";
type DashboardProps={searchParams:Promise<{section?:string}>};
export default async function MemberDashboard({searchParams}:DashboardProps){
 const {section:requestedSection}=await searchParams;
 const section=["overview","chat","events","gallery","profile"].includes(requestedSection||"")?requestedSection||"overview":"overview";
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/member");
 const {data:profile}=await supabase.from("profiles").select("full_name,phone,member_status").eq("id",user.id).single();
 if(profile?.member_status!=="active")redirect("/member?pending=1");
 const {data:roles}=await supabase.from("user_roles").select("role_name,choir_roles(display_name,description)").eq("user_id",user.id);
 if(roles?.some(r=>r.role_name==="manager"))redirect("/manager");
 const {data:announcements}=await supabase.from("announcements").select("id,title,body,published_at").eq("status","published").in("visibility",["public","members"]).order("published_at",{ascending:false}).limit(10);
 const items=[
  {href:"/member/dashboard",label:"Overview",icon:"overview"},
  {href:"/member/dashboard?section=chat",label:"Member chat",icon:"chat"},
  {href:"/member/dashboard?section=events",label:"Events & rehearsals",icon:"events"},
  {href:"/member/dashboard?section=gallery",label:"Choir gallery",icon:"gallery"},
  {href:"/member/dashboard?section=profile",label:"Profile settings",icon:"profile"}
 ];
 const activeHref=section==="overview"?"/member/dashboard":`/member/dashboard?section=${section}`;
 return <main className="workspace-page member-workspace-page"><WorkspaceDrawer variant="member" items={items} role={roles?.map(r=>r.role_name.replaceAll("_"," ")).join(" · ")||"Choir member"} userLabel={profile?.full_name||user.email||"Choir member"} heading="MEMBER SPACE" activeHref={activeHref}/><div className="workspace-content">
 {section==="overview"&&<><section className="dashboard-welcome"><span className="eyebrow">MEMBER SPACE</span><h1>Welcome, {profile?.full_name||user.email}</h1><p>Your choir updates, announcements and member tools.</p><div className="role-tags">{roles?.map(r=><span key={r.role_name}>{r.role_name.replaceAll("_"," ")}</span>)}</div></section><section className="dashboard-card role-duties" style={{marginTop:20}}><span className="eyebrow">YOUR ASSIGNED RESPONSIBILITIES</span><h2>What your role includes</h2>{roles?.length?roles.map((r:any)=><article className="announcement-item" key={r.role_name}><h3>{r.choir_roles?.display_name||r.role_name.replaceAll("_"," ")}</h3><p>{r.choir_roles?.description||"Your duties are assigned by the choir manager."}</p></article>):<p>Your role will be assigned by the choir manager.</p>}</section><section className="dashboard-card" style={{marginTop:20}}><span className="eyebrow">YOUR COMMUNITY</span><h2>Choir announcements</h2>{announcements?.length?announcements.map(a=><div className="announcement-item" key={a.id}><h3>{a.title}</h3><p>{a.body}</p></div>):<p>No announcements have been published yet.</p>}</section></>}
 {section==="chat"&&<><section className="dashboard-welcome"><span className="eyebrow">PRIVATE MEMBERS' SPACE</span><h1>Members' chat</h1><p>Your approved member space for choir conversations.</p></section><section className="dashboard-card" style={{marginTop:20}}><h2>Chat is being prepared.</h2><p>Private messaging is reserved for approved choir members.</p></section></>}
 {section==="events"&&<><section className="dashboard-welcome"><span className="eyebrow">PLAN · PREPARE · GATHER</span><h1>Events & rehearsals</h1><p>Stay up to date with rehearsals, performances, meetings and choir gatherings.</p></section><section className="dashboard-card" style={{marginTop:20}}><h2>New dates will appear here.</h2><p>Published choir events and rehearsal schedules will appear in this space.</p></section></>}
 {section==="gallery"&&<><section className="dashboard-welcome"><span className="eyebrow">MOMENTS WE SHARE</span><h1>Choir gallery</h1><p>Memories of worship, performances, friendships and our choir family.</p></section><section className="dashboard-card" style={{marginTop:20}}><h2>Our memories belong here.</h2><p>The choir's photo and video collection will appear here as authorized committee members publish gallery albums.</p></section></>}
 {section==="profile"&&<><section className="dashboard-welcome"><span className="eyebrow">YOUR ACCOUNT</span><h1>Profile settings</h1><p>Manage your personal details and account password.</p></section><div className="member-profile-settings" style={{marginTop:20}}><ProfileSettings email={user.email??""} initialName={profile?.full_name??""} initialPhone={(profile as any)?.phone??""}/></div></>}
 </div></main>;
}
