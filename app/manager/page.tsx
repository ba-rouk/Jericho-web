import {redirect} from "next/navigation";
import Link from "next/link";
import {createClient} from "@/lib/supabase/server";
import ManagerApplications from "@/components/manager-applications";
export const dynamic="force-dynamic";
export default async function ManagerPage(){
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/member");
 const {data:role}=await supabase.from("user_roles").select("role_name").eq("user_id",user.id).eq("role_name","manager").maybeSingle();if(!role)redirect("/member/dashboard");
 const {data:profile}=await supabase.from("profiles").select("full_name").eq("id",user.id).maybeSingle();
 const {data:roles}=await supabase.from("choir_roles").select("role_name,display_name,description").order("display_name");
 const {data:applications}=await supabase.from("member_applications").select("id,full_name,phone,voice_part,message,created_at,user_id").eq("status","pending").order("created_at",{ascending:true});
 return <main className="member-workspace"><aside className="member-sidebar"><div className="member-sidebar-brand"><span className="brand-mark brand-mark-small">♫</span><span><strong>JERICHO BREAKERS</strong><small>MANAGEMENT</small></span></div><p className="member-sidebar-label">MANAGEMENT</p><nav><Link href="/manager" aria-current="page"><span>◫</span>Overview & applications</Link><Link href="/community"><span>◉</span>Public updates</Link><Link href="/events"><span>▦</span>Events</Link><Link href="/gallery"><span>▧</span>Gallery</Link><Link href="/profile"><span>◎</span>Profile settings</Link></nav><p className="member-sidebar-label">SIGNED IN AS</p><p className="auth-muted" style={{padding:"0 9px"}}>{profile?.full_name||user.email}</p></aside><div className="member-main"><section className="dashboard-welcome"><span className="eyebrow">CHAIRPERSON / MANAGER</span><h1>Manager workspace</h1><p>Welcome, {profile?.full_name||user.email}. Manage choir membership and review new applications.</p></section><section id="applications" className="dashboard-card" style={{marginTop:20}}><span className="eyebrow">MEMBERSHIP</span><h2>Pending applications</h2><ManagerApplications initial={applications??[]} roles={roles??[]}/></section></div></main>;
}