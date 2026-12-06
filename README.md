# Automated Lead Engine

Reusable lead-capture website templates and automation documentation for US small businesses.

## V1 scope
- **Cleaning V1:** connected preview form, Cloudflare Worker validation, Make lead processing, Google Sheets record, staff email notification and optional AI summary.
- **HVAC:** static demo template only. It is not connected to a lead-processing workflow and must not be sold as a live automation.

## Hosting and deployment
The project has migrated from Netlify to **Cloudflare Workers**. The migration branch deploys a preview Worker and static assets through GitHub Actions after CI passes.

Preview URL: https://automated-lead-engine-preview.automated-lead-engine.workers.dev/cleaning/

The preview deployment is not production. Production Worker setup, production secrets and bindings, custom domain/DNS, production acceptance tests and cutover are still separate tasks. Do not point a client domain at the preview Worker.

## Run locally
From the repository root:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000/website/cleaning/` or `http://localhost:8000/website/hvac/`.

## Important demo and client behavior
The Cleaning preview form uses the Cloudflare Worker endpoint configured in `website/cleaning/config.js`. The Worker forwards valid submissions to the private Make webhook secret. The Make scenario must be active to process live submissions; if it is inactive, incoming leads will not be processed.

Do not leave the shared development scenario inactive and promise live lead handling. Before a client launch, create a client-specific webhook/secret, use client-owned or explicitly authorized Sheets/Gmail connections, replace the internal notification recipient, and verify the client workflow end to end.

## Client customization
Replace example contact values and descriptions with facts approved by the business. Verify service areas, qualifications, licensing statements, pricing, policies and privacy language before publishing. No testimonials, ratings, guarantees or performance claims are fabricated.

Never commit webhook URLs, API keys, credentials or customer lead data to this repository.

See [installation guide](documentation/installation-guide.md), [automation blueprint](automation/README.md), [form setup guide](forms/README.md) and [V1 readiness audit](documentation/V1_READINESS_AUDIT.md).
