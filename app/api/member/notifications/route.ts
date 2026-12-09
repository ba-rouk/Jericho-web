import {NextResponse} from "next/server";
import {createClient as createSupabaseClient} from "@supabase/supabase-js";
import webpush from "web-push";
import {createClient} from "@/lib/supabase/server";

export const runtime="nodejs";
const siteUrl=(process.env.NEXT_PUBLIC_SITE_URL||"https://jerichobreakers.onrender.com").replace(/\/$/,"");
const reviewerRoles=["manager","vice_chairperson","secretary"];
const announcementRoles=["manager","vice_chairperson","secretary","music_director","publicity_media","events_logistics","chaplain"];

export async function POST(request:Request){
 try{
  const supabase=await createClient();
  const {data:{user},error:userError}=await supabase.auth.getUser();
  if(userError||!user)return NextResponse.json({error:"Sign in to send notifications."},{status:401});
  const body=await request.json();
  const kind=body.kind==="event"?"event":body.kind==="announcement"?"announcement":null;
  const id=typeof body.id==="string"?body.id:"";
  if(!kind||!id)return NextResponse.json({error:"A published event or announcement is required."},{status:400});
  const [{data:profile,error:profileError},{data:roleRows,error:roleError}]=await Promise.all([
   supabase.from("profiles").select("member_status,roles").eq("id",user.id).maybeSingle(),
   supabase.from("user_roles").select("role_name").eq("user_id",user.id)
  ]);
  if(profileError)throw profileError;if(roleError)throw roleError;
  const roles=[...new Set([...(Array.isArray(profile?.roles)?profile.roles:[]),...(roleRows??[]).map((r:any)=>r.role_name)])];
  const authorized=kind==="event"
   ?roles.some(role=>["manager","vice_chairperson","events_logistics"].includes(role))
   :roles.some(role=>announcementRoles.includes(role))||(roles.includes("treasurer")&&body.category==="payment");
  if(profile?.member_status!=="active"||!authorized)return NextResponse.json({error:"You do not have permission to notify members about this update."},{status:403});
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,serviceKey=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!serviceKey)return NextResponse.json({error:"Server notification delivery is not configured."},{status:503});
  const admin=createSupabaseClient(url,serviceKey,{auth:{autoRefreshToken:false,persistSession:false}});
  let record:any;
  if(kind==="event"){
   const {data,error}=await admin.from("events").select("id,title,description,location,starts_at,status").eq("id",id).eq("status","published").maybeSingle();
   if(error)throw error;if(!data)return NextResponse.json({error:"Publish the event before notifying members."},{status:404});record=data;
  }else{
   const {data,error}=await admin.from("announcements").select("id,title,body,category,status,visibility").eq("id",id).eq("status","published").maybeSingle();
   if(error)throw error;if(!data)return NextResponse.json({error:"Publish the announcement before notifying members."},{status:404});record=data;
  }
  const title=kind==="event"?"New choir event: "+record.title:"Jericho Breakers announcement: "+record.title;
  const summary=kind==="event"
   ?[record.description,record.location?"Location: "+record.location:null,"Starts: "+new Date(record.starts_at).toLocaleString()].filter(Boolean).join(" · ")
   :record.body;
  const notificationBody=(summary||"A new update has been published.").slice(0,900);
  const path=kind==="event"?"/events":"/member/announcements";
  const {data:recipients,error:recipientsError}=await admin.from("profiles").select("id").eq("member_status","active").neq("id",user.id);
  if(recipientsError)throw recipientsError;
  const ids=(recipients??[]).map((p:any)=>p.id);
  if(!ids.length)return NextResponse.json({ok:true,recipients:0,pushSent:0});
  const notificationRows=ids.map((recipient_id:string)=>({recipient_id,title,body:notificationBody,kind,related_table:kind==="event"?"events":"announcements",related_id:id}));
  const {error:insertError}=await admin.from("notifications").insert(notificationRows);
  if(insertError)throw insertError;
  const publicVapid=process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,privateVapid=process.env.VAPID_PRIVATE_KEY,subject=process.env.VAPID_SUBJECT;
  let pushSent=0;
  if(publicVapid&&privateVapid&&subject){
   webpush.setVapidDetails(subject,publicVapid,privateVapid);
   const {data:subscriptions,error:subError}=await admin.from("push_subscriptions").select("id,user_id,endpoint,p256dh,auth_secret").in("user_id",ids);
   if(subError)throw subError;
   const payload=JSON.stringify({title,body:notificationBody,url:path,tag:kind+"-"+id});
   const results=await Promise.allSettled((subscriptions??[]).map(async(sub:any)=>{
    try{await webpush.sendNotification({endpoint:sub.endpoint,keys:{p256dh:sub.p256dh,auth:sub.auth_secret}},payload);}
    catch(error:any){if(error?.statusCode===404||error?.statusCode===410)await admin.from("push_subscriptions").delete().eq("id",sub.id);throw error;}
   }));
   pushSent=results.filter(result=>result.status==="fulfilled").length;
   results.filter(result=>result.status==="rejected").forEach(result=>console.error("Jericho member push delivery failed:",result.reason));
  }
  return NextResponse.json({ok:true,recipients:ids.length,pushSent,pushConfigured:Boolean(publicVapid&&privateVapid&&subject)});
 }catch(error){
  console.error("Jericho member push dispatch failed:",error);
  return NextResponse.json({error:error instanceof Error?error.message:"Could not send member notifications."},{status:500});
 }
}
