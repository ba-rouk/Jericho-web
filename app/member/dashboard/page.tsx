import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import WorkspaceDrawer from "@/components/workspace-drawer";
export const dynamic="force-dynamic";
export default async function MemberDashboard(){
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/member");
 const {data:profile}=await supabase.from("profiles").select("full_name,member_status").eq("id",user.id).single();
 if(profile?.member_status!=="active")redirect("/member?pending=1");
 const {data:roles}=await supabase.from("user_roles").select("role_name,choir_roles(display_name,description)").eq("user_id",user.id);
 if(roles?.some(r=>r.role_name==="manager"))redirect("/manager");
 const {data:announcements}=await supabase.from("announcements").select("id,title,body,published_at").eq("status","published").in("visibility",["public","members"]).order("published_at",{ascending:false}).limit(10);
 const items=[{href:"/member/dashboard",label:"Overview",icon:"overview"},{href:"/messages",label:"Member chat",icon:"updates"},{href:"/events",label:"Events & rehearsals",icon:"events"},{href:"/gallery",label:"Choir gallery",icon:"gallery"},{href:"/profile",label:"Profile settings",icon:"profile"}];
 return <main className="workspace-page"><WorkspaceDrawer items={items} role={roles?.map(r=>r.role_name.replaceAll("_"," ")).join(" · ")||"Choir member"} userLabel={profile?.full_name||user.email||"Choir member"} heading="WORKSPACE" activeHref="/member/dashboard"/><div className="workspace-content"><section className="dashboard-welcome"><span className="eyebrow">MEMBER SPACE</span><h1>Welcome, {profile?.full_name||user.email}</h1><p>Your choir updates, announcements and member tools.</p><div className="role-tags">{roles?.map(r=><span key={r.role_name}>{r.role_name.replaceAll("_"," ")}</span>)}</div></section><section className="dashboard-card role-duties" style={{marginTop:20}}><span className="eyebrow">YOUR ASSIGNED RESPONSIBILITIES</span><h2>What your role includes</h2>{roles?.length?roles.map((r:any)=><article className="announcement-item" key={r.role_name}><h3>{r.choir_roles?.display_name||r.role_name.replaceAll("_"," ")}</h3><p>{r.choir_roles?.description||"Your duties are assigned by the choir manager."}</p></article>):<p>Your role will be assigned by the choir manager.</p>}</section><section className="dashboard-card" style={{marginTop:20}}><span className="eyebrow">YOUR COMMUNITY</span><h2>Choir announcements</h2>{announcements?.length?announcements.map(a=><div className="announcement-item" key={a.id}><h3>{a.title}</h3><p>{a.body}</p></div>):<p>No announcements have been published yet.</p>}</section></div></main>;
}
