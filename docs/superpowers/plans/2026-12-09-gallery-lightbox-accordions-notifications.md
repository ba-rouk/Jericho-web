# Gallery, role accordions, and bell notifications Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship natural-height masonry photo grids with a shared full-screen viewer, consistent role-based accordions, and a realtime unread notification bell backed by a dedicated inbox.

**Architecture:** A shared client-side GalleryLightbox owns keyboard/swipe navigation, favorite persistence, download, and share actions. Gallery pages provide photo data and open it. Role permissions export a fixed five-group ordering; the drawer renders those groups for every member role while retaining filtered links. The member header bell counts the signed-in user's unread records and subscribes to changes; /member/notifications loads and renders the same recipient-scoped inbox.

**Tech Stack:** Next.js 16, React 19, TypeScript, Supabase JS/Realtime, CSS columns, existing service worker/web-push setup, Node test runner.

**Spec:** docs/superpowers/specs/2026-12-09-gallery-lightbox-accordions-notifications.md

## Global Constraints

- Preserve existing gallery album visibility, storage buckets, signed URLs, and upload management.
- Keep the five group labels exactly as written in the spec.
- Keep role-specific link access; do not turn empty permission into a link.
- Filter notification queries by the authenticated recipient_id.
- Do not display notification cards on Overview.
- Do not request browser notification permission automatically; only register when permission is already granted.

## Review Focus

- One-photo or empty galleries must not break the viewer; previous/next must clamp to valid bounds.
- Touch gestures shorter than the swipe threshold must not change the photo.
- Private member-gallery signed URLs must be used unchanged for view, download, and share.
- A manager on a device that explicitly disabled push must not be silently re-subscribed.
- Visitor and pending accounts must not gain application-review permissions through the notifications route.

---

### Task 1: Pure viewer navigation and permission tests

**Files:** Create `lib/gallery-viewer.ts`; modify `lib/role-permissions.ts`, `package.json`; test `tests/member-access-and-alerts.test.cjs`.

**Interfaces:** Export `getNextGalleryPhotoIndex(current: number, delta: number, total: number): number` (returns -1 for an empty gallery; otherwise clamps to valid bounds), `getGallerySwipeDelta(startX: number, endX: number, threshold?: number): -1 | 1 | 0`, and `WORKSPACE_NAV_GROUPS` in the exact spec order. Add a notifications section to the member section permission matrix.

- [ ] Add tests for empty/bounded navigation, swipe threshold, five role groups, visitor and pending notification access.
- [ ] Run tests and confirm the missing helpers/permission fail.
- [ ] Implement the pure helpers and access changes; preserve visitor read-only gallery/events/rules and pending profile/settings restrictions.
- [ ] Run `npm test`.

### Task 2: Shared lightbox and member masonry

**Files:** Create `components/gallery-lightbox.tsx`; modify `components/public-album-gallery.tsx`, `components/member-gallery-manager.tsx`, and `app/globals.css`.

- [ ] Add tests that both gallery experiences use GalleryLightbox and member thumbnails are not fixed 4:3 crops.
- [ ] Implement the top action bar, keyboard/arrow navigation, swipe, favorites, download, and share/copy.
- [ ] Convert member photo tiles to CSS columns with width:100%, height:auto, break-inside:avoid; preserve existing public columns.
- [ ] Run `npm test` and typecheck.

### Task 3: Universal role accordions

**Files:** Modify `components/workspace-drawer.tsx`, `app/member/layout.tsx`, `components/site-header.tsx`, and `app/globals.css`.

- [ ] Test the exact five group labels/order and role-filtered navigation.
- [ ] Render the same five accordion groups for every member role, including visitor; preserve pending profile-only behavior.
- [ ] Expand MAIN & OVERVIEW and the active route's group by default, and allow independent expansion/collapse.
- [ ] Use a down-chevron for expanded and right-chevron for collapsed.
- [ ] Run `npm test` and typecheck.

### Task 4: Bell badge and dedicated notification inbox

**Files:** Create `components/member-notification-bell.tsx`; modify `components/site-header.tsx`, `components/member-notifications.tsx`, `components/member-workspace-tools.tsx`, `app/member/layout.tsx`, and `app/globals.css`.

- [ ] Test recipient-scoped unread count wiring, new route wiring, and removal of Overview notification markup.
- [ ] Add realtime unread badge updates for the signed-in recipient only.
- [ ] Reuse the inbox component on /member/notifications, with dark green/gold styling, Mark read, and Review applications.
- [ ] Remove notifications from Overview data loading and markup; stop mounting the floating ManagerApplicationAlerts card.
- [ ] On manager-capable accounts, register this device for web push only when permission is already granted, respecting existing local opt-out.
- [ ] Run `npm test`, typecheck, and production build.

### Task 5: Release verification

- [ ] Review changes and ensure upload and role permissions are preserved.
- [ ] Run GitHub Actions regression tests, typecheck, and production build.
- [ ] Review the repository diff for critical/important defects and resolve them.
- [ ] Merge to main and verify Render deploy is live and the public site responds.
