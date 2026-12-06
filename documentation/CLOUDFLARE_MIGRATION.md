# Cloudflare primary hosting migration

This repository now has a Cloudflare Workers static-assets deployment path. Netlify remains untouched as a rollback option until Cloudflare passes acceptance tests.

## Architecture

- Cloudflare Worker serves the static files in `website/`.
- Worker handles `POST /api/cleaning-lead`.
- The cleaning page posts to the same-origin endpoint.
- `CLEANING_MAKE_WEBHOOK_URL` is a Worker secret; never commit it.
- `LEAD_UID_PREFIX` is an optional Worker variable (defaults to `CLN`).
- `LEAD_RATE_LIMITER` is configured for 10 requests per 60 seconds per IP key. Cloudflare documents this API as approximate and per data-center location, not a strict global limit.
- Make remains the downstream automation; no Make scenario changes are required.

## Connect and deploy

1. Sign in to the Cloudflare account that will own this project.
2. In Workers & Pages, create a Worker using the Git repository `raizen77/Automated-lead-engine` and branch `migration/cloudflare-primary` for the initial preview.
3. Use the repository root as the build root. The deployment command is `npx wrangler deploy`. The repository's `wrangler.toml` defines the Worker entry point and static asset directory.
4. Configure the Worker secret `CLEANING_MAKE_WEBHOOK_URL` using the existing Cleaning Lead Intake Make webhook URL. Enter it in the Cloudflare dashboard or run `npx wrangler secret put CLEANING_MAKE_WEBHOOK_URL` locally. Never put the value in GitHub, source files, or build logs.
5. Optionally set `LEAD_UID_PREFIX=CLN` as a Worker variable. The Worker defaults to CLN if omitted.
6. Before first deploy, ensure rate-limit namespace ID `1001` is unused in this Cloudflare account. If it is already in use, change it to another unused integer in `wrangler.toml`.
7. Deploy the branch preview and test the checks below. Do not switch public production links until acceptance passes.
8. After approval, set the production branch to `main` and merge the migration PR.

## Verification log — 2026-12-06

The following checks were run against the Cloudflare preview Worker using synthetic data only:

- [x] Cleaning page returned HTTP 200 and served its form HTML.
- [x] A valid synthetic POST reached Make, Google Sheets, Claude, and Gmail.
- [x] Replaying the same request ID was stopped by Make before a second Sheets row or Gmail notification.
- [x] Invalid email, ZIP, phone, and missing contact consent returned HTTP 400.
- [ ] Honeypot endpoint behavior, oversized request, malformed JSON, rate limiting, and missing-secret behavior still need endpoint-level verification.
- [ ] Browser-based form submission has not yet been performed; the page and API were checked separately.

The preview Worker currently reports `has_assets: false`; its tested preview deployment embeds the website files in the Worker bundle. The repository's `wrangler.toml` describes the intended Workers Static Assets deployment, but that deployment path still needs to be deployed and verified before production.

The main Cleaning Lead Intake scenario and internal test helper were left inactive after the tests. The test row and test notification are synthetic and must not be treated as a customer lead.

## Acceptance checklist

- [ ] Cleaning and HVAC static pages load, including their CSS and configuration scripts.
- [ ] Cleaning form sends to `/api/cleaning-lead`.
- [ ] Valid lead reaches Make, Sheets, Claude summary, and Gmail.
- [ ] Invalid email, ZIP, phone, service, consent, date, malformed JSON, and oversized payloads are rejected.
- [ ] Honeypot submissions are acknowledged without forwarding.
- [ ] Replaying the same `request_id` is stopped by the existing Make Data Store before another Sheets row or email is created.
- [ ] Rate limiting returns HTTP 429 after the configured threshold in the same Cloudflare location; this binding is approximate and is not a strict global limit.
- [ ] Missing webhook secret returns a safe 503 response.
- [ ] Make scenario is deactivated after tests unless explicitly going live.

## Current scope and caveats

The HVAC page is currently a static demo template: its `formEndpoint` is blank and there is no HVAC backend/Make scenario wired up. This migration hosts the HVAC page but does not create an HVAC intake workflow.

The Netlify function and Netlify deployment are intentionally retained during migration. Do not delete the Netlify project or its secret until Cloudflare production is verified and the rollback window is over.

## Worker handler regression tests — 2026-12-06

Added `tests/worker.test.mjs` to exercise the Worker handler in CI with mocked bindings and upstream requests. The suite covers method handling, static-asset fallback, missing Make secret (503), malformed JSON (400), oversized body (413), honeypot acknowledgement without forwarding, invalid lead rejection (400), valid payload normalization and forwarding, Make upstream failure (502), and rate-limit rejection (429). GitHub Actions run #23 completed successfully after these tests were added.

These are deterministic handler-level tests; they do not replace the still-pending live preview checks for malformed JSON, oversized payload, honeypot, rate limiting, and missing-secret behavior. The live valid-lead pipeline and invalid field responses are verified separately above.


## Latest end-to-end replay — 2026-12-06

A second valid synthetic request was sent from Hoppscotch through the Cloudflare preview endpoint. The Worker returned HTTP 200 and a lead UID. Make had one queued webhook delivery while the Cleaning Lead Intake scenario was inactive. The scenario was activated briefly to drain that queued test request, then deactivated immediately after processing. Execution `c18268271dc642be94570e53f8116ff6` completed all seven modules with zero errors: webhook, idempotency lookup, idempotency write, Google Sheets add row, Claude summary, Google Sheets update row, and Gmail notification. The record was written to Sheet1 row 11, and Gmail returned message ID `1a24a184a81a1425`. Claude correctly marked it as a test and instructed staff not to contact or schedule it. No real customer data was used.

The scenario is inactive after the test. The preview Worker settings show the Make webhook secret is present and the rate-limit binding is namespace `1002` with a limit of 10 per 60 seconds. The repository's top-level Wrangler config currently specifies namespace `1001`; reconcile preview/production rate-limit namespace IDs before deploying from Wrangler so the deployed binding matches the intended environment.

## CI packaging validation — 2026-12-06

GitHub Actions run #26 completed successfully. The new `npx --yes wrangler deploy --dry-run` step successfully validated and packaged the Worker with the repository's `website/` static asset directory. The Node handler/validation tests and Python HTML-template checks also passed. This confirms the Wrangler configuration and build packaging, but it is not a remote deployment: the currently deployed preview Worker still reports `has_assets: false` and serves its embedded asset bundle. A real Workers Static Assets deployment and post-deploy asset/API smoke test remain required before this migration can be called complete.
