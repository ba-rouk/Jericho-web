import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import MemberChat from "@/components/member-chat";

export const dynamic="force-dynamic";

export default async function MessagesPage(){
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect("/sign-in?next=%2Fmessages");

 const {data:profile}=await supabase.from("profiles").select("full_name,member_status,alerts_enabled,roles").eq("id",user.id).maybeSingle();
 if(profile?.member_status!=="active"){
  return <main className="member-messages-page">
   <section className="member-chat-restricted">
    <span className="member-chat-kicker">JERICHO BREAKERS · MEMBER CHAT</span>
    <h1>Chat with choir members</h1>
    <p>Private member-to-member conversations are available after your choir membership is approved.</p>
    <a href="/member/profile">View your membership profile</a>
   </section>
  </main>;
 }

 const {data:members,error}=await supabase.from("profiles")
  .select("id,full_name,avatar_url,voice_part")
  .eq("member_status","active").neq("id",user.id)
  .order("full_name",{ascending:true});
 if(error)throw new Error("The approved member list could not be loaded.");

 return <div className="member-layout-shell" data-member-status="active">
  <main className="member-messages-page">
   <MemberChat currentUserId={user.id} initialMembers={(members??[]).map(member=>({
    id:member.id,full_name:member.full_name||"Choir member",avatar_url:member.avatar_url??null,voice_part:member.voice_part??null
   }))}/>
  </main>
 </div>;
}
