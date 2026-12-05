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
- Added a per-IP rate-limit configuration with the cleaning function path. This still needs verification on a deployed Netlify function.
- Reformatted the shared frontend JavaScript for maintainability.
- Added a persistent browser request ID that is retained on failed submissions and cleared only after success.
- Added Node built-in unit tests for validation and extended GitHub Actions to run them. No third-party test packages are needed.
- Corrected the phone input pattern so spaces are accepted.
- Kept the existing Python HTML template checker because it is active CI code, not dead code.

## Make duplicate protection

A Make Data Store (`Cleaning Lead Idempotency`) and its record structure were created with `request_id` and `created_at` fields.

Current intended flow:
1. Receive the webhook.
2. Check whether `request_id` already exists.
3. Pass only requests where the ID does not exist to the Add/replace record module.
4. Add/replace the record using `request_id` as the Data Store key, then continue to Google Sheets, Claude, row update and Gmail.
5. A repeated ID is stopped by the filter before Sheets, Claude and Gmail.

The Add/replace module mapping was corrected to map the key and record fields in the module's flat mapper:
- `key` = `{{1.request_id}}`
- `request_id` = `{{1.request_id}}`
- `created_at` = `{{now}}`

The filter on that module passes only when `{{6.exist}}` equals false. Sequential processing is enabled to reduce concurrent duplicate races.

The Make scenario was briefly activated for the planned test window, then deactivated. No test payload was sent during that window. Therefore, the configuration is wired but end-to-end duplicate prevention is NOT yet verified and must not be described as production-ready.

## Dead-code review

No clearly dead application modules were identified in the reviewed repository. `.gitkeep` files are empty directory placeholders. The Python template checker is used by CI. Do not delete either category as dead code.

## Database and cost decision

Do not add Supabase/Postgres for this V1. Google Sheets remains the lead register; Make Data Store is used only for a small idempotency key ledger (1 MB reserved). AI runs in Make, not on Netlify. Netlify should serve static pages and validate/forward form submissions only.

Cost controls:
- Keep frontend static and avoid a framework/build pipeline.
- No Python service or hosted backend server.
- No AI inference on Netlify.
- Batch changes and rely on GitHub CI before deployment.
- Avoid repeated deploys and keep Make off outside controlled tests.
- Keep the Make scenario deactivated unless a test is explicitly being run.

## Verification

- GitHub Actions passed for the code branch's current commit, including the Node validation tests and Python template checker.
- Google Sheets and Gmail Make connections report healthy.
- Make scenario configuration is wired and currently deactivated.
- The webhook schema includes `request_id`.
- End-to-end tests for a new request and replayed duplicate remain outstanding because a webhook POST cannot be originated through the connected tools in this session. A dummy form submission is required to verify Data Store, Sheets, Claude and Gmail together.
- Source changes remain on the audit branch. Nothing has been merged into `main`.
