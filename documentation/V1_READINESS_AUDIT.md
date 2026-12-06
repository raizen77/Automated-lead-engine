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
- [x] Cleaning Make scenario has healthy Google Sheets and Gmail connections, zero incomplete executions, and a successful seven-module test history from the earlier configuration.
- [x] Cleaning Make scenario is inactive after configuration work. The other test scenarios should also remain inactive.
- [x] Customer-controlled values in the raw-HTML Gmail notification are escaped with Make's built-in `escapeHTML()` function, including the AI-generated summary wherever it is rendered.
- [x] Staff email notification now runs immediately after the lead is saved and the idempotency key is recorded; Claude enrichment runs afterward, so an AI outage no longer blocks the initial staff alert.
- [x] Automatic retry handlers were removed from Google Sheets row creation, Data Store claim, Gmail send and the optional AI/update steps to avoid duplicate rows/emails and hidden retry side effects. A bounded retry remains on the duplicate lookup only.
- [x] The scenario is configured for sequential processing so duplicate lookup and idempotency recording are not raced by concurrent webhook executions.
- [x] The idempotency key is now recorded after the lead row is saved, rather than before it. This avoids permanently marking a request as processed when the initial Sheets insert fails.

## Remaining before the first client installation

### P0 — Reliability and live acceptance

- [x] Verify the Google Sheets insert filter requires `{{6.exist}} = false` as well as the required lead fields. Duplicate requests are filtered before a new row is created.
- [ ] Confirm a real browser form submission on the deployed preview, including mobile browser behavior.
- [ ] Confirm the deployed preview serves the cleaning and HVAC pages, configuration JS, shared JS and CSS from Workers Static Assets.
- [x] CI performs deployed preview checks for malformed JSON, oversized bodies and honeypot acknowledgement using invalid/synthetic requests only.
- [ ] Verify live rate limiting separately. The configured Cloudflare limiter is approximate and the live threshold test was not deterministic from the GitHub runner; keep the handler-level 429 test and binding configuration check as the current evidence.
- [ ] Perform one controlled valid lead test only after the duplicate filter is verified and a test is explicitly approved. Activate the Make intake scenario only for that test and deactivate immediately after.
- [ ] Define who monitors Make execution errors and manually recovers a lead when a downstream step fails. No automatic retry is configured for side-effect steps, by design.
- [ ] Confirm Make's sequential execution behavior under a controlled synthetic test and ensure failed executions do not silently block new leads.
- [ ] Verify the full webhook response semantics: a successful Worker response confirms webhook acceptance, not necessarily completion of every downstream Make step.

### P1 — Client isolation and onboarding

- [ ] Disconnect the legacy Netlify GitHub deployment integration after confirming the old Netlify URL is no longer used. Netlify is still generating a Deploy Preview for PR #3 even though Cloudflare is the intended hosting platform; the latest Netlify preview deployment was still building at the time of this audit.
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

Website form → Cloudflare Worker → Make webhook → sequential duplicate lookup → Google Sheets lead row → Data Store idempotency record → staff Gmail alert → Claude Haiku internal summary → update Google Sheets summary.

The current Worker validates input, rejects oversized payloads, acknowledges honeypot submissions without forwarding, applies an approximate per-IP rate limit, and times out the upstream webhook request after 10 seconds.

## Safety boundaries

- Do not merge PR #3 or deploy production as part of preview work.
- Do not activate the main Make intake scenario except for a specifically controlled test after the remaining P0 checks.
- Do not use real customer data for acceptance tests.
- Do not treat a successful Worker HTTP response as proof that every downstream Make module completed.
- Do not call this client-production-ready until the P0 and P1 items are complete.
