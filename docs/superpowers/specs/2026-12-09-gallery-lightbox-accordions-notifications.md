# Gallery, role accordions, and bell notifications

**Date:** 9 December 2026

## Intent

Give public and member gallery visitors a consistent Pixieset-style photo experience, make the member navigation predictable for every role, and make the header bell the single entry point for notifications.

## Goals

- Public and member photo grids preserve native proportions in responsive CSS columns.
- Both gallery pages use one full-screen viewer with close, previous/next, swipe, keyboard, favorite, direct download, and share/copy actions.
- Every member sidebar renders the same five collapsible groups: MAIN & OVERVIEW, MUSIC & ATTENDANCE, COMMUNICATION & CONTENT, FINANCE & OPERATIONS, ACCOUNT. Role permissions continue to determine which links appear. MAIN & OVERVIEW and the active route's group start expanded.
- The header bell links to /member/notifications and shows the signed-in user's unread count, updated in realtime.
- Application alerts are no longer rendered as a floating/inline card or on Overview. They live in the recipient's notification inbox and browser push.
- The notifications page uses the member workspace deep-green palette with gold accents and offers Mark read and Review applications actions.

## Approaches

1. Keep separate public and member lightboxes. This minimizes initial edits but duplicates gesture, download, share, and accessibility behavior.
2. **Use one shared GalleryLightbox component.** It keeps interactions and accessibility consistent while allowing each gallery to supply its own URLs and favorite IDs. This is selected.
3. Keep alerts on Overview and add a bell shortcut. This conflicts with the request for a clean Overview and creates two inbox surfaces.

For notifications, use a dedicated /member/notifications route (the route already fits the dynamic member-section handler) rather than a separate modal-only drawer. The header bell is a link, so direct navigation, keyboard access, and mobile browser history work normally.

## Constraints and calls

- Keep existing storage buckets, signed URLs, upload/delete/replace permissions, album filtering, and role-specific access unchanged.
- Public gallery already uses CSS columns; retain that layout and standardize natural-height rules. Convert the fixed 4:3 member photo tiles to columns.
- Favorites are stored locally per browser using localStorage; no database schema change is required.
- Only notifications where recipient_id matches the signed-in user are loaded or counted.
- Existing application notification trigger, WhatsApp/email send, VAPID keys, and push-subscription dispatch remain in place. The existing device opt-out is respected.
- Pending applicant accounts remain profile-only. Visitor accounts retain read-only gallery/events/rules visibility and gain access to their own notifications. Active roles keep their authorization matrix.

## Non-goals

- No image upload pipeline, storage bucket, album schema, or public visibility changes.
- No global role permission expansion beyond a notifications inbox for signed-in profiles.
- No push permission prompt on page load; automatic device registration only runs when browser permission is already granted.
