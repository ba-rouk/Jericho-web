import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import MemberChat from "@/components/member-chat";

export const dynamic="force-dynamic";

export default async function MessagesPage(){
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect("/sign-in?next=%2Fmessages");

 const {data:profile}=await supabase.from("profiles").select("full_name,member_status").eq("id",user.id).maybeSingle();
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

 const {data:members,error}=await supabase.rpc("get_member_direct_chat_list");
 if(error)throw new Error("The member conversation list could not be loaded.");

 return <div className="member-layout-shell" data-member-status="active">
  <main className="member-messages-page">
   <MemberChat currentUserId={user.id} initialMembers={(members??[]).map((member:any)=>({
    id:member.other_user_id,
    full_name:member.full_name||"Choir member",
    avatar_url:member.avatar_url??null,
    avatar_thumb_url:member.avatar_thumb_url??member.avatar_url??null,
    voice_part:member.voice_part??null,
    conversation_id:member.conversation_id??null,
    latest_message_text:member.latest_message_text??null,
    latest_message_at:member.latest_message_at??null,
    unread_count:Number(member.unread_count)||0
   }))}/>
  </main>
 </div>;
}
