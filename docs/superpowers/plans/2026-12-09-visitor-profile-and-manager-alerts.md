# Implementation plan: visitor profile and manager alerts

1. **Regression tests first**
   - Add Node test runner coverage for visitor/pending route access.
   - Add coverage for push targets that have a device subscription while `alerts_enabled` is false.
   - Add a guard against the decorative rule checkmark.
   - Wire `npm test` into CI; confirm the new tests fail against the existing behavior.

2. **Profile-only account flow**
   - Restrict visitor and pending access to profile/settings.
   - Omit the member workspace drawer for those statuses.
   - Switch the global header to the public navigation for visitor/pending pages.
   - Apply the white profile, top menu and three-dot popover treatment to both statuses.
   - Permit visitor/pending password and OAuth sign-in; route applicants to their profile after submission and on subsequent sign-in.

3. **Manager application alerts**
   - Add a manager-only alert surface that loads unread application notifications and subscribes to Realtime inserts.
   - Show in-app alerts independently of browser permission; use native notifications when permission is granted.
   - Auto-register push on a manager's device only when permission is already granted, while respecting a device-local opt-out.
   - Query push subscriptions for all manager accounts, not just accounts whose legacy `alerts_enabled` flag is true.
   - Remove the old drawer listener to avoid duplicate native notifications.

4. **Verification and release**
   - Run regression tests, TypeScript checks and the production build through GitHub Actions.
   - Review the complete pull request diff, merge to `main`, then verify Render's auto-deploy reaches `live`.
   - Verify the public page responds and report any environment-only limitation (especially missing VAPID keys) separately.
