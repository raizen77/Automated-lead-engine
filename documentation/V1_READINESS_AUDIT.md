# Automated Lead Engine — V1 readiness audit

Audit updated: 2026-12-06
Target: Cleaning V1 preview on Cloudflare
Branch: `migration/cloudflare-primary`

## Current verified state

- [x] Cloudflare preview Worker deployed from the migration branch.
- [x] Preview Worker has the `ASSETS` binding, the private `CLEANING_MAKE_WEBHOOK_URL` secret binding, and a rate limiter configured for 10 requests per 60 seconds.
- [x] Preview and production rate-limit namespaces are intentionally separate: preview `1002`, production `1001`. Do not copy one environment's namespace into the other.
- [x] CI validates Wrangler packaging, Node validation/Worker tests and HTML templates.
- [x] CI deploys only the preview branch and runs non-customer smoke tests.
- [x] Cleaning Make scenario has healthy Google Sheets and Gmail connections, zero incomplete executions, and a successful seven-module test history.
- [x] All Make scenarios are inactive after testing.

## Remaining before the first client installation

### P0 — Reliability and live acceptance

- [ ] Escape all customer-controlled fields before inserting them into the raw-HTML Gmail notification, or switch the notification to plain text. The current Make email mapper inserts name, email, phone and details directly into HTML.
- [ ] Confirm a real browser form submission on the deployed preview, including mobile browser behavior.
- [ ] Confirm the deployed preview serves the cleaning and HVAC pages, configuration JS, shared JS and CSS from Workers Static Assets.
- [x] CI performs deployed preview checks for malformed JSON, oversized bodies and honeypot acknowledgement using invalid/synthetic requests only.
- [ ] Verify live rate limiting separately. The configured Cloudflare limiter is approximate and the live threshold test was not deterministic from the GitHub runner; keep the handler-level 429 test and binding configuration check as the current evidence.
- [ ] Perform one controlled valid lead test only after the client or operator explicitly approves it. Activate the Make intake scenario only for that test and deactivate immediately after.
- [x] Add Make Break error handlers to the duplicate lookup, idempotency claim, Sheets insert, Claude summary, Sheets update and Gmail notification steps. Each retries up to 3 times at 5-minute intervals before leaving an incomplete execution for manual review.
- [ ] Run a controlled synthetic failure test to verify retry timing and incomplete-execution handling. Do not activate the main webhook scenario for this test while it could receive real traffic.
- [ ] Define who monitors and resolves Make incomplete executions. Do not replay a browser submission blindly after the idempotency key has been claimed.

### P1 — Client isolation and onboarding

- [ ] Replace demo business name, phone, email, services, service areas and copy with client-approved details.
- [ ] Move the lead Sheet, Gmail recipient and Make connections to client-owned accounts or document an explicit authorized agency-managed arrangement.
- [ ] Replace the current internal notification destination before any customer-facing install.
- [ ] Create a separate client webhook/secret and deployment configuration; never reuse the shared preview webhook for a client.
- [ ] Confirm domain ownership, DNS, HTTPS, privacy notice, consent wording, data retention and authorized staff access.
- [ ] Provide client handover notes and confirm account ownership/access before launch.

### P2 — Product scope

- [ ] Cleaning is the only connected vertical. HVAC is currently a static template and must not be sold as a connected workflow.
- [ ] HVAC requires its own Worker route, field validation, Make webhook, lead sheet, notifications, duplicate protection and acceptance tests before it is offered.
- [ ] Decide whether the V1 offer includes customer confirmation email/SMS. It is not currently part of the verified pipeline.

## Known architecture

Website form → Cloudflare Worker → Make webhook → Data Store duplicate check/claim → Google Sheets row → Claude Haiku internal summary → Google Sheets row update → Gmail staff notification.

The current Worker validates input, rejects oversized payloads, acknowledges honeypot submissions without forwarding, applies an approximate per-IP rate limit, and times out the upstream webhook request after 10 seconds.

## Safety boundaries

- Do not merge PR #3 or deploy production as part of preview work.
- Do not activate the main Make intake scenario except for a specifically controlled test.
- Do not use real customer data for acceptance tests.
- Do not treat a successful Worker HTTP response as proof that every downstream Make module completed.
- Do not call this client-production-ready until the P0 and P1 items are complete.
