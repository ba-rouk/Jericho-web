import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Create a public account" };

export default function PublicSignUpPage() {
  return (
    <main className="auth-page">
      <div className="auth-aside">
        <span className="eyebrow eyebrow-light">STAY IN THE KNOW</span>
        <h1>Be part of<br />the <em>journey.</em></h1>
        <p>Create a public account to follow choir news, public announcements and upcoming events from Jericho Breakers.</p>
        <div className="auth-aside-mark">♫</div>
      </div>
      <section className="auth-panel">
        <div className="auth-panel-inner">
          <span className="eyebrow">JOIN THE COMMUNITY</span>
          <h2>Create an account</h2>
          <p className="auth-muted">Public accounts are for visitors and supporters. Choir membership requires a separate application and manager approval.</p>
          <div className="integration-notice">
            <strong>Account registration is being connected</strong>
            <p>Email verification, profile setup and Google registration will be activated with Supabase Auth.</p>
          </div>
          <label className="field-label" htmlFor="signup-name">Full name</label>
          <input id="signup-name" className="form-field" type="text" placeholder="Your full name" autoComplete="name" disabled />
          <label className="field-label" htmlFor="signup-email">Email address</label>
          <input id="signup-email" className="form-field" type="email" placeholder="you@example.com" autoComplete="email" disabled />
          <label className="field-label" htmlFor="signup-password">Password</label>
          <input id="signup-password" className="form-field" type="password" placeholder="Create a password" autoComplete="new-password" disabled />
          <button className="button button-primary button-full" type="button" disabled>Create public account</button>
          <div className="form-divider"><span>OR</span></div>
          <button className="button button-google button-full" type="button" disabled>Continue with Google <span>G</span></button>
          <p className="auth-small">Already have an account? <Link href="/sign-in">Sign in</Link>.</p>
          <p className="auth-small"><Link href="/">Return to the public website</Link></p>
          <p className="auth-contact">Contact: <a href="mailto:jerichobreakersrw@gmail.com">jerichobreakersrw@gmail.com</a></p>
        </div>
      </section>
    </main>
  );
}