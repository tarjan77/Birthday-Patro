# Birthday Patro

A mobile-first birthday and anniversary calendar for Nepalis at home and abroad. Built with Astro, React, and TypeScript. Public pages are prerendered; personal event records are never included in generated HTML.

## Run locally

Requires Node.js 22.12+ (Node 24 recommended) and npm.

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

If your environment blocks Astro telemetry configuration writes, set `ASTRO_TELEMETRY_DISABLED=1`.

## Implemented

- Compact mobile calendar with upcoming events below it; desktop two-column layout.
- BS and AD primary calendars, optional secondary dates, month/year navigation, Nepali numerals, dark mode.
- Event CRUD, resized photos, notes, optional birth year, annual and one-time events.
- Calendar-specific annual recurrence and multiple day/week/calendar-month reminders.
- Per-event IANA timezone and notification time, local timezone previews, DST handling.
- IndexedDB guest storage, JSON import/export, separate guest/account caches.
- Browser notifications while the app is open; explicit three-occurrence ICS exports with alarms.
- Offline app-shell caching after the app has loaded online.
- Supabase email/password signup, login, recovery, event sync, guest migration, account deletion (requires configuration).
- Prerendered home, about, help, contact, privacy, and terms; sitemap and robots endpoint.

`docs/` contains private project references and is intentionally ignored by Git. Do not force-add it.

## Cloud setup

1. Create a Supabase project and execute `supabase/schema.sql` once in its SQL editor.
2. Copy `.env.example` to `.env`. Fill `PUBLIC_SUPABASE_URL` and the public anon/publishable key in `PUBLIC_SUPABASE_ANON_KEY`. Never use a service-role key here.
3. Set Supabase Auth site URL and allow redirect URLs for `/app` and `/login` on your production origin and local development origin. Enable email confirmation and configure production SMTP.
4. Set `SITE_URL` to the actual production HTTPS origin before building. Do not publish localhost canonical URLs.
5. Build/deploy `dist/` on a static host with HTTPS. Verify two separate accounts cannot access one another’s records, recovery links work, and account deletion cascades before enabling public registration.

Guest events remain local until the user explicitly copies them into their account. Cloud mode requires connectivity for writes; cached records are readable offline. Refresh from cloud fetches other-device updates. Same-record concurrent writes are last-write-wins. SQL row-level security controls server access; client-side validation is not an authorization boundary.

## Date behavior

Conversion uses `nepali-date-converter` 3.4.2 (MIT). This app conservatively accepts years 2000–2090 BS and 1944–2033 AD. The date engine tests round-trips at every month end across the BS range, the supplied reference-date fixture, annual recurrence, leap-day fallback, month offsets, and timezone/DST conversions. Round-trip testing checks internal consistency; it does not independently certify every calendar-table entry. Independently verify dates against a trusted Nepali calendar before public release.

Events retain their source calendar/month/day. Display switching never rewrites those fields. A missing annual day clamps to month end. “One month before” subtracts a month in the celebration calendar, with month-end clamping. Temporal's compatible DST disambiguation moves nonexistent times forward and picks the earlier duplicate time.

## Delivery and release limits

- Browser reminders are checked every 30 seconds while open, with a one-minute delivery window. Browser suspension may prevent delivery. No background web-push service is included.
- ICS exports are snapshots for the next three annual occurrences, not a live subscription. Receiving calendars may ignore alarm definitions.
- Supabase integration is implemented but requires your project credentials and live integration testing.
- A native Kotlin/Jetpack Compose Android app remains a separate development milestone. This repository currently contains the website, not an Android binary.
- AdSense/AdMob and analytics are not activated. Before advertising, configure the applicable certified CMP, update privacy disclosures and operator/contact details, review ad placements, and apply for approval. Legal pages are starting content, not a guarantee of approval or legal compliance.
- The public contact route is the repository's GitHub issue tracker; configure private support before accepting sensitive support requests.

## Release checks

Run `npm test` and `npm run build`. Test the app at 360px, 390px, and desktop widths; keyboard navigation; storage reloads; photo upload; imports; offline reload; all account flows on a configured staging backend; and notification permission denial. Verify `docs/`, `.env`, generated files, and credentials are absent from staged Git changes.
