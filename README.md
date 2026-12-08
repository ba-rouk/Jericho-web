# Jericho Breakers — deployment and backend setup

## Connected Supabase project

- Project: `jerichobreakers`
- Ref: `zzoqklrvivrmmuasizkq`
- Region: Frankfurt (`eu-central-1`)
- Project URL: `https://zzoqklrvivrmmuasizkq.supabase.co`
- Browser key: publishable key only; never put a secret/service-role key in a `NEXT_PUBLIC_` variable.

## Render environment

Add these two required variables to the Render Web Service:

```env
NEXT_PUBLIC_SUPABASE_URL=https://zzoqklrvivrmmuasizkq.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_pz7ZAJOI_UR0PO8Ekoofvg_JjP6nfPS
```

After saving, rebuild and deploy. Do not add the Supabase secret key to the browser or repository.

## Supabase Auth URLs

In Authentication → URL Configuration:

- Site URL: `https://jerichobreakers.onrender.com`
- Redirect URL allowlist: `https://jerichobreakers.onrender.com/auth/callback`
- Add `http://localhost:3000/auth/callback` for local development.

The app uses the Supabase SSR package with PKCE cookies and exchanges the OAuth code in `/auth/callback`.

## Google OAuth setup

1. Open [Google Cloud Console](https://console.cloud.google.com/).
2. Create/select a project for Jericho Breakers.
3. Open Google Auth Platform → Branding. Set the app name to **Jericho Breakers**, support email to `jerichobreakersrw@gmail.com`, and add a contact email you monitor.
4. Set Audience to External if people outside one Google Workspace organisation must sign in. During testing, add your own Google account and the choir testers under Test users.
5. Create an OAuth Client ID under Google Auth Platform → Clients. Select **Web application**.
6. Under Authorized redirect URIs, add the exact Supabase callback URL:
   `https://zzoqklrvivrmmuasizkq.supabase.co/auth/v1/callback`
7. Copy the generated Client ID and Client Secret.
8. In Supabase → Authentication → Sign In / Providers → Google, enable Google and paste the Client ID and Client Secret. Save.
9. Test Google sign-in on `/sign-in` and `/member`. Both use the same Supabase Google provider; member privileges are still controlled by the database approval/role records.

Do not put the Google client secret in Render or frontend code for this Supabase-managed OAuth flow. Store it in the Supabase Google provider configuration only.

For public production verification, Google may require verified ownership of the domains used in OAuth branding and policy links. A shared `onrender.com` subdomain is not a domain you own; plan to connect a custom domain and verify its parent domain in Google Search Console before submitting brand verification. Until then, use test users for controlled testing.

## First manager account

1. Sign up using the email address that should own the manager account.
2. Confirm that email through Supabase Auth.
3. Open Supabase SQL Editor.
4. Open and run `supabase/bootstrap-first-manager.sql` after replacing `REPLACE_WITH_MANAGER_LOGIN_EMAIL` with the exact manager login email.
5. Verify the manager role query at the end of the script.
6. Sign in at `/member`; the manager workspace is at `/manager`.

Do not make the public contact email a manager unless its owner is the person authorised to administer the choir.

## Feedback review

The floating Feedback box stores submissions in `public.feedback_submissions`. New submissions are private; the manager role can review them through the database. The destination/review workflow is intentionally awaiting the choir's confirmation.

## Google OAuth Playground

The OAuth 2.0 Playground is a diagnostic tool, not a required step for Supabase sign-in.

1. Open [OAuth 2.0 Playground](https://developers.google.com/oauthplayground/).
2. Click the settings gear.
3. Enable **Use your own OAuth credentials** and enter the Google Web Client ID and Client Secret.
4. For a test with the same OAuth client, add `https://developers.google.com/oauthplayground` as an additional Authorized redirect URI in Google Cloud Console. Keep the Supabase callback URI listed too.
5. Select the minimal OpenID Connect scopes `openid`, `email`, and `profile`, then authorize with a test account.
6. Use the playground only to inspect the Google OAuth flow. Do not copy Playground access/refresh tokens into the website or share them.

The app does not require a Gemini API key for Google sign-in. If by “Google Playground” you mean **Google AI Studio**, open [Google AI Studio](https://aistudio.google.com/), choose Get API key, create a Gemini API key only if a future AI feature needs Gemini, and store that key as a server-only Render environment variable (never a `NEXT_PUBLIC_` key). No Gemini integration is enabled by this change.

## Backend modules created

- Profiles, choir role catalogue, user-role assignments and member applications.
- Manager-controlled member approval and role assignment foundation.
- Public/member announcements and events with visibility rules.
- Event RSVPs, attendance, gallery albums and media metadata.
- Contributors, contribution campaigns and payment records.
- Feedback submissions and manager review permissions.
- Notifications, push subscription records, conversations, messages and audio/video call-session records.
- Private/public gallery and avatar storage buckets.
- Row Level Security enabled on exposed tables.

## Not yet connected

The database foundation is present, but the following require additional implementation/configuration: email reminders and WhatsApp template delivery, web-push sending (VAPID keys and trusted server function), full chat UI and realtime subscriptions, WebRTC signaling/TURN, gallery upload UI, and complete manager/committee/accountant dashboard tools. The call-session table is signaling metadata only; it does not itself provide live audio/video.

## Local development

```bash
npm install
npm run typecheck
npm run build
npm run dev
```

Use Node.js 20.9+ (Node 24 is fine).
