import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Members' chat" };
export default function MessagesPage() {
  return <main className="subpage"><section className="subpage-hero"><span className="eyebrow">PRIVATE MEMBERS' SPACE</span><h1>Stay in the conversation.</h1><p>Choir members will be able to connect through private messages, group conversations and calls.</p></section>
    <section className="empty-state"><div className="empty-symbol">◎</div><span className="eyebrow">MEMBERS ONLY</span><h2>Sign in to access choir chat.</h2><p>Private conversations are reserved for approved members. Secure authentication and real-time messaging are being connected before chat is enabled.</p><Link href="/sign-in" className="button button-primary">Go to member sign in</Link></section></main>;
}