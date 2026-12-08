import Link from "next/link";
import {createClient} from "@/lib/supabase/server";
export const dynamic="force-dynamic";
export default async function CommunityPage(){
 const supabase=await createClient();
 const [{data:announcements},{data:events}]=await Promise.all([
  supabase.from("announcements").select("id,title,body,published_at").eq("status","published").eq("visibility","public").order("published_at",{ascending:false}).limit(20),
  supabase.from("events").select("id,title,description,starts_at,location").eq("status","published").eq("visibility","public").order("starts_at",{ascending:true}).limit(10)
 ]);
 return <main className="content-page"><span className="eyebrow">JERICHO BREAKERS · COMMUNITY</span><h1>Latest updates</h1><p>Public choir news, notices and upcoming events. Check back for new announcements from the choir team.</p><section className="dashboard-card"><h2>Announcements</h2>{announcements?.length?announcements.map(a=><article className="announcement-item" key={a.id}><h3>{a.title}</h3><p>{a.body}</p>{a.published_at&&<small>{new Date(a.published_at).toLocaleDateString("en-GB",{dateStyle:"medium"})}</small>}</article>):<p>No public announcements have been posted yet.</p>}</section><section className="dashboard-card"><h2>Upcoming events</h2>{events?.length?events.map(e=><article className="announcement-item" key={e.id}><h3>{e.title}</h3><p>{e.description}</p><small>{new Date(e.starts_at).toLocaleString("en-GB",{dateStyle:"medium",timeStyle:"short"})}{e.location?" · "+e.location:""}</small></article>):<p>No public events have been scheduled yet.</p>}<Link href="/events" className="text-link">View events</Link></section></main>;
}