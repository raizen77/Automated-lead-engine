# Automated Lead Engine — V1 readiness audit

Audit updated: 2026-12-06
Branch: `migration/cloudflare-primary`
Scope: Cleaning V1 preview and supporting infrastructure

## Verified platform state

- [x] Cloudflare preview Worker exists and serves the intended `workers.dev` hostname.
- [x] Preview Worker has Workers Static Assets, the private Make webhook secret binding and a rate-limit binding configured for 10 requests per 60 seconds.
- [x] Preview rate-limit namespace `1002` and production configuration namespace `1001` are separate.
- [x] Production Worker does not exist yet; production bindings, secrets, custom domain and DNS have not been configured.
- [x] No custom Worker domains are attached to this account.
- [x] GitHub CI validates Wrangler packaging, Worker/validation tests and HTML templates.
- [x] Preview deployment workflow deploys only the migration branch after CI succeeds.
- [x] No webhook secret value is committed to the public repository.
- [x] Netlify GitHub integration disconnected; legacy Netlify config and function files removed from this branch. Cloudflare is the sole supported hosting path.

## Current Cleaning Make workflow

Current scenario: `Main Lead Automation System` (Make scenario 7327269)
Status: inactive; current inspected module list has no final Webhook Response module
Incomplete executions: 0
Queued webhook deliveries: 0

Legacy predecessors: scenario 7317163 (linear branch attempt) and 7327248 (if/else + merge attempt), both disabled/error and not to be reactivated. Their test queues are not used by the new candidate.
Google Sheets and Gmail connections: healthy

Current inspected flow:

1. Receive the cleaning inquiry.
2. Check the request ID in the Make Data Store.
3. For new requests, write a Google Sheets row (RAW).
4. Register the request ID in the Data Store.
5. Generate the Claude summary; its error handler is configured to skip the AI step if unavailable.
6. Send the Gmail notification.

The current inspected scenario has no final Webhook Response module. The Worker requires an explicit JSON completion acknowledgement, so the response contract remains a merge blocker. The current Cloudflare secret value has not been independently verified against this scenario's webhook; never expose the value.

Claude summary generation is present in the current scenario. Its error handler is configured to skip AI enrichment if the Claude step fails.

## Security and reliability hardening

- [x] Cloudflare Worker validates request body size, JSON, UUID request ID, email, US ZIP, phone, allowed cleaning options, consent and calendar date.
- [x] Honeypot submissions are acknowledged without forwarding.
- [x] Browser request ID is persisted across retries and cleared only after success.
- [x] Cloudflare intake feature flag is opt-in. Both preview and production Wrangler configs set `LEAD_INTAKE_ENABLED = "false"`.
- [x] Valid leads are rejected with HTTP 503 while intake is disabled, rather than being queued at an inactive Make webhook.
- [x] Worker fails closed with HTTP 503 if the rate limiter binding is missing or unavailable.
- [x] Rate limiting is applied after validation; a rejected request returns HTTP 429 with `Retry-After: 60`.
- [x] Google Sheets add/update modules use `RAW`, not `USER_ENTERED`, so customer text is not interpreted as a formula.
- [x] Gmail HTML fields use Make's `escapeHTML()`.
- [x] Sequential Make processing reduces duplicate-request races.
- [x] The duplicate lookup has a bounded retry handler.
- [x] The Worker parses Make's JSON response and rejects generic `200 Accepted`; it requires explicit `created:true` or `duplicate:true` acknowledgement.
- [x] Main Make scenario is inactive after controlled tests; all three scenarios are inactive, incomplete executions are zero and the main webhook queue is empty.

## P0 — Must pass before first client

- [x] Run CI and verify the Cloudflare preview deployment and smoke tests for the code revision before the temporary acceptance window.
- [x] Complete the follow-up preview deployment with intake disabled again after the controlled test; then deactivate Make immediately.
- [x] Verify the deployed preview returns 503 for a valid lead while the intake flag is false, with no new Make webhook delivery queued.
- [ ] Verify the disabled intake behavior on a real mobile browser.
- [x] Earlier synthetic end-to-end test of the prior linear flow: Sheet insert, Gmail notification and Data Store key all completed; the received email showed customer-controlled HTML escaped.
- [x] Earlier duplicate replay on that prior flow did not create a second row or send a second email.
- [ ] Add and configure the final Webhook Response behavior for both new leads and duplicates.
- [ ] Confirm the updated scenario activates without validation errors.
- [ ] Directly test one synthetic new lead and one duplicate replay. Confirm exactly one Sheet row and one email, and verify Worker-compatible JSON acknowledgements for both paths.
- [ ] Verify the preview Worker secret points to the current scenario webhook, then test the full Cloudflare → Make path.
- [ ] Confirm the new scenario is deactivated immediately after the test, incomplete executions are zero and its webhook queue is empty.
- [ ] Investigate the prior Make `warning` statuses. Make documents warnings as possible indicators of handled errors, incomplete executions, data-store capacity, or execution-duration limits; a zero module-error count alone does not explain the warning.
- [ ] Controlled failure tests for Sheets insertion, Data Store write and Gmail delivery; verify how failed executions are stored, whether sequential processing blocks later requests, and how staff recover them.
- [ ] Verify live Cloudflare rate-limit behavior in the preview environment. The binding is approximate and per Cloudflare location; do not present it as a strict global limit.
- [ ] Confirm the exact customer-facing success/error wording and test the form in mobile Safari/Chrome.
- [ ] Decide and document who checks Make incomplete executions and how a missed email is recovered.

## Known failure windows — do not hide these

The workflow spans Google Sheets, Make Data Store and Gmail. These services do not share one atomic transaction.

- If the Sheet row is created but the Data Store key write fails, a retry may create a duplicate row unless the incomplete execution is resolved carefully.
- The current flow sends Gmail before writing the Data Store key. If Gmail fails, the request ID is not yet recorded; a customer retry can create a second Sheet row before a successful notification. If the email succeeds but the Data Store write fails, a retry can create a duplicate row and email. The Sheet stores the request ID to support manual deduplication. This failure window still needs controlled testing and a documented recovery procedure.
- Automatic retries were intentionally removed from non-idempotent steps because uncertain retries can create duplicate rows or emails.
- Make sequential processing can hold later webhook deliveries behind a stored incomplete execution. The webhook queue has a finite limit.
- The Worker requires a JSON completion acknowledgement from Make, but it cannot independently query whether the Make scenario is active. The environment intake gate remains a critical manual control.
- The Worker has a 10-second upstream timeout. A timeout can occur after Make has already accepted the webhook; the persistent request ID is what makes a customer retry safe from normal duplicate processing.

These are the main remaining reliability risks. They require controlled failure testing and a documented manual recovery procedure before client launch.

## P1 — Client setup

- [ ] Create a client-specific Make webhook and Cloudflare secret; do not reuse the shared preview secret.
- [ ] Move the Sheet and Gmail notification to client-owned or explicitly authorized accounts.
- [ ] Replace the internal notification recipient before any client installation.
- [ ] Replace business name, contact details, service descriptions and service area with owner-approved facts.
- [ ] Add the client's privacy notice, appropriate consent wording, retention/deletion procedure and staff access controls.
- [ ] Confirm domain ownership, HTTPS, DNS and handover/account ownership.
- [x] Disconnect Netlify from GitHub; remove the repository's legacy Netlify deployment files.

## P2 — Out of scope for the first client

- [ ] HVAC is a static demo only; it has no connected backend or Make workflow.
- [ ] Measure Claude summary usefulness, latency and per-lead cost before deciding whether it belongs in the client-facing package.
- [ ] Customer confirmation SMS/email, appointment booking, dispatch and CRM integrations are not included or verified.

## Deployment and safety boundaries

- Do not merge PR #3 until the P0 acceptance tests pass.
- Do not deploy production as part of preview testing.
- Keep preview and production rate-limit namespaces separate.
- Keep preview and production intake disabled until the corresponding Make workflow is active and verified.
- Do not use real customer data for acceptance tests.
- Never describe a webhook HTTP 200 as proof that Sheets and Gmail processing completed.
- Do not call this client-production-ready until the P0 and client-specific P1 checks are complete.


## Live-state addendum — 2026-12-06

This addendum supersedes earlier Make workflow descriptions in this document where they conflict with the current inspected scenario.

- Make scenario: `Main Lead Automation System` (ID 7327269), currently inactive.
- Inspected modules: webhook → Data Store duplicate lookup → Google Sheets (new requests) → Data Store registration → Claude summary → Gmail notification.
- Claude summary has an error handler intended to skip AI enrichment if Claude fails.
- Google Sheets and Gmail connections currently report healthy; incomplete executions: 0.
- The current inspected module list does **not** include a final Webhook Response module. Cloudflare requires an explicit JSON completion acknowledgement, so the Worker/Make response contract is not yet verified and the scenario must remain inactive.
- Netlify is disconnected from GitHub and the legacy Netlify config/function files have been removed from this branch.
- The latest GitHub Actions CI run for the current PR head completed successfully. This verifies code checks, not the live Make response contract or production readiness.
