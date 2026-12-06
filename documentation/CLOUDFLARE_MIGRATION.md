# Cloudflare hosting migration and deployment notes

Last reviewed: 2026-12-06
Current working branch: `migration/cloudflare-primary`

## Current architecture

- Static cleaning and HVAC templates are served from Cloudflare Workers Static Assets.
- Cleaning submissions use `POST /api/cleaning-lead` on the same origin.
- The Worker validates the request and forwards valid leads to the private Make webhook only when `LEAD_INTAKE_ENABLED` is exactly `"true"`.
- Both Wrangler configs set `LEAD_INTAKE_ENABLED = "false"` by default. This is intentional: do not queue preview requests while the Make scenario is inactive.
- `CLEANING_MAKE_WEBHOOK_URL` is a Cloudflare secret binding. Never reveal or commit its value.
- `LEAD_RATE_LIMITER` is configured for 10 requests per 60 seconds per IP key. Cloudflare documents this as approximate and location-dependent, not a strict global limit.
- Make writes the lead to Google Sheets using RAW value handling, records the request ID in its Data Store and sends an escaped HTML notification to staff.
- A final Make Webhook Response module follows the new-lead write and staff notification. Duplicate requests short-circuit after the duplicate lookup and do not create another row/email. The Worker timeout can still happen before the response arrives.
- AI enrichment is not in the core V1 path.

## Cloudflare environments

| Environment | Worker | Rate-limit namespace | Intake default |
|---|---|---:|---|
| Preview | `automated-lead-engine-preview` | `1002` | Disabled |
| Production | `automated-lead-engine` | `1001` | Disabled; Worker not created yet |

The preview Worker is deployed to its `workers.dev` URL. No custom Worker domains are currently attached. Production Worker, production secret/bindings, domain/DNS and cutover remain unconfigured.

## Safe deployment procedure

1. Make changes on `migration/cloudflare-primary`.
2. Wait for CI to pass: Wrangler dry-runs, Node tests and HTML template checks.
3. Allow the branch workflow to deploy only the preview Worker.
4. Verify static pages/assets and API guards. The valid-lead smoke test must receive HTTP 503 while the preview intake flag is false.
5. Do not activate Make or enable the preview flag for ordinary smoke tests.
6. For a specifically approved end-to-end test, activate only the Cleaning intake scenario, enable preview intake temporarily, submit one synthetic lead, verify the row/key/email, replay the same request ID, then disable preview intake and deactivate Make immediately.
7. Confirm the Make scenario is inactive, incomplete executions are zero and the webhook queue is empty.
8. Do not merge or deploy production until all P0 checks in `V1_READINESS_AUDIT.md` pass.

## Make operating behavior

An inactive Make webhook scenario may queue deliveries. Cloudflare therefore keeps intake disabled by default rather than returning a misleading success response for a request that cannot be processed.

For a real client launch, the instant-webhook scenario must be active whenever the business expects leads to be processed. Monitor Make incomplete executions and manually recover failures. The current V1 has no separate durable queue or automated recovery service.

## Known reliability limits

The Make flow is not an atomic transaction across Google Sheets, the Data Store and Gmail. If a row is created but the idempotency record fails, retrying can create a duplicate row. If the idempotency record succeeds but Gmail fails, duplicate requests will be suppressed and the notification needs manual recovery. Automatic retries on these non-idempotent steps are disabled to avoid duplicate side effects.

A successful Make webhook HTTP response means the webhook accepted the request; it does not prove all downstream modules completed. The Worker times out the upstream request after 10 seconds, and a timeout can occur after Make has accepted the webhook. The browser's persistent request ID supports safe retries for normal duplicate deliveries.

## Legacy Netlify

Netlify is not the current deployment target. Legacy Netlify config/function files and the old Netlify project remain as rollback material while the old URL is checked. The Netlify project is still creating Deploy Previews for PR #3. Confirm the old URL is unused and disconnect the GitHub integration before removing legacy files or deleting the old project.

## Scope

Cleaning is the only connected V1. HVAC is a static demonstration template. AI summaries, customer SMS/email confirmations, appointment booking, dispatch and CRM integration are not part of the current verified pipeline.
