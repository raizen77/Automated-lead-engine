# Cleaning V1 code and architecture audit

Audit date: 2026-12-06
Working branch: `migration/cloudflare-primary`

## Current architecture

- Frontend: static HTML/CSS/JS under `website/`.
- Hosting and API: Cloudflare Worker in `worker/index.js`.
- Validation: shared pure validator in `shared/cleaning-validation.mjs`.
- Automation: one Make instant-webhook scenario, `Main Lead Automation System` (ID 7327269).
- Lead register: Google Sheets.
- Duplicate ledger: Make Data Store.
- Staff alert: Gmail.
- AI summary: Claude module in the current Make scenario; its error handler is configured to skip the summary and continue.
- HVAC: static demo template only; no connected backend or automation.
- Netlify: disconnected from GitHub; legacy repository deployment files removed.

## Inspected Make processing path

1. Receive the Worker payload.
2. Look up the request ID in the Data Store.
3. For a new request, insert a lead row in Google Sheets with `valueInputOption: RAW`.
4. Register the request ID in the Data Store.
5. Generate the Claude lead summary; its error handler is intended to skip this optional step if Claude fails.
6. Send the staff notification through Gmail.

The inspected scenario is inactive, has zero incomplete executions, and its Google Sheets and Gmail connections report healthy.

**Important integration blocker:** the current inspected scenario does not contain a final `Webhook Response` module. The Cloudflare Worker requires an explicit JSON completion acknowledgement with `created:true` or `duplicate:true`; it rejects a generic `200 Accepted`. Keep the scenario inactive and preview intake disabled until the response contract is added and tested for both new and duplicate requests.

## Security checks in the Worker and site

- Worker validates JSON shape and size, request UUID, required fields, email, US ZIP, phone, service type, frequency, home size, date and consent.
- Honeypot submissions are acknowledged without forwarding.
- Browser stores a request UUID across retries and clears it only after success.
- Preview and production intake are explicitly disabled by default.
- Rate limiter is applied after validation and fails closed with HTTP 503 if unavailable.
- Google Sheets writes use RAW so customer strings cannot be interpreted as formulas.
- Gmail HTML fields use escaped customer-controlled values.
- Webhook URL remains a Cloudflare secret and is not committed to source.
- No customer data or credentials are stored in Git.

## Remaining risks

- The workflow spans multiple services without a shared transaction.
- A Sheet row can be created and the Data Store key recorded before Claude/Gmail runs. If Gmail fails after the key is recorded, a normal retry may be suppressed; staff notification then needs manual recovery.
- Sequential execution can block later webhook processing behind an incomplete execution, depending on Make's failure handling.
- The Worker does not query Make's active state. Keep the intake feature flag disabled unless the matching scenario is active and monitored.
- The webhook queue has a finite limit; do not leave a live form enabled while Make is inactive.
- The Worker waits up to 10 seconds for Make's response. A timeout may occur while Make is still processing.
- Cloudflare rate limiting is approximate and location-dependent, not a strict global quota.

## Cost and simplicity

- No Supabase, Postgres or custom server is required for core V1.
- The current scenario includes one Claude summary step. Its value and additional per-lead cost should be measured before client rollout.
- Keep one Make scenario and avoid adding separate helper scenarios unless a tested requirement justifies them.
- A real client requires client-owned or explicitly authorized connections, a client-specific webhook/secret and a verified notification recipient.

## Verification still required

See `documentation/V1_READINESS_AUDIT.md`. Do not merge PR #3 or use the preview with real customers until the Worker/Make response contract, duplicate response, new-lead response, failure recovery and mobile behavior are verified.
