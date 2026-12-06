# Cloudflare hosting migration and deployment notes

Last reviewed: 2026-12-06
Current working branch: `migration/cloudflare-primary`

## Current architecture

- Static cleaning and HVAC templates are served from Cloudflare Workers Static Assets.
- Cleaning submissions use `POST /api/cleaning-lead` on the same origin.
- The Worker validates the request and forwards valid leads to the private Make webhook only when `LEAD_INTAKE_ENABLED` is exactly `"true"`.
- Both Wrangler configs set `LEAD_INTAKE_ENABLED = "false"` by default. The deployed preview currently has the flag false; do not queue preview requests while the new Make scenario is inactive.
- `CLEANING_MAKE_WEBHOOK_URL` is a Cloudflare secret binding. Its current value still points to the previous failed Make candidate; do not assume it points to the latest router scenario. Never reveal or commit its value.
- The latest candidate is `Cleaning Lead Intake — V1 Router Build` (Make scenario 7327269), currently inactive pending direct acceptance testing. Older Make scenarios 7317163 and 7327248 are disabled after blueprint-validation failures and must not be reactivated.
- `LEAD_RATE_LIMITER` is configured for 10 requests per 60 seconds per IP key. Cloudflare documents this as approximate and location-dependent, not a strict global limit.
- The current Make scenario is `Main Lead Automation System` (ID 7327269). Its inspected module order is webhook → Data Store duplicate lookup → Google Sheets row (new leads only) → Data Store idempotency registration → Claude summary → Gmail notification. Claude has an error handler configured to skip the summary if unavailable.
- The scenario is currently inactive and has zero incomplete executions. Google Sheets and Gmail connections report healthy.
- **Merge blocker:** the inspected scenario does not currently contain a final `Webhook Response` module. The Cloudflare Worker expects an explicit JSON completion acknowledgement (`created:true` or `duplicate:true`) and rejects a generic `200 Accepted`. Do not enable intake until this response contract is fixed and tested.
- The rate-limit binding is mandatory: a missing binding or runtime failure returns HTTP 503 instead of silently bypassing protection.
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

The Make flow is not an atomic transaction across Google Sheets, Gmail and the Data Store. The current new-lead order is Sheet row → Gmail alert → Data Store key → completion response. If Gmail fails, no key is written; a retry can create a second Sheet row before the alert succeeds. If Gmail succeeds but the Data Store key write fails, a retry can create a duplicate row and email. The request ID is stored in the Sheet and included in the email to support manual deduplication. This is a known P0 recovery gap, not an atomic exactly-once guarantee.

The Worker waits up to 10 seconds for Make's final response. A timeout can occur while Make is still processing; the persistent browser request ID allows a retry to be recognized as a duplicate after the first run finishes. The Worker rejects Make's generic `200 Accepted` response, but a timeout still requires the customer to retry or the operator to investigate the Make execution.

## Legacy Netlify

Netlify has been disconnected from the GitHub repository. The repository's `netlify.toml` and `netlify/functions/cleaning-lead.mjs` have been removed. Cloudflare Workers is the sole deployment path. The external Netlify project itself is outside this repository and should remain disconnected; no Netlify deployment should be used.

## Scope

Cleaning is the only connected V1. HVAC is a static demonstration template. AI summaries, customer SMS/email confirmations, appointment booking, dispatch and CRM integration are not part of the current verified pipeline.
