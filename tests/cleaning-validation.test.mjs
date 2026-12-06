import test from "node:test";
import assert from "node:assert/strict";
import { validateLead } from "../shared/cleaning-validation.mjs";

const validInput = (overrides = {}) => ({
  request_id: "550e8400-e29b-41d4-a716-446655440000",
  name: "Taylor Example",
  email: "taylor@example.com",
  phone: "+1 555 123 4567",
  zip: "75001",
  service: "Deep cleaning",
  frequency: "One-time",
  home_size: "4+ bedrooms",
  preferred_date: "2026-12-17",
  details: "Please call before arrival.",
  contact_consent: "yes",
  ...overrides
});

test("accepts a valid cleaning lead and normalizes email and request ID", () => {
  const result = validateLead(validInput({ email: " TAYLOR@EXAMPLE.COM ", request_id: "550E8400-E29B-41D4-A716-446655440000" }));
  assert.equal(result.error, undefined);
  assert.equal(result.lead.email, "taylor@example.com");
  assert.equal(result.lead.request_id, "550e8400-e29b-41d4-a716-446655440000");
});

test("rejects missing request IDs so retries remain idempotent", () => {
  assert.match(validateLead(validInput({ request_id: "" })).error, /request could not be verified/i);
});

test("rejects malformed request IDs instead of generating a new ID", () => {
  assert.match(validateLead(validInput({ request_id: "bad-id" })).error, /request could not be verified/i);
});

test("rejects invalid email addresses", () => {
  assert.match(validateLead(validInput({ email: "not-an-email" })).error, /valid email/i);
});

test("rejects non-US ZIP formats", () => {
  assert.match(validateLead(validInput({ zip: "963963" })).error, /US ZIP/i);
});

test("requires contact consent", () => {
  assert.match(validateLead(validInput({ contact_consent: "no" })).error, /required fields/i);
});

test("rejects unsupported service options", () => {
  assert.match(validateLead(validInput({ service: "Carpet cleaning" })).error, /listed cleaning services/i);
});

test("rejects impossible calendar dates", () => {
  assert.match(validateLead(validInput({ preferred_date: "2026-02-30" })).error, /valid preferred date/i);
});

test("accepts leap-day dates when valid", () => {
  assert.equal(validateLead(validInput({ preferred_date: "2028-02-29" })).error, undefined);
});

test("rejects malformed phone numbers", () => {
  assert.match(validateLead(validInput({ phone: "call me maybe" })).error, /phone number/i);
});

test("truncates user-controlled fields to safe lengths", () => {
  const result = validateLead(validInput({ name: "T".repeat(150), details: "x".repeat(2500) }));
  assert.equal(result.lead.name.length, 120);
  assert.equal(result.lead.details.length, 2000);
});

test("acknowledges honeypot submissions without producing a lead", () => {
  const result = validateLead(validInput({ website: "bot-filled-this", request_id: "" }));
  assert.equal(result.bot, true);
  assert.equal(result.lead, undefined);
});
