import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Gallery" };
export default function GalleryPage() {
  return <main className="subpage"><section className="subpage-hero"><span className="eyebrow">MOMENTS WE SHARE</span><h1>Our gallery</h1><p>Memories of worship, performances, friendships and the moments that make our choir family special.</p></section>
    <section className="empty-state"><div className="empty-symbol">▧</div><span className="eyebrow">COMING INTO VIEW</span><h2>Our memories belong here.</h2><p>The choir's photo and video collection will appear here as authorized committee members publish gallery albums.</p><Link href="/sign-in" className="button button-primary">Member sign in</Link></section></main>;
}