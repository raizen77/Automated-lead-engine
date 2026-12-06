# Cleaning V1 code and architecture audit

Audit date: 2026-12-06
Working branch: `migration/cloudflare-primary`

## Current architecture

- Frontend: static HTML/CSS/JS under `website/`.
- Hosting and API: Cloudflare Worker in `worker/index.js`.
- Validation: shared pure validator in `shared/cleaning-validation.mjs`.
- Automation: Make instant webhook scenario.
- Lead register: Google Sheets.
- Duplicate ledger: Make Data Store.
- Staff alert: Gmail.
- HVAC: static demo template only; no connected backend or automation.
- AI summary: removed from the core V1 path to reduce credits and failure points. The separate AI guidance document is a future optional design only.

## Current Make processing path

1. Receive the Worker payload.
2. Look up the request ID in the Data Store.
3. Filter out duplicates and invalid/incomplete requests.
4. Insert a new lead row in Google Sheets with `valueInputOption: RAW`.
5. Record the request ID in the Data Store.
6. Send a staff notification using HTML-escaped values.
7. Return a final webhook response after the new-lead write and staff notification. Duplicate requests short-circuit after the duplicate lookup.

Sequential processing is enabled to reduce races between duplicate lookup and idempotency recording. A bounded retry handler exists only on the duplicate lookup. The scenario is currently inactive, with zero incomplete executions and zero queued deliveries.

## Security checks and changes

- Worker validates JSON shape and size, request UUID, required fields, email, US ZIP, phone, service type, frequency, home size, date and consent.
- Honeypot is acknowledged without forwarding.
- Browser stores a request UUID across retries and clears it only after success.
- Preview and production intake are explicitly disabled by default. The Worker returns HTTP 503 for valid leads until the environment flag is deliberately enabled.
- Rate limiter is applied after validation and fails closed with HTTP 503 if unavailable.
- Google Sheets writes use RAW so customer strings cannot be interpreted as formulas.
- Gmail raw HTML escapes all customer-controlled fields.
- Webhook URL remains a Cloudflare secret and is not committed to source.
- Worker requires Make's explicit JSON completion acknowledgement (`created:true` or `duplicate:true`); generic `200 Accepted` is not treated as success.
- No customer data or credentials are stored in Git.

## Remaining risks

The workflow spans multiple services without a shared transaction:

- A Sheet row can succeed while Data Store key creation fails; careless retry can create a duplicate row.
- Data Store key creation can succeed while Gmail fails; duplicate requests will then be suppressed and staff notification must be recovered manually.
- Sequential execution can block later webhook processing behind an incomplete execution, depending on Make's failure handling.
- The final Webhook Response module returns after the new-lead write and staff notification. Duplicate-filtered requests short-circuit. The Worker does not query Make's active state, so the intake feature flag must stay disabled unless Make is active and monitored; an inactive webhook may return a generic queue acknowledgement.
- The webhook queue has a finite limit; do not leave a live form enabled while Make is inactive.
- The new flow writes the Data Store key after Gmail. A failure at that final key-write can cause a retry to add another Sheet row and send another email; request IDs in the Sheet allow staff to identify this partial-failure duplicate.
- Rate limiting is approximate and location-dependent.
- The live rate-limit threshold and updated Make flow have not yet been acceptance-tested after the latest hardening.

## Cost and simplicity

- No Supabase, Postgres, custom server or paid AI call is required for core V1.
- Core flow is one Google Sheets row, one Data Store key and one staff email per accepted lead, plus the webhook trigger/duplicate lookup.
- AI is deliberately excluded until the core workflow is proven and a client values the extra feature.
- Keep Make inactive during development; enable intake only for a controlled test or real client service window.
- A real client requires the instant-webhook scenario active while leads are expected. Idle activation does not run a scheduled polling loop, but confirm the client's Make plan/usage meter before launch.

## Verification still required

See `documentation/V1_READINESS_AUDIT.md` for the P0 acceptance plan. Do not merge PR #3 or use the preview with real customers until those checks pass.
