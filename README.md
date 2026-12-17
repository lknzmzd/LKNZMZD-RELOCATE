# LKNZMZD RELOCATE

v0.1.0 — Germany-first relocation organizer. No accounts, external APIs, or dependencies. Personal data remains in browser storage, which is not encrypted. Do not enter passport numbers or other sensitive identifiers. Not legal advice; no eligibility determinations, calculated statutory deadlines, or notification delivery.

## Run locally

From the repository folder:

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Open http://127.0.0.1:8000. Use a dedicated origin in production; browser storage is shared by pages on the same origin. Export JSON for backup; import is not implemented yet. Exported files contain your entered data. Do not commit them.

## Tests

```sh
node tests/core.test.cjs
```

## Roadmap

- 0.2: tested backup restoration, document metadata and expiry tracking, localization.
- 0.3: source-versioned, reviewed country/route rules and appointment planning.
- 0.4: authenticated encrypted sync, privacy review and user-controlled reminders.
- Later: validate paid relocation package before enabling payments or adding countries.

Official resources checked 2026-12-17: 
- https://www.make-it-in-germany.com/en/arriving-living/getting-started
- https://www.make-it-in-germany.com/en/visa-recognition/apply-for-visa
- https://www.make-it-in-germany.com/en/arriving-living/getting-started/housing-registration
- https://verwaltung.bund.de/leistungsverzeichnis/DE/leistung/99115005104000
- https://www.make-it-in-germany.com/en/arriving-living/getting-started/health-insurance
