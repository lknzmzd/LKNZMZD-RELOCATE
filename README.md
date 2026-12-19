# LKNZMZD RELOCATE

**v0.2.0 — Germany-first relocation organizer.** A local-first, dependency-free web application for planning a move, tracking appointments and manually recording document readiness and expiry dates.

## Features
- Move profile and purpose-based relocation checklist.
- Document organizer: ten example categories, four preparation states, optional expiry date, and edit/remove controls.
- Calendar-day expiry indicators: expired, today, within 30 days, or later. These indicators refer only to dates entered by the user; they are not legal-validity decisions.
- Appointments and deadlines: add, edit, complete, remove.
- JSON export and validated restore with preview and explicit replacement confirmation. v0.1.0 data migrates automatically when next saved.
- Best-effort detection of stale tabs, storage failures, and unreadable saved data.

## Privacy and limitations
No accounts, backend, online tracking, file uploads, or external runtime dependencies. Browser local storage and exported backups are **not encrypted**; avoid sensitive identifiers, addresses, document contents and scans. A shared device or origin is not private. The application stores only self-reported document types, preparation states, and expiry dates for documents. A document marked prepared or a completion percentage does not indicate immigration eligibility. Document categories are examples, not mandatory requirements. No statutory deadline calculation, eligibility recommendations, automatic renewal notices, or notification delivery.

Existing state remains under the original local storage key to enable v1-to-v2 migration. Replacing a backup is destructive, so export current data first. Ordinary editing refuses to overwrite corrupted or observably changed saved data; restore and reset require explicit confirmation. Cross-tab conflict detection is best effort, not a transactional lock. Future backup schemas are rejected; malformed or oversized (over 256 KB) backups are rejected. Only recognized fields are retained. The app is designed for one active tab.

## Run locally
From the repository folder:

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Open http://127.0.0.1:8000. Use a dedicated origin in production. No bundling or build step is required. Do not commit exported backups.

## Tests

Use Node.js 20+:

```sh
node tests/core.test.cjs
node --test tests/documents.test.cjs tests/storage-ui.test.cjs
```

The storage/UI tests exercise event handlers against a simulated DOM and storage adapter. They do not prove browser rendering, native file selection, downloads, or CSP behavior.

Optional real-browser test suite (requires separately installed Playwright and Chromium):

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node tests/browser.test.cjs
```

Set `CHROMIUM_PATH` if using a system Chromium executable. Actual browser verification remains pending until Chromium is available. See [release notes](docs/CHANGELOG.md).

## Roadmap
- 0.3: source-versioned, reviewed country/route information, source audit and multilingual interface.
- 0.4: authenticated encrypted sync, privacy review and user-controlled reminders.
- Later: validate paid relocation package before enabling payments or adding countries.

## Government information links
These are inherited resource links; their current content and applicability have not been independently re-verified for v0.2.0. Confirm details directly with the competent authority.

- https://www.make-it-in-germany.com/en/arriving-living/getting-started
- https://www.make-it-in-germany.com/en/visa-recognition/apply-for-visa
- https://www.make-it-in-germany.com/en/arriving-living/getting-started/housing-registration
- https://verwaltung.bund.de/leistungsverzeichnis/DE/leistung/99115005104000
- https://www.make-it-in-germany.com/en/arriving-living/getting-started/health-insurance
