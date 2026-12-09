import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import WorkspaceDrawer from "@/components/workspace-drawer";
import {getWorkspaceNavigation,isManagerAccount} from "@/lib/role-permissions";

export const dynamic="force-dynamic";

export default async function MemberLayout({children}:{children:React.ReactNode}){
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 // /member is also the existing member sign-in entry point. Nested pages enforce auth below.
 if(!user)return <>{children}</>;
 const {data:profile}=await supabase.from("profiles").select("full_name,member_status,alerts_enabled,roles").eq("id",user.id).maybeSingle();
 if(!profile||!["active","visitor","pending"].includes(profile.member_status??""))return <>{children}</>;
 const {data:roles}=await supabase.from("user_roles").select("role_name,choir_roles(display_name)").eq("user_id",user.id);
 const roleNames=profile.member_status==="visitor"?["visitor"]:[...new Set([...(Array.isArray(profile.roles)?profile.roles:[]),...(roles?.map(r=>r.role_name).filter(Boolean)??[])])];
 if(isManagerAccount(user.email)&&!roleNames.includes("manager"))roleNames.push("manager");
 const formatRole=(role:string)=>role==="manager"?"Chairperson":role.split("_").map((part:string)=>part.charAt(0).toUpperCase()+part.slice(1)).join(" ");
 const assignedRoleNames=[...new Set([...(Array.isArray(profile.roles)?profile.roles as string[]:[]),...(roles?.map(r=>r.role_name).filter(Boolean)??[]),...(isManagerAccount(user.email)?["manager"]:[])])];
 const roleLabel=assignedRoleNames.map((role:string)=>roles?.find(r=>r.role_name===role)?.choir_roles?.[0]?.display_name||formatRole(role)).join(" · ")||(profile.member_status==="visitor"?"Visitor":profile.member_status==="pending"?"Pending approval":"Unassigned");
 const items=getWorkspaceNavigation(roleNames,"/member",profile.member_status);
 return <div className="member-layout-shell">
  <WorkspaceDrawer variant="member" items={items} role={roleLabel} userLabel={profile.full_name||user.email||"Choir member"} heading="MEMBER MANAGEMENT" activeHref="" userId={user.id} isManager={roleNames.includes("manager")} initialAlertsEnabled={profile.alerts_enabled??false}/>
  {children}
 </div>;
}
