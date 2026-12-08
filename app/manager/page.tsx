import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import ManagerApplications from "@/components/manager-applications";
export const dynamic="force-dynamic";
export default async function ManagerPage() {
 const supabase=await createClient(); const {data:{user}}=await supabase.auth.getUser();
 if(!user) redirect("/member");
 const {data:role}=await supabase.from("user_roles").select("role_name").eq("user_id",user.id).eq("role_name","manager").maybeSingle();
 if(!role) redirect("/member/dashboard");
 const {data:roles}=await supabase.from("choir_roles").select("role_name,display_name,description").order("display_name");
 const {data:applications}=await supabase.from("member_applications").select("id,full_name,phone,voice_part,message,created_at,user_id").eq("status","pending").order("created_at",{ascending:true});
 return <main className="dashboard-page"><span className="eyebrow">CHOIR MANAGEMENT</span><h1>Manager workspace</h1><p>Review applications and approve new singers.</p><ManagerApplications initial={applications??[]} roles={roles??[]}/></main>;
}