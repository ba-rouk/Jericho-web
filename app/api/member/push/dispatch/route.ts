import {NextResponse} from "next/server";
import {createClient as createAdminClient} from "@supabase/supabase-js";
import webpush from "web-push";
import {createClient} from "@/lib/supabase/server";
import {canWriteWorkspaceSection,isManagerAccount} from "@/lib/role-permissions";

export const runtime="nodejs";
export async function POST(request:Request){
 try{
  const supabase=await createClient();
  const {data:{user},error:userError}=await supabase.auth.getUser();
  if(userError||!user)return NextResponse.json({error:"Sign in required."},{status:401});
  const body=await request.json();
  const kind=body.kind==="event"?"event":body.kind==="announcement"?"announcement":null;
  const relatedId=typeof body.relatedId==="string"?body.relatedId:"";
  if(!kind||!relatedId)return NextResponse.json({error:"A valid published item is required."},{status:400});
  const {data:profile}=await supabase.from("profiles").select("roles,member_status").eq("id",user.id).maybeSingle();
  const {data:assigned}=await supabase.from("user_roles").select("role_name").eq("user_id",user.id);
  const roles=[...new Set([...(Array.isArray(profile?.roles)?profile.roles:[]),...(assigned??[]).map(row=>row.role_name)])];
  if(isManagerAccount(user.email)&&!roles.includes("manager"))roles.push("manager");
  if(profile?.member_status!=="active"||!canWriteWorkspaceSection(kind==="event"?"events":"announcements",roles))return NextResponse.json({error:"You are not allowed to send this notification."},{status:403});
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey=process.env.SUPABASE_SERVICE_ROLE_KEY;
  const publicKey=process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey=process.env.VAPID_PRIVATE_KEY;
  const subject=process.env.VAPID_SUBJECT;
  if(!url||!serviceKey||!publicKey||!privateKey||!subject)return NextResponse.json({ok:true,sent:0,configured:false});
  const admin=createAdminClient(url,serviceKey,{auth:{autoRefreshToken:false,persistSession:false}});
  const table=kind==="event"?"events":"announcements";
  const {data:item,error:itemError}=await admin.from(table).select("*").eq("id",relatedId).eq("status","published").maybeSingle();
  if(itemError)throw itemError;
  if(!item)return NextResponse.json({error:"The item is not published."},{status:404});
  const title=kind==="event"?"New choir event: "+item.title:"New choir announcement: "+item.title;
  const bodyText=kind==="event"?[item.description,item.location?"Location: "+item.location:null,item.starts_at?"Starts: "+new Date(item.starts_at).toLocaleString():null].filter(Boolean).join(" · "):String(item.body||"A new announcement has been published.");
  const {data:members,error:membersError}=await admin.from("profiles").select("id").eq("member_status","active").eq("alerts_enabled",true);
  if(membersError)throw membersError;
  const ids=(members??[]).map(row=>row.id);
  if(!ids.length)return NextResponse.json({ok:true,sent:0,configured:true});
  const {data:subscriptions,error:subscriptionsError}=await admin.from("push_subscriptions").select("id,user_id,endpoint,p256dh,auth_secret").in("user_id",ids);
  if(subscriptionsError)throw subscriptionsError;
  webpush.setVapidDetails(subject,publicKey,privateKey);
  const payload=JSON.stringify({title,body:bodyText.slice(0,220),url:kind==="event"?"/events":"/member/announcements",tag:"jericho-"+kind+"-"+relatedId});
  const results=await Promise.allSettled((subscriptions??[]).map(async subscription=>{
   try{await webpush.sendNotification({endpoint:subscription.endpoint,keys:{p256dh:subscription.p256dh,auth:subscription.auth_secret}},payload);}
   catch(error:any){if(error?.statusCode===404||error?.statusCode===410)await admin.from("push_subscriptions").delete().eq("id",subscription.id);throw error;}
  }));
  return NextResponse.json({ok:true,sent:results.filter(result=>result.status==="fulfilled").length,failed:results.filter(result=>result.status==="rejected").length,configured:true});
 }catch(error){
  console.error("Jericho member push dispatch failed:",error);
  return NextResponse.json({error:error instanceof Error?error.message:"Could not send push notifications."},{status:500});
 }
}
