import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker/index.js";

const validPayload = (overrides = {}) => ({
  request_id: "550e8400-e29b-41d4-a716-446655440000",
  name: "Taylor Example",
  email: "taylor@example.com",
  phone: "+1 555 123 4567",
  zip: "75001",
  service: "Deep cleaning",
  frequency: "One-time",
  home_size: "2–3 bedrooms",
  preferred_date: "2026-12-17",
  details: "Please call before arrival.",
  contact_consent: "yes",
  website: "",
  ...overrides
});

const request = (body, options = {}) => new Request(
  "https://example.workers.dev/api/cleaning-lead",
  {
    method: options.method || "POST",
    headers: options.headers || { "Content-Type": "application/json" },
    body
  }
);

const env = (overrides = {}) => ({
  CLEANING_MAKE_WEBHOOK_URL: "https://make.example/webhook",
  LEAD_INTAKE_ENABLED: "true",
  LEAD_RATE_LIMITER: { limit: async () => ({ success: true }) },
  ASSETS: { fetch: async () => new Response("asset") },
  ...overrides
});

test("rejects methods other than POST", async () => {
  const response = await worker.fetch(request(undefined, { method: "GET" }), env());
  assert.equal(response.status, 405);
});

test("serves non-API paths through the static asset binding", async () => {
  const response = await worker.fetch(new Request("https://example.workers.dev/cleaning/"), env());
  assert.equal(response.status, 200);
  assert.equal(await response.text(), "asset");
});

test("returns 503 when the Make webhook secret is missing", async () => {
  const response = await worker.fetch(request(JSON.stringify(validPayload())), env({ CLEANING_MAKE_WEBHOOK_URL: "" }));
  assert.equal(response.status, 503);
});


test("rejects non-JSON submissions before forwarding", async () => {
  const originalFetch = globalThis.fetch;
  let forwarded = false;
  globalThis.fetch = async () => { forwarded = true; return new Response("ok"); };
  try {
    const response = await worker.fetch(
      request(JSON.stringify(validPayload()), { headers: { "Content-Type": "text/plain" } }),
      env()
    );
    assert.equal(response.status, 415);
    assert.equal(forwarded, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("returns 400 for malformed JSON", async () => {
  const response = await worker.fetch(request("{not-json"), env());
  assert.equal(response.status, 400);
});

test("returns 413 for oversized request bodies", async () => {
  const response = await worker.fetch(request(JSON.stringify(validPayload({ details: "x".repeat(17000) }))), env());
  assert.equal(response.status, 413);
});

test("acknowledges honeypot submissions without forwarding to Make", async () => {
  const originalFetch = globalThis.fetch;
  let forwarded = false;
  globalThis.fetch = async () => { forwarded = true; return new Response("ok"); };
  try {
    const response = await worker.fetch(request(JSON.stringify(validPayload({ website: "bot-filled-this" }))), env());
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true });
    assert.equal(forwarded, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("rejects a missing request ID without forwarding to Make", async () => {
  const originalFetch = globalThis.fetch;
  let forwarded = false;
  globalThis.fetch = async () => { forwarded = true; return new Response("ok"); };
  try {
    const response = await worker.fetch(request(JSON.stringify(validPayload({ request_id: "" }))), env());
    assert.equal(response.status, 400);
    assert.equal(forwarded, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("returns 400 for invalid lead data without forwarding to Make", async () => {
  const originalFetch = globalThis.fetch;
  let forwarded = false;
  globalThis.fetch = async () => { forwarded = true; return new Response("ok"); };
  try {
    const response = await worker.fetch(request(JSON.stringify(validPayload({ email: "invalid" }))), env());
    assert.equal(response.status, 400);
    assert.equal(forwarded, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("forwards a valid normalized lead to Make and returns a lead UID", async () => {
  const originalFetch = globalThis.fetch;
  let forwardedBody;
  globalThis.fetch = async (_url, options) => {
    forwardedBody = JSON.parse(options.body);
    return new Response(JSON.stringify({ ok: true, created: true }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  try {
    const response = await worker.fetch(request(JSON.stringify(validPayload({ email: " TAYLOR@EXAMPLE.COM " }))), env());
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.ok, true);
    assert.match(body.lead_uid, /^CLN-\d{8}-[A-F0-9]{8}$/);
    assert.equal(forwardedBody.email, "taylor@example.com");
    assert.equal(forwardedBody.consent, true);
    assert.equal(forwardedBody.website, undefined);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("accepts an explicit duplicate acknowledgement without creating a new lead", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(
    JSON.stringify({ ok: true, duplicate: true }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
  try {
    const response = await worker.fetch(request(JSON.stringify(validPayload())), env());
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true, duplicate: true });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("accepts an explicit completed acknowledgement from the merged Make flow", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(
    JSON.stringify({ ok: true, completed: true }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
  try {
    const response = await worker.fetch(request(JSON.stringify(validPayload())), env());
    assert.equal(response.status, 200);
    assert.equal((await response.json()).ok, true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("rejects Make's generic queue acknowledgement as unconfirmed processing", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("Accepted", { status: 200 });
  try {
    const response = await worker.fetch(request(JSON.stringify(validPayload())), env());
    assert.equal(response.status, 502);
    assert.match((await response.json()).error, /couldn't confirm/i);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("returns 502 when Make responds with a failure", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("upstream error", { status: 500 });
  try {
    const response = await worker.fetch(request(JSON.stringify(validPayload())), env());
    assert.equal(response.status, 502);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("keeps valid lead intake disabled unless the environment explicitly enables it", async () => {
  const originalFetch = globalThis.fetch;
  let forwarded = false;
  globalThis.fetch = async () => { forwarded = true; return new Response("ok"); };
  try {
    const response = await worker.fetch(
      request(JSON.stringify(validPayload())),
      env({ LEAD_INTAKE_ENABLED: "false" })
    );
    assert.equal(response.status, 503);
    assert.equal(forwarded, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("fails closed when the rate limiter binding is missing", async () => {
  const response = await worker.fetch(
    request(JSON.stringify(validPayload())),
    env({ LEAD_RATE_LIMITER: undefined })
  );
  assert.equal(response.status, 503);
});

test("fails closed when the rate limiter is unavailable", async () => {
  const response = await worker.fetch(
    request(JSON.stringify(validPayload())),
    env({ LEAD_RATE_LIMITER: { limit: async () => { throw new Error("unavailable"); } } })
  );
  assert.equal(response.status, 503);
});

test("returns 429 when the rate limiter rejects the IP", async () => {
  const response = await worker.fetch(
    request(JSON.stringify(validPayload())),
    env({ LEAD_RATE_LIMITER: { limit: async () => ({ success: false }) } })
  );
  assert.equal(response.status, 429);
});
