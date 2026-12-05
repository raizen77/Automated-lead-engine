# Cleaning V1 code and architecture audit

Audit date: 2026-12-05
Base: `main` at `9ab02f1571688280bad4c455550acc810e5b3865`
Working branch: `audit/clean-v1-review`

## Architecture found in the repository

- Frontend: static HTML, CSS and browser JavaScript under `website/`.
- Backend: one Netlify Function, `netlify/functions/cleaning-lead.mjs`, written in JavaScript (ES modules / Node runtime).
- Automation: Make receives the validated cleaning lead, writes Google Sheets, asks Claude for an internal summary, updates the sheet and emails staff.
- Current lead storage: Google Sheets. No application database is configured in this repository.
- HVAC is a visual/demo template only: `website/hvac/config.js` has an empty `formEndpoint`, and there is no HVAC backend function.
- Python is not part of the production application. It is used by `tests/check_templates.py` for a lightweight HTML check and appears in the README only as a local static-file server command.

## Findings

### Fixed on this branch
- Added an explicit `path` to the cleaning function's rate-limit config. Netlify's function rate-limit documentation requires a path to be set.
- Kept the rule scoped to the cleaning intake endpoint and retained the per-IP aggregation and 10 requests / 60 seconds limit.

### Improvements recommended before production
1. Add automated tests for backend input validation, consent, date validity, bot honeypot behavior and upstream Make failures. Current CI only checks template HTML.
2. Add a real idempotency mechanism before claiming duplicate protection. A disabled submit button only prevents accidental repeated clicks while the same page is open; it does not stop refresh/retry or concurrent duplicate requests.
3. Improve the frontend JavaScript formatting. `website/shared/main.js` is compressed into one line, which makes maintenance and debugging harder. This is maintainability debt, not dead code.
4. Validate calendar dates strictly (not just a date-shaped string plus `Date.parse`).
5. Confirm the rate-limit rule appears in the Netlify deploy's post-processing logs after the next planned deploy. Do not deploy repeatedly just to inspect it.
6. Keep HVAC intake disabled until its own validated backend and Make scenario are deliberately configured.

## Dead-code review

No clearly dead application modules were identified in the reviewed tree. The `.gitkeep` files are empty directory placeholders, not executable dead code. Documentation and the Python template check are in use. Do not delete them as cleanup.

## Database decision

A separate database is not required for this V1. Google Sheets currently acts as the small-volume lead register; Make handles workflow orchestration and Claude performs summarization. Add a database only when there is a concrete requirement such as reliable idempotency at scale, multi-client tenant isolation, access control, audit history, querying/reporting performance, or retention workflows that Sheets cannot handle safely.

For a small V1, avoid adding Supabase/Postgres solely because the product uses AI. AI processing does not itself require a database.

## Cost controls

- Keep pages static; do not add a frontend framework or a continuously running server.
- Keep AI calls inside Make, not Netlify.
- Keep Netlify Functions limited to validating and forwarding requests.
- Avoid unnecessary deploys and deploy previews; batch changes and test locally / in GitHub CI first.
- Keep Make scenarios off outside controlled tests; activate briefly only when an end-to-end test is needed, then deactivate and verify.
- Track Netlify team credits and function compute usage before adding more server-side features.

## Verification limits

This is a source review, not a production load/security audit. No live lead was submitted, no Make scenario was activated, no Netlify deployment was triggered from this branch, and no database was created. The branch change has not been merged into `main`.
