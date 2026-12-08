# Jericho Breakers

Jericho Breakers is a choir community website and installable Progressive Web App (PWA), using an emerald-and-white visual identity.

## Current foundation

- Responsive public landing page and navigation.
- Public gallery and events pages with clear empty states until choir content is supplied.
- Member sign-in and staff application entry screens.
- PWA manifest with 192px and 512px icons.
- Android/desktop install prompt and iOS Add to Home Screen guidance.
- Service worker with offline fallback and public-page caching.
- Push event handling in the service worker (server-side subscription storage and delivery still need to be connected).

## Local development

Requires Node.js 20.9 or later.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Production build

```bash
npm run typecheck
npm run build
npm start
```

## PWA installation

Deploy over HTTPS. On supported Android and desktop browsers, use the in-app **Get the app** button or the browser install menu. On iPhone/iPad, open the site in Safari, tap Share, then **Add to Home Screen**.

The service worker deliberately caches only public routes. Do not cache private member pages, authentication responses, contribution details, or messages.

## Planned integrations

1. Supabase Auth: verified email/password, Google OAuth and password recovery.
2. Supabase PostgreSQL + Row Level Security: membership applications, member profiles, configurable roles, announcements, events, attendance, music library, contributor records and audit history.
3. Supabase Realtime: member chat, live announcements and presence.
4. Web Push: persist device subscriptions against authenticated member accounts and send notifications from a trusted server function.
5. WhatsApp Business Platform: consent-based, approved template reminders for contribution deadlines and important announcements.
6. WebRTC: audio/video calls with authenticated signaling and TURN infrastructure.

## Security notes

- Current sign-in and application pages are interface placeholders; authentication and application submission are not active yet.
- Never expose Supabase service-role keys, WhatsApp access tokens or VAPID private keys in browser code.
- Every role permission must be enforced server-side and with database Row Level Security.
- Contribution records and private member conversations must never be publicly cached.
- Keep an audit record for financial changes, role changes and membership approval decisions.

## Brand assets

The app icon is a temporary Jericho sound-wave mark. Replace it with the approved choir logo when supplied.
