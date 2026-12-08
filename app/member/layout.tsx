import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import WorkspaceDrawer from "@/components/workspace-drawer";
import {getWorkspaceNavigation,isChairOrVice} from "@/lib/role-permissions";

export const dynamic="force-dynamic";

export default async function MemberLayout({children}:{children:React.ReactNode}){
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 // /member is also the existing member sign-in entry point. Nested pages enforce auth below.
 if(!user)return <>{children}</>;
 const {data:profile}=await supabase.from("profiles").select("full_name,member_status").eq("id",user.id).maybeSingle();
 if(!profile||!["active","visitor","pending"].includes(profile.member_status??""))return <>{children}</>;
 const {data:roles}=await supabase.from("user_roles").select("role_name,choir_roles(display_name)").eq("user_id",user.id);
 const roleNames=profile.member_status==="visitor"||profile.member_status==="pending"?["visitor"]:(roles?.map(r=>r.role_name)??[]);
 if(roleNames.length===0)roleNames.push("singer");
 const roleLabel=roles?.map(r=>r.choir_roles?.[0]?.display_name||r.role_name.replaceAll("_"," ")).join(" · ")||(profile.member_status==="visitor"||profile.member_status==="pending"?"Visitor":"Singer");
 const items=getWorkspaceNavigation(roleNames,"/member");
 return <div className="member-layout-shell">
  <WorkspaceDrawer variant="member" items={items} role={roleLabel} userLabel={profile.full_name||user.email||"Choir member"} heading="MEMBER MANAGEMENT" activeHref=""/>
  {children}
 </div>;
}
