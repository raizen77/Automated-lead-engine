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

A Make Data Store (`Cleaning Lead Idempotency`) is used as a key-only idempotency ledger.

Current flow:
1. Receive the webhook.
2. Check whether the idempotency key already exists.
3. Pass only requests where the key does not exist to the Add/replace record module.
4. Add/replace a record using that key, then continue to Google Sheets, Claude, row update and Gmail.
5. A repeated key is stopped by the filter before Sheets, Claude and Gmail.

The idempotency key is `request_id` when present, otherwise `lead_uid`:
- ExistRecord key = `{{ifempty(1.request_id; 1.lead_uid)}}`
- AddRecord key = `{{ifempty(1.request_id; 1.lead_uid)}}`
- The AddRecord filter passes only when `{{6.exist}}` equals false.
- Sequential processing is enabled to reduce concurrent duplicate races.

The fallback was needed because the latest received test request came from an older deployed form/backend version and did not include `request_id`. Its `lead_uid` was used successfully as the key. Newer branch code sends a persistent request ID across retries; the currently deployed production page has not yet been updated from the audit branch.

## End-to-end test result

A dummy cleaning inquiry was received while the scenario was inactive and queued. After the fallback key was configured, the scenario was activated to process it.

Execution ID: `e8441cfd12884692b8eb683021936963`
Status: `success`
Duration: 5.078 seconds
Operations: 7
Credits: 7.95

Verified module outcomes:
- Webhook received the inquiry.
- Data Store ExistRecord ran without error.
- Data Store AddRecord created the key `CLN-20261205-B21DAB00`.
- Google Sheets added the inquiry to `Sheet1!A8:N8`.
- Claude generated a staff-facing summary and priority.
- Google Sheets updated the same row with the AI summary.
- Gmail send module returned a sent message ID.
- No module reported an error.
- Webhook queue returned to zero.
- Scenario was deactivated after the run.

Duplicate replay of the exact same payload was not executed: the connected Make tools in this session do not expose a replay action or a way to send an arbitrary HTTP POST. The duplicate check and key persistence are configured, but a second identical webhook delivery is still required to prove the filter stops the repeated request before Sheets and Gmail. Do not call duplicate prevention fully end-to-end verified until that replay check is done.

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

- GitHub Actions passed on the latest documentation commit; Node validation tests and the Python template checker are green.
- Google Sheets and Gmail Make connections report healthy.
- The latest Make execution completed successfully with all seven modules and no errors.
- Make scenario is currently deactivated, with no incomplete executions and no queued webhook deliveries.
- Source changes remain on the audit branch. Nothing has been merged into `main`.
