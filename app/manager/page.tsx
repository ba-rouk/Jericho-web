import {redirect} from "next/navigation";
export default async function LegacyManagerRoute({searchParams}:{searchParams:Promise<{section?:string}>}){
 const {section}=await searchParams;
 const routes:Record<string,string>={applications:"applications",members:"members",songs:"songs",schedule:"events",attendance:"members",announcements:"updates",chat:"chat",gallery:"gallery",landing:"updates",finance:"contributions",events:"events",rules:"rules",minutes:"rules",welfare:"members",profile:"settings"};
 redirect(section?(`/member/${routes[section]||"dashboard"}`):"/member/dashboard");
}
