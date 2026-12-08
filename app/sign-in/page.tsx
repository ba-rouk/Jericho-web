import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <main className="auth-page">
      <div className="auth-aside">
        <span className="eyebrow eyebrow-light">THE JERICHO BREAKERS COMMUNITY</span>
        <h1>Stay close<br />to the <em>music.</em></h1>
        <p>Follow the latest public choir news, announcements and events. Create a public account to keep up with what is happening at Jericho Breakers.</p>
        <div className="auth-aside-mark">♫</div>
      </div>
      <section className="auth-panel">
        <div className="auth-panel-inner">
          <span className="eyebrow">WELCOME</span>
          <h2>Sign in</h2>
          <p className="auth-muted">Use your public account to follow choir updates and receive the latest news.</p>
          <div className="integration-notice">
            <strong>Public account access is being connected</strong>
            <p>Email verification, account creation and Google sign-in will be activated with the Supabase authentication integration.</p>
          </div>
          <label className="field-label" htmlFor="public-email">Email address</label>
          <input id="public-email" className="form-field" type="email" placeholder="you@example.com" autoComplete="email" disabled />
          <label className="field-label" htmlFor="public-password">Password</label>
          <input id="public-password" className="form-field" type="password" placeholder="Enter your password" autoComplete="current-password" disabled />
          <button className="button button-primary button-full" type="button" disabled>Sign in</button>
          <div className="form-divider"><span>OR</span></div>
          <button className="button button-google button-full" type="button" disabled>Continue with Google <span>G</span></button>
          <p className="auth-small">New here? <Link href="/sign-up">Create a public account</Link>.</p>
          <p className="auth-member-link"><Link href="/member">Member sign in</Link> <span>for approved choir members</span></p>
          <p className="auth-small"><Link href="/">Return to the public website</Link></p>
          <p className="auth-contact">Contact: <a href="mailto:jerichobreakersrw@gmail.com">jerichobreakersrw@gmail.com</a></p>
        </div>
      </section>
    </main>
  );
}
