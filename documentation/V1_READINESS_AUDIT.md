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
- [x] The old Netlify project/configuration still exists as legacy rollback material and is still generating Deploy Previews. It is not the intended hosting path; disconnect its GitHub integration after confirming the old URL is unused.

## Current Cleaning Make workflow

Current candidate scenario: `Cleaning Lead Intake — V1 Router Build` (Make scenario 7327269)
Status: inactive, pending direct Make acceptance test
Incomplete executions: 0
Queued webhook deliveries: 0

Legacy predecessors: scenario 7317163 (linear branch attempt) and 7327248 (if/else + merge attempt), both disabled/error and not to be reactivated. Their test queues are not used by the new candidate.
Google Sheets and Gmail connections: healthy

Current candidate flow (router-based scenario created; activation and direct Make acceptance test pending):

1. Receive the cleaning inquiry.
2. Check the request ID in the Make Data Store.
3. A router sends new request IDs down the lead-processing route (Sheets RAW → escaped Gmail alert → Data Store key) and all requests down a final response route.
4. The final route returns a static `{ok:true,completed:true}` acknowledgement only after the new-lead route has run or the duplicate route has been skipped.

The new router blueprint was accepted by Make's scenario-create validator. It has not yet passed an activation or end-to-end test. The preview Cloudflare secret still points to the previous failed candidate; update it to the new router scenario webhook only after the direct Make test passes.

AI summary generation and the follow-up row update have been removed from the core V1 path. This reduces per-lead operations and avoids an optional AI failure blocking the basic lead workflow. AI can be reconsidered later as a separate optional workflow.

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
- [x] Replace the failed predecessor with a router-based scenario and a single final Webhook Response module; the scenario blueprint was created successfully.
- [ ] Confirm the router-based scenario activates without validation errors.
- [ ] Directly test one synthetic new lead and one duplicate replay through the helper scenario. Confirm exactly one Sheet row and one email, and that both responses contain `{ok:true,completed:true}`.
- [ ] Rotate the preview Worker secret to the new scenario webhook and test the full Cloudflare → Make path after the direct Make test passes.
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
- [ ] Disconnect the old Netlify GitHub integration after confirming the old Netlify URL is no longer needed.

## P2 — Out of scope for the first client

- [ ] HVAC is a static demo only; it has no connected backend or Make workflow.
- [ ] AI triage/summary is not in the current core Cleaning V1 flow.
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
