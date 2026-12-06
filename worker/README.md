# Cloudflare Worker (lead form backend)

This Worker serves the form endpoint `POST /api/cleaning-lead`, validates the lead,
rate-limits by visitor IP, and forwards it to a Make webhook.

## Settings the Worker needs (set in Cloudflare, never in this repo)

| Name | Type | Purpose |
| --- | --- | --- |
| `LEAD_INTAKE_ENABLED` | variable | Must be `true` or the form returns a 503 |
| `CLEANING_MAKE_WEBHOOK_URL` | secret | The Make custom webhook URL |
| `LEAD_RATE_LIMITER` | rate limit binding | Limits requests per visitor IP |
| `LEAD_UID_PREFIX` | variable (optional) | Prefix for lead IDs, default `CLN` |
| `ASSETS` | assets binding (optional) | Serves the files in `website/` |

## How it works with Make

Make answers `Accepted` as soon as it queues the webhook, so the Worker treats any
success response as receipt. It cannot tell whether the Google Sheet and email steps
later succeeded. Keep the Make scenario **on** and watch its run history.

## Deployment note

The preview Worker deployed on Cloudflare currently embeds the website files inside
its code. This source reads them from the `ASSETS` binding instead, so the deployed
code and this file are not byte-for-byte identical. The API behaviour is the same.
