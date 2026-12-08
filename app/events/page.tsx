import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Events and rehearsals" };
export default function EventsPage() {
  return <main className="subpage"><section className="subpage-hero"><span className="eyebrow">PLAN · PREPARE · GATHER</span><h1>Events & rehearsals</h1><p>Stay up to date with rehearsals, performances, meetings and the moments that bring Jericho Breakers together.</p></section>
    <section className="empty-state"><div className="empty-symbol">▦</div><span className="eyebrow">SCHEDULE</span><h2>New dates will appear here.</h2><p>Published public events will be listed here. Approved members will also have access to private choir schedules, attendance and event responses.</p><Link href="/sign-in" className="button button-primary">Member sign in</Link></section></main>;
}