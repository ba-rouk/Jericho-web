import {createClient} from "@/lib/supabase/server";
import WorkspaceDrawer from "@/components/workspace-drawer";
import ManagerApplicationAlerts from "@/components/manager-application-alerts";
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
 const roleLabel=[...new Set([...(roles?.map(r=>r.choir_roles?.[0]?.display_name||r.role_name.replaceAll("_"," "))??[]),...(Array.isArray(profile.roles)?profile.roles.map((role:string)=>role==="manager"?"Chairperson":role.replaceAll("_"," ")):[])])].join(" · ")||(profile.member_status==="visitor"?"Visitor":profile.member_status==="pending"?"Pending approval":"Unassigned");
 const canReviewApplications=roleNames.some(role=>["manager","vice_chairperson"].includes(role));
 const profileOnly=profile.member_status==="visitor"||profile.member_status==="pending";
 const items=getWorkspaceNavigation(roleNames,"/member",profile.member_status);
 return <div className="member-layout-shell" data-member-status={profile.member_status}>
  {canReviewApplications&&profile.member_status==="active"&&<ManagerApplicationAlerts userId={user.id}/>}
  {!profileOnly&&<WorkspaceDrawer variant="member" items={items} role={roleLabel} userLabel={profile.full_name||user.email||"Choir member"} heading="MEMBER MANAGEMENT" activeHref="" userId={user.id} isManager={canReviewApplications} canReceiveAlerts={profile.member_status==="active"} initialAlertsEnabled={profile.alerts_enabled??false}/>}
  {children}
 </div>;
}
