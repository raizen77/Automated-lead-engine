# Automation blueprint

The first version is intentionally human-approved. It captures inquiries and helps the business respond; it does not promise leads, quote jobs, dispatch technicians or confirm appointments automatically.

## Suggested workflow
1. Website form submits to a secure form provider/webhook owned by the client.
2. Validate required fields and apply spam/rate-limit controls.
3. Create a lead row in the client's private CRM or Google Sheet.
4. Notify the business's designated inbox.
5. Send a receipt only if configured and consent/legal requirements are satisfied. Make clear this is an inquiry receipt, not a booking confirmation.
6. Optional AI step: categorize request, summarize details, identify missing information and draft a reply for staff review.
7. Staff confirms scope, price, service eligibility and availability with the customer.

## Cleaning lead fields
name, email, phone, ZIP, service type, frequency, home size, preferred date, details, contact consent, timestamp, lead status.

## HVAC lead fields
name, email, phone, ZIP, issue category, system type, preferred date/time, details, contact consent, timestamp, lead status. Do not represent the form as emergency dispatch.

## Guardrails
- Use client-owned accounts, connections and data stores, separated per client.
- Collect only information needed to respond; restrict access and define retention/deletion practices.
- Keep API keys server-side or in the automation platform's secret store. Never put secrets in website JavaScript or Git.
- Do not send marketing messages without appropriate consent.
- AI must not invent prices, appointment slots, technical diagnoses, licensing claims or guarantees. A person reviews drafts before sending.
- Test failure paths, duplicate submissions, spam handling and consent before launch.
