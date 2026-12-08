import type { Metadata } from "next";
import Link from "next/link";
import InstallApp from "@/components/install-app";
export const metadata: Metadata = { title: "Member sign in" };
export default function SignInPage() {
  return <main className="auth-page"><div className="auth-aside"><span className="eyebrow eyebrow-light">THE MEMBERS' COMMUNITY</span><h1>Stay close<br />to the <em>music.</em></h1><p>Announcements, choir life and the people who make every song matter — all in one place.</p><div className="auth-aside-mark">♫</div></div>
    <section className="auth-panel"><div className="auth-panel-inner"><span className="eyebrow">WELCOME BACK</span><h2>Member sign in</h2><p className="auth-muted">The secure sign-in service is the next integration milestone.</p>
      <div className="integration-notice"><strong>Authentication setup pending</strong><p>Email verification, Google sign-in and member access will be enabled after the choir's Supabase project is connected.</p></div>
      <button className="button button-google button-full" type="button" disabled>Continue with Google <span>G</span></button><div className="form-divider"><span>OR</span></div>
      <label className="field-label" htmlFor="email">Email address</label><input id="email" className="form-field" type="email" placeholder="you@example.com" autoComplete="email" disabled />
      <label className="field-label" htmlFor="password">Password</label><input id="password" className="form-field" type="password" placeholder="Enter your password" autoComplete="current-password" disabled />
      <button className="button button-primary button-full" type="button" disabled>Sign in</button>
      <p className="auth-small">Not yet a choir member? <Link href="/staff/apply">Apply to join the choir</Link>.</p><p className="auth-small"><Link href="/">Return to the public website</Link></p>
      <div className="auth-install"><InstallApp /> <span>Install the choir app on your phone.</span></div>
    </div></section></main>;
}