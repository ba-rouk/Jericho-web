# Visitor profile and manager application alerts

**Status:** Approved for implementation  
**Date:** 9 December 2026

## Problem

Visitor and pending-applicant accounts are wrapped in the member workspace drawer and use a dark profile treatment. The member sign-in form rejects non-active accounts, so an applicant cannot reliably return to the profile created for the application. The rules list also prints a decorative checkmark before every rule.

A manager's application record and notification row are correctly created in Supabase, but the browser listener is gated by an account-level `alerts_enabled` flag. The manager account has that flag disabled and no `push_subscriptions` rows, even though the browser permission is granted on the user's phone. The manager overview reads notifications only when the page loads; other sections do not show newly inserted notifications.

## Decisions

1. Visitor and pending accounts can access only `/member/profile` and `/member/settings`. They do not render the workspace drawer.
2. Their header uses the same white public-site navigation as the landing page. The profile's three-dot menu and its popover use a white/light treatment.
3. A submitted application routes the applicant to their own profile, marked as pending review. Password and Google sign-in route visitor/pending users to that same profile without signing them out.
4. Remove only the decorative checkmark from the visible rule title; retain numbering, acceptance checkboxes, server-side validation and the stored agreement text.
5. Managers receive a persistent in-app notification card for unread application alerts on member-workspace pages. A Realtime insert displays the same alert immediately; native browser notification is used only when browser permission is already granted.
6. On a manager device where browser notification permission is already granted, register that device's service-worker push subscription automatically. Push delivery is device-scoped: the server sends only to existing subscriptions, without filtering them by the legacy account-level flag. An explicit device disable is remembered on that browser.
7. Keep the existing Supabase notification trigger, RLS and Realtime publication. They were inspected in production: the trigger is active, notifications are in the Realtime publication, and the manager's unread notification row already exists. No database migration is required for this fix.

## Acceptance criteria

- Visitor and pending accounts cannot access workspace sections other than profile/settings and see no member drawer.
- Header and three-dot popover are light on profile-only accounts.
- Applicants can sign in again before approval and land on their profile.
- The application form no longer renders a checkmark before each rule.
- The manager sees previously unread and newly inserted application notifications in the app.
- Each browser with an existing site permission can register its own push subscription; server push targets every subscribed manager device.
- Regression tests, typecheck and production build pass before merge.
