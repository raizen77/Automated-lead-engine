# Automated Lead Engine

Reusable lead-capture website templates and automation documentation for two US small-business niches:

- Residential cleaning companies: `website/cleaning/`
- HVAC companies: `website/hvac/`

## What's included
- Separate mobile-first landing pages for cleaning and HVAC.
- Shared responsive CSS and lightweight JavaScript.
- Per-niche configuration files.
- Form field and automation workflow guides.
- Client installation and handoff documentation.

## Run locally
From the repository root, run:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000/website/cleaning/` or `http://localhost:8000/website/hvac/`.

## Important demo behavior
The forms are not connected by default. Without a configured `formEndpoint`, submission displays a demo notice and sends/stores nothing. Configure and test a secure client-owned endpoint before production. Never place API keys or customer data in this repository.

## Client customization
Replace example contact values and descriptions with facts approved by the business. Verify service areas, qualifications, licensing statements, pricing, policies and privacy language before publishing. No testimonials, ratings, guarantees or performance claims are fabricated.

See [installation guide](documentation/installation-guide.md), [automation blueprint](automation/README.md) and [form setup guide](forms/README.md).
