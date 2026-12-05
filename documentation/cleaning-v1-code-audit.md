# Cleaning V1 code and architecture audit

Audit date: 2026-12-05
Base branch: `main`
Working branch: `audit/clean-v1-review`

## Architecture

- Frontend: static HTML, CSS and browser JavaScript under `website/`.
- Backend: Netlify Function in JavaScript ES modules at `netlify/functions/cleaning-lead.mjs`.
- Automation: Make receives the cleaning lead, writes Google Sheets, asks Claude for an internal summary, updates the same row and emails staff.
- Lead store: Google Sheets. No application database is required for the current small-volume V1.
- HVAC: visual/demo template only; its config has no form endpoint and no HVAC backend function.
- Python: used only by the GitHub Actions template checker (`tests/check_templates.py`). It is not part of the deployed website, Netlify Function, or Make/Claude runtime.

## Changes on this branch

- Added a pure `validateLead` function and strict validation for required fields, email, US ZIP, phone, allowed service/frequency/home-size options, consent and real calendar dates.
- Added bounded field lengths and a request-body size check.
- Added a hidden honeypot for basic bot submissions.
- Added a 10-second Make webhook timeout and safe user-facing upstream failure responses.
- Added a per-IP rate-limit configuration with the cleaning function path.
- Reformatted the shared frontend JavaScript for maintainability.
- Added a persistent browser request ID that is retained on failed submissions and cleared only after success. This is the client-side half of duplicate protection; the Make-side persistent check must be fully wired and tested before describing duplicate protection as complete.
- Added Node built-in unit tests for validation and extended GitHub Actions to run them. No third-party test packages are needed.
- Corrected the phone input pattern so spaces are accepted.
- Kept the existing Python HTML template checker because it is active CI code, not dead code.

## Duplicate protection status

A Make Data Store and its record structure were created for request-idempotency. The intended scenario flow is:

1. Receive webhook.
2. Check whether request_id already exists.
3. If it is new, record the ID, then proceed to Google Sheets, Claude, row update and Gmail.
4. If it already exists, stop without creating another lead.

The Make modules have been added but the filter and route wiring still require completion and an end-to-end test. Until that is done, persistent duplicate prevention is NOT production-ready. Scenario remains deactivated.

## Dead-code review

No clearly dead application modules were identified in the reviewed repository. `.gitkeep` files are empty directory placeholders. The Python template checker is used by CI. Do not delete either category as dead code.

## Database and cost decision

Do not add Supabase/Postgres for this V1. Google Sheets remains the lead register; Make Data Store is used only for a small idempotency key ledger (1 MB reserved) if the scenario wiring is completed. AI runs in Make, not on Netlify. Netlify should serve static pages and validate/forward form submissions only.

Cost controls:
- Keep frontend static and avoid a framework/build pipeline.
- No Python service or hosted backend server.
- No AI inference on Netlify.
- Batch changes and rely on GitHub CI before deployment.
- Avoid repeated deploys and keep Make off outside controlled tests.
- Keep the Make scenario deactivated unless a test is explicitly being run.

## Verification limits

Source changes are on this branch only; no merge to main and no Netlify deploy from this branch. Unit tests have been added but must pass in GitHub Actions before merge. The Make idempotency path is incomplete and must be verified before production use. No live lead was submitted during this audit.
