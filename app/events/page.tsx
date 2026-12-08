import type {Metadata} from "next";
import Link from "next/link";
import {createClient} from "@/lib/supabase/server";
export const metadata:Metadata={title:"Events and rehearsals"};
export const dynamic="force-dynamic";
export default async function EventsPage(){
 const supabase=await createClient();
 const {data:events,error}=await supabase.from("events").select("id,title,description,location,starts_at,ends_at,cover_image_url").eq("status","published").eq("visibility","public").gte("starts_at",new Date().toISOString()).order("starts_at",{ascending:true});
 return <main className="subpage"><section className="subpage-hero"><span className="eyebrow">PLAN · PREPARE · GATHER</span><h1>Events & rehearsals</h1><p>Stay up to date with rehearsals, performances, meetings and the moments that bring Jericho Breakers together.</p></section>
 {error?<section className="empty-state"><h2>Events are temporarily unavailable.</h2><p>Please try again later.</p></section>:events?.length?<section className="section" style={{paddingTop:32}}><div className="jericho-events-grid">{events.map(event=><article className="jericho-event-card" key={event.id}>{event.cover_image_url&&<img src={event.cover_image_url} alt={event.title}/>}<div className="jericho-event-content"><span className="eyebrow">{new Date(event.starts_at).toLocaleDateString(undefined,{weekday:"long",day:"numeric",month:"long",year:"numeric"})}</span><h2>{event.title}</h2><p>{event.description}</p><small>{new Date(event.starts_at).toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"})}{event.ends_at?" – "+new Date(event.ends_at).toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"}):""} · {event.location||"Location to be announced"}</small></div></article>)}</div></section>:<section className="empty-state"><div className="empty-symbol">▦</div><span className="eyebrow">SCHEDULE</span><h2>New dates will appear here.</h2><p>Published public events will be listed here. Approved members can also access private choir schedules and event responses.</p><Link href="/sign-in" className="button button-primary">Sign in</Link></section>}</main>;
}
