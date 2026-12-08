import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {isManagerAccount} from "@/lib/role-permissions";
import MemberNotifications from "@/components/member-notifications";

export const dynamic="force-dynamic";

export default async function MemberDashboard(){
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user) redirect("/sign-in?next=/member/dashboard");
 const {data:profile}=await supabase.from("profiles").select("full_name,member_status").eq("id",user.id).maybeSingle();
 if(profile?.member_status==="pending" || profile?.member_status==="visitor") redirect("/member/settings");
 if(profile?.member_status==="suspended") redirect("/member?status=suspended");
 if(!profile||!["active","visitor"].includes(profile.member_status)) redirect("/member");
 const [{data:announcements},{data:notifications}]=await Promise.all([
  supabase.from("announcements").select("id,title,body,published_at").eq("status","published").in("visibility",["public","members"]).order("published_at",{ascending:false}).limit(10),
  supabase.from("notifications").select("id,title,body,kind,related_id,read_at,created_at").eq("recipient_id",user.id).order("created_at",{ascending:false}).limit(15)
 ]);
 const {data:roles}=await supabase.from("user_roles").select("role_name").eq("user_id",user.id);
 const roleNames=roles?.map(r=>r.role_name).filter(Boolean)??[];
 if(isManagerAccount(user.email)&&!roleNames.includes("manager"))roleNames.push("manager");
 if(roleNames.length===0) redirect("/member/settings");
 return <main className="workspace-page member-workspace-page"><div className="workspace-content">
  <section className="dashboard-welcome"><span className="eyebrow">MEMBER SPACE</span><h1>Welcome, {profile.full_name||user.email}</h1><p>Your choir updates, announcements and member tools.</p><div className="role-tags">{roleNames.map(role=><span key={role}>{role.replaceAll("_"," ")}</span>)}</div></section>
  <MemberNotifications initial={notifications??[]}/>
  <section className="dashboard-card" style={{marginTop:20}}><span className="eyebrow">YOUR COMMUNITY</span><h2>Choir announcements</h2>{announcements?.length?announcements.map(item=><article className="announcement-item" key={item.id}><h3>{item.title}</h3><p>{item.body}</p></article>):<p>No announcements have been published yet.</p>}</section>
 </div></main>;
}
