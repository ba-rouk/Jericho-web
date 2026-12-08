import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Choir member access" };

export default function MemberSignInPage() {
  return (
    <main className="auth-page">
      <div className="auth-aside">
        <span className="eyebrow eyebrow-light">THE JERICHO BREAKERS FAMILY</span>
        <h1>Your choir.<br /><em>Your community.</em></h1>
        <p>A private space for approved singers, committee members and choir leadership to stay connected and work together.</p>
        <div className="auth-aside-mark">♫</div>
      </div>
      <section className="auth-panel">
        <div className="auth-panel-inner">
          <span className="eyebrow">APPROVED MEMBERS</span>
          <h2>Choir member access</h2>
          <p className="auth-muted">Sign in to access private announcements, rehearsals, choir chat and the tools assigned to your role.</p>
          <div className="integration-notice">
            <strong>Member access setup pending</strong>
            <p>Secure email and Google authentication will be activated when the choir membership database and approval workflow are connected.</p>
          </div>
          <label className="field-label" htmlFor="member-email">Email address</label>
          <input id="member-email" className="form-field" type="email" placeholder="you@example.com" autoComplete="email" disabled />
          <label className="field-label" htmlFor="member-password">Password</label>
          <input id="member-password" className="form-field" type="password" placeholder="Enter your password" autoComplete="current-password" disabled />
          <button className="button button-primary button-full" type="button" disabled>Sign in</button>
          <div className="form-divider"><span>OR</span></div>
          <button className="button button-google button-full" type="button" disabled>Continue with Google <span>G</span></button>
          <p className="auth-small">Not approved as a choir member yet? <Link href="/staff/apply">Apply to join the choir</Link>.</p>
          <p className="auth-small"><Link href="/sign-in">Go to public sign in</Link></p>
          <p className="auth-contact">Need help? <a href="mailto:jerichobreakersrw@gmail.com">jerichobreakersrw@gmail.com</a></p>
        </div>
      </section>
    </main>
  );
}