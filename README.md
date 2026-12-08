# Jericho Breakers

A choir community website and member-management platform, designed as an installable Progressive Web App (PWA).

## Product direction

- Emerald and white visual identity.
- Public landing page, gallery and event information.
- Separate visitor authentication and approved choir-member access.
- Role-based member portal for singers, committee members, accountants and managers.
- Announcements, rehearsal attendance, events, music resources, member directory and contributions.
- Private member messaging and future audio/video calling.
- Installable on Android, iOS and desktop browsers where supported.

## Technology direction

- Next.js App Router and TypeScript.
- Supabase Auth, PostgreSQL, Realtime and Storage for the production backend.
- PWA manifest, service worker, install guidance and web-push support.
- WhatsApp Business Platform integration for consent-based template reminders.

## Development

The application scaffold and required environment variables will be documented as implementation progresses. Never commit secrets or service-role keys.

## Important

Role permissions must be enforced by backend authorization and database Row Level Security (RLS), not only by hiding interface elements. Payment records, membership applications and private messages must remain private to authorized roles.
