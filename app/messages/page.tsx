import type {Metadata} from "next";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import MemberMessages from "@/components/member-messages";
import {isManagerAccount} from "@/lib/role-permissions";

export const metadata:Metadata={title:"Messages"};
export const dynamic="force-dynamic";

export default async function MessagesPage(){
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect("/member?next=%2Fmessages");
 const {data:profile}=await supabase.from("profiles").select("full_name,member_status").eq("id",user.id).maybeSingle();
 if(!profile||!["active","visitor","pending"].includes(profile.member_status))redirect("/member");
 const isVisitor=profile.member_status!=="active";
 const {data:roles}=!isVisitor?await supabase.from("user_roles").select("role_name").eq("user_id",user.id):{data:[]};
 const canReplyToVisitors=isManagerAccount(user.email)||(roles??[]).some(role=>["manager","vice_chairperson","secretary","publicity_media"].includes(role.role_name));
 const {data:contacts}=!isVisitor
  ? await supabase.from("profiles").select("id,full_name,email,avatar_url").eq("member_status","active").neq("id",user.id).order("full_name",{ascending:true})
  : {data:[]};
 return <MemberMessages viewerId={user.id} viewerName={profile.full_name||user.email||"Choir member"} isVisitor={isVisitor} contacts={contacts??[]} canReplyToVisitors={canReplyToVisitors} backHref="/"/>;
}
