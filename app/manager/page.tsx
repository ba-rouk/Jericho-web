import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import ManagerApplications from "@/components/manager-applications";
import WorkspaceDrawer from "@/components/workspace-drawer";
export const dynamic="force-dynamic";
export default async function ManagerPage(){
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/member");
 const {data:role}=await supabase.from("user_roles").select("role_name").eq("user_id",user.id).eq("role_name","manager").maybeSingle();if(!role)redirect("/member/dashboard");
 const {data:profile}=await supabase.from("profiles").select("full_name").eq("id",user.id).maybeSingle();
 const {data:roles}=await supabase.from("choir_roles").select("role_name,display_name,description").order("display_name");
 const {data:applications}=await supabase.from("member_applications").select("id,full_name,phone,voice_part,message,created_at,user_id").eq("status","pending").order("created_at",{ascending:true});
 const items=[{href:"/manager",label:"Overview & applications",icon:"overview"},{href:"/community",label:"Public updates",icon:"updates"},{href:"/events",label:"Events",icon:"events"},{href:"/gallery",label:"Gallery",icon:"gallery"},{href:"/profile",label:"Profile settings",icon:"profile"}];
 return <main className="workspace-page"><WorkspaceDrawer items={items} role="Chairperson / Manager" userLabel={profile?.full_name||user.email||"jerichobreakersrw"} heading="MANAGEMENT" activeHref="/manager"/><div className="workspace-content"><section className="dashboard-welcome"><span className="eyebrow">CHAIRPERSON / MANAGER</span><h1>Manager workspace</h1><p>Welcome, {profile?.full_name||user.email}. Manage choir membership and review new applications.</p></section><section id="applications" className="dashboard-card" style={{marginTop:20}}><span className="eyebrow">MEMBERSHIP</span><h2>Pending applications</h2><ManagerApplications initial={applications??[]} roles={roles??[]}/></section></div></main>;
}
