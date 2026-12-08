import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import ProfileSettings from "@/components/profile-settings";
import ManagerApplications from "@/components/manager-applications";
import MemberMessages from "@/components/member-messages";
import ManagerContentTools from "@/components/manager-content-tools";
import {canAccessWorkspaceSection,getWorkspaceSectionTitle,isManagerAccount} from "@/lib/role-permissions";

export const dynamic="force-dynamic";
const routeSections:Record<string,string>={updates:"announcements",contributions:"finance",settings:"profile"};
export default async function MemberSectionPage({params}:{params:Promise<{section:string}>}){
 const {section:slug}=await params;
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect(`/sign-in?next=/member/${slug}`);
 const {data:profile}=await supabase.from("profiles").select("full_name,phone,member_status").eq("id",user.id).maybeSingle();
 if(profile?.member_status==="pending"&&slug!=="settings")redirect("/member/settings");
 if(profile?.member_status==="suspended")redirect("/member?status=suspended");
 if(!profile||!["active","visitor","pending"].includes(profile.member_status))redirect("/member");
 const {data:roles}=await supabase.from("user_roles").select("role_name,choir_roles(display_name,description)").eq("user_id",user.id);
 const roleNames=profile.member_status==="visitor"?["visitor"]:(roles?.map(r=>r.role_name).filter(Boolean)??[]);
 if(isManagerAccount(user.email)&&!roleNames.includes("manager"))roleNames.push("manager");
 if(profile.member_status==="active"&&roleNames.length===0&&slug!=="settings")redirect("/member/settings");
 const section=slug==="contributions" && !roleNames.some(r=>["manager","vice_chairperson","treasurer","accountant"].includes(r)) ? "my-contributions" : (routeSections[slug]||slug);
 if(!canAccessWorkspaceSection(section,roleNames,profile.member_status))redirect("/member/settings");
 const title=slug==="updates"?"Announcements":slug==="contributions"?"Contributions":slug==="settings"?"Profile settings":getWorkspaceSectionTitle(section);
 if(section==="chat"){
  const {data:contacts}=profile.member_status==="active"
   ? await supabase.from("profiles").select("id,full_name,email,avatar_url").eq("member_status","active").neq("id",user.id).order("full_name",{ascending:true})
   : {data:[]};
  return <MemberMessages viewerId={user.id} viewerName={profile.full_name||user.email||"Choir member"} isVisitor={profile.member_status!=="active"} contacts={contacts??[]} canReplyToVisitors={roleNames.some(role=>["manager","vice_chairperson","secretary","publicity_media"].includes(role))} backHref={profile.member_status==="pending"?"/":"/member/dashboard"}/>;
 }

 if((section==="gallery"||section==="events")&&roleNames.includes("manager")){
  return <main className="workspace-page member-workspace-page"><div className="workspace-content"><section className="dashboard-welcome"><span className="eyebrow">MEMBER MANAGEMENT</span><h1>{title}</h1><p>{section==="gallery"?"Create albums, upload choir photos and write captions for the public or member gallery.":"Publish events, add event pictures and notify every active member."}</p></section><ManagerContentTools userId={user.id} section={section}/></div></main>;
 }
 if(section==="my-contributions"){
  const {data:contributor}=await supabase.from("contributors").select("id,full_name").eq("profile_id",user.id).maybeSingle();
  if(!contributor)return <main className="workspace-page member-workspace-page"><div className="workspace-content"><section className="dashboard-welcome"><span className="eyebrow">YOUR CONTRIBUTIONS</span><h1>My contributions</h1><p>Your personal contribution and payment status only.</p></section><section className="dashboard-card" style={{marginTop:20}}><h2>No contribution profile linked yet</h2><p>Choir finance leadership can link your member profile when recording your first contribution. No other members' payment information is visible here.</p></section></div></main>;
  const [{data:campaigns},{data:payments}]=await Promise.all([
   supabase.from("contribution_campaigns").select("id,title,amount_due,currency,deadline").eq("status","open").eq("visibility","members").order("created_at",{ascending:false}),
   supabase.from("contribution_payments").select("id,campaign_id,amount,currency,paid_at,payment_method").eq("contributor_id",contributor.id).order("paid_at",{ascending:false})
  ]);
  const personalCampaigns=(campaigns??[]).map(campaign=>{
   const paid=(payments??[]).filter(payment=>payment.campaign_id===campaign.id).reduce((sum,payment)=>sum+Number(payment.amount),0);
   const due=Number(campaign.amount_due);
   return {...campaign,paid,balance:Math.max(0,due-paid)};
  });
  const fmt=(amount:number,currency:string)=>new Intl.NumberFormat("en",{maximumFractionDigits:0}).format(amount)+" "+currency;
  return <main className="workspace-page member-workspace-page"><div className="workspace-content"><section className="dashboard-welcome"><span className="eyebrow">YOUR CONTRIBUTIONS</span><h1>My contributions</h1><p>Only your own contribution status and receipts are shown here.</p></section><section className="dashboard-card" style={{marginTop:20}}><h2>Your contribution status</h2>{personalCampaigns.length?personalCampaigns.map(campaign=><article className="announcement-item" key={campaign.id}><h3>{campaign.title}</h3><p>Expected: {fmt(Number(campaign.amount_due),campaign.currency)} · Paid: {fmt(campaign.paid,campaign.currency)} · Remaining: {fmt(campaign.balance,campaign.currency)}</p><p>{campaign.deadline?"Deadline: "+new Date(campaign.deadline+"T00:00:00").toLocaleDateString():"No deadline set"}</p></article>):<p>There are no open member contribution campaigns at the moment.</p>}</section><section className="dashboard-card" style={{marginTop:16}}><h2>Your payment history</h2>{payments?.length?payments.map(payment=><article className="announcement-item" key={payment.id}><h3>{fmt(Number(payment.amount),payment.currency)}</h3><p>{new Date(payment.paid_at).toLocaleString()} · {payment.payment_method.replaceAll("_"," ")}</p></article>):<p>No payments have been recorded against your profile yet.</p>}</section></div></main>;
 }
 if(section==="profile")return <main className="workspace-page member-workspace-page"><div className="workspace-content"><section className="dashboard-welcome"><span className="eyebrow">YOUR ACCOUNT</span><h1>Profile settings</h1><p>Manage your personal details and account password.</p></section><div className="member-profile-settings" style={{marginTop:20}}><ProfileSettings email={user.email??""} initialName={profile.full_name??""} initialPhone={profile.phone??""}/></div></div></main>;
 if(section==="applications"){
  if(!isChair(roleNames))redirect("/member/settings");
  const [{data:roleOptions},{data:applications}]=await Promise.all([supabase.from("choir_roles").select("role_name,display_name,description").order("display_name"),supabase.from("member_applications").select("id,full_name,phone,voice_part,message,created_at,user_id").eq("status","pending").order("created_at",{ascending:true})]);
  const assignable=(roleOptions??[]).filter(r=>roleNames.includes("manager")||r.role_name!=="manager");
  return <main className="workspace-page member-workspace-page"><div className="workspace-content"><section className="dashboard-card"><span className="eyebrow">MEMBERSHIP</span><h1>Pending applications</h1><p>Review applications and approve eligible choir members.</p><ManagerApplications initial={applications??[]} roles={assignable}/></section></div></main>;
 }
 const isManager=roleNames.includes("manager");
 return <main className="workspace-page member-workspace-page"><div className="workspace-content"><section className="dashboard-welcome"><span className="eyebrow">MEMBER MANAGEMENT</span><h1>{title}</h1></section><section className="dashboard-card" style={{marginTop:20}}><h2>{title}</h2><p>{isManager ? "You have full manager access to this section." : "This section is available according to your assigned choir role."}</p></section></div></main>;
}
function isChair(roles:string[]){return roles.some(role=>role==="manager"||role==="vice_chairperson");}
