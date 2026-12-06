# Automated Lead Engine

A lightweight lead-capture website and automation starter for US small businesses.

## V1 scope

- **Cleaning V1:** Cloudflare Worker validation, Make webhook processing, Google Sheets lead record, duplicate-request protection and staff email notification.
- **HVAC:** static demo template only. It is not connected to a lead-processing workflow and must not be sold as a live automation.
- **AI enrichment:** deliberately excluded from the core V1 path to reduce cost and failure points. It can be added later as a separate, optional workflow after the core lead path is proven.

## Hosting and deployment

The intended hosting platform is **Cloudflare Workers with Workers Static Assets**. The migration branch deploys a preview Worker through GitHub Actions after CI passes.

Preview URL: https://automated-lead-engine-preview.automated-lead-engine.workers.dev/cleaning/

Preview and production intake are **disabled by default** through `LEAD_INTAKE_ENABLED = "false"`. Enable intake only after the matching Make scenario, destination sheet, notification recipient and webhook secret have been verified together. Do not point a client domain at the preview Worker.

The old Netlify configuration is legacy rollback material, not the current deployment path. Confirm the old Netlify URL is unused and disconnect its GitHub integration before removing the legacy files or project.

## Run locally

From the repository root:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000/website/cleaning/` or `http://localhost:8000/website/hvac/`.

The local static server does not provide the Worker API. Form submissions should remain disabled unless a local test endpoint is intentionally configured.

## Important operating rules

- A Make instant-webhook scenario must be active whenever a business expects live leads to be processed. An inactive Make webhook may queue requests. The Worker now requires an explicit JSON completion acknowledgement from Make; a generic `200 Accepted` is rejected.
- Keep the shared preview intake disabled during development. Do not send valid preview submissions to the shared Make webhook while the scenario is inactive.
- Before a client launch, create a client-specific webhook/secret, use client-owned or explicitly authorized Sheets/Gmail connections, replace the internal notification recipient, and verify the full workflow.
- The Worker fails closed if the Cloudflare rate-limit binding is missing or unavailable. The configured Cloudflare limiter is approximate and location-dependent, not a strict global quota.
- Monitor Make incomplete executions and recover failed leads. The current V1 does not have a separate durable queue or automated recovery service.
- The Worker waits up to 10 seconds for Make's completion response. A timeout can occur while Make is still processing; the browser preserves the same request ID for safe retries.

## Client customization

Replace example business details and descriptions with facts approved by the business. Verify service areas, qualifications, licensing statements, pricing, policies and privacy language before publishing. No testimonials, ratings, guarantees or performance claims are fabricated.

Never commit webhook URLs, API keys, credentials or customer lead data to this repository.

See [installation guide](documentation/installation-guide.md), [automation blueprint](automation/README.md), [form setup guide](forms/README.md), [Cloudflare migration notes](documentation/CLOUDFLARE_MIGRATION.md) and [V1 readiness audit](documentation/V1_READINESS_AUDIT.md).
