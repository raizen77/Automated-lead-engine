import { randomUUID } from "node:crypto";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ZIP_PATTERN = /^\d{5}(?:-\d{4})?$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ALLOWED_SERVICES = new Set(["Recurring cleaning", "Deep cleaning", "Move-in / move-out", "Other"]);
const ALLOWED_FREQUENCIES = new Set(["", "One-time", "Weekly", "Every two weeks", "Monthly"]);
const ALLOWED_HOME_SIZES = new Set(["", "Studio / 1 bedroom", "2–3 bedrooms", "4+ bedrooms"]);

const clean = (value, maxLength) =>
  typeof value === "string" ? value.trim().slice(0, maxLength) : "";

export function validateLead(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Please submit a valid quote request." };
  }

  // Obvious bot submissions are acknowledged but never forwarded.
  if (clean(input.website, 200)) return { bot: true };

  const lead = {
    request_id: UUID_PATTERN.test(clean(input.request_id, 36))
      ? clean(input.request_id, 36).toLowerCase()
      : randomUUID(),
    name: clean(input.name, 120),
    email: clean(input.email, 254).toLowerCase(),
    phone: clean(input.phone, 40),
    zip: clean(input.zip, 10),
    service: clean(input.service, 80),
    frequency: clean(input.frequency, 80),
    home_size: clean(input.home_size, 80),
    preferred_date: clean(input.preferred_date, 10),
    details: clean(input.details, 2000),
    consent: input.contact_consent === "yes"
  };

  if (!lead.name || !lead.email || !lead.zip || !lead.service || !lead.consent) {
    return { error: "Please complete the required fields and agree that the business may contact you about this request." };
  }
  if (lead.name.length < 2) return { error: "Please enter your full name." };
  if (!EMAIL_PATTERN.test(lead.email)) return { error: "Please enter a valid email address." };
  if (!ZIP_PATTERN.test(lead.zip)) return { error: "Please enter a valid 5-digit US ZIP code (or ZIP+4)." };
  if (lead.phone && !/^[+()\d.\s-]{7,40}$/.test(lead.phone)) {
    return { error: "Please check the phone number and try again." };
  }
  if (!ALLOWED_SERVICES.has(lead.service)) return { error: "Please choose one of the listed cleaning services." };
  if (!ALLOWED_FREQUENCIES.has(lead.frequency) || !ALLOWED_HOME_SIZES.has(lead.home_size)) {
    return { error: "Please choose a valid cleaning frequency and home size." };
  }
  if (lead.preferred_date) {
    const date = new Date(`${lead.preferred_date}T00:00:00.000Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(lead.preferred_date) || Number.isNaN(date.getTime()) ||
        date.toISOString().slice(0, 10) !== lead.preferred_date) {
      return { error: "Please choose a valid preferred date." };
    }
  }

  return { lead };
}

export default async (request) => {
  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const webhookUrl = Netlify.env.get("CLEANING_MAKE_WEBHOOK_URL");
  if (!webhookUrl) {
    return Response.json({ error: "Lead intake is not configured. Please contact the business directly." }, { status: 503 });
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 16384) {
    return Response.json({ error: "Your request is too large. Please shorten the additional details." }, { status: 413 });
  }

  let input;
  try {
    input = await request.json();
  } catch {
    return Response.json({ error: "We couldn't read your request. Please refresh the page and try again." }, { status: 400 });
  }

  const result = validateLead(input);
  if (result.bot) return Response.json({ ok: true });
  if (result.error) return Response.json({ error: result.error }, { status: 400 });

  const uidPrefix = (Netlify.env.get("LEAD_UID_PREFIX") || "CLN")
    .toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8) || "CLN";
  const receivedDate = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const lead = {
    lead_uid: `${uidPrefix}-${receivedDate}-${randomUUID().slice(0, 8).toUpperCase()}`,
    ...result.lead
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const upstream = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(lead),
      signal: controller.signal
    });
    if (!upstream.ok) {
      console.error("Cleaning lead webhook returned non-success status", upstream.status);
      return Response.json({
        error: "We couldn't send your request right now. Please try again in a moment or contact the business directly."
      }, { status: 502 });
    }
    return Response.json({ ok: true, lead_uid: lead.lead_uid });
  } catch (error) {
    console.error("Cleaning lead delivery failed", error?.name || "UnknownError");
    return Response.json({
      error: error?.name === "AbortError"
        ? "The request timed out. Please try again."
        : "We couldn't send your request right now. Please try again in a moment or contact the business directly."
    }, { status: 502 });
  } finally {
    clearTimeout(timeout);
  }
};

export const config = {
  path: "/.netlify/functions/cleaning-lead",
  rateLimit: {
    action: "rate_limit",
    aggregateBy: ["ip"],
    windowSize: 60,
    windowLimit: 10
  }
};
