import {createClient} from "@/lib/supabase/server";
import WorkspaceDrawer from "@/components/workspace-drawer";
import {getWorkspaceNavigation,isManagerAccount} from "@/lib/role-permissions";

export const dynamic="force-dynamic";

export default async function GlobalMemberWorkspace(){
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)return null;
 const {data:profile}=await supabase.from("profiles")
  .select("full_name,member_status,alerts_enabled,roles")
  .eq("id",user.id).maybeSingle();
 const status=profile?.member_status??"";
 if(!profile||!["active","visitor","pending"].includes(status))return null;

 let roles:string[]=[];
 let roleLabel=status==="visitor"?"Visitor":status==="pending"?"Pending approval":"Unassigned";
 if(status==="active"){
  const {data:assigned}=await supabase.from("user_roles")
   .select("role_name,choir_roles(display_name)").eq("user_id",user.id);
  roles=[...new Set([...(Array.isArray(profile.roles)?profile.roles:[]),...(assigned??[]).map(row=>row.role_name).filter(Boolean)])];
  if(isManagerAccount(user.email)&&!roles.includes("manager"))roles.push("manager");
  const labels=[...(assigned??[]).map(row=>row.choir_roles?.[0]?.display_name||row.role_name.replaceAll("_"," ")),...(Array.isArray(profile.roles)?profile.roles.map((role:string)=>role==="manager"?"Chairperson":role.replaceAll("_"," ")):[])];
  roleLabel=[...new Set(labels)].join(" · ")||"Unassigned";
 }
 return <div className="global-member-workspace" data-member-status={status}>
  {status==="active"&&<WorkspaceDrawer
   variant="member"
   items={getWorkspaceNavigation(roles,"/member","active")}
   role={roleLabel}
   userLabel={profile.full_name||user.email||"Choir member"}
   heading=""
   activeHref=""
   userId={user.id}
   canReceiveAlerts
   initialAlertsEnabled={profile.alerts_enabled??false}
  />}
 </div>;
}
