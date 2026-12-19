# Changelog

## v0.2.0 — Document & Deadline Management
- Added document metadata organizer with add/edit/remove, example categories and preparation status.
- Added optional expiry dates and 30-day calendar-based attention indicators.
- Added appointment editing, keeping completion status intact.
- Added schema v2, migration of v1 profiles/checklists/deadlines, strict document validation, and size-limited backup restoration.
- Added backup preview with explicit replacement confirmation and best-effort stale-tab protection.
- Clarified privacy constraints and removed unverifiable link-check date from dashboard and README.
- Verification: 18 original logic checks, 30 document/backup logic tests, 9 simulated storage/UI tests. A 12-scenario Playwright suite is included; execution requires Chromium, which was unavailable in the development environment. No live deployment was performed.

## v0.1.0 — Foundation
- Added Germany-first relocation checklist, profile, manual deadline tracker, JSON export and official-resource links.
