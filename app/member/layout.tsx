import {createClient} from "@/lib/supabase/server";

export const dynamic="force-dynamic";

export default async function MemberLayout({children}:{children:React.ReactNode}){
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)return <>{children}</>;
 const {data:profile}=await supabase.from("profiles").select("member_status").eq("id",user.id).maybeSingle();
 if(!profile||!["active","visitor","pending"].includes(profile.member_status??""))return <>{children}</>;
 return <div className="member-layout-shell" data-member-status={profile.member_status}>{children}</div>;
}
