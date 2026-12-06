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

Scenario: `Cleaning Lead Intake — V1`
Scenario ID: internal Make reference only
Current status: temporarily active for the controlled acceptance test; preview intake is being switched back off before deactivation
Incomplete executions: 0
Queued webhook deliveries: 0
Google Sheets and Gmail connections: healthy

Current flow:

1. Receive the cleaning inquiry.
2. Check the request ID in the Make Data Store.
3. If the request ID is new and required fields/consent are present, insert one row into Google Sheets using `RAW` value handling.
4. Record the request ID in the Data Store.
5. Send a staff email alert. Customer-controlled HTML values are passed through `escapeHTML()`.
6. Return a final webhook response only after the core lead-write and staff-notification steps complete.

AI summary generation and the follow-up row update have been removed from the core V1 path. This reduces per-lead operations and avoids an optional AI failure blocking the basic lead workflow. AI can be reconsidered later as a separate optional workflow.

## Security and reliability hardening

- [x] Cloudflare Worker validates request body size, JSON, UUID request ID, email, US ZIP, phone, allowed cleaning options, consent and calendar date.
- [x] Honeypot submissions are acknowledged without forwarding.
- [x] Browser request ID is persisted across retries and cleared only after success.
- [x] Cloudflare intake feature flag is opt-in. Both preview and production Wrangler configs set `LEAD_INTAKE_ENABLED = "false"`.
- [x] Valid leads are rejected with HTTP 503 while intake is disabled, rather than being queued at an inactive Make webhook.
- [x] Worker fails closed with HTTP 503 if the rate limiter is unavailable.
- [x] Rate limiting is applied after validation; a rejected request returns HTTP 429 with `Retry-After: 60`.
- [x] Google Sheets add/update modules use `RAW`, not `USER_ENTERED`, so customer text is not interpreted as a formula.
- [x] Gmail HTML fields use Make's `escapeHTML()`.
- [x] Sequential Make processing reduces duplicate-request races.
- [x] The duplicate lookup has a bounded retry handler.
- [x] Main Make scenario remains inactive after edits; no tests have been run against the modified workflow.

## P0 — Must pass before first client

- [x] Run CI and verify the Cloudflare preview deployment and smoke tests for the code revision before the temporary acceptance window.
- [ ] Complete the follow-up preview deployment with intake disabled again after the controlled test; keep Make active until the gate is confirmed closed, then deactivate it.
- [ ] Verify the deployed preview returns 503 for a valid lead while the intake flag is false, with no new Make webhook delivery queued.
- [ ] Verify the disabled intake behavior on a real mobile browser.
- [x] Controlled synthetic end-to-end test of the updated Cleaning path: six modules ran without module errors, a Data Store key was recorded and the staff email was delivered. The email HTML was inspected and the injected-looking HTML was escaped.
- [x] Duplicate replay with the same request ID: the second execution used only the webhook and duplicate lookup (2 operations); it did not run Sheets, Data Store AddRecord or Gmail, and the Data Store record count did not increase.
- [ ] Investigate why Make labels the successful new-lead and duplicate executions as `warning` even though every executed module reports zero errors. The duplicate path currently short-circuits before the final Webhook Response module and receives Make's default 200 acknowledgement.
- [x] Controlled duplicate replay with the same request ID: no second row or email.
- [ ] Controlled failure tests for Sheets insertion, Data Store write and Gmail delivery; verify how failed executions are stored, whether sequential processing blocks later requests, and how staff recover them.
- [ ] Verify live Cloudflare rate-limit behavior in the preview environment. The binding is approximate and per Cloudflare location; do not present it as a strict global limit.
- [ ] Confirm the exact customer-facing success/error wording and test the form in mobile Safari/Chrome.
- [ ] Decide and document who checks Make incomplete executions and how a missed email is recovered.

## Known failure windows — do not hide these

The workflow spans Google Sheets, Make Data Store and Gmail. These services do not share one atomic transaction.

- If the Sheet row is created but the Data Store key write fails, a retry may create a duplicate row unless the incomplete execution is resolved carefully.
- If the Data Store key is written but Gmail fails, a duplicate request will be stopped and will not automatically resend the notification.
- Automatic retries were intentionally removed from non-idempotent steps because uncertain retries can create duplicate rows or emails.
- Make sequential processing can hold later webhook deliveries behind a stored incomplete execution. The webhook queue has a finite limit.
- The Cloudflare Worker receives the Make webhook's HTTP acceptance response, not proof that the entire Make scenario completed.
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
