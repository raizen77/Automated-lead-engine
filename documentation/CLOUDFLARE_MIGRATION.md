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
