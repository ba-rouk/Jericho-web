import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Apply to join" };
export default function StaffApplyPage() {
  return <main className="subpage"><section className="subpage-hero"><span className="eyebrow">JOIN THE COMMUNITY</span><h1>Apply to join<br />Jericho Breakers.</h1><p>Choir membership applications are reviewed by the manager before private member access is granted.</p></section>
    <section className="application-info"><div className="application-icon">✳</div><span className="eyebrow">MEMBERSHIP APPLICATION</span><h2>A thoughtful welcome starts with a review.</h2><p>The application form and manager approval workflow will be activated when the secure membership database and notification email are connected. Applicants will be able to submit their details, and the manager will approve or decline each request.</p><div className="approval-steps"><span><b>01</b> Submit your details</span><span><b>02</b> Manager reviews your application</span><span><b>03</b> Receive an approval decision</span></div><Link href="/sign-in" className="button button-primary">Back to member sign in</Link></section></main>;
}