import {NextResponse} from "next/server";
import {createClient as createSupabaseClient} from "@supabase/supabase-js";
import webpush from "web-push";
import {createClient} from "@/lib/supabase/server";
import {getManagerPushRecipientIds} from "@/lib/manager-push-targets";

export const runtime="nodejs";

type ManagerTarget={user_id:string;profiles:any};
const appUrl=(process.env.NEXT_PUBLIC_SITE_URL||"https://jerichobreakers.onrender.com").replace(/\/$/,"");
const FEEDBACK_FUNCTION_URL="https://zzoqklrvivrmmuasizkq.supabase.co/functions/v1/jericho-feedback";
const SITE_ORIGIN="https://jerichobreakers.onrender.com";
function profileFrom(row:ManagerTarget){return Array.isArray(row.profiles)?row.profiles[0]??{}:row.profiles??{};}
function e164(value:string){return /^\+\d{7,15}$/.test(value);}

async function sendWhatsApp(number:string,text:string):Promise<boolean>{
 const recipient=number.replace(/\D/g,"");
 if(process.env.WHATSAPP_ACCESS_TOKEN&&process.env.WHATSAPP_PHONE_NUMBER_ID&&process.env.WHATSAPP_API_VERSION){
  const response=await fetch(`https://graph.facebook.com/${process.env.WHATSAPP_API_VERSION}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`,{
   method:"POST",headers:{Authorization:`Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,"Content-Type":"application/json"},
   body:JSON.stringify({messaging_product:"whatsapp",to:recipient,type:"text",text:{preview_url:false,body:text}})
  });
  if(!response.ok)throw new Error("WhatsApp Cloud API rejected the message.");
  return true;
 }
 if(process.env.TWILIO_ACCOUNT_SID&&process.env.TWILIO_AUTH_TOKEN&&process.env.TWILIO_WHATSAPP_FROM){
  const params=new URLSearchParams({From:process.env.TWILIO_WHATSAPP_FROM.startsWith("whatsapp:")?process.env.TWILIO_WHATSAPP_FROM:"whatsapp:"+process.env.TWILIO_WHATSAPP_FROM,To:"whatsapp:+"+recipient,Body:text});
  const credentials=Buffer.from(process.env.TWILIO_ACCOUNT_SID+":"+process.env.TWILIO_AUTH_TOKEN).toString("base64");
  const response=await fetch(`https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Messages.json`,{method:"POST",headers:{Authorization:"Basic "+credentials,"Content-Type":"application/x-www-form-urlencoded"},body:params});
  if(!response.ok)throw new Error("Twilio WhatsApp rejected the message.");
  return true;
 }
 return false;
}

async function sendEmail(email:string,subject:string,text:string):Promise<boolean>{
 if(!process.env.RESEND_API_KEY||!process.env.RESEND_FROM_EMAIL)return false;
 const response=await fetch("https://api.resend.com/emails",{
  method:"POST",headers:{Authorization:"Bearer "+process.env.RESEND_API_KEY,"Content-Type":"application/json"},
  body:JSON.stringify({from:process.env.RESEND_FROM_EMAIL,to:[email],subject,text})
 });
 if(!response.ok)throw new Error("Resend rejected the manager email.");
 return true;
}

async function sendFeedbackStyleApplicationEmail(email:string,summary:string,forwardedFor:string):Promise<boolean>{
 const publishableKey=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 if(!publishableKey)return false;
 try{
  const response=await fetch(FEEDBACK_FUNCTION_URL,{
   method:"POST",headers:{"Content-Type":"application/json","apikey":publishableKey,"Origin":SITE_ORIGIN,"x-forwarded-for":forwardedFor},
   body:JSON.stringify({email,message:summary,pagePath:"/member/applications"})
  });
  const result=await response.json().catch(()=>({}));
  if(!response.ok||result.sent!==true){console.error("Membership feedback-style email failed:",response.status,result.error||"unknown error");return false;}
  return true;
 }catch(error){console.error("Membership feedback-style email failed:",error);return false;}
}

async function dispatchManagerAlerts(application:any){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
 const serviceKey=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!serviceKey)return {whatsapp:false,email:false,push:false,configured:false};
 const admin=createSupabaseClient(url,serviceKey,{auth:{autoRefreshToken:false,persistSession:false}});
 const {data:managerRows,error}=await admin.from("user_roles").select("user_id,profiles:profiles!user_roles_user_id_fkey(email,whatsapp_number,alerts_enabled)").in("role_name",["manager","vice_chairperson"]);
 if(error)throw error;
 const managers=(managerRows??[]).map((row:ManagerTarget)=>({userId:row.user_id,...profileFrom(row)}));
 const {data:accountManager}=await admin.from("profiles").select("id,email,whatsapp_number,alerts_enabled").eq("email","jerichobreakersrw@gmail.com").eq("member_status","active").maybeSingle();
 if(accountManager&&!managers.some((manager:any)=>manager.userId===accountManager.id))managers.push({userId:accountManager.id,...accountManager});
 const summary=[
  "A new membership application has been submitted.",
  "Applicant: "+application.full_name,
  "Email: "+(application.email||"Not provided"),
  "Voice part: "+application.voice_part,
  "Phone: "+(application.phone_number||"Not provided"),
  "WhatsApp: "+(application.whatsapp_number||"Not provided"),
  "Review: "+appUrl+"/member/applications"
 ].join("\n");
 const result={whatsapp:false,email:false,push:false,configured:true};
 for(const manager of managers){
  let whatsappSent=false;
  if(manager.whatsapp_number){
   try{whatsappSent=await sendWhatsApp(manager.whatsapp_number,"Jericho Breakers — New Member Application\n\n"+summary);result.whatsapp=result.whatsapp||whatsappSent;}
   catch(error){console.error("Jericho Breakers WhatsApp notification failed:",error);}
  }
  if(!whatsappSent&&manager.email){
   try{const sent=await sendEmail(manager.email,"Jericho Breakers — New Member Application",summary);result.email=result.email||sent;}
   catch(error){console.error("Jericho Breakers email notification failed:",error);}
  }
 }
 const publicVapid=process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
 const privateVapid=process.env.VAPID_PRIVATE_KEY;
 const vapidSubject=process.env.VAPID_SUBJECT;
 const targets=getManagerPushRecipientIds(managers);
 if(targets.length&&publicVapid&&privateVapid&&vapidSubject){
  try{
   webpush.setVapidDetails(vapidSubject,publicVapid,privateVapid);
   const {data:subscriptions,error:subscriptionError}=await admin.from("push_subscriptions").select("id,user_id,endpoint,p256dh,auth_secret").in("user_id",targets);
   if(subscriptionError)throw subscriptionError;
   const payload=JSON.stringify({title:"Jericho Breakers — New Member Application",body:application.full_name+" applied to join as "+application.voice_part+". Tap to review.",url:"/member/applications",tag:"member-application-"+application.id});
   const results=await Promise.allSettled((subscriptions??[]).map(async(subscription:any)=>{
    try{await webpush.sendNotification({endpoint:subscription.endpoint,keys:{p256dh:subscription.p256dh,auth:subscription.auth_secret}},payload);}
    catch(error:any){if(error?.statusCode===404||error?.statusCode===410)await admin.from("push_subscriptions").delete().eq("id",subscription.id);throw error;}
   }));
   result.push=results.some(item=>item.status==="fulfilled");
   results.filter(item=>item.status==="rejected").forEach(item=>console.error("Jericho Breakers push notification failed:",item.reason));
  }catch(error){console.error("Jericho Breakers push dispatch failed:",error);}
 }
 return result;
}

export async function POST(request:Request){
 try{
  const supabase=await createClient();
  const {data:{user},error:userError}=await supabase.auth.getUser();
  if(userError||!user)return NextResponse.json({error:"Sign in before submitting a membership application."},{status:401});
  const body=await request.json();
  const fullName=typeof body.fullName==="string"?body.fullName.trim():"";
  const applicantEmail=typeof body.email==="string"?body.email.trim().toLowerCase():"";
  const phoneNumber=typeof body.phoneNumber==="string"?body.phoneNumber.trim():"";
  const whatsappNumber=typeof body.whatsappNumber==="string"?body.whatsappNumber.trim():"";
  const voicePart=typeof body.voicePart==="string"?body.voicePart:"other";
  const message=typeof body.message==="string"?body.message.trim():"";
  const submittedRuleIds=Array.isArray(body.acceptedRuleIds)?[...new Set(body.acceptedRuleIds.filter((id:unknown):id is string=>typeof id==="string"))]:[];
  if(fullName.length<2||fullName.length>120)return NextResponse.json({error:"Enter your full name."},{status:400});
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(applicantEmail)||applicantEmail.length>254)return NextResponse.json({error:"Enter a valid email address."},{status:400});
  if(!e164(phoneNumber))return NextResponse.json({error:"Enter a valid phone number, including its country calling code."},{status:400});
  if(whatsappNumber&&!e164(whatsappNumber))return NextResponse.json({error:"Enter a valid WhatsApp number, including its country calling code."},{status:400});
  if(!["soprano","alto","tenor","bass","other"].includes(voicePart))return NextResponse.json({error:"Choose a valid voice part."},{status:400});
  if(body.rulesAgreed!==true)return NextResponse.json({error:"Read and accept all active choir rules before submitting."},{status:400});
  const {data:activeRules,error:rulesError}=await supabase.from("choir_rules").select("id,title,body").eq("is_active",true).order("sort_order",{ascending:true}).order("created_at",{ascending:true});
  if(rulesError)throw rulesError;
  if(!activeRules?.length)return NextResponse.json({error:"The active choir rules are not available. Please try again later."},{status:409});
  const activeRuleIds=activeRules.map((rule:any)=>rule.id);
  if(submittedRuleIds.length!==activeRuleIds.length||activeRuleIds.some((id:string)=>!submittedRuleIds.includes(id)))return NextResponse.json({error:"Accept every current choir rule before submitting your application."},{status:400});
  const rulesAgreement=activeRules.map((rule:any,index:number)=>`${index+1}. ${rule.title} — ${rule.body||""}`).join("\n");
  if(message.length>1500||rulesAgreement.length>8000)return NextResponse.json({error:"The application details are too long."},{status:400});
  const {data:existing,error:existingError}=await supabase.from("member_applications").select("id").eq("user_id",user.id).eq("status","pending").maybeSingle();
  if(existingError)throw existingError;
  if(existing)return NextResponse.json({error:"You already have an application awaiting review."},{status:409});
  const {error:profileError}=await supabase.from("profiles").update({full_name:fullName,phone:phoneNumber,phone_number:phoneNumber,whatsapp_number:whatsappNumber||null,voice_part:voicePart,member_status:"pending",updated_at:new Date().toISOString()}).eq("id",user.id);
  if(profileError)throw profileError;
  const {data:application,error:insertError}=await supabase.from("member_applications").insert({
   user_id:user.id,full_name:fullName,email:applicantEmail,phone:phoneNumber,phone_number:phoneNumber,
   whatsapp_number:whatsappNumber||null,voice_part:voicePart,message,status:"pending",approved_role:"singer",
   rules_agreed:true,rules_agreed_at:new Date().toISOString(),rules_agreement:rulesAgreement
  }).select("id,full_name,email,phone,phone_number,whatsapp_number,voice_part,message,created_at").single();
  if(insertError)throw insertError;
  let alerts={whatsapp:false,email:false,push:false,configured:false};
  try{alerts=await dispatchManagerAlerts(application);}catch(error){console.error("Jericho Breakers manager alert dispatch failed:",error);}
  const notificationSummary=[
   "New Jericho Breakers membership application",
   "Applicant: "+application.full_name,
   "Email: "+applicantEmail,
   "Voice part: "+voicePart,
   "Phone: "+phoneNumber,
   "WhatsApp: "+(whatsappNumber||"Not provided"),
   "Review: "+appUrl+"/member/applications"
  ].join("\n");
  if(!alerts.email)alerts.email=await sendFeedbackStyleApplicationEmail(applicantEmail,notificationSummary,request.headers.get("x-forwarded-for")||"unknown");
  return NextResponse.json({ok:true,applicationId:application.id,managerAlerts:{inApp:true,...alerts}},{status:201});
 }catch(error){
  console.error("Membership application submission failed:",error);
  return NextResponse.json({error:error instanceof Error?error.message:"Could not submit the membership application."},{status:500});
 }
}
