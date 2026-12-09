import {NextResponse} from "next/server";
import {createClient as createSupabaseClient} from "@supabase/supabase-js";
import {createClient} from "@/lib/supabase/server";
import {isManagerAccount} from "@/lib/role-permissions";

export const runtime="nodejs";

const allowedRoles=new Set<string>([
 "manager","vice_chairperson","secretary","music_director","publicity_media",
 "events_logistics","discipline_welfare","chaplain","treasurer","accountant",
 "committee","singer","soprano_leader","alto_leader","tenor_leader","bass_leader"
]);
const voiceParts=new Set(["soprano","alto","tenor","bass"]);

export async function POST(request:Request){
 let createdUserId:string|null=null;
 let admin:any=null;
 try{
  const supabase=await createClient();
  const {data:{user},error:userError}=await supabase.auth.getUser();
  if(userError||!user)return NextResponse.json({error:"Sign in before creating a member account."},{status:401});

  const {data:profile,error:profileError}=await supabase.from("profiles").select("roles").eq("id",user.id).maybeSingle();
  if(profileError)throw profileError;
  const actorRoles=[...new Set(Array.isArray(profile?.roles)?profile.roles:[])];
  if(isManagerAccount(user.email)&&!actorRoles.includes("manager"))actorRoles.push("manager");
  if(!actorRoles.some(role=>["manager","vice_chairperson","secretary"].includes(role))){
   return NextResponse.json({error:"Only the Chairperson, Vice Chairperson or Secretary can create member accounts."},{status:403});
  }

  const body=await request.json();
  const fullName=typeof body.fullName==="string"?body.fullName.trim():"";
  const email=typeof body.email==="string"?body.email.trim().toLowerCase():"";
  const password=typeof body.password==="string"?body.password:"";
  const voicePart=typeof body.voicePart==="string"?body.voicePart:"";
  const requestedRoles:string[]=Array.isArray(body.roles)?body.roles.filter((role:unknown):role is string=>typeof role==="string"):[];
  const selectedRoles:string[]=[...new Set<string>(requestedRoles)];
  if(fullName.length<2||fullName.length>120)return NextResponse.json({error:"Enter a full name between 2 and 120 characters."},{status:400});
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)return NextResponse.json({error:"Enter a valid email address."},{status:400});
  if(password.length<8||password.length>72)return NextResponse.json({error:"The initial password must contain 8 to 72 characters."},{status:400});
  if(!voiceParts.has(voicePart))return NextResponse.json({error:"Choose a valid voice part."},{status:400});
  if(!selectedRoles.length||selectedRoles.length>8||selectedRoles.some(role=>!allowedRoles.has(role)))return NextResponse.json({error:"Select one or more valid choir roles."},{status:400});
  if(selectedRoles.includes("manager")&&!actorRoles.includes("manager"))return NextResponse.json({error:"Only the Chairperson can assign the Chairperson role."},{status:403});

  const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!serviceKey)throw new Error("Member account creation is not configured. Add SUPABASE_SERVICE_ROLE_KEY to the server environment.");
  admin=createSupabaseClient(url,serviceKey,{auth:{autoRefreshToken:false,persistSession:false}});
  const {data:created,error:createError}=await admin.auth.admin.createUser({
   email,password,email_confirm:true,
   user_metadata:{full_name:fullName,voice_part:voicePart}
  });
  if(createError)throw createError;
  if(!created.user)throw new Error("Supabase did not return the new member account.");
  createdUserId=created.user.id;

  const {error:upsertError}=await admin.from("profiles").upsert({
   id:createdUserId,email,full_name:fullName,member_status:"active",voice_part:voicePart,
   phone:null,phone_number:null,whatsapp_number:null,roles:[]
  },{onConflict:"id"});
  if(upsertError)throw upsertError;

  const rolePayload=selectedRoles.map(role=>({user_id:createdUserId,role_name:role,assigned_by:user.id}));
  const {error:roleInsertError}=await admin.from("user_roles").insert(rolePayload);
  if(roleInsertError)throw roleInsertError;

  return NextResponse.json({ok:true,member:{id:createdUserId,full_name:fullName,email,voice_part:voicePart,roles:selectedRoles,member_status:"active"}},{status:201});
 }catch(error){
  if(createdUserId&&admin){
   try{await admin.auth.admin.deleteUser(createdUserId);}catch(cleanupError){console.error("New member account rollback failed:",cleanupError);}
  }
  console.error("Direct member account creation failed:",error);
  const message=error instanceof Error?error.message:"Could not create the member account.";
  return NextResponse.json({error:message},{status:500});
 }
}
